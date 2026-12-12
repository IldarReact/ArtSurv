import type {
  Business,
  BusinessChangeType,
  BusinessProposal,
  BusinessState,
  BusinessRoleTemplate,
  BusinessType,
  EmployeeAssessment,
  PlayerWorkIntensity,
  EmployeeRole,
} from './business.types'
import type { PlayerDeal } from './deal.types'
import type { GameOffer } from './game-offers.types'
export type GameEventType =
  | 'PARTNERSHIP_ACCEPTED'
  | 'PARTNERSHIP_UPDATED'
  | 'OFFER_SENT'
  | 'OFFER_ACCEPTED'
  | 'OFFER_REJECTED'
  | 'JOB_OFFER_ACCEPTED'
  | 'BUSINESS_SYNC'
  | 'BUSINESS_CHANGE_PROPOSED'
  | 'BUSINESS_CHANGE_APPROVED'
  | 'BUSINESS_CHANGE_REJECTED'
  | 'BUSINESS_UPDATED'
  | 'BUSINESS_UPDATE_REJECTED'
  | 'DEAL_PROPOSED'
  | 'DEAL_ACCEPTANCE_REQUESTED'
  | 'DEAL_COMMITTED'
  | 'DEAL_REJECTED'
  | 'DEAL_CANCELLED'
  | 'DEAL_FAILED'
export interface BaseGameEvent {
  fromPlayerId?: string
  timestamp?: number
  toPlayerId?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any
}

// Partnership Events
export interface PartnershipAcceptedEvent extends BaseGameEvent {
  payload: {
    businessId: string
    partnerId: string
    partnerName: string
    businessName: string
    businessType: BusinessType
    businessDescription: string
    totalCost: number
    partnerShare: number
    partnerInvestment: number
    yourShare: number
    yourInvestment: number
    employeeRoles: BusinessRoleTemplate[]
  }
  type: 'PARTNERSHIP_ACCEPTED'
}

export interface PartnershipUpdatedEvent extends BaseGameEvent {
  payload: {
    businessId: string
    partnerBusinessId: string
  }
  type: 'PARTNERSHIP_UPDATED'
}

// Offer Events
export interface OfferSentEvent extends BaseGameEvent {
  payload: {
    offer: GameOffer
  }
  type: 'OFFER_SENT'
}

export interface OfferRejectedEvent extends BaseGameEvent {
  payload: {
    offerId: string
    rejectedBy: string
  }
  type: 'OFFER_REJECTED'
}

export interface OfferAcceptedEvent extends BaseGameEvent {
  payload: {
    offerId: string
    acceptedBy: string
  }
  type: 'OFFER_ACCEPTED'
}

export interface JobOfferAcceptedEvent extends BaseGameEvent {
  payload: {
    offerId: string
    employeeId: string
    employeeName: string
    businessId: string
    role: EmployeeRole
    salary: number
  }
  type: 'JOB_OFFER_ACCEPTED'
}

// Business Sync Events
export interface BusinessSyncEvent extends BaseGameEvent {
  payload: {
    business: Business
    targetPlayerId: string
  }
  type: 'BUSINESS_SYNC'
}

// Business Change Events
export interface BusinessEmployeePublicData {
  assessment?: EmployeeAssessment
  avatar?: string
  id: string
  name: string
  role: EmployeeRole
  salary: number
}

export interface BusinessUpdateChanges {
  arrears?: number
  autoPurchaseAmount?: number
  businessQualities?: Business['businessQualities']
  employees?: BusinessEmployeePublicData[]
  eventsHistory?: Business['eventsHistory']
  inventory?: Partial<Business['inventory']>
  isClosed?: boolean
  openingProgress?: Business['openingProgress']
  playerEmployment?: Business['playerEmployment']
  playerRoles?: Business['playerRoles']
  playerWorkIntensity?: PlayerWorkIntensity
  price?: number
  quantity?: number
  reputation?: number
  state?: BusinessState
  walletBalance?: number
}

export interface BusinessChangeProposedEvent extends BaseGameEvent {
  payload: {
    businessId: string
    proposalId: string
    changeType: BusinessChangeType
    initiatorId: string
    initiatorName: string
    data: BusinessProposal['data']
  }
  type: 'BUSINESS_CHANGE_PROPOSED'
}

export interface BusinessChangeApprovedEvent extends BaseGameEvent {
  payload: {
    businessId: string
    proposalId: string
    approverId: string
  }
  type: 'BUSINESS_CHANGE_APPROVED'
}

export interface BusinessChangeRejectedEvent extends BaseGameEvent {
  payload: {
    businessId: string
    proposalId: string
    rejecterId: string
  }
  type: 'BUSINESS_CHANGE_REJECTED'
}

export interface BusinessUpdatedEvent extends BaseGameEvent {
  payload: {
    approvedProposalId?: string
    authoritative?: boolean
    businessId: string
    changes: BusinessUpdateChanges
  }
  type: 'BUSINESS_UPDATED'
}

export interface BusinessUpdateRejectedEvent extends BaseGameEvent {
  payload: {
    businessId: string
    reason: string
  }
  type: 'BUSINESS_UPDATE_REJECTED'
}

export interface DealProposedEvent extends BaseGameEvent {
  payload: {
    deal: PlayerDeal
  }
  type: 'DEAL_PROPOSED'
}

export interface DealAcceptanceRequestedEvent extends BaseGameEvent {
  payload: {
    dealId: string
    initiatorConnectionId: string
    recipientConnectionId: string
    recipientPlayerId: string
  }
  type: 'DEAL_ACCEPTANCE_REQUESTED'
}

export interface DealCommittedEvent extends BaseGameEvent {
  payload: {
    dealId: string
    initiatorConnectionId: string
    recipientConnectionId: string
    recipientPlayerId: string
  }
  type: 'DEAL_COMMITTED'
}

export interface DealRejectedEvent extends BaseGameEvent {
  payload: {
    dealId: string
    initiatorConnectionId: string
    recipientConnectionId: string
  }
  type: 'DEAL_REJECTED'
}

export interface DealCancelledEvent extends BaseGameEvent {
  payload: {
    actorConnectionId: string
    dealId: string
    initiatorConnectionId: string
    recipientConnectionId: string
  }
  type: 'DEAL_CANCELLED'
}

export interface DealFailedEvent extends BaseGameEvent {
  payload: {
    dealId: string
    initiatorConnectionId: string
    recipientConnectionId: string
    reason: string
  }
  type: 'DEAL_FAILED'
}

export type DealEvent =
  | DealProposedEvent
  | DealAcceptanceRequestedEvent
  | DealCommittedEvent
  | DealRejectedEvent
  | DealCancelledEvent
  | DealFailedEvent

export type GameEvent =
  | PartnershipAcceptedEvent
  | PartnershipUpdatedEvent
  | OfferSentEvent
  | OfferAcceptedEvent
  | OfferRejectedEvent
  | BusinessSyncEvent
  | BusinessChangeProposedEvent
  | BusinessChangeApprovedEvent
  | BusinessChangeRejectedEvent
  | BusinessUpdatedEvent
  | BusinessUpdateRejectedEvent
  | JobOfferAcceptedEvent
  | DealEvent
