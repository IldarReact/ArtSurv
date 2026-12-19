import type { StateCreator } from 'zustand'

import {
  canMakeDirectChanges,
  getBusinessPartner,
} from '@/core/lib/business/partnership-permissions'
import { broadcastEvent } from '@/core/lib/multiplayer'
import {
  broadcastBusinessUpdate,
  getBusinessEmployeePublicData,
} from '@/core/lib/multiplayer/broadcast-utils'
import type { BusinessChangeType } from '@/core/types/business.types'

import type { GameStore } from '../../../types'
import type {
  PartnershipBusinessSlice,
  BusinessChangeProposal,
} from './partnership-business-slice.types'
import { syncBusinessSnapshotsToPartners } from './partnership/business-sync'
import { createPartnershipHandlers } from './partnership/partnership-handlers'
import { applyProposal } from './partnership/proposal-applier'
import { handleProposeBusinessChange } from './partnership/propose-logic'

export const createPartnershipBusinessSlice: StateCreator<
  GameStore,
  [],
  [],
  PartnershipBusinessSlice
> = (set, get) => {
  const handlers = createPartnershipHandlers(set, get)

  return {
    ...handlers,
    approveBusinessChange: (proposalId: string) => {
      let state = get()
      if (!state.player) return

      const proposal = state.businessProposals.find((p) => p.id === proposalId)
      if (proposal?.status !== 'pending') {
        return
      }

      const business = state.player.businesses.find((b) => b.id === proposal.businessId)
      if (!business) {
        state.pushNotification({
          message: `Бизнес не найден (ID: ${proposal.businessId}). Это может быть старое предложение.`,
          title: 'Ошибка',
          type: 'error',
        })
        return
      }

      const partners = Array.isArray(business.partners) ? business.partners : []
      const approverIsPartner =
        partners.some((partner) => partner.type === 'player' && partner.id === state.player?.id) ||
        business.partnerId === state.player.id
      const initiatorIsPartner =
        partners.some(
          (partner) => partner.type === 'player' && partner.id === proposal.initiatorId,
        ) || business.partnerId === proposal.initiatorId
      if (!approverIsPartner || !initiatorIsPartner || proposal.initiatorId === state.player.id) {
        state.pushNotification({
          message: 'Одобрить можно только предложение другого участника этого бизнеса.',
          title: 'Предложение не подтверждено',
          type: 'error',
        })
        return
      }

      const existingBusinesses = new Map(
        state.player.businesses.map((item) => [item.id, item] as const),
      )
      set((currentState) => ({
        businessProposals: currentState.businessProposals.map((item) =>
          item.id === proposalId ? { ...item, status: 'approved' as const } : item,
        ),
      }))
      state = get()
      const approvedProposal = state.businessProposals.find((item) => item.id === proposalId)
      if (!approvedProposal || !state.player) return

      // Применяем изменения через хелпер
      const changesToBroadcast = applyProposal(state, approvedProposal, set)

      if (changesToBroadcast === null) {
        set((currentState) => ({
          businessProposals: currentState.businessProposals.map((item) =>
            item.id === proposalId ? { ...item, status: 'pending' as const } : item,
          ),
        }))
        state.pushNotification({
          message: 'Операцию не удалось выполнить. Предложение оставлено ожидающим.',
          title: 'Изменения не применены',
          type: 'error',
        })
        return
      }
      state = get()
      if (!state.player) return

      if (
        approvedProposal.changeType === 'open_branch' ||
        approvedProposal.changeType === 'branch'
      ) {
        const newBranches = state.player.businesses.filter(
          (item) => !existingBusinesses.has(item.id),
        )
        const branchNetworks = new Set(
          newBranches.flatMap((item) => (item.networkId ? [item.networkId] : [])),
        )
        const businessesToSync = state.player.businesses.filter(
          (item) =>
            !existingBusinesses.has(item.id) ||
            (item.networkId && branchNetworks.has(item.networkId)),
        )
        syncBusinessSnapshotsToPartners(businessesToSync, [business], state.player.id)
      }

      // Отправляем событие инициатору об одобрении
      broadcastEvent({
        payload: {
          approverId: state.player.id,
          businessId: approvedProposal.businessId,
          proposalId,
        },
        toPlayerId: approvedProposal.initiatorId,
        type: 'BUSINESS_CHANGE_APPROVED',
      })

      const approvedBusiness = state.player.businesses.find(
        (item) => item.id === approvedProposal.businessId,
      )
      const employeeProposalTypes: BusinessChangeType[] = [
        'hire_employee',
        'fire_employee',
        'change_role',
        'promote_employee',
        'demote_employee',
        'set_salary',
      ]
      const approvedChanges = {
        ...changesToBroadcast,
        ...(approvedBusiness && employeeProposalTypes.includes(approvedProposal.changeType)
          ? { employees: getBusinessEmployeePublicData(approvedBusiness, state.player) }
          : {}),
        ...(approvedBusiness && approvedProposal.changeType === 'freeze'
          ? {
              employees: [],
              inventory: { currentStock: 0 },
              reputation: approvedBusiness.reputation,
              state: approvedBusiness.state,
            }
          : {}),
        ...(approvedBusiness && approvedProposal.changeType === 'unfreeze'
          ? {
              openingProgress: approvedBusiness.openingProgress,
              state: approvedBusiness.state,
            }
          : {}),
      }

      // Отправляем обновление бизнеса инициатору
      broadcastBusinessUpdate(business, state.player, approvedChanges, {
        approvedProposalId: proposalId,
        toPlayerId: approvedProposal.initiatorId,
      })

      state.pushNotification({
        message: 'Изменения применены к бизнесу',
        title: 'Изменение одобрено',
        type: 'success',
      })
    },

    businessProposals: [],

    proposeBusinessChange: (
      businessId: string,
      changeType: BusinessChangeType,
      data: BusinessChangeProposal['data'],
    ) => {
      handleProposeBusinessChange(get(), set, businessId, changeType, data)
    },

    rejectBusinessChange: (proposalId: string) => {
      const state = get()
      if (!state.player) return

      const proposal = state.businessProposals.find((p) => p.id === proposalId)
      if (!proposal) return

      set((state) => {
        if (!state.player) return state
        return {
          businessProposals: state.businessProposals.map((p) =>
            p.id === proposalId ? { ...p, status: 'rejected' as const } : p,
          ),
        }
      })

      broadcastEvent({
        payload: {
          businessId: proposal.businessId,
          proposalId,
          rejecterId: state.player.id,
        },
        toPlayerId: proposal.initiatorId,
        type: 'BUSINESS_CHANGE_REJECTED',
      })

      state.pushNotification({
        message: 'Предложение было отклонено',
        title: 'Изменение отклонено',
        type: 'info',
      })
    },

    updateBusinessDirectly: (businessId, changes) => {
      const state = get()
      if (!state.player) return

      const business = state.player.businesses.find((b) => b.id === businessId)
      if (!business) return

      if (!canMakeDirectChanges(business, state.player.id)) {
        state.pushNotification({
          message:
            'Прямые изменения доступны только владельцу с долей больше 50%. Для равных долей используйте предложения.',
          title: 'Недостаточно прав',
          type: 'error',
        })
        return
      }

      state.updatePlayer((prev) => ({
        businesses: prev.businesses.map((b) =>
          b.id === businessId
            ? {
                ...b,
                price: changes.price ?? b.price,
                quantity: changes.quantity ?? b.quantity,
                state: changes.state ?? b.state,
              }
            : b,
        ),
      }))

      const partner = getBusinessPartner(business, state.player.id)
      if (partner) {
        const updatedBusiness = get().player?.businesses.find((item) => item.id === businessId)
        if (updatedBusiness) {
          broadcastBusinessUpdate(updatedBusiness, state.player, changes, {
            toPlayerId: partner.id,
          })
        }
      }

      state.pushNotification({
        message: 'Изменения применены',
        title: 'Бизнес обновлён',
        type: 'success',
      })
    },

    ...handlers,
  }
}
