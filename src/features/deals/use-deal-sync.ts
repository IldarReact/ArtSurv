import { useEffect } from 'react'

import { subscribeToEvents } from '@/core/lib/multiplayer'
import { useGameStore } from '@/core/model/store'
import { DealEventSchema } from '@/core/schemas/deal.schema'

export function useDealSync() {
  const onDealAcceptanceRequested = useGameStore((state) => state.onDealAcceptanceRequested)
  const onDealCommitted = useGameStore((state) => state.onDealCommitted)
  const onDealEvent = useGameStore((state) => state.onDealEvent)
  const pushNotification = useGameStore((state) => state.pushNotification)

  useEffect(() => {
    return subscribeToEvents((event) => {
      if (event.type.startsWith('DEAL_') && !DealEventSchema.safeParse(event).success) {
        pushNotification({
          message: 'Входящее событие сделки содержит некорректные данные.',
          title: 'Ошибка сделки',
          type: 'error',
        })
        return
      }

      switch (event.type) {
        case 'DEAL_ACCEPTANCE_REQUESTED':
          onDealAcceptanceRequested(event)
          break
        case 'DEAL_COMMITTED':
          onDealCommitted(event)
          break
        case 'DEAL_PROPOSED':
        case 'DEAL_REJECTED':
        case 'DEAL_CANCELLED':
        case 'DEAL_FAILED':
          onDealEvent(event)
          break
        case 'PARTNERSHIP_ACCEPTED':
        case 'PARTNERSHIP_UPDATED':
        case 'OFFER_SENT':
        case 'OFFER_ACCEPTED':
        case 'OFFER_REJECTED':
        case 'JOB_OFFER_ACCEPTED':
        case 'BUSINESS_SYNC':
        case 'BUSINESS_CHANGE_PROPOSED':
        case 'BUSINESS_CHANGE_APPROVED':
        case 'BUSINESS_CHANGE_REJECTED':
        case 'BUSINESS_UPDATED':
        case 'BUSINESS_UPDATE_REJECTED':
        case 'PLAYER_TURN_SUBMITTED':
        case 'PLAYER_TURN_CANCELLED':
        case 'ROOM_TURN_COMMITTED':
          break
      }
    })
  }, [onDealAcceptanceRequested, onDealCommitted, onDealEvent, pushNotification])
}
