import type { DealTerm, PlayerDeal } from '@/core/types/deal.types'
import type {
  DealAcceptanceRequestedEvent,
  DealCommittedEvent,
  DealEvent,
} from '@/core/types/events.types'

export interface DealSlice {
  acceptDeal: (dealId: string) => void
  cancelDeal: (dealId: string) => void
  deals: PlayerDeal[]
  expireDeals: (currentTurn: number) => void
  getIncomingDeals: () => PlayerDeal[]
  getOutgoingDeals: () => PlayerDeal[]
  onDealAcceptanceRequested: (event: DealAcceptanceRequestedEvent) => void
  onDealCommitted: (event: DealCommittedEvent) => void
  onDealEvent: (event: DealEvent) => void
  proposeDeal: (
    recipientConnectionId: string,
    recipientName: string,
    terms: DealTerm[],
    message?: string,
  ) => boolean
  rejectDeal: (dealId: string) => void
}
