import { getInflatedPrice } from '@/core/lib/calculations/price-helpers'
import type { QuarterlyReport, IncomeBreakdown } from '@/core/types'

import { sanitizeNumber } from '../financial-helpers'
import { calculatePaidBusinessSalary } from './business-salary'
import { assembleQuarterlyReport } from './report-utils'
import type { QuarterlyReportParams } from './report.types'
import { PERCENT_DIVISOR, BASE_MONTHLY_LIFESTYLE_COST, MONTHS_IN_QUARTER } from './report.types'

/**
 * Calculates business financial data for the quarterly report.
 */
function calculateBusinessData(params: QuarterlyReportParams) {
  const override = params.businessFinancialsOverride
  return {
    businessExpenses: override ? override.expenses : 0,
    businessRevenue: override ? override.income : 0,
    businessSalary: calculatePaidBusinessSalary(params.player),
    businessTaxes: override ? override.taxes : 0,
  }
}

export function calculateBusinessOwnerQuarterlyReport(
  params: QuarterlyReportParams,
): QuarterlyReport {
  const {
    assetIncome: rawAssetIncome,
    buffIncomeMod: rawBuffIncomeMod,
    country,
    familyIncome: rawFamilyIncome,
  } = params

  const familyIncome = sanitizeNumber(rawFamilyIncome)
  const assetIncome = sanitizeNumber(rawAssetIncome)
  const buffIncomeMod = sanitizeNumber(rawBuffIncomeMod)

  const { businessExpenses, businessRevenue, businessSalary, businessTaxes } =
    calculateBusinessData(params)

  const adjustedBusinessRevenue = businessRevenue * (1 + buffIncomeMod / PERCENT_DIVISOR)
  const workSalary = businessSalary * (1 + buffIncomeMod / PERCENT_DIVISOR)

  // Taxable income for personal taxes should only include business PROFIT, not gross REVENUE
  const businessProfit = Math.max(0, adjustedBusinessRevenue - businessExpenses - businessTaxes)
  const taxableIncome = workSalary + businessProfit + familyIncome + assetIncome

  const totalIncome = workSalary + adjustedBusinessRevenue + familyIncome + assetIncome

  const income: IncomeBreakdown = {
    assetIncome,
    businessRevenue: adjustedBusinessRevenue,
    capitalGains: 0,
    familyIncome,
    salary: workSalary,
    total: totalIncome,
  }

  // Базовые расходы на жизнь с инфляцией (категория services)
  const baseLifestyleCost =
    BASE_MONTHLY_LIFESTYLE_COST * MONTHS_IN_QUARTER * country.costOfLivingModifier
  const baseLiving = getInflatedPrice(baseLifestyleCost, country, 'services')

  return assembleQuarterlyReport(
    params,
    income,
    taxableIncome,
    businessExpenses,
    businessTaxes,
    baseLiving,
  )
}
