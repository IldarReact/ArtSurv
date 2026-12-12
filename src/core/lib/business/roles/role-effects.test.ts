import { describe, expect, it } from 'vitest'

import type { Business, PlayerWorkIntensity } from '../../../types/business.types'
import type { Skill } from '../../../types/skill.types'
import {
  calculatePlayerRoleEffects,
  getPlayerRoleSkillGrowth,
  getSingleRoleImpact,
} from './role-effects'

const managerSkill: Skill = {
  id: 'management',
  lastPracticedTurn: 0,
  level: 5,
  name: 'Менеджмент',
  progress: 0,
}

const createBusiness = (intensity: PlayerWorkIntensity): Business =>
  ({
    playerRoles: { managerialRoles: ['manager'], operationalRole: null },
    playerWorkIntensity: intensity,
  }) as Business

describe('player business role effects', () => {
  it('scales player output with work intensity while preserving skill level', () => {
    const lightImpact = getSingleRoleImpact('manager', [managerSkill], 'light')
    const hardImpact = getSingleRoleImpact('manager', [managerSkill], 'hard')

    expect(lightImpact.efficiencyMultiplier).toBe(37.5)
    expect(hardImpact.efficiencyMultiplier).toBe(62.5)
  })

  it('trades energy cost for output and skill growth', () => {
    expect(calculatePlayerRoleEffects(createBusiness('light')).energy).toBe(-5)
    expect(calculatePlayerRoleEffects(createBusiness('hard')).energy).toBe(-15)
    expect(getPlayerRoleSkillGrowth(createBusiness('light'))[0]?.progress).toBe(15)
    expect(getPlayerRoleSkillGrowth(createBusiness('hard'))[0]?.progress).toBe(25)
  })
})
