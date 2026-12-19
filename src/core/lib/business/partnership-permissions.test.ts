import { describe, expect, it } from 'vitest'

import type { Business } from '@/core/types/business.types'

import { canManageBusinessAction } from './partnership-permissions'

const business = {
  id: 'shared-business',
  partnerId: 'owner-b',
  partners: [
    { id: 'owner-a', investedAmount: 0, name: 'Owner A', relation: 50, share: 50, type: 'player' },
    { id: 'owner-b', investedAmount: 0, name: 'Owner B', relation: 50, share: 50, type: 'player' },
  ],
  playerShare: 50,
} as Business

describe('canManageBusinessAction', () => {
  it('only accepts an approved proposal for the same business from another partner', () => {
    const proposals = [
      {
        businessId: business.id,
        id: 'approved-proposal',
        initiatorId: 'owner-b',
        status: 'approved' as const,
      },
      {
        businessId: business.id,
        id: 'pending-proposal',
        initiatorId: 'owner-b',
        status: 'pending' as const,
      },
      {
        businessId: 'different-business',
        id: 'other-business-proposal',
        initiatorId: 'owner-b',
        status: 'approved' as const,
      },
      {
        businessId: business.id,
        id: 'self-proposal',
        initiatorId: 'owner-a',
        status: 'approved' as const,
      },
    ]

    expect(canManageBusinessAction(business, 'owner-a', proposals, 'approved-proposal')).toBe(true)
    expect(canManageBusinessAction(business, 'owner-a', proposals, 'pending-proposal')).toBe(false)
    expect(canManageBusinessAction(business, 'owner-a', proposals, 'other-business-proposal')).toBe(
      false,
    )
    expect(canManageBusinessAction(business, 'owner-a', proposals, 'self-proposal')).toBe(false)
    expect(canManageBusinessAction(business, 'owner-a', proposals, 'unknown-proposal')).toBe(false)
  })

  it('allows majority owners and blocks minority owners from direct actions', () => {
    const majorityBusiness = {
      ...business,
      partners: [
        {
          id: 'owner-a',
          investedAmount: 0,
          name: 'Owner A',
          relation: 50,
          share: 60,
          type: 'player' as const,
        },
        {
          id: 'owner-b',
          investedAmount: 0,
          name: 'Owner B',
          relation: 50,
          share: 40,
          type: 'player' as const,
        },
      ],
      playerShare: 60,
    }

    expect(canManageBusinessAction(majorityBusiness, 'owner-a')).toBe(true)
    expect(canManageBusinessAction(business, 'owner-b')).toBe(false)
  })

  it('does not let a minority owner use an approved proposal to write', () => {
    const minorityBusiness = {
      ...business,
      partners: [
        {
          id: 'owner-a',
          investedAmount: 0,
          name: 'Owner A',
          relation: 50,
          share: 80,
          type: 'player' as const,
        },
        {
          id: 'owner-b',
          investedAmount: 0,
          name: 'Owner B',
          relation: 50,
          share: 20,
          type: 'player' as const,
        },
      ],
      playerShare: 20,
    }

    expect(
      canManageBusinessAction(
        minorityBusiness,
        'owner-b',
        [
          {
            businessId: business.id,
            id: 'approved-proposal',
            initiatorId: 'owner-a',
            status: 'approved',
          },
        ],
        'approved-proposal',
      ),
    ).toBe(false)
  })

  it('does not treat a legacy partner business as fully owned when share data is absent', () => {
    const legacyBusiness = {
      ...business,
      partnerId: 'owner-b',
      partners: [],
      playerShare: undefined,
    } as Business

    expect(canManageBusinessAction(legacyBusiness, 'owner-a')).toBe(false)
  })
})
