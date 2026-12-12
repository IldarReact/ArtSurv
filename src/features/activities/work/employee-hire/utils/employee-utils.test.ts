import { describe, expect, it } from 'vitest'

import type { Skill } from '@/core/types'

import { getPlayerRoleStars } from './employee-utils'

describe('getPlayerRoleStars', () => {
  it('uses the exact skill for the selected role instead of the player’s highest unrelated skill', () => {
    const skills: Skill[] = [
      {
        id: 'management',
        lastPracticedTurn: 0,
        level: 2,
        name: 'Менеджмент',
        progress: 0,
      },
      {
        id: 'sales',
        lastPracticedTurn: 0,
        level: 5,
        name: 'Продажи',
        progress: 0,
      },
    ]

    expect(getPlayerRoleStars(skills, 'manager')).toBe(2)
    expect(getPlayerRoleStars(skills, 'salesperson')).toBe(5)
  })

  it('shows zero stars when the player has not developed the role skill', () => {
    expect(getPlayerRoleStars([], 'manager')).toBe(0)
  })
})
