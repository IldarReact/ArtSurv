import {
  canReplaceEmployeeAssessment,
  canStudyBusinessEmployees,
  estimateEmployeeDetails,
  getEmployeeStudyEnergyCost,
  toEmployeeAssessment,
} from '@/core/lib/business/employee-study'
import type {
  EmployeeAssessment,
  EmployeeStudyReport,
  StudyPrecision,
} from '@/core/types/business.types'

import type { GameStore } from '../../../../types'
import { updateBusinessInState } from '../utils/business-state-utils'

export function handleStudyEmployee(
  state: GameStore,
  set: (fn: (state: GameStore) => Partial<GameStore>) => void,
  businessId: string,
  employeeId: string,
  precision: StudyPrecision,
): EmployeeAssessment | null {
  const player = state.player
  if (!player) return null

  const business = player.businesses.find((item) => item.id === businessId)
  const employee = business?.employees.find((item) => item.id === employeeId)

  if (!business || !employee) {
    state.pushNotification({
      message: 'Не удалось найти сотрудника этого бизнеса.',
      title: 'Сотрудник не найден',
      type: 'error',
    })
    return null
  }

  if (!canStudyBusinessEmployees(business, player)) {
    state.pushNotification({
      message: 'Изучать работу сотрудников может владелец или руководитель бизнеса.',
      title: 'Нет доступа',
      type: 'error',
    })
    return null
  }

  const managementSkill = player.personal.skills.find((skill) => skill.name === 'Менеджмент')
  const observerSkillLevel = managementSkill?.level ?? 1
  if (!canReplaceEmployeeAssessment(employee.assessment, observerSkillLevel, precision)) {
    state.pushNotification({
      message: 'Уже сохранена оценка от управляющего с таким же или более высоким уровнем навыка.',
      title: 'Оценка не улучшится',
      type: 'info',
    })
    return employee.assessment ?? null
  }

  const energyCost = getEmployeeStudyEnergyCost(precision, observerSkillLevel)
  if (player.stats.energy < energyCost) {
    state.pushNotification({
      message: `Для изучения нужно ${String(energyCost)} энергии.`,
      title: 'Недостаточно энергии',
      type: 'error',
    })
    return null
  }

  if (
    !state.performTransaction(
      { energy: -energyCost },
      { title: `Изучение работы сотрудника: ${employee.name}` },
    )
  ) {
    return null
  }

  const report: EmployeeStudyReport = estimateEmployeeDetails(
    employee,
    observerSkillLevel,
    precision,
  )
  const assessment = toEmployeeAssessment(report)

  updateBusinessInState(set, businessId, (currentBusiness) => ({
    ...currentBusiness,
    employees: currentBusiness.employees.map((currentEmployee) =>
      currentEmployee.id === employeeId ? { ...currentEmployee, assessment } : currentEmployee,
    ),
  }))

  state.pushNotification({
    message: `Вы изучили работу ${employee.name}. Точность оценки: ${report.confidence}.`,
    title: 'Изучение завершено',
    type: 'success',
  })

  return assessment
}
