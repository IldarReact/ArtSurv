import { z } from 'zod'

import { BusinessEmployeePublicDataSchema, BusinessSchema } from './business.schema'

const BusinessUpdateChangesSchema = z
  .object({
    arrears: z.number().finite().min(0).optional(),
    autoPurchaseAmount: z.number().finite().min(0).optional(),
    businessQualities: BusinessSchema.shape.businessQualities,
    employees: z.array(BusinessEmployeePublicDataSchema).optional(),
    eventsHistory: BusinessSchema.shape.eventsHistory.optional(),
    inventory: BusinessSchema.shape.inventory.partial().optional(),
    isClosed: z.boolean().optional(),
    openingProgress: BusinessSchema.shape.openingProgress,
    playerEmployment: BusinessSchema.shape.playerEmployment,
    playerRoles: BusinessSchema.shape.playerRoles.optional(),
    playerWorkIntensity: z.enum(['light', 'balanced', 'hard']).optional(),
    price: z.number().finite().min(0).optional(),
    quantity: z.number().finite().min(0).optional(),
    reputation: z.number().finite().min(0).optional(),
    state: z.enum(['opening', 'active', 'frozen', 'closed']).optional(),
    walletBalance: z.number().finite().min(0).optional(),
  })
  .strict()
  .refine((changes) => Object.keys(changes).length > 0)

export const BusinessUpdatedEventSchema = z
  .object({
    fromPlayerId: z.string().min(1),
    payload: z
      .object({
        approvedProposalId: z.string().optional(),
        authoritative: z.boolean().optional(),
        businessId: z.string().min(1),
        changes: BusinessUpdateChangesSchema,
      })
      .strict(),
    timestamp: z.number().optional(),
    toPlayerId: z.string().optional(),
    type: z.literal('BUSINESS_UPDATED'),
  })
  .strict()

export const BusinessUpdateRejectedEventSchema = z
  .object({
    fromPlayerId: z.string().min(1),
    payload: z
      .object({
        businessId: z.string().min(1),
        reason: z.string().min(1),
      })
      .strict(),
    toPlayerId: z.string().min(1),
    type: z.literal('BUSINESS_UPDATE_REJECTED'),
  })
  .strict()
