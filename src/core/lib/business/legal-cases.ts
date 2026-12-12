import type { Business, BusinessQuality, BusinessQualityStrategy } from '../../types/business.types'

export interface LegalCaseResolution {
  energyCost: number
  status: 'delayed' | 'failed' | 'insufficient-funds' | 'not-found' | 'resolved'
  walletBalance: number
  qualities: BusinessQuality[]
}

const STRATEGIES: Record<
  BusinessQualityStrategy,
  { energyCost: number; fee: number; successChance: (stars: number) => number }
> = {
  defend: { energyCost: 35, fee: 0, successChance: (stars) => 0.25 + stars * 0.12 },
  delay: { energyCost: 10, fee: 5_000, successChance: () => 1 },
  settle: { energyCost: 25, fee: 25_000, successChance: (stars) => 0.6 + stars * 0.06 },
}

export function resolveBusinessLegalCase(
  business: Business,
  qualityId: string,
  lawyerStars: number,
  strategy: BusinessQualityStrategy,
  random: () => number = Math.random,
): LegalCaseResolution {
  const quality = business.businessQualities?.find(
    (item) => item.id === qualityId && item.code === 'legal_case',
  )
  const qualities = business.businessQualities ?? []
  const walletBalance = Math.max(0, business.walletBalance ?? 0)

  if (!quality) {
    return { energyCost: 0, qualities, status: 'not-found', walletBalance }
  }

  const choice = STRATEGIES[strategy]
  if (walletBalance < choice.fee) {
    return { energyCost: 0, qualities, status: 'insufficient-funds', walletBalance }
  }

  const balanceAfterFee = walletBalance - choice.fee
  if (strategy === 'delay') {
    return {
      energyCost: choice.energyCost,
      qualities: qualities.map((item) =>
        item.id === qualityId ? { ...item, remainingQuarters: item.remainingQuarters + 1 } : item,
      ),
      status: 'delayed',
      walletBalance: balanceAfterFee,
    }
  }

  const resolved = random() < Math.min(0.95, choice.successChance(Math.max(1, lawyerStars)))
  return {
    energyCost: choice.energyCost,
    qualities: resolved ? qualities.filter((item) => item.id !== qualityId) : qualities,
    status: resolved ? 'resolved' : 'failed',
    walletBalance: balanceAfterFee,
  }
}
