import { describe, expect, it } from 'vitest'

import { settleBusinessCash } from './cash-settlement'

describe('settleBusinessCash', () => {
  it('pays quarter expenses in priority order without a negative balance', () => {
    const result = settleBusinessCash({
      arrears: 0,
      eventMoney: 0,
      fixedCosts: 100,
      inventory: 200,
      openingBalance: 100,
      payroll: 100,
      salesIncome: 400,
      taxDue: 150,
      voluntaryCosts: 100,
    })

    expect(result.paid).toEqual({
      fixedCosts: 100,
      inventory: 200,
      payroll: 50,
      taxes: 150,
      voluntaryCosts: 0,
    })
    expect(result.closingBalance).toBe(0)
    expect(result.closedForTaxDefault).toBe(false)
  })

  it('closes the business and skips lower-priority payments when taxes cannot be paid', () => {
    const result = settleBusinessCash({
      arrears: 20,
      eventMoney: 0,
      fixedCosts: 100,
      inventory: 200,
      openingBalance: 20,
      payroll: 100,
      salesIncome: 50,
      taxDue: 100,
      voluntaryCosts: 100,
    })

    expect(result.paid).toEqual({
      fixedCosts: 0,
      inventory: 0,
      payroll: 0,
      taxes: 70,
      voluntaryCosts: 0,
    })
    expect(result.unpaidTax).toBe(30)
    expect(result.closingBalance).toBe(0)
    expect(result.closedForTaxDefault).toBe(true)
    expect(result.arrearsAdded).toBe(500)
    expect(result.arrearsAfter).toBe(520)
  })

  it('treats a negative event as a lowest-priority expense', () => {
    const result = settleBusinessCash({
      arrears: 0,
      eventMoney: -75,
      fixedCosts: 0,
      inventory: 0,
      openingBalance: 50,
      payroll: 0,
      salesIncome: 0,
      taxDue: 0,
      voluntaryCosts: 0,
    })

    expect(result.paid.voluntaryCosts).toBe(50)
    expect(result.closingBalance).toBe(0)
  })

  it('pays old arrears after taxes and before current operating costs', () => {
    const result = settleBusinessCash({
      arrears: 200,
      eventMoney: 0,
      fixedCosts: 100,
      inventory: 100,
      openingBalance: 500,
      payroll: 100,
      salesIncome: 0,
      taxDue: 100,
      voluntaryCosts: 50,
    })

    expect(result.arrearsPaid).toBe(200)
    expect(result.paid).toEqual({
      fixedCosts: 100,
      inventory: 100,
      payroll: 0,
      taxes: 100,
      voluntaryCosts: 0,
    })
    expect(result.arrearsAdded).toBe(150)
    expect(result.arrearsAfter).toBe(150)
    expect(result.closingBalance).toBe(0)
  })
})
