import { describe, expect, it } from 'vitest'

import type { Business } from '../../../types/business.types'
import { checkMinimumStaffing } from './staffing-logic'

const createBusiness = (overrides: Partial<Business> = {}) =>
  ({
    employeeRoles: [
      { description: 'Manage the business', priority: 'required', role: 'manager' },
      { description: 'Optional accounting', priority: 'optional', role: 'accountant' },
    ],
    employees: [],
    minEmployees: 0,
    playerRoles: { managerialRoles: [], operationalRole: null },
    ...overrides,
  }) as Business

describe('checkMinimumStaffing', () => {
  it('requires template roles but not optional roles', () => {
    const business = createBusiness()

    expect(checkMinimumStaffing(business)).toMatchObject({
      isValid: false,
      missingRoles: ['manager'],
    })

    const staffed = createBusiness({
      employees: [
        {
          experience: 0,
          humanTraits: [],
          id: 'manager-1',
          name: 'Manager',
          productivity: 100,
          role: 'manager',
          salary: 0,
          skills: { efficiency: 50 },
          stars: 3,
        },
      ],
    })

    expect(checkMinimumStaffing(staffed)).toMatchObject({
      isValid: true,
      missingRoles: [],
    })
  })

  it('does not assign default roles when a business has no required role templates', () => {
    const business = createBusiness({ employeeRoles: [], minEmployees: 0 })

    expect(checkMinimumStaffing(business)).toMatchObject({
      isValid: true,
      missingRoles: [],
    })
  })

  it('requires the configured total staff minimum without inventing managerial roles', () => {
    const business = createBusiness({ employeeRoles: [], minEmployees: 1 })

    expect(checkMinimumStaffing(business)).toMatchObject({
      isValid: false,
      missingRoles: ['worker'],
    })
  })
})
