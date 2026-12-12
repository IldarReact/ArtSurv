import { sanitizeNumber } from '../../calculations/financial-helpers'

export interface BusinessCashSettlementInput {
  arrears: number
  eventMoney: number
  fixedCosts: number
  inventory: number
  openingBalance: number
  payroll: number
  taxDue: number
  voluntaryCosts: number
  salesIncome: number
}

export interface BusinessCashSettlement {
  arrearsAfter: number
  arrearsAdded: number
  arrearsPaid: number
  closingBalance: number
  closedForTaxDefault: boolean
  income: number
  paid: {
    fixedCosts: number
    inventory: number
    payroll: number
    taxes: number
    voluntaryCosts: number
  }
  unpaidTax: number
}

function pay(balance: number, due: number) {
  const paid = Math.min(balance, Math.max(0, sanitizeNumber(due)))
  return {
    balance: Math.max(0, balance - paid),
    paid,
  }
}

export function settleBusinessCash(input: BusinessCashSettlementInput): BusinessCashSettlement {
  const openingBalance = Math.max(0, sanitizeNumber(input.openingBalance))
  const arrears = Math.max(0, sanitizeNumber(input.arrears))
  const eventMoney = sanitizeNumber(input.eventMoney)
  const income = Math.max(0, sanitizeNumber(input.salesIncome)) + Math.max(0, eventMoney)
  let balance = openingBalance + income
  const currentCosts = {
    fixedCosts: Math.max(0, sanitizeNumber(input.fixedCosts)),
    inventory: Math.max(0, sanitizeNumber(input.inventory)),
    payroll: Math.max(0, sanitizeNumber(input.payroll)),
    voluntaryCosts: Math.max(0, sanitizeNumber(input.voluntaryCosts)) + Math.max(0, -eventMoney),
  }

  const taxes = pay(balance, input.taxDue)
  balance = taxes.balance
  const unpaidTax = Math.max(0, sanitizeNumber(input.taxDue) - taxes.paid)
  let arrearsPaid = 0

  if (unpaidTax > 0) {
    const arrearsAdded = Object.values(currentCosts).reduce((total, cost) => total + cost, 0)
    return {
      arrearsAdded,
      arrearsAfter: arrears + arrearsAdded,
      arrearsPaid,
      closedForTaxDefault: true,
      closingBalance: balance,
      income,
      paid: {
        fixedCosts: 0,
        inventory: 0,
        payroll: 0,
        taxes: taxes.paid,
        voluntaryCosts: 0,
      },
      unpaidTax,
    }
  }

  const arrearsPayment = pay(balance, arrears)
  balance = arrearsPayment.balance
  arrearsPaid = arrearsPayment.paid

  const fixedCosts = pay(balance, currentCosts.fixedCosts)
  balance = fixedCosts.balance

  const inventory = pay(balance, currentCosts.inventory)
  balance = inventory.balance

  const payroll = pay(balance, currentCosts.payroll)
  balance = payroll.balance

  const voluntaryCosts = pay(balance, currentCosts.voluntaryCosts)
  const arrearsAdded =
    currentCosts.fixedCosts -
    fixedCosts.paid +
    (currentCosts.inventory - inventory.paid) +
    (currentCosts.payroll - payroll.paid) +
    (currentCosts.voluntaryCosts - voluntaryCosts.paid)

  return {
    arrearsAdded,
    arrearsAfter: Math.max(0, arrears - arrearsPaid + arrearsAdded),
    arrearsPaid,
    closedForTaxDefault: false,
    closingBalance: voluntaryCosts.balance,
    income,
    paid: {
      fixedCosts: fixedCosts.paid,
      inventory: inventory.paid,
      payroll: payroll.paid,
      taxes: taxes.paid,
      voluntaryCosts: voluntaryCosts.paid,
    },
    unpaidTax: 0,
  }
}
