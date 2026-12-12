import { processBusinessTurn } from '../turns/business-turn-processor'
import type { TurnStep } from './step.types'

export const businessStep: TurnStep = (ctx, state) => {
  const res = processBusinessTurn(
    state.player.businesses,
    state.player.personal.skills,
    ctx.turn,
    ctx.year,
    state.globalMarketValue,
    state.country,
  )

  state.player.businesses = res.updatedBusinesses
  state.player.personal.skills = res.updatedSkills

  for (const business of res.updatedBusinesses) {
    if (business.closedAtTurn === ctx.turn) {
      state.lifeEvents.push({
        amount: business.lastQuarterSummary?.unpaidTax ?? 0,
        category: 'work',
        entityName: business.name,
        gainOrLoss: business.lastQuarterSummary?.netProfit ?? 0,
        id: `business_closed_${business.id}_${String(ctx.turn)}`,
        kind: 'business_closed',
        turn: ctx.turn,
        year: ctx.year,
      })
    }

    if (business.state !== 'active') continue

    const profit =
      business.lastQuarterSummary?.netProfit ??
      business.quarterlyIncome - business.quarterlyExpenses - business.quarterlyTax
    state.lifeEvents.push({
      amount: business.quarterlyIncome,
      category: 'work',
      entityName: business.name,
      gainOrLoss: profit,
      id: `business_quarter_${business.id}_${String(ctx.turn)}`,
      kind: 'business_quarter',
      turn: ctx.turn,
      year: ctx.year,
    })
  }

  state.business.totalIncome = res.totalIncome
  state.business.totalExpenses = res.totalExpenses
  state.business.totalTax = res.totalTax

  // Применяем затраты статов от ролей игрока
  const energyCost = res.playerRoleEnergyCost
  const sanityCost = res.playerRoleSanityCost
  if (
    (typeof energyCost === 'number' && Number.isFinite(energyCost) && energyCost !== 0) ||
    (typeof sanityCost === 'number' && Number.isFinite(sanityCost) && sanityCost !== 0)
  ) {
    state.pendingStatEffects.push({
      effects: {
        energy: typeof energyCost === 'number' && Number.isFinite(energyCost) ? -energyCost : 0,
        sanity: typeof sanityCost === 'number' && Number.isFinite(sanityCost) ? -sanityCost : 0,
      },
      kind: 'one_time',
    })
  }

  res.protectedSkills.forEach((s) => state.protectedSkills.add(s))
  state.notifications.push(...res.notifications)
}
