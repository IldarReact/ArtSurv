import { describe, expect, it } from 'vitest'

import { DealEventSchema, DealProposalSchema } from './deal.schema'

const deal = {
  createdTurn: 1,
  expiresAtTurn: 2,
  id: 'deal-1',
  initiatorConnectionId: 'connection-1',
  initiatorName: 'Player A',
  initiatorPlayerId: 'player-a',
  recipientConnectionId: 'connection-2',
  recipientName: 'Player B',
  status: 'pending',
  terms: [{ amount: 100, fromSide: 'initiator', type: 'money' }],
}

describe('deal schemas', () => {
  it('accepts a standalone player-to-player proposal without business data', () => {
    expect(DealProposalSchema.safeParse(deal).success).toBe(true)
  })

  it('rejects internal reservation state on a new proposal', () => {
    expect(DealProposalSchema.safeParse({ ...deal, reservedMoney: 100 }).success).toBe(false)
  })

  it('rejects malformed network deal events', () => {
    expect(
      DealEventSchema.safeParse({
        payload: {
          dealId: 'deal-1',
          initiatorConnectionId: 'connection-1',
          recipientConnectionId: 'connection-2',
          recipientPlayerId: '',
        },
        type: 'DEAL_COMMITTED',
      }).success,
    ).toBe(false)
  })
})
