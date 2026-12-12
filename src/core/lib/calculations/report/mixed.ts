import type { QuarterlyReport, IncomeBreakdown } from '@/core/types'

import { sanitizeNumber } from '../financial-helpers'
import { getInflatedPrice } from '../price-helpers'
import { calculatePaidBusinessSalary } from './business-salary'
import { assembleQuarterlyReport } from './report-utils'
import {
  BASE_MONTHLY_LIFESTYLE_COST,
  MONTHS_IN_QUARTER,
  PERCENT_DIVISOR,
  type QuarterlyReportParams,
} from './report.types'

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

export function calculateMixedQuarterlyReport(params: QuarterlyReportParams): QuarterlyReport {
  const {
    assetIncome: rawAssetIncome,
    buffIncomeMod: rawBuffIncomeMod,
    country,
    familyIncome: rawFamilyIncome,
    player,
  } = params

  const familyIncome = sanitizeNumber(rawFamilyIncome)
  const assetIncome = sanitizeNumber(rawAssetIncome)
  const buffIncomeMod = sanitizeNumber(rawBuffIncomeMod)

  const { businessExpenses, businessRevenue, businessSalary, businessTaxes } =
    calculateBusinessData(params)

  let baseSalary = 0
  for (const job of player.jobs) {
    const quarterlySalary = sanitizeNumber(job.salary)
    // Применить инфляцию к зарплате
    baseSalary += getInflatedPrice(quarterlySalary, country, 'salaries')
  }

  // Total personal income from work (external jobs + own business salary)
  const workSalary = (baseSalary + businessSalary) * (1 + buffIncomeMod / PERCENT_DIVISOR)
  const adjustedBusinessRevenue = businessRevenue * (1 + buffIncomeMod / PERCENT_DIVISOR)

  // Taxable income for personal taxes should only include business PROFIT, not gross REVENUE
  const businessProfit = Math.max(0, adjustedBusinessRevenue - businessExpenses - businessTaxes)
  const taxableIncome = workSalary + businessProfit + familyIncome + assetIncome

  // Total income for net profit calculation
  // NOTE: businessRevenue already includes the business expenses and taxes in the flow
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
  const baseLifestyleCost = BASE_MONTHLY_LIFESTYLE_COST * country.costOfLivingModifier
  const baseLiving = getInflatedPrice(baseLifestyleCost, country, 'services') * MONTHS_IN_QUARTER

  return assembleQuarterlyReport(
    params,
    income,
    taxableIncome,
    businessExpenses,
    businessTaxes,
    baseLiving,
  )
}
