import { describe, expect, it } from 'vitest'

import type { BusinessQuality } from '../../types/business.types'
import { advanceBusinessQualities, getBusinessQualityImpact } from './business-qualities'

const quality: BusinessQuality = {
  code: 'team_cohesion',
  description: 'The team works well together.',
  effects: { efficiency: 10 },
  id: 'team-cohesion',
  kind: 'buff',
  remainingQuarters: 2,
  title: 'Team cohesion',
}

describe('business qualities', () => {
  it('does not consume a newly generated quality quarter immediately', () => {
    const result = advanceBusinessQualities([quality], new Set([quality.id]))

    expect(result.remaining).toEqual([quality])
    expect(result.expired).toEqual([])
  })

  it('applies quality effects as flat values and expires them at the deadline', () => {
    const business = { businessQualities: [quality] } as Parameters<
      typeof getBusinessQualityImpact
    >[0]

    expect(getBusinessQualityImpact(business).efficiency).toBe(10)
    expect(advanceBusinessQualities([{ ...quality, remainingQuarters: 1 }]).expired).toEqual([
      { ...quality, remainingQuarters: 1 },
    ])
  })
})
