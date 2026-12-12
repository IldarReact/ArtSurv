import { describe, expect, it } from 'vitest'

import { canReplaceEmployeeAssessment, estimateEmployeeDetails } from './employee-study'

describe('estimateEmployeeDetails', () => {
  it('returns an approximate assessment without changing the candidate data', () => {
    const candidate = {
      skills: { efficiency: 80 },
      stars: 4 as const,
    }

    const assessment = estimateEmployeeDetails(candidate, 1, 'low', () => 0)

    expect(assessment.estimatedEfficiency).toBeLessThan(candidate.skills.efficiency)
    expect(assessment.estimatedStars).toBeLessThan(candidate.stars)
    expect(candidate).toEqual({ skills: { efficiency: 80 }, stars: 4 })
  })

  it('replaces an older rating with one from a more skilled manager even when the rating is lower', () => {
    const previousAssessment = {
      confidence: 'medium' as const,
      estimatedEfficiency: 75,
      estimatedStars: 3 as const,
      observerSkillLevel: 2 as const,
      precision: 'medium' as const,
    }

    expect(canReplaceEmployeeAssessment(previousAssessment, 3, 'low')).toBe(true)
  })

  it('keeps the better manager assessment and only upgrades precision at the same skill level', () => {
    const previousAssessment = {
      confidence: 'medium' as const,
      estimatedEfficiency: 75,
      estimatedStars: 3 as const,
      observerSkillLevel: 3 as const,
      precision: 'medium' as const,
    }

    expect(canReplaceEmployeeAssessment(previousAssessment, 2, 'high')).toBe(false)
    expect(canReplaceEmployeeAssessment(previousAssessment, 3, 'medium')).toBe(false)
    expect(canReplaceEmployeeAssessment(previousAssessment, 3, 'high')).toBe(true)
  })
})
