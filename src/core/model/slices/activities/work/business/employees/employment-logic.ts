import { isManagerialRole, isOperationalRole } from '@/core/lib/business/employee-roles.config'
import { canManageBusinessAction } from '@/core/lib/business/partnership-permissions'
import { broadcastBusinessEmployeesUpdate } from '@/core/lib/multiplayer/broadcast-utils'
import type { Employee, EmployeeRole } from '@/core/types'

import type { GameStore } from '../../../../types'
import { updateBusinessInState } from '../utils/business-state-utils'

const INITIAL_EXPERIENCE = 0
const DEFAULT_PRODUCTIVITY = 100

export function handleJoinBusinessAsEmployee(
  state: GameStore,
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
  businessId: string,
  role: EmployeeRole,
  salary: number,
  productivity = DEFAULT_PRODUCTIVITY,
) {
  const player = state.player
  if (!player) return

  const business = player.businesses.find((b) => b.id === businessId)
  if (!business || business.playerEmployment) return

  const isManagerial = isManagerialRole(role)
  const isOperational = isOperationalRole(role)
  if (!isManagerial && !isOperational) return
  updateBusinessInState(set, businessId, (b) => {
    const nextPlayerRoles = { ...b.playerRoles }
    if (isManagerial) {
      const setRoles = new Set(nextPlayerRoles.managerialRoles)
      setRoles.add(role)
      nextPlayerRoles.managerialRoles = Array.from(setRoles)
    } else if (isOperational) {
      nextPlayerRoles.operationalRole = role
    }

    const updatedBusiness = {
      ...b,
      playerEmployment: {
        effortPercent: 100,
        experience: INITIAL_EXPERIENCE,
        productivity,
        role,
        salary,
        startedTurn: state.turn,
      },
      playerRoles: nextPlayerRoles,
      playerWorkIntensity: b.playerWorkIntensity ?? 'balanced',
    }

    return updatedBusiness
  })
}

export function handleLeaveBusinessJob(
  state: GameStore,
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
  businessId: string,
) {
  const player = state.player
  if (!player) return

  const business = player.businesses.find((b) => b.id === businessId)
  if (!business?.playerEmployment) return

  updateBusinessInState(set, businessId, (b) => {
    const nextPlayerRoles = { ...b.playerRoles }
    const roleToLeave = b.playerEmployment?.role

    if (roleToLeave) {
      const isManagerial = isManagerialRole(roleToLeave)
      if (isManagerial) {
        nextPlayerRoles.managerialRoles = nextPlayerRoles.managerialRoles.filter(
          (r) => r !== roleToLeave,
        )
      } else {
        nextPlayerRoles.operationalRole = null
      }
    }

    const updatedBusiness = {
      ...b,
      playerEmployment: undefined,
      playerRoles: nextPlayerRoles,
    }

    return updatedBusiness
  })
}

export function handleSetPlayerEmploymentSalary(
  state: GameStore,
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
  businessId: string,
  salary: number,
  approvedProposalId?: string,
) {
  const player = state.player
  if (!player) return
  const business = player.businesses.find((item) => item.id === businessId)
  if (!business) return
  if (!canManageBusinessAction(business, player.id, state.businessProposals, approvedProposalId)) {
    state.pushNotification({
      message:
        'Изменение зарплаты в общем бизнесе требует доли больше 50% или одобренного предложения.',
      title: 'Недостаточно прав',
      type: 'error',
    })
    return
  }

  const clamped = Math.max(0, Math.round(salary))

  updateBusinessInState(set, businessId, (b) => {
    if (!b.playerEmployment) return b

    const updatedBusiness = {
      ...b,
      playerEmployment: {
        ...b.playerEmployment,
        salary: clamped,
      },
    }

    return updatedBusiness
  })
}

export function handleUpdateEmployeeInBusiness(
  state: GameStore,
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
  businessId: string,
  employeeId: string,
  updates: Partial<Employee>,
  approvedProposalId?: string,
) {
  const player = state.player
  if (!player) return
  const business = player.businesses.find((item) => item.id === businessId)
  if (!business) return
  if (!canManageBusinessAction(business, player.id, state.businessProposals, approvedProposalId)) {
    state.pushNotification({
      message:
        'Изменение сотрудников общего бизнеса требует доли больше 50% или одобренного предложения.',
      title: 'Недостаточно прав',
      type: 'error',
    })
    return
  }

  updateBusinessInState(set, businessId, (b) => {
    const existingIndex = b.employees.findIndex((e) => e.id === employeeId)
    if (existingIndex === -1) return b

    const updatedEmployees = [...b.employees]
    updatedEmployees[existingIndex] = {
      ...updatedEmployees[existingIndex],
      ...updates,
    }

    const updatedBusiness = {
      ...b,
      employees: updatedEmployees,
    }

    if (!approvedProposalId) {
      setTimeout(() => {
        broadcastBusinessEmployeesUpdate(updatedBusiness, player)
      }, 0)
    }

    return updatedBusiness
  })
}
