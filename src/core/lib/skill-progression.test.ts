import { describe, expect, it } from 'vitest'

import type { Skill } from '@/core/types'
import { LEVEL_4 } from '@/core/types/skill.types'

import { applySkillProgress } from './skill-progression'

describe('applySkillProgress', () => {
  it('creates a zero-star skill and preserves work progress before the first star', () => {
    const result = applySkillProgress(undefined, 'Кулинария', 15, 3)

    expect(result.levelsGained).toBe(0)
    expect(result.skill).toMatchObject({
      isBeingUsedAtWork: true,
      lastPracticedTurn: 3,
      level: 0,
      name: 'Кулинария',
      progress: 15,
    })
  })

  it('carries excess progress into the next level', () => {
    const skill: Skill = {
      id: 'sales',
      lastPracticedTurn: 1,
      level: 0,
      name: 'Продажи',
      progress: 90,
    }

    const result = applySkillProgress(skill, skill.name, 15, 2)

    expect(result.levelsGained).toBe(1)
    expect(result.skill.level).toBe(1)
    expect(result.skill.progress).toBe(5)
  })

  it('does not accumulate progress after the role-specific cap', () => {
    const skill: Skill = {
      id: 'sales',
      lastPracticedTurn: 1,
      level: LEVEL_4,
      name: 'Продажи',
      progress: 30,
    }

    const result = applySkillProgress(skill, skill.name, 15, 2, LEVEL_4)

    expect(result.levelsGained).toBe(0)
    expect(result.skill.level).toBe(LEVEL_4)
    expect(result.skill.progress).toBe(0)
  })
})
