import type { Business, EmployeeRole } from '../../../types/business.types'
import type { Skill } from '../../../types/skill.types'
import { getRoleConfig } from '../employee-roles.config'
import { isRoleFilled, getTotalEmployeesCount } from './role-utils'

/**
 * Проверить, может ли игрок взять указанную роль
 * (для операционных ролей можно проверять наличие навыков)
 */
export function canPlayerTakeRole(role: EmployeeRole, playerSkills: Skill[]): boolean {
  const config = getRoleConfig(role)
  if (!config) return false

  // Если нет требований к уровню, может взять любой
  if (config.minSkillLevel === undefined || config.minSkillLevel === 0) {
    return true
  }

  // Найти соответствующий навык
  const skillName = config.skillGrowth?.name
  if (!skillName) return true // Если нет привязанного навыка (странно, но допустимо)

  const playerSkill = playerSkills.find((s) => s.name === skillName)
  const currentLevel = playerSkill?.level ?? 0

  return currentLevel >= config.minSkillLevel
}

/**
 * Проверить, выполнены ли минимальные требования к персоналу
 */
export function checkMinimumStaffing(business: Business): {
  isValid: boolean
  missingRoles: EmployeeRole[]
  totalEmployees: number
  requiredEmployees: number
  workerCount: number
  requiredWorkers: number
} {
  const specificRequiredRoles = business.employeeRoles
    .filter((r) => r.priority === 'required')
    .map((r) => r.role)
  const allRequiredRoles = Array.from(new Set(specificRequiredRoles))

  const minEmployees = business.minEmployees

  // Проверить обязательные роли
  const missingRoles: EmployeeRole[] = []

  allRequiredRoles.forEach((role) => {
    if (!isRoleFilled(business, role)) {
      missingRoles.push(role)
    }
  })

  // Подсчитать общее количество "сотрудников"
  const totalEmployees = getTotalEmployeesCount(business)

  const workerCount =
    business.employees.filter((e) => e.role === 'worker').length +
    (business.sharedPartnerRoles
      ? business.sharedPartnerRoles.filter((partner) => partner.roles.includes('worker')).length
      : business.playerRoles.operationalRole === 'worker'
        ? 1
        : 0)
  const isBelowMinimumStaffing = totalEmployees < minEmployees
  if (isBelowMinimumStaffing && !missingRoles.includes('worker')) {
    missingRoles.push('worker')
  }

  const isValid = missingRoles.length === 0 && !isBelowMinimumStaffing

  return {
    isValid,
    missingRoles,
    requiredEmployees: minEmployees,
    requiredWorkers: 0,
    totalEmployees,
    workerCount,
  }
}

/**
 * Получить список ролей, которые игрок должен выполнять автоматически
 * (если нет сотрудников на этих ролях)
 */
export function getAutoAssignedManagerialRoles(): EmployeeRole[] {
  // Теперь роли не назначаются автоматически. Игрок должен выбрать слот вручную.
  return []
}

/**
 * Обновить роли игрока автоматически
 * (УДАЛЕНО: теперь игрок должен назначать себя сам)
 */
export function updateAutoAssignedRoles(business: Business): Business {
  // Теперь роли не назначаются автоматически. Игрок должен выбрать слот вручную.
  return business
}
