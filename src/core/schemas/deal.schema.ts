import { z } from 'zod'

import { EmployeeRoleSchema } from './business.schema'
import { BusinessSchema } from './business.schema'

export const DealSideSchema = z.enum(['initiator', 'recipient'])

export const MoneyDealTermSchema = z
  .object({
    amount: z.number().finite().positive(),
    fromSide: DealSideSchema,
    type: z.literal('money'),
  })
  .strict()

export const BusinessShareDealTermSchema = z
  .object({
    businessId: z.string().min(1),
    businessName: z.string().min(1),
    businessSnapshot: BusinessSchema,
    sellerSide: z.literal('initiator'),
    sharePercent: z.number().finite().positive().max(100),
    type: z.literal('business_share'),
  })
  .strict()

export const EmploymentDealTermSchema = z
  .object({
    businessId: z.string().min(1),
    businessName: z.string().min(1),
    employerSide: z.literal('initiator'),
    role: EmployeeRoleSchema,
    salaryPerQuarter: z.number().finite().min(0),
    type: z.literal('employment'),
  })
  .strict()

export const HousingRentalDealTermSchema = z
  .object({
    housingId: z.string().min(1),
    landlordSide: DealSideSchema,
    rentPerQuarter: z.number().finite().positive(),
    type: z.literal('housing_rental'),
  })
  .strict()

export const DealTermSchema = z.discriminatedUnion('type', [
  MoneyDealTermSchema,
  BusinessShareDealTermSchema,
  EmploymentDealTermSchema,
  HousingRentalDealTermSchema,
])

export const DealStatusSchema = z.enum([
  'pending',
  'accepting',
  'active',
  'completed',
  'rejected',
  'cancelled',
  'expired',
  'failed',
])

export const PlayerDealSchema = z
  .object({
    createdTurn: z.number().int().min(0),
    expiresAtTurn: z.number().int().min(0),
    failureReason: z.string().optional(),
    id: z.string().min(1),
    initiatorConnectionId: z.string().min(1),
    initiatorName: z.string().min(1),
    initiatorPlayerId: z.string().min(1),
    message: z.string().max(500).optional(),
    recipientConnectionId: z.string().min(1),
    recipientName: z.string().min(1),
    recipientPlayerId: z.string().min(1).optional(),
    reservedMoney: z.number().finite().nonnegative().optional(),
    status: DealStatusSchema,
    terms: z.array(DealTermSchema).min(1).max(10),
  })
  .strict()

export const DealProposalSchema = PlayerDealSchema.refine(
  (deal) =>
    deal.status === 'pending' &&
    deal.initiatorConnectionId !== deal.recipientConnectionId &&
    deal.expiresAtTurn > deal.createdTurn &&
    deal.failureReason === undefined &&
    deal.recipientPlayerId === undefined &&
    deal.reservedMoney === undefined,
)

const DealParticipantsSchema = z
  .object({
    dealId: z.string().min(1),
    initiatorConnectionId: z.string().min(1),
    recipientConnectionId: z.string().min(1),
  })
  .strict()

export const DealEventSchema = z.discriminatedUnion('type', [
  z
    .object({
      payload: z.object({ deal: DealProposalSchema }).strict(),
      type: z.literal('DEAL_PROPOSED'),
    })
    .passthrough(),
  z
    .object({
      payload: DealParticipantsSchema.extend({ recipientPlayerId: z.string().min(1) }),
      type: z.literal('DEAL_ACCEPTANCE_REQUESTED'),
    })
    .passthrough(),
  z
    .object({
      payload: DealParticipantsSchema.extend({ recipientPlayerId: z.string().min(1) }),
      type: z.literal('DEAL_COMMITTED'),
    })
    .passthrough(),
  z
    .object({
      payload: DealParticipantsSchema,
      type: z.literal('DEAL_REJECTED'),
    })
    .passthrough(),
  z
    .object({
      payload: DealParticipantsSchema.extend({ actorConnectionId: z.string().min(1) }),
      type: z.literal('DEAL_CANCELLED'),
    })
    .passthrough(),
  z
    .object({
      payload: DealParticipantsSchema.extend({ reason: z.string().min(1) }),
      type: z.literal('DEAL_FAILED'),
    })
    .passthrough(),
])
