import { describe, expect, it } from 'vitest'

import type { Business, Player } from '@/core/types'
import type { PlayerDeal } from '@/core/types/deal.types'

import { prepareDealSettlement, prepareDealTermination } from './deal-settlement'

function createBusiness(): Business {
  return {
    employeeRoles: [],
    employees: [],
    eventsHistory: [],
    id: 'business-1',
    maxEmployees: 5,
    minEmployees: 0,
    name: 'Cafe',
    partners: [
      {
        id: 'seller',
        investedAmount: 1000,
        name: 'Seller',
        relation: 100,
        share: 100,
        type: 'player',
      },
    ],
    playerRoles: { managerialRoles: [], operationalRole: null },
    playerShare: 100,
    state: 'active',
  } as unknown as Business
}

function createPlayer(id: string, businesses: Business[] = [], money = 10_000): Player {
  return {
    businesses,
    id,
    jobs: [],
    name: id,
    personal: { skills: [] },
    quarterlySalary: 0,
    stats: { money },
  } as unknown as Player
}

function createDeal(terms: PlayerDeal['terms']): PlayerDeal {
  return {
    createdTurn: 1,
    expiresAtTurn: 2,
    id: 'deal-1',
    initiatorConnectionId: 'connection-1',
    initiatorName: 'Seller',
    initiatorPlayerId: 'seller',
    recipientConnectionId: 'connection-2',
    recipientName: 'Buyer',
    recipientPlayerId: 'buyer',
    status: 'pending',
    terms,
  }
}

describe('prepareDealSettlement', () => {
  it('calculates a one-time money transfer for each participant', () => {
    const deal = createDeal([{ amount: 250, fromSide: 'initiator', type: 'money' }])

    const sellerResult = prepareDealSettlement(deal, 'initiator', createPlayer('seller'))
    const buyerResult = prepareDealSettlement(deal, 'recipient', createPlayer('buyer'))

    expect(sellerResult).toMatchObject({ plan: { moneyDelta: -250 }, success: true })
    expect(buyerResult).toMatchObject({ plan: { moneyDelta: 250 }, success: true })
  })

  it('rejects a cash obligation that exceeds the participant balance', () => {
    const deal = createDeal([{ amount: 250, fromSide: 'recipient', type: 'money' }])

    const result = prepareDealSettlement(deal, 'recipient', createPlayer('buyer', [], 100))

    expect(result).toEqual({
      error: 'Недостаточно денег для исполнения условий сделки.',
      success: false,
    })
  })

  it('calculates the recipient-paid transfer as an outgoing balance change', () => {
    const deal = createDeal([{ amount: 250, fromSide: 'recipient', type: 'money' }])

    const result = prepareDealSettlement(deal, 'recipient', createPlayer('buyer'))

    expect(result).toMatchObject({ plan: { moneyDelta: -250 }, success: true })
  })

  it('transfers an existing business share without creating new equity', () => {
    const business = createBusiness()
    const deal = createDeal([
      {
        businessId: business.id,
        businessName: business.name,
        businessSnapshot: business,
        sellerSide: 'initiator',
        sharePercent: 30,
        type: 'business_share',
      },
    ])

    const sellerResult = prepareDealSettlement(
      deal,
      'initiator',
      createPlayer('seller', [business]),
    )
    const buyerResult = prepareDealSettlement(deal, 'recipient', createPlayer('buyer'))

    expect(sellerResult.success).toBe(true)
    expect(buyerResult.success).toBe(true)
    if (!sellerResult.success || !buyerResult.success) return

    expect(sellerResult.plan.businesses[0].playerShare).toBe(70)
    expect(buyerResult.plan.businesses[0].playerShare).toBe(30)
    expect(
      buyerResult.plan.businesses[0].partners.reduce((total, partner) => total + partner.share, 0),
    ).toBe(100)
  })

  it('settles independent conditions together and rejects a whole deal with an unsupported term', () => {
    const business = createBusiness()
    const deal = createDeal([
      { amount: 250, fromSide: 'initiator', type: 'money' },
      {
        businessId: business.id,
        businessName: business.name,
        businessSnapshot: business,
        sellerSide: 'initiator',
        sharePercent: 30,
        type: 'business_share',
      },
    ])

    const result = prepareDealSettlement(deal, 'recipient', createPlayer('buyer'))

    expect(result).toMatchObject({
      plan: { businesses: [{ playerShare: 30 }], moneyDelta: 250 },
      success: true,
    })

    const unsupportedDeal = createDeal([
      { amount: 250, fromSide: 'initiator', type: 'money' },
      {
        housingId: 'home-1',
        landlordSide: 'initiator',
        rentPerQuarter: 500,
        type: 'housing_rental',
      },
    ])
    expect(
      prepareDealSettlement(unsupportedDeal, 'recipient', createPlayer('buyer')),
    ).toMatchObject({
      success: false,
    })
  })

  it('starts a recurring employment contract on both participant records', () => {
    const business = createBusiness()
    const deal = createDeal([
      {
        businessId: business.id,
        businessName: business.name,
        employerSide: 'initiator',
        role: 'worker',
        salaryPerQuarter: 1200,
        type: 'employment',
      },
    ])

    const employerResult = prepareDealSettlement(
      deal,
      'initiator',
      createPlayer('seller', [business]),
    )
    const employeeResult = prepareDealSettlement(deal, 'recipient', createPlayer('buyer'))

    expect(employerResult.success).toBe(true)
    expect(employeeResult.success).toBe(true)
    if (!employerResult.success || !employeeResult.success) return

    expect(employerResult.plan.businesses[0].employees[0]).toMatchObject({
      id: 'player_buyer',
      salary: 1200,
    })
    expect(employeeResult.plan.jobs[0]).toMatchObject({
      businessId: business.id,
      dealId: deal.id,
      salary: 1200,
    })
    expect(employeeResult.plan.quarterlySalary).toBe(1200)

    const terminated = prepareDealTermination({ ...deal, status: 'active' }, 'recipient', {
      ...createPlayer('buyer'),
      jobs: employeeResult.plan.jobs,
    })
    expect(terminated.jobs).toHaveLength(0)
    expect(terminated.quarterlySalary).toBe(0)
  })

  it('does not execute housing rental before property ownership is implemented', () => {
    const deal = createDeal([
      {
        housingId: 'home-1',
        landlordSide: 'initiator',
        rentPerQuarter: 500,
        type: 'housing_rental',
      },
    ])

    expect(prepareDealSettlement(deal, 'recipient', createPlayer('buyer'))).toMatchObject({
      error: expect.stringContaining('Аренда жилья пока не поддерживается'),
      success: false,
    })
  })
})
