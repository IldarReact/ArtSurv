import {
  updateAutoAssignedRoles,
  calculatePlayerRoleEffects,
  getPlayerWorkIntensityModifiers,
  getPlayerRoleSkillGrowth,
  generateBusinessEvents,
  updateBusinessMetrics,
  calculateBusinessFinancials,
  advanceBusinessQualities,
} from '@/core/lib/business'
import { settleBusinessCash } from '@/core/lib/business/financials/cash-settlement'
import { processProgress } from '@/core/lib/progress/progress-processor'
import { formatGameDate } from '@/core/lib/quarter'
import { applySkillProgress } from '@/core/lib/skill-progression'
import type { Skill, SkillLevel, Notification } from '@/core/types'
import type { Business } from '@/core/types/business.types'
import type { CountryEconomy } from '@/core/types/economy.types'

/**
 * Результат обработки бизнесов за квартал
 */
export interface BusinessTurnResult {
  notifications: Notification[]
  playerRoleEnergyCost: number
  playerRoleSanityCost: number
  protectedSkills: Set<string>
  totalExpenses: number
  totalIncome: number
  totalTax: number
  updatedBusinesses: Business[]
  updatedSkills: Skill[]
}

/**
 * Обрабатывает бизнес в стадии открытия
 */
function handleOpeningBusiness(
  biz: Business,
  currentTurn: number,
  currentYear: number,
  notifications: Notification[],
): Business {
  const updatedBiz = { ...biz }
  if (updatedBiz.state !== 'opening' || !updatedBiz.openingProgress) {
    return updatedBiz
  }
  // Синхронизируем поля для процессора
  const progressable = {
    ...updatedBiz.openingProgress,
    id: updatedBiz.openingProgress.id,
    remainingDuration: updatedBiz.openingProgress.remainingDuration,
    title: updatedBiz.openingProgress.title,
    totalDuration: updatedBiz.openingProgress.totalDuration,
  }

  const res = processProgress([progressable])

  const newProgress = res.active[0] ?? res.completed[0]

  updatedBiz.openingProgress = {
    ...updatedBiz.openingProgress,
    ...newProgress,
    remainingDuration: newProgress.remainingDuration,
  }

  if (res.completed.length > 0) {
    updatedBiz.state = 'active'
    notifications.push({
      date: formatGameDate(currentYear, currentTurn),
      id: `biz_open_${updatedBiz.id}_${String(currentTurn)}`,
      isRead: false,
      message: `Ваш бизнес "${updatedBiz.name}" начал работу!`,
      title: 'Бизнес открыт! 🎉',
      type: 'success',
    })
  }
  return updatedBiz
}

const MAX_SKILL_LEVEL = 5
const EXPERIENCE_MONTHS_PER_QUARTER = 3
const MAX_PURCHASE_BUDGET_RECALCULATIONS = 6

type SettledFinancials = ReturnType<typeof calculateBusinessFinancials> & {
  arrearsAdded: number
  arrearsAfter: number
  arrearsPaid: number
  accruedTax: number
  cashBalanceAfter: number
  cashBalanceBefore: number
  closedForTaxDefault: boolean
  playerSalaryPaid: number
  unpaidTax: number
}

function calculateAffordableFinancials(
  business: Business,
  playerSkills: Skill[],
  globalMarketValue: number,
  economy: CountryEconomy | undefined,
  eventMoney: number,
): ReturnType<typeof calculateBusinessFinancials> {
  let purchaseBudget = Number.POSITIVE_INFINITY
  let financials = calculateBusinessFinancials(
    business,
    false,
    playerSkills,
    globalMarketValue,
    economy,
  )

  for (let attempt = 0; attempt < MAX_PURCHASE_BUDGET_RECALCULATIONS; attempt++) {
    const breakdown = financials.debug?.expensesBreakdown
    if (!breakdown || !financials.debug) return financials

    const fixedCosts = breakdown.rent + breakdown.equipment + breakdown.other
    const affordableAmount = Math.max(
      0,
      (business.walletBalance ?? 0) +
        financials.income +
        Math.max(0, eventMoney) -
        (business.taxPayable ?? 0) -
        (business.arrears ?? 0) -
        fixedCosts,
    )

    if (financials.debug.purchaseCost <= affordableAmount) return financials

    purchaseBudget = affordableAmount
    financials = calculateBusinessFinancials(
      business,
      false,
      playerSkills,
      globalMarketValue,
      economy,
      purchaseBudget,
    )
  }

  return financials
}

function settleFinancials(
  business: Business,
  financials: ReturnType<typeof calculateBusinessFinancials>,
  eventMoney: number,
): SettledFinancials {
  const expenses = financials.debug?.expensesBreakdown
  const openingBalance = Math.max(0, business.walletBalance ?? 0)
  const fixedCosts = expenses
    ? expenses.rent + expenses.equipment + expenses.other
    : financials.expenses
  const payrollDue = expenses?.employees ?? 0
  const settlement = settleBusinessCash({
    arrears: business.arrears ?? 0,
    eventMoney,
    fixedCosts,
    inventory: expenses?.inventory ?? 0,
    openingBalance,
    payroll: payrollDue,
    salesIncome: financials.income,
    taxDue: business.taxPayable ?? 0,
    voluntaryCosts: expenses?.marketing ?? 0,
  })

  const fixedCostRatio = fixedCosts > 0 ? settlement.paid.fixedCosts / fixedCosts : 0
  const payrollRatio = payrollDue > 0 ? settlement.paid.payroll / payrollDue : 0
  const actualExpenses =
    settlement.paid.fixedCosts +
    settlement.paid.inventory +
    settlement.paid.payroll +
    settlement.paid.voluntaryCosts
  const paidBreakdown = expenses
    ? {
        employees: settlement.paid.payroll,
        equipment: expenses.equipment * fixedCostRatio,
        inventory: settlement.paid.inventory,
        marketing: Math.min(expenses.marketing, settlement.paid.voluntaryCosts),
        other: expenses.other * fixedCostRatio,
        rent: expenses.rent * fixedCostRatio,
      }
    : undefined
  const playerSalaryDue = business.sharedPartnerRoles
    ? business.sharedPartnerRoles.reduce((total, partner) => total + partner.salary, 0)
    : (business.playerEmployment?.salary ?? 0)

  return {
    ...financials,
    accruedTax: financials.taxAmount,
    arrearsAdded: settlement.arrearsAdded,
    arrearsAfter: settlement.arrearsAfter,
    arrearsPaid: settlement.arrearsPaid,
    cashBalanceAfter: settlement.closingBalance,
    cashBalanceBefore: openingBalance,
    cashFlow: settlement.closingBalance - openingBalance,
    closedForTaxDefault: settlement.closedForTaxDefault,
    debug: financials.debug
      ? {
          ...financials.debug,
          expensesBreakdown: paidBreakdown ?? financials.debug.expensesBreakdown,
          taxAmount: settlement.paid.taxes,
        }
      : undefined,
    expenses: actualExpenses,
    income: settlement.income,
    netProfit: settlement.income - actualExpenses - financials.taxAmount,
    playerSalaryPaid: Math.round(playerSalaryDue * Math.min(1, payrollRatio)),
    profit: settlement.closingBalance - openingBalance,
    taxAmount: settlement.paid.taxes,
    unpaidTax: settlement.unpaidTax,
  }
}

/**
 * Обрабатывает роли игрока и рост навыков
 */
function handlePlayerRolesAndSkills(
  biz: Business,
  updatedSkills: Skill[],
  currentTurn: number,
  currentYear: number,
  notifications: Notification[],
  protectedSkills: Set<string>,
): { biz: Business; energyCost: number; sanityCost: number } {
  const updatedBiz = updateAutoAssignedRoles(biz)

  // Рассчитать эффекты ролей игрока на его статы
  const roleEffects = calculatePlayerRoleEffects(updatedBiz)
  const energyCost = Math.abs(roleEffects.energy ?? 0)
  const sanityCost = Math.abs(roleEffects.sanity ?? 0)

  // Получить информацию о росте навыков
  const skillGrowthInfo = getPlayerRoleSkillGrowth(updatedBiz)

  // Применить рост навыков к игроку
  skillGrowthInfo.forEach(({ progress, skillName }) => {
    const skillIdx = updatedSkills.findIndex((s) => s.name === skillName)
    const progression = applySkillProgress(
      skillIdx === -1 ? undefined : updatedSkills[skillIdx],
      skillName,
      progress,
      currentTurn,
      MAX_SKILL_LEVEL as SkillLevel,
    )
    if (skillIdx === -1) {
      updatedSkills.push(progression.skill)
    } else {
      updatedSkills[skillIdx] = progression.skill
    }

    for (let levelIndex = 0; levelIndex < progression.levelsGained; levelIndex++) {
      const level = progression.skill.level - progression.levelsGained + levelIndex + 1
      notifications.push({
        date: formatGameDate(currentYear, currentTurn),
        id: `biz_skill_${updatedBiz.id}_${skillName}_${String(currentTurn)}_${String(level)}`,
        isRead: false,
        message: `Благодаря работе в бизнесе "${updatedBiz.name}" ваш навык ${skillName} повысился до уровня ${String(
          level,
        )}!`,
        title: 'Профессиональный рост',
        type: 'success',
      })
    }

    // Защитить навык от деградации
    protectedSkills.add(skillName)
  })

  return { biz: updatedBiz, energyCost, sanityCost }
}

/**
 * Обновляет опыт сотрудников и игрока
 */
function updateExperience(biz: Business): Business {
  const updatedBiz = { ...biz }
  // Update employee experience (+3 months per quarter, scaled by effort)
  updatedBiz.employees = updatedBiz.employees.map((emp) => {
    const effortFactor = (emp.effortPercent ?? 100) / 100
    return {
      ...emp,
      experience: emp.experience + EXPERIENCE_MONTHS_PER_QUARTER * effortFactor,
    }
  })

  // Update player experience if employed
  if (updatedBiz.playerEmployment) {
    const experienceMultiplier = getPlayerWorkIntensityModifiers(
      updatedBiz.playerWorkIntensity,
    ).productivityMultiplier
    updatedBiz.playerEmployment = {
      ...updatedBiz.playerEmployment,
      experience:
        updatedBiz.playerEmployment.experience +
        EXPERIENCE_MONTHS_PER_QUARTER * experienceMultiplier,
    }
  }
  return updatedBiz
}

/**
 * Формирует сводку за последний квартал
 */
function createQuarterSummary(biz: Business, updatedBiz: Business, financials: SettledFinancials) {
  if (!financials.debug) return updatedBiz.lastQuarterSummary

  return {
    accruedTaxes: financials.accruedTax,
    arrearsAdded: financials.arrearsAdded,
    arrearsAfter: financials.arrearsAfter,
    arrearsPaid: financials.arrearsPaid,
    cashBalanceAfter: financials.cashBalanceAfter,
    cashBalanceBefore: financials.cashBalanceBefore,
    closedForTaxDefault: financials.closedForTaxDefault,
    efficiencyChange: updatedBiz.efficiency - biz.efficiency,
    expenses:
      typeof financials.expenses === 'number' && !Number.isNaN(financials.expenses)
        ? financials.expenses
        : 0,
    expensesBreakdown: financials.debug.expensesBreakdown,
    netProfit:
      typeof financials.netProfit === 'number' && !Number.isNaN(financials.netProfit)
        ? financials.netProfit
        : 0,
    playerSalaryPaid: financials.playerSalaryPaid,
    priceUsed:
      typeof financials.debug.priceUsed === 'number' && !Number.isNaN(financials.debug.priceUsed)
        ? financials.debug.priceUsed
        : 0,
    profitDistribution: updatedBiz.partners.map((p) => ({
      amount: Math.round(
        (typeof financials.netProfit === 'number' && !Number.isNaN(financials.netProfit)
          ? financials.netProfit
          : 0) *
          (Math.max(0, Math.min(100, p.share)) / 100),
      ),
      partnerId: p.id,
      share: p.share,
    })),
    reputationChange: updatedBiz.reputation - biz.reputation,
    salesIncome:
      typeof financials.income === 'number' && !Number.isNaN(financials.income)
        ? financials.income
        : 0,
    sold:
      typeof financials.debug.salesVolume === 'number' &&
      !Number.isNaN(financials.debug.salesVolume)
        ? financials.debug.salesVolume
        : 0,
    taxes:
      typeof financials.debug.taxAmount === 'number' && !Number.isNaN(financials.debug.taxAmount)
        ? financials.debug.taxAmount
        : 0,
    unpaidTax: financials.unpaidTax,
  }
}

/**
 * Обработать все бизнесы игрока за квартал
 */
export function processBusinessTurn(
  businesses: Business[],
  playerSkills: Skill[],
  currentTurn: number,
  currentYear: number,
  globalMarketValue = 1.0, // ✅ НОВОЕ: глобальное состояние рынка
  economy?: CountryEconomy, // ✅ НОВОЕ: экономика для инфляции
): BusinessTurnResult {
  const updatedBusinesses: Business[] = []
  const updatedSkills = [...playerSkills]
  let totalIncome = 0
  let totalExpenses = 0
  let totalTax = 0
  let playerRoleEnergyCost = 0
  let playerRoleSanityCost = 0
  const notifications: Notification[] = []
  const protectedSkills = new Set<string>()

  businesses.forEach((biz) => {
    if (biz.state === 'closed') {
      updatedBusinesses.push({ ...biz })
      return
    }

    // 1. Opening Phase
    if (biz.state === 'opening') {
      updatedBusinesses.push(handleOpeningBusiness(biz, currentTurn, currentYear, notifications))
      return
    }

    // 2. Frozen State
    if (biz.state === 'frozen') {
      totalExpenses += biz.quarterlyExpenses
      updatedBusinesses.push({ ...biz })
      return
    }

    // 3. Active State
    const {
      biz: updatedBizAfterRoles,
      energyCost,
      sanityCost,
    } = handlePlayerRolesAndSkills(
      biz,
      updatedSkills,
      currentTurn,
      currentYear,
      notifications,
      protectedSkills,
    )
    playerRoleEnergyCost += energyCost
    playerRoleSanityCost += sanityCost

    let updatedBiz = updatedBizAfterRoles

    // 4. Events
    const events = generateBusinessEvents(updatedBiz, currentTurn, playerSkills)
    if (events.length > 0) {
      updatedBiz.eventsHistory = [...updatedBiz.eventsHistory, ...events]
      const newQualities = events.flatMap((event) => (event.quality ? [event.quality] : []))
      updatedBiz.businessQualities = [...(updatedBiz.businessQualities ?? []), ...newQualities]
      events.forEach((evt) => {
        notifications.push({
          date: formatGameDate(currentYear, currentTurn),
          id: evt.id,
          isRead: false,
          message: `${updatedBiz.name}: ${evt.description}`,
          title: `Бизнес: ${evt.title}`,
          type: evt.type === 'positive' ? 'success' : 'info',
        })
      })
    }

    const expiringQualities = (updatedBiz.businessQualities ?? []).filter(
      (quality) => quality.remainingQuarters <= 1,
    )
    const expiryPenalty = expiringQualities.reduce(
      (total, quality) => total + (quality.penaltyOnExpiry ?? 0),
      0,
    )
    expiringQualities.forEach((quality) => {
      if (quality.penaltyOnExpiry) {
        const id = `quality_expiry_${quality.id}`
        updatedBiz.eventsHistory.push({
          description: `Истёк срок решения «${quality.title}». Бизнесу начислен штраф.`,
          effects: { money: -quality.penaltyOnExpiry },
          id,
          title: 'Штраф за нерешённое дело',
          turn: currentTurn,
          type: 'negative',
        })
        notifications.push({
          date: formatGameDate(currentYear, currentTurn),
          id,
          isRead: false,
          message: `Бизнес "${updatedBiz.name}" не решил дело в срок и получил штраф.`,
          title: 'Истёк срок юридического дела',
          type: 'error',
        })
      }
    })

    // 5. Update Metrics
    updatedBiz = updateBusinessMetrics(updatedBiz, playerSkills)

    // 6. Financials
    const eventMoney =
      events.reduce((sum, event) => sum + (event.effects.money ?? 0), 0) - expiryPenalty
    let financials = calculateAffordableFinancials(
      updatedBiz,
      playerSkills,
      globalMarketValue,
      economy,
      eventMoney,
    )

    // 7. Update Goals
    if (updatedBiz.businessGoals) {
      updatedBiz.businessGoals = updatedBiz.businessGoals.map((goal) => {
        if (goal.isCompleted) return goal

        let current = goal.current
        let isCompleted = false

        if (goal.type === 'price') {
          current = updatedBiz.price
          isCompleted = current >= goal.target
        } else if (goal.type === 'quantity') {
          current = updatedBiz.quantity
          isCompleted = current >= goal.target
        } else {
          current = financials.income
          isCompleted = current >= goal.target
        }

        if (isCompleted) {
          notifications.push({
            date: formatGameDate(currentYear, currentTurn),
            id: `goal_comp_${updatedBiz.id}_${goal.id}_${String(currentTurn)}`,
            isRead: false,
            message: `Бизнес-цель "${goal.title}" в компании ${updatedBiz.name} достигнута!`,
            title: 'Цель достигнута! 🎯',
            type: 'success',
          })
        }

        return { ...goal, current, isCompleted }
      })
    }

    const settledFinancials = settleFinancials(updatedBiz, financials, eventMoney)
    financials = settledFinancials

    if (settledFinancials.closedForTaxDefault) {
      updatedBiz = {
        ...updatedBiz,
        closedAtTurn: currentTurn,
        closureReason: 'tax-default',
        state: 'closed',
      }
      notifications.push({
        date: formatGameDate(currentYear, currentTurn),
        id: `biz_tax_default_${updatedBiz.id}_${String(currentTurn)}`,
        isRead: false,
        message: `Бизнес "${updatedBiz.name}" закрыт: ему не хватило средств для полной уплаты налогов.`,
        title: 'Бизнес закрыт из-за неуплаты налогов',
        type: 'error',
      })
    }

    updatedBiz.walletBalance = settledFinancials.cashBalanceAfter
    updatedBiz.arrears = settledFinancials.arrearsAfter
    updatedBiz.taxPayable = settledFinancials.closedForTaxDefault ? 0 : settledFinancials.accruedTax
    updatedBiz.quarterlyIncome = settledFinancials.income
    updatedBiz.quarterlyExpenses = settledFinancials.expenses
    updatedBiz.quarterlyTax = settledFinancials.taxAmount
    updatedBiz.lastQuarterSummary = createQuarterSummary(biz, updatedBiz, settledFinancials)
    const newQualityIds = new Set(
      events.flatMap((event) => (event.quality ? [event.quality.id] : [])),
    )
    updatedBiz.businessQualities = advanceBusinessQualities(
      updatedBiz.businessQualities,
      newQualityIds,
    ).remaining

    const playerSharePct = typeof updatedBiz.playerShare === 'number' ? updatedBiz.playerShare : 100
    const shareFactor = Math.max(0, Math.min(100, playerSharePct)) / 100
    totalIncome += Math.round(settledFinancials.income * shareFactor)
    totalExpenses += Math.round(settledFinancials.expenses * shareFactor)
    totalTax += Math.round(settledFinancials.taxAmount * shareFactor)

    // 7. Experience
    updatedBiz = updateExperience(updatedBiz)

    // Final Update
    updatedBusinesses.push({
      ...updatedBiz,
      inventory: financials.newInventory,
      lastQuarterSummary: updatedBiz.lastQuarterSummary,
      lastRoleEnergyCost: energyCost,
      lastRoleSanityCost: sanityCost,
      quarterlyExpenses: financials.expenses,
      quarterlyIncome: financials.income,
      quarterlyTax: financials.taxAmount,
    })
  })

  return {
    notifications,
    playerRoleEnergyCost,
    playerRoleSanityCost,
    protectedSkills,
    totalExpenses,
    totalIncome,
    totalTax,
    updatedBusinesses,
    updatedSkills,
  }
}
