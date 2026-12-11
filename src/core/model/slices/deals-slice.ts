import { nanoid } from 'nanoid'

import { prepareDealSettlement, prepareDealTermination } from '@/core/lib/deals/deal-settlement'
import { broadcastEvent, getMyConnectionId } from '@/core/lib/multiplayer'
import { DealProposalSchema } from '@/core/schemas/deal.schema'
import type { DealSide, DealTerm, PlayerDeal } from '@/core/types/deal.types'
import type {
  DealAcceptanceRequestedEvent,
  DealCommittedEvent,
  DealEvent,
} from '@/core/types/events.types'

import type { DealSlice, GameStateCreator } from './types'

const DEAL_EXPIRY_TURNS = 1

function getLocalSide(deal: PlayerDeal, connectionId: string): DealSide | null {
  if (deal.initiatorConnectionId === connectionId) return 'initiator'
  if (deal.recipientConnectionId === connectionId) return 'recipient'
  return null
}

function getFinalStatus(deal: PlayerDeal): 'active' | 'completed' {
  return deal.terms.some((term) => term.type === 'employment') ? 'active' : 'completed'
}

export const createDealSlice: GameStateCreator<DealSlice> = (set, get) => ({
  acceptDeal: (dealId) => {
    const state = get()
    const player = state.player
    const connectionId = getMyConnectionId()
    const deal = state.deals.find((item) => item.id === dealId)
    if (!player || !connectionId || deal?.status !== 'pending') return
    if (deal.recipientConnectionId !== connectionId) return
    if (deal.expiresAtTurn <= state.turn) {
      state.expireDeals(state.turn)
      return
    }

    const validation = prepareDealSettlement(
      { ...deal, recipientPlayerId: player.id },
      'recipient',
      player,
    )
    if (!validation.success) {
      state.pushNotification({
        message: validation.error,
        title: 'Не удалось принять сделку',
        type: 'error',
      })
      return
    }

    const reservedMoney = Math.max(0, -validation.plan.moneyDelta)
    if (
      reservedMoney > 0 &&
      !state.performTransaction({ money: -reservedMoney }, { title: `Резерв сделки ${deal.id}` })
    ) {
      return
    }

    set((current) => ({
      deals: current.deals.map((item) =>
        item.id === dealId
          ? {
              ...item,
              recipientPlayerId: player.id,
              reservedMoney,
              status: 'accepting',
            }
          : item,
      ),
    }))
    broadcastEvent({
      payload: {
        dealId,
        initiatorConnectionId: deal.initiatorConnectionId,
        recipientConnectionId: connectionId,
        recipientPlayerId: player.id,
      },
      toPlayerId: deal.initiatorConnectionId,
      type: 'DEAL_ACCEPTANCE_REQUESTED',
    })
  },

  cancelDeal: (dealId) => {
    const state = get()
    const connectionId = getMyConnectionId()
    if (!state.player || !connectionId) return

    const deal = state.deals.find((item) => item.id === dealId)
    if (!deal) return

    const side = getLocalSide(deal, connectionId)
    if (!side) return
    if (deal.status === 'pending' && side !== 'initiator') return
    if (deal.status !== 'pending' && deal.status !== 'active') return

    if (deal.status === 'active') {
      const termination = prepareDealTermination(deal, side, state.player)
      state.updatePlayer({
        businesses: termination.businesses,
        jobs: termination.jobs,
        quarterlySalary: termination.quarterlySalary,
      })
    }

    set((current) => ({
      deals: current.deals.map((item) =>
        item.id === dealId ? { ...item, status: 'cancelled' } : item,
      ),
    }))
    broadcastEvent({
      payload: {
        actorConnectionId: connectionId,
        dealId,
        initiatorConnectionId: deal.initiatorConnectionId,
        recipientConnectionId: deal.recipientConnectionId,
      },
      type: 'DEAL_CANCELLED',
    })
  },

  deals: [],

  expireDeals: (currentTurn) => {
    const state = get()
    const expiredDeals = state.deals.filter(
      (deal) =>
        (deal.status === 'pending' || deal.status === 'accepting') &&
        deal.expiresAtTurn <= currentTurn,
    )
    for (const deal of expiredDeals) {
      if (deal.reservedMoney && state.player) {
        state.performTransaction(
          { money: deal.reservedMoney },
          { title: `Возврат резерва сделки ${deal.id}` },
        )
        broadcastEvent({
          payload: {
            dealId: deal.id,
            initiatorConnectionId: deal.initiatorConnectionId,
            reason: 'Срок сделки истёк до завершения исполнения.',
            recipientConnectionId: deal.recipientConnectionId,
          },
          toPlayerId: deal.initiatorConnectionId,
          type: 'DEAL_FAILED',
        })
      }
      const message =
        deal.initiatorConnectionId === getMyConnectionId()
          ? `Предложение игроку ${deal.recipientName} истекло.`
          : `Предложение от ${deal.initiatorName} истекло.`
      state.pushNotification({
        message,
        title: 'Срок сделки истёк',
        type: 'info',
      })
    }
    set((state) => ({
      deals: state.deals.map((deal) =>
        (deal.status === 'pending' || deal.status === 'accepting') &&
        deal.expiresAtTurn <= currentTurn
          ? { ...deal, reservedMoney: 0, status: 'expired' }
          : deal,
      ),
    }))
  },

  getIncomingDeals: () => {
    const connectionId = getMyConnectionId()
    return connectionId
      ? get().deals.filter(
          (deal) => deal.recipientConnectionId === connectionId && deal.status === 'pending',
        )
      : []
  },

  getOutgoingDeals: () => {
    const connectionId = getMyConnectionId()
    return connectionId
      ? get().deals.filter((deal) => deal.initiatorConnectionId === connectionId)
      : []
  },

  onDealAcceptanceRequested: (event: DealAcceptanceRequestedEvent) => {
    const state = get()
    const connectionId = getMyConnectionId()
    if (!state.player || !connectionId || event.payload.initiatorConnectionId !== connectionId)
      return

    const deal = state.deals.find((item) => item.id === event.payload.dealId)
    if (
      deal?.status !== 'pending' ||
      deal.recipientConnectionId !== event.payload.recipientConnectionId
    ) {
      return
    }

    const dealWithRecipient = { ...deal, recipientPlayerId: event.payload.recipientPlayerId }
    const settlement = prepareDealSettlement(dealWithRecipient, 'initiator', state.player)
    if (!settlement.success) {
      set((current) => ({
        deals: current.deals.map((item) =>
          item.id === deal.id
            ? { ...item, failureReason: settlement.error, status: 'failed' }
            : item,
        ),
      }))
      broadcastEvent({
        payload: {
          dealId: deal.id,
          initiatorConnectionId: connectionId,
          reason: settlement.error,
          recipientConnectionId: deal.recipientConnectionId,
        },
        toPlayerId: deal.recipientConnectionId,
        type: 'DEAL_FAILED',
      })
      state.pushNotification({
        message: settlement.error,
        title: 'Сделка не исполнена',
        type: 'error',
      })
      return
    }

    if (
      settlement.plan.moneyDelta !== 0 &&
      !state.performTransaction(
        { money: settlement.plan.moneyDelta },
        { title: `Сделка ${deal.id}` },
      )
    ) {
      const reason = 'Не удалось применить денежные условия сделки.'
      set((current) => ({
        deals: current.deals.map((item) =>
          item.id === deal.id ? { ...item, failureReason: reason, status: 'failed' } : item,
        ),
      }))
      broadcastEvent({
        payload: {
          dealId: deal.id,
          initiatorConnectionId: connectionId,
          reason,
          recipientConnectionId: deal.recipientConnectionId,
        },
        toPlayerId: deal.recipientConnectionId,
        type: 'DEAL_FAILED',
      })
      return
    }

    state.updatePlayer({
      businesses: settlement.plan.businesses,
      jobs: settlement.plan.jobs,
      quarterlySalary: settlement.plan.quarterlySalary,
    })
    set((current) => ({
      deals: current.deals.map((item) =>
        item.id === deal.id
          ? { ...dealWithRecipient, status: getFinalStatus(dealWithRecipient) }
          : item,
      ),
    }))
    broadcastEvent({
      payload: {
        dealId: deal.id,
        initiatorConnectionId: connectionId,
        recipientConnectionId: deal.recipientConnectionId,
        recipientPlayerId: event.payload.recipientPlayerId,
      },
      toPlayerId: deal.recipientConnectionId,
      type: 'DEAL_COMMITTED',
    })
  },

  onDealCommitted: (event: DealCommittedEvent) => {
    const state = get()
    const connectionId = getMyConnectionId()
    if (!state.player || !connectionId || event.payload.recipientConnectionId !== connectionId)
      return

    const deal = state.deals.find((item) => item.id === event.payload.dealId)
    if (
      deal?.status !== 'accepting' ||
      deal.initiatorConnectionId !== event.payload.initiatorConnectionId
    ) {
      return
    }

    const dealWithRecipient = {
      ...deal,
      recipientPlayerId: event.payload.recipientPlayerId,
    }
    const reservedMoney = deal.reservedMoney ?? 0
    const playerWithReservedMoney = reservedMoney
      ? {
          ...state.player,
          stats: {
            ...state.player.stats,
            money: state.player.stats.money + reservedMoney,
          },
        }
      : state.player
    const settlement = prepareDealSettlement(
      dealWithRecipient,
      'recipient',
      playerWithReservedMoney,
    )
    if (!settlement.success) {
      if (reservedMoney) {
        state.performTransaction(
          { money: reservedMoney },
          { title: `Возврат резерва сделки ${deal.id}` },
        )
      }
      set((current) => ({
        deals: current.deals.map((item) =>
          item.id === deal.id
            ? {
                ...item,
                failureReason: settlement.error,
                reservedMoney: 0,
                status: 'failed',
              }
            : item,
        ),
      }))
      state.pushNotification({
        message: settlement.error,
        title: 'Не удалось применить сделку',
        type: 'error',
      })
      return
    }

    if (
      settlement.plan.moneyDelta + reservedMoney !== 0 &&
      !state.performTransaction(
        { money: settlement.plan.moneyDelta + reservedMoney },
        { title: `Сделка ${deal.id}` },
      )
    ) {
      if (reservedMoney) {
        state.performTransaction(
          { money: reservedMoney },
          { title: `Возврат резерва сделки ${deal.id}` },
        )
      }
      const reason = 'Не удалось применить денежные условия сделки.'
      set((current) => ({
        deals: current.deals.map((item) =>
          item.id === deal.id
            ? { ...item, failureReason: reason, reservedMoney: 0, status: 'failed' }
            : item,
        ),
      }))
      state.pushNotification({
        message: reason,
        title: 'Не удалось применить сделку',
        type: 'error',
      })
      return
    }

    state.updatePlayer({
      businesses: settlement.plan.businesses,
      jobs: settlement.plan.jobs,
      quarterlySalary: settlement.plan.quarterlySalary,
    })
    set((current) => ({
      deals: current.deals.map((item) =>
        item.id === deal.id
          ? {
              ...dealWithRecipient,
              reservedMoney: 0,
              status: getFinalStatus(dealWithRecipient),
            }
          : item,
      ),
    }))
    state.pushNotification({
      message: 'Условия сделки исполнены.',
      title: 'Сделка завершена',
      type: 'success',
    })
  },

  onDealEvent: (event: DealEvent) => {
    const state = get()
    const connectionId = getMyConnectionId()
    if (!connectionId) return

    if (event.type === 'DEAL_PROPOSED') {
      const incomingDeal = event.payload.deal
      if (incomingDeal.recipientConnectionId !== connectionId) return
      if (state.deals.some((deal) => deal.id === incomingDeal.id)) return
      const parsed = DealProposalSchema.safeParse(incomingDeal)
      if (!parsed.success) {
        state.pushNotification({
          message: 'Входящая сделка содержит некорректные данные.',
          title: 'Ошибка сделки',
          type: 'error',
        })
        return
      }
      set((current) => ({
        deals: [
          ...current.deals.filter((deal) => deal.id !== incomingDeal.id),
          {
            ...incomingDeal,
            status: incomingDeal.expiresAtTurn <= state.turn ? 'expired' : incomingDeal.status,
          },
        ],
      }))
      state.pushNotification({
        message: `Получена сделка от ${incomingDeal.initiatorName}.`,
        title: 'Новое предложение',
        type: 'info',
      })
      return
    }

    const deal = state.deals.find((item) => item.id === event.payload.dealId)
    if (!deal) return

    if (event.type === 'DEAL_REJECTED') {
      if (
        deal.status !== 'pending' ||
        event.payload.initiatorConnectionId !== connectionId ||
        deal.recipientConnectionId !== event.payload.recipientConnectionId
      ) {
        return
      }
      set((current) => ({
        deals: current.deals.map((item) =>
          item.id === deal.id ? { ...item, status: 'rejected' } : item,
        ),
      }))
      return
    }

    if (event.type === 'DEAL_CANCELLED') {
      if (
        (deal.status !== 'pending' && deal.status !== 'accepting' && deal.status !== 'active') ||
        event.payload.initiatorConnectionId !== deal.initiatorConnectionId ||
        event.payload.recipientConnectionId !== deal.recipientConnectionId ||
        event.payload.actorConnectionId === connectionId ||
        !getLocalSide(deal, connectionId)
      ) {
        return
      }
      const side = getLocalSide(deal, connectionId)
      if (!side) return
      if (deal.reservedMoney && state.player) {
        state.performTransaction(
          { money: deal.reservedMoney },
          { title: `Возврат резерва сделки ${deal.id}` },
        )
      }
      if (deal.status === 'active' && state.player) {
        const termination = prepareDealTermination(deal, side, state.player)
        state.updatePlayer({
          businesses: termination.businesses,
          jobs: termination.jobs,
          quarterlySalary: termination.quarterlySalary,
        })
      }
      set((current) => ({
        deals: current.deals.map((item) =>
          item.id === deal.id ? { ...item, reservedMoney: 0, status: 'cancelled' } : item,
        ),
      }))
      return
    }

    if (event.type === 'DEAL_FAILED') {
      if (
        (deal.status !== 'pending' && deal.status !== 'accepting') ||
        event.payload.initiatorConnectionId !== deal.initiatorConnectionId ||
        event.payload.recipientConnectionId !== deal.recipientConnectionId
      ) {
        return
      }
      if (deal.reservedMoney && state.player) {
        state.performTransaction(
          { money: deal.reservedMoney },
          { title: `Возврат резерва сделки ${deal.id}` },
        )
      }
      set((current) => ({
        deals: current.deals.map((item) =>
          item.id === deal.id
            ? {
                ...item,
                failureReason: event.payload.reason,
                reservedMoney: 0,
                status: 'failed',
              }
            : item,
        ),
      }))
      state.pushNotification({
        message: event.payload.reason,
        title: 'Сделка не исполнена',
        type: 'error',
      })
    }
  },

  proposeDeal: (recipientConnectionId, recipientName, terms: DealTerm[], message) => {
    const state = get()
    const connectionId = getMyConnectionId()
    if (!state.player || !connectionId) {
      state.pushNotification({
        message: 'Для сделок с игроками нужно подключиться к онлайн-комнате.',
        title: 'Онлайн недоступен',
        type: 'error',
      })
      return false
    }
    if (!recipientConnectionId || recipientConnectionId === connectionId) {
      state.pushNotification({
        message: 'Выберите другого игрока.',
        title: 'Неверный получатель',
        type: 'error',
      })
      return false
    }

    const deal: PlayerDeal = {
      createdTurn: state.turn,
      expiresAtTurn: state.turn + DEAL_EXPIRY_TURNS,
      id: `deal_${nanoid()}`,
      initiatorConnectionId: connectionId,
      initiatorName: state.player.name,
      initiatorPlayerId: state.player.id,
      message,
      recipientConnectionId,
      recipientName,
      status: 'pending',
      terms,
    }
    const parsed = DealProposalSchema.safeParse(deal)
    if (!parsed.success) {
      state.pushNotification({
        message: parsed.error.issues[0]?.message ?? 'Проверьте параметры сделки.',
        title: 'Некорректная сделка',
        type: 'error',
      })
      return false
    }

    const validation = prepareDealSettlement(deal, 'initiator', state.player)
    if (!validation.success) {
      state.pushNotification({
        message: validation.error,
        title: 'Невозможно предложить сделку',
        type: 'error',
      })
      return false
    }

    set((current) => ({ deals: [...current.deals, deal] }))
    broadcastEvent({
      payload: { deal },
      toPlayerId: recipientConnectionId,
      type: 'DEAL_PROPOSED',
    })
    state.pushNotification({
      message: `Предложение отправлено игроку ${recipientName}.`,
      title: 'Сделка предложена',
      type: 'success',
    })
    return true
  },

  rejectDeal: (dealId) => {
    const state = get()
    const connectionId = getMyConnectionId()
    const deal = state.deals.find((item) => item.id === dealId)
    if (
      !connectionId ||
      deal?.status !== 'pending' ||
      deal.recipientConnectionId !== connectionId
    ) {
      return
    }

    set((current) => ({
      deals: current.deals.map((item) =>
        item.id === dealId ? { ...item, status: 'rejected' } : item,
      ),
    }))
    broadcastEvent({
      payload: {
        dealId,
        initiatorConnectionId: deal.initiatorConnectionId,
        recipientConnectionId: connectionId,
      },
      toPlayerId: deal.initiatorConnectionId,
      type: 'DEAL_REJECTED',
    })
  },
})
