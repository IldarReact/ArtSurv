import { canChangePrice, syncPriceToNetwork } from '@/core/lib/business/business-network'
import { canManageBusinessAction } from '@/core/lib/business/partnership-permissions'
import { broadcastBusinessUpdate } from '@/core/lib/multiplayer/broadcast-utils'
import type { Player } from '@/core/types'
import type { Business } from '@/core/types/business.types'

import type { GameStateCreator } from '../../../types'
import type { PricingProductionSlice } from '../../../types/business.types'

function canEditBusinessDirectly(
  business: Business,
  player: Player,
  proposals: Parameters<typeof canManageBusinessAction>[2],
  approvedProposalId?: string,
): boolean {
  return canManageBusinessAction(business, player.id, proposals, approvedProposalId)
}

export const createPricingProductionSlice: GameStateCreator<PricingProductionSlice> = (
  set,
  get,
) => ({
  changePrice: (businessId: string, newPrice: number, approvedProposalId?: string) => {
    const state = get()
    const player = state.player
    if (!player) return

    // Clamp price between 1 and 10
    const MIN_PRICE = 1
    const MAX_PRICE = 10
    const clampedPrice = Math.max(MIN_PRICE, Math.min(MAX_PRICE, Math.round(newPrice)))

    const business = player.businesses.find((b) => b.id === businessId)
    if (!business) return
    if (!canEditBusinessDirectly(business, player, state.businessProposals, approvedProposalId)) {
      state.pushNotification({
        message: 'Для изменения цены требуется доля больше 50%; отправьте предложение партнёру.',
        title: 'Недостаточно прав',
        type: 'error',
      })
      return
    }

    if (!canChangePrice(business)) {
      return
    }

    let updatedBusinesses = player.businesses

    if (business.networkId) {
      updatedBusinesses = syncPriceToNetwork(player.businesses, business.networkId, clampedPrice)
    } else {
      updatedBusinesses = player.businesses.map((b) =>
        b.id === businessId ? { ...b, price: clampedPrice } : b,
      )
    }

    const MARKUP_COEFFICIENT = 15 // markup coefficient per price level
    const recalcInventoryPrice = (b: Business): Business => {
      if (b.isServiceBased) return b
      const level = b.price
      const cost = b.inventory.purchaseCost
      const PERCENT_DIVISOR = 100
      const PRICE_OFFSET = 5
      const newPricePerUnit = Math.round(
        cost * (1 + (MARKUP_COEFFICIENT / PERCENT_DIVISOR) * (level - PRICE_OFFSET)),
      )
      return {
        ...b,
        inventory: {
          ...b.inventory,
          pricePerUnit: newPricePerUnit,
        },
      }
    }

    if (business.networkId) {
      const nid = business.networkId
      updatedBusinesses = updatedBusinesses.map((b) =>
        b.networkId === nid ? recalcInventoryPrice(b) : b,
      )
    } else {
      updatedBusinesses = updatedBusinesses.map((b) =>
        b.id === businessId ? recalcInventoryPrice(b) : b,
      )
    }

    state.updatePlayer((_prev) => ({
      businesses: updatedBusinesses,
    }))

    if (!approvedProposalId) {
      updatedBusinesses
        .filter((item) =>
          business.networkId ? item.networkId === business.networkId : item.id === businessId,
        )
        .forEach((item) => {
          broadcastBusinessUpdate(item, player, {
            inventory: { pricePerUnit: item.inventory.pricePerUnit },
            price: item.price,
          })
        })
    }
  },

  setAutoPurchase: (businessId: string, amount: number, approvedProposalId?: string) => {
    const state = get()
    const player = state.player
    if (!player) return
    const business = player.businesses.find((item) => item.id === businessId)
    if (!business) return
    if (!canEditBusinessDirectly(business, player, state.businessProposals, approvedProposalId)) {
      state.pushNotification({
        message:
          'Для изменения объёма закупки требуется доля больше 50%; отправьте предложение партнёру.',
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
              autoPurchaseAmount: amount,
              inventory: {
                ...b.inventory,
                autoPurchaseAmount: amount,
              },
            }
          : b,
      ),
    }))
    const updatedBusiness = get().player?.businesses.find((item) => item.id === businessId)
    if (updatedBusiness && !approvedProposalId) {
      broadcastBusinessUpdate(updatedBusiness, player, {
        autoPurchaseAmount: amount,
        inventory: { autoPurchaseAmount: amount },
      })
    }
  },

  setQuantity: (businessId: string, newQuantity: number, approvedProposalId?: string) => {
    const state = get()
    const player = state.player
    if (!player) return

    const business = player.businesses.find((b) => b.id === businessId)
    if (!business) return
    if (!canEditBusinessDirectly(business, player, state.businessProposals, approvedProposalId)) {
      state.pushNotification({
        message:
          'Для изменения объёма производства требуется доля больше 50%; отправьте предложение партнёру.',
        title: 'Недостаточно прав',
        type: 'error',
      })
      return
    }

    if (business.isServiceBased) {
      state.pushNotification({
        message: 'Нельзя изменить объем производства для сферы услуг',
        title: 'Ошибка',
        type: 'error',
      })
      return
    }

    const updatedBusinesses = player.businesses.map((b) =>
      b.id === businessId ? { ...b, quantity: Math.max(0, Math.round(newQuantity)) } : b,
    )

    set((state) => ({
      player: state.player
        ? {
            ...state.player,
            businesses: updatedBusinesses,
          }
        : null,
    }))
    const updatedBusiness = get().player?.businesses.find((item) => item.id === businessId)
    if (updatedBusiness && !approvedProposalId) {
      broadcastBusinessUpdate(updatedBusiness, player, {
        quantity: updatedBusiness.quantity,
      })
    }
  },
})
