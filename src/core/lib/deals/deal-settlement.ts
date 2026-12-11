import type { Business, Job, Player } from '@/core/types'
import type { DealSide, DealTerm, PlayerDeal } from '@/core/types/deal.types'

import {
  prepareBusinessDealTerm,
  prepareBusinessDealTermination,
} from './terms/business-deal-terms'

export interface DealSettlementPlan {
  businesses: Business[]
  jobs: Job[]
  moneyDelta: number
  quarterlySalary: number
}

export type DealSettlementResult =
  | { error: string; success: false }
  | { plan: DealSettlementPlan; success: true }

export function prepareDealSettlement(
  deal: PlayerDeal,
  side: DealSide,
  player: Player,
): DealSettlementResult {
  if (deal.status !== 'pending' && deal.status !== 'accepting') {
    return { error: 'Сделка больше не ожидает исполнения.', success: false }
  }

  if (!deal.terms.length) {
    return { error: 'В сделке нет условий.', success: false }
  }

  const businesses = player.businesses.map((business) => ({ ...business }))
  const jobs = [...player.jobs]
  let moneyDelta = 0

  for (const term of deal.terms) {
    if (term.type === 'money') {
      moneyDelta += term.fromSide === side ? -term.amount : term.amount
      continue
    }

    const error = prepareDealTerm(term, deal, side, player, businesses, jobs)
    if (error) return { error, success: false }
  }

  if (!Number.isFinite(moneyDelta) || player.stats.money + moneyDelta < 0) {
    return { error: 'Недостаточно денег для исполнения условий сделки.', success: false }
  }

  return {
    plan: {
      businesses,
      jobs,
      moneyDelta,
      quarterlySalary: jobs.reduce((total, job) => total + job.salary, 0),
    },
    success: true,
  }
}

function prepareDealTerm(
  term: DealTerm,
  deal: PlayerDeal,
  side: DealSide,
  player: Player,
  businesses: Business[],
  jobs: Job[],
): string | null {
  if (term.type === 'housing_rental') {
    return 'Аренда жилья пока не поддерживается: владение отдельными объектами ещё не реализовано.'
  }

  return prepareBusinessDealTerm(term, deal, side, player, businesses, jobs)
}

export function prepareDealTermination(
  deal: PlayerDeal,
  side: DealSide,
  player: Player,
): Pick<DealSettlementPlan, 'businesses' | 'jobs' | 'quarterlySalary'> {
  const businesses = player.businesses.map((business) => ({ ...business }))
  const jobs = [...player.jobs]

  prepareBusinessDealTermination(deal, side, player, businesses, jobs)

  return {
    businesses,
    jobs,
    quarterlySalary: jobs.reduce((total, job) => total + job.salary, 0),
  }
}
