import type { Business, BusinessQuality } from '../../types/business.types'

export interface BusinessQualityImpact {
  efficiency: number
  expenseReduction: number
  reputation: number
  salesBonus: number
}

export function getBusinessQualityImpact(business: Business): BusinessQualityImpact {
  return (business.businessQualities ?? []).reduce<BusinessQualityImpact>(
    (impact, quality) => {
      if (quality.remainingQuarters <= 0) return impact

      impact.efficiency += quality.effects.efficiency ?? 0
      impact.expenseReduction += quality.effects.expenseReduction ?? 0
      impact.reputation += quality.effects.reputation ?? 0
      impact.salesBonus += quality.effects.salesBonus ?? 0
      return impact
    },
    { efficiency: 0, expenseReduction: 0, reputation: 0, salesBonus: 0 },
  )
}

export function advanceBusinessQualities(
  qualities: BusinessQuality[] = [],
  skipIds: ReadonlySet<string> = new Set(),
): {
  expired: BusinessQuality[]
  remaining: BusinessQuality[]
} {
  const expired: BusinessQuality[] = []
  const remaining: BusinessQuality[] = []

  qualities.forEach((quality) => {
    if (skipIds.has(quality.id)) {
      remaining.push(quality)
      return
    }

    if (quality.remainingQuarters <= 1) {
      expired.push(quality)
      return
    }

    remaining.push({ ...quality, remainingQuarters: quality.remainingQuarters - 1 })
  })

  return { expired, remaining }
}
