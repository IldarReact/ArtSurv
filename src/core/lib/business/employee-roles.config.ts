import rolesData from '@/shared/data/business/roles.json'

import type { StaffImpactResult, EmployeeRole } from '../../types/business.types'
import type { Skill } from '../../types/skill.types'
import type { StatEffect } from '../../types/stats.types'

/**
 * Тип роли: управленческая или операционная
 * - managerial: можно выполнять несколько одновременно (частично)
 * - operational: только одна роль, полный рабочий день
 */
export type RoleType = 'managerial' | 'operational'

/**
 * Влияние роли на бизнес
 */
export interface BusinessImpact {
  efficiencyBase?: (skill: Skill | null) => number
  efficiencyMultiplier?: (skill: Skill | null) => number
  expenseReduction?: (skill: Skill | null) => number
  legalProtection?: (skill: Skill | null) => number
  reputationBonus?: (skill: Skill | null) => number
  salesBonus?: (skill: Skill | null) => number
  staffProductivityBonus?: (skill: Skill | null) => number
  taxReduction?: (skill: Skill | null) => number
}

/**
 * Конфигурация роли сотрудника
 */
export interface EmployeeRoleConfig {
  // Влияние навыка игрока на бизнес (если он работает в этой роли)
  businessImpact?: BusinessImpact
  description: string
  // Минимальный уровень навыка для занятия роли
  minSkillLevel?: number

  name: string

  // Эффекты на игрока, если он выполняет эту роль
  playerEffects: StatEffect

  // Рост навыка при работе в роли
  skillGrowth: {
    name: string
    progressPerQuarter: number
  } | null

  staffImpact?: (stars: number) => StaffImpactResult
  type: RoleType
}

interface RawRoleData {
  description: string
  impactCoefficients: Record<string, number>
  minSkillLevel?: number
  name: string
  playerEffects: StatEffect
  skillGrowth: {
    name: string
    progressPerQuarter: number
  } | null
  type: RoleType
}

/**
 * Конфигурация всех ролей сотрудников
 */
export const EMPLOYEE_ROLES_CONFIG: Record<string, EmployeeRoleConfig> = {
  // ============================================
  // УПРАВЛЕНЧЕСКИЕ РОЛИ (можно несколько сразу)
  // ============================================

  accountant: {
    ...(rolesData.accountant as unknown as RawRoleData),
    businessImpact: {
      taxReduction: (skill) =>
        skill ? skill.level * rolesData.accountant.impactCoefficients.taxReduction : 0,
    },
    staffImpact: (stars) => ({
      taxReduction: stars * rolesData.accountant.impactCoefficients.staffTaxReduction,
    }),
  },

  ad_manager: {
    ...(rolesData.ad_manager as unknown as RawRoleData),
    businessImpact: {
      reputationBonus: (skill) =>
        skill ? skill.level * rolesData.ad_manager.impactCoefficients.reputationBonus : 0,
      salesBonus: (skill) =>
        skill ? skill.level * rolesData.ad_manager.impactCoefficients.salesBonus : 0,
    },
    staffImpact: (stars) => ({
      reputationBonus: stars * rolesData.ad_manager.impactCoefficients.staffReputationBonus,
      salesBonus: stars * rolesData.ad_manager.impactCoefficients.staffSalesBonus,
    }),
  },

  cleaner: {
    ...(rolesData.cleaner as unknown as RawRoleData),
    businessImpact: {
      reputationBonus: (skill) =>
        skill ? skill.level * rolesData.cleaner.impactCoefficients.reputationBonus : 0,
    },
    staffImpact: (stars) => ({
      reputationBonus: stars * rolesData.cleaner.impactCoefficients.staffReputationBonus,
    }),
  },

  content_creator: {
    ...(rolesData.content_creator as unknown as RawRoleData),
    businessImpact: {
      reputationBonus: (skill) =>
        skill ? skill.level * rolesData.content_creator.impactCoefficients.reputationBonus : 0,
      salesBonus: (skill) =>
        skill ? skill.level * rolesData.content_creator.impactCoefficients.salesBonus : 0,
    },
    staffImpact: (stars) => ({
      reputationBonus: stars * rolesData.content_creator.impactCoefficients.staffReputationBonus,
      salesBonus: stars * rolesData.content_creator.impactCoefficients.staffSalesBonus,
    }),
  },

  cook: {
    ...(rolesData.cook as unknown as RawRoleData),
    businessImpact: {
      efficiencyBase: (skill) =>
        skill ? skill.level * rolesData.cook.impactCoefficients.efficiencyBasePerLevel : 0,
    },
    staffImpact: (stars) => ({
      efficiencyBase: stars * rolesData.cook.impactCoefficients.staffEfficiencyBase,
      reputationBonus: stars * rolesData.cook.impactCoefficients.staffReputationBonus,
      salesBonus: stars * rolesData.cook.impactCoefficients.staffSalesBonus,
    }),
  },

  hr: {
    ...(rolesData.hr as unknown as RawRoleData),
    businessImpact: {
      efficiencyMultiplier: (skill) =>
        skill ? skill.level * rolesData.hr.impactCoefficients.efficiencyMultiplier : 0,
      staffProductivityBonus: (skill) =>
        skill ? skill.level * rolesData.hr.impactCoefficients.staffProductivityBonus : 0,
    },
    staffImpact: (stars) => ({
      efficiencyMultiplier: stars * rolesData.hr.impactCoefficients.staffEfficiencyMultiplier,
      staffProductivityBonus: stars * rolesData.hr.impactCoefficients.staffStaffProductivityBonus,
    }),
  },

  lawyer: {
    ...(rolesData.lawyer as unknown as RawRoleData),
    businessImpact: {
      expenseReduction: (skill) =>
        skill ? skill.level * rolesData.lawyer.impactCoefficients.expenseReduction : 0,
      legalProtection: (skill) =>
        skill ? skill.level * rolesData.lawyer.impactCoefficients.legalProtection : 0,
      taxReduction: (skill) =>
        skill ? skill.level * rolesData.lawyer.impactCoefficients.taxReduction : 0,
    },
    staffImpact: (stars) => ({
      expenseReduction: stars * rolesData.lawyer.impactCoefficients.staffExpenseReduction,
      legalProtection: stars * rolesData.lawyer.impactCoefficients.staffLegalProtection,
      taxReduction: stars * rolesData.lawyer.impactCoefficients.staffTaxReduction,
    }),
  },

  manager: {
    ...(rolesData.manager as unknown as RawRoleData),
    businessImpact: {
      efficiencyMultiplier: (skill) =>
        skill ? skill.level * rolesData.manager.impactCoefficients.efficiencyMultiplier : 0,
    },
    staffImpact: (stars) => ({
      efficiencyMultiplier: stars * rolesData.manager.impactCoefficients.staffEfficiencyMultiplier,
    }),
  },

  marketer: {
    ...(rolesData.marketer as unknown as RawRoleData),
    businessImpact: {
      reputationBonus: (skill) =>
        skill ? skill.level * rolesData.marketer.impactCoefficients.reputationBonus : 0,
      salesBonus: (skill) =>
        skill ? skill.level * rolesData.marketer.impactCoefficients.salesBonus : 0,
    },
    staffImpact: (stars) => ({
      reputationBonus: stars * rolesData.marketer.impactCoefficients.staffReputationBonus,
      salesBonus: stars * rolesData.marketer.impactCoefficients.staffSalesBonus,
    }),
  },

  // ============================================
  // ОПЕРАЦИОННЫЕ РОЛИ (только одна, полный день)
  // ============================================

  salesperson: {
    ...(rolesData.salesperson as unknown as RawRoleData),
    businessImpact: {
      salesBonus: (skill) =>
        skill
          ? skill.level * rolesData.salesperson.impactCoefficients.salesBonusPerLevel
          : rolesData.salesperson.impactCoefficients.salesBonusMin,
    },
    staffImpact: (stars) => ({
      salesBonus: stars * rolesData.salesperson.impactCoefficients.staffSalesBonus,
    }),
  },

  technician: {
    ...(rolesData.technician as unknown as RawRoleData),
    businessImpact: {
      efficiencyMultiplier: (skill) =>
        skill
          ? skill.level * rolesData.technician.impactCoefficients.efficiencyBasePerLevel
          : rolesData.technician.impactCoefficients.efficiencyBaseMin,
    },
    staffImpact: (stars) => ({
      efficiencyMultiplier:
        rolesData.technician.impactCoefficients.staffEfficiencyBase *
        (1 + rolesData.technician.impactCoefficients.staffEfficiencyStarBonus * stars),
    }),
  },

  warehouse: {
    ...(rolesData.warehouse as unknown as RawRoleData),
    businessImpact: {
      expenseReduction: (skill) =>
        skill ? skill.level * rolesData.warehouse.impactCoefficients.expenseReduction : 0,
    },
    staffImpact: (stars) => ({
      expenseReduction: stars * rolesData.warehouse.impactCoefficients.staffExpenseReduction,
    }),
  },

  worker: {
    ...(rolesData.worker as unknown as RawRoleData),
    businessImpact: {
      efficiencyBase: () => rolesData.worker.impactCoefficients.playerEfficiencyBase,
    },
    staffImpact: (stars) => ({
      efficiencyBase:
        rolesData.worker.impactCoefficients.staffEfficiencyBase *
        (1 + rolesData.worker.impactCoefficients.staffEfficiencyStarBonus * stars),
    }),
  },
}

/**
 * Получить конфиг роли
 */
export function getRoleConfig(role: string): EmployeeRoleConfig | undefined {
  return EMPLOYEE_ROLES_CONFIG[role]
}

/**
 * Проверить, является ли роль управленческой
 */
export function isManagerialRole(role: string): boolean {
  const config = getRoleConfig(role)
  return config?.type === 'managerial'
}

/**
 * Проверить, является ли роль операционной
 */
export function isOperationalRole(role: string): boolean {
  const config = getRoleConfig(role)
  return config?.type === 'operational'
}

/**
 * Получить список всех управленческих ролей
 */
export function getManagerialRoles(): EmployeeRole[] {
  return Object.keys(EMPLOYEE_ROLES_CONFIG).filter(isManagerialRole) as EmployeeRole[]
}

/**
 * Получить список всех операционных ролей
 */
export function getOperationalRoles(): EmployeeRole[] {
  return Object.keys(EMPLOYEE_ROLES_CONFIG).filter(isOperationalRole) as EmployeeRole[]
}
