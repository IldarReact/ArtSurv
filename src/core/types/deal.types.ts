import type { Business, EmployeeRole } from './business.types'

export type DealSide = 'initiator' | 'recipient'

export type DealStatus =
  | 'pending'
  | 'accepting'
  | 'active'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  | 'expired'
  | 'failed'

export interface MoneyDealTerm {
  amount: number
  fromSide: DealSide
  type: 'money'
}

export interface BusinessShareDealTerm {
  businessId: string
  businessName: string
  businessSnapshot: Business
  sellerSide: 'initiator'
  sharePercent: number
  type: 'business_share'
}

export interface EmploymentDealTerm {
  businessId: string
  businessName: string
  employerSide: 'initiator'
  role: EmployeeRole
  salaryPerQuarter: number
  type: 'employment'
}

export interface HousingRentalDealTerm {
  housingId: string
  landlordSide: DealSide
  rentPerQuarter: number
  type: 'housing_rental'
}

export type DealTerm =
  | MoneyDealTerm
  | BusinessShareDealTerm
  | EmploymentDealTerm
  | HousingRentalDealTerm

export interface PlayerDeal {
  createdTurn: number
  expiresAtTurn: number
  failureReason?: string
  id: string
  initiatorConnectionId: string
  initiatorName: string
  initiatorPlayerId: string
  message?: string
  recipientConnectionId: string
  recipientName: string
  recipientPlayerId?: string
  reservedMoney?: number
  status: DealStatus
  terms: DealTerm[]
}
