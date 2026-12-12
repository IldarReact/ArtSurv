import { describe, expect, it } from 'vitest'

import type { Business, EmployeeRole } from '../../types/business.types'
import type { Skill } from '../../types/skill.types'
import { generateBusinessRoleEvents } from './business-role-events'

function createBusiness(role: EmployeeRole | null): Business {
  return {
    businessQualities: [],
    employees: [],
    foundedTurn: 0,
    id: 'business-1',
    playerRoles: { managerialRoles: [], operationalRole: role },
    playerWorkIntensity: 'balanced',
    state: 'active',
    type: 'retail',
  } as unknown as Business
}

function cleanerSkill(level: number): Skill {
  return {
    id: 'cleaning',
    lastPracticedTurn: 0,
    level,
    name: 'Уборка',
    progress: 0,
  } as Skill
}

describe('generateBusinessRoleEvents', () => {
  it('creates role-based events only for filled roles and scales their chance with skill', () => {
    const random = () => 0.11
    const skilledEvents = generateBusinessRoleEvents(
      createBusiness('cleaner'),
      5,
      [cleanerSkill(5)],
      random,
    )
    const inexperiencedEvents = generateBusinessRoleEvents(
      createBusiness('cleaner'),
      5,
      [cleanerSkill(1)],
      random,
    )
    const unfilledEvents = generateBusinessRoleEvents(createBusiness(null), 5, [], random)

    expect(skilledEvents.map((event) => event.quality?.code)).toContain('clean_premises')
    expect(inexperiencedEvents.map((event) => event.quality?.code)).not.toContain('clean_premises')
    expect(unfilledEvents).toEqual([])
  })
})
