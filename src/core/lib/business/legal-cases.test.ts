import { describe, expect, it, vi } from 'vitest'

import type { Business, BusinessQuality } from '../../types/business.types'
import { resolveBusinessLegalCase } from './legal-cases'

const legalCase: BusinessQuality = {
  code: 'legal_case',
  description: 'Open case',
  effects: { efficiency: -5 },
  id: 'case-1',
  kind: 'debuff',
  penaltyOnExpiry: 100_000,
  remainingQuarters: 2,
  requiredRole: 'lawyer',
  title: 'Legal case',
}

function createBusiness(walletBalance: number, qualities = [legalCase]): Business {
  return {
    autoPurchaseAmount: 0,
    businessQualities: qualities,
    createdAt: 0,
    creationCost: {},
    currentValue: 0,
    description: '',
    efficiency: 50,
    employeeRoles: [],
    employees: [],
    eventsHistory: [],
    foundedTurn: 0,
    hasInsurance: false,
    id: 'business-1',
    initialCost: 0,
    insuranceCost: 0,
    inventory: {
      autoPurchaseAmount: 0,
      currentStock: 0,
      maxStock: 0,
      pricePerUnit: 0,
      purchaseCost: 0,
    },
    isMainBranch: true,
    isServiceBased: true,
    lastQuarterlyUpdate: 0,
    maxEmployees: 5,
    minEmployees: 0,
    monthlyExpenses: 0,
    monthlyIncome: 0,
    name: 'Business',
    partners: [],
    playerRoles: { managerialRoles: [], operationalRole: null },
    price: 0,
    proposals: [],
    quantity: 0,
    quarterlyExpenses: 0,
    quarterlyIncome: 0,
    quarterlyTax: 0,
    reputation: 50,
    state: 'active',
    taxRate: 0,
    type: 'service',
    valuation: 0,
    walletBalance,
  }
}

describe('resolveBusinessLegalCase', () => {
  it('extends the deadline and charges the business account when delaying', () => {
    const result = resolveBusinessLegalCase(createBusiness(10_000), 'case-1', 3, 'delay')

    expect(result.status).toBe('delayed')
    expect(result.qualities[0].remainingQuarters).toBe(3)
    expect(result.walletBalance).toBe(5_000)
    expect(result.energyCost).toBeGreaterThan(0)
  })

  it('uses lawyer stars to determine whether a defense succeeds', () => {
    const random = vi.fn(() => 0.5)

    const expertResult = resolveBusinessLegalCase(createBusiness(0), 'case-1', 5, 'defend', random)
    const noviceResult = resolveBusinessLegalCase(createBusiness(0), 'case-1', 1, 'defend', random)

    expect(expertResult.status).toBe('resolved')
    expect(expertResult.qualities).toHaveLength(0)
    expect(noviceResult.status).toBe('failed')
    expect(noviceResult.qualities).toHaveLength(1)
  })

  it('does not change case or account when the strategy is unaffordable', () => {
    const business = createBusiness(4_999)
    const result = resolveBusinessLegalCase(business, 'case-1', 5, 'delay')

    expect(result.status).toBe('insufficient-funds')
    expect(result.walletBalance).toBe(4_999)
    expect(result.qualities).toEqual(business.businessQualities)
    expect(result.energyCost).toBe(0)
  })
})
