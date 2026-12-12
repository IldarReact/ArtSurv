import type {
  Business,
  EmployeeRole,
  PlayerBusinessImpact,
  PlayerWorkIntensity,
} from '../../../types/business.types'
import type { Skill } from '../../../types/skill.types'
import type { StatEffect } from '../../../types/stats.types'
import { getRoleConfig, isManagerialRole, isOperationalRole } from '../employee-roles.config'
import { getPlayerActiveRoles } from './role-utils'

/**
 * Информация о росте навыка
 */
export interface SkillGrowthInfo {
  progress: number
  skillName: string
}

export interface PlayerWorkIntensityModifiers {
  energyMultiplier: number
  productivityMultiplier: number
}

const WORK_INTENSITY_MODIFIERS: Record<PlayerWorkIntensity, PlayerWorkIntensityModifiers> = {
  balanced: { energyMultiplier: 1, productivityMultiplier: 1 },
  hard: { energyMultiplier: 1.5, productivityMultiplier: 1.25 },
  light: { energyMultiplier: 0.5, productivityMultiplier: 0.75 },
}

export function getPlayerWorkIntensityModifiers(
  intensity: PlayerWorkIntensity = 'balanced',
): PlayerWorkIntensityModifiers {
  return WORK_INTENSITY_MODIFIERS[intensity]
}

/**
 * Рассчитать эффекты всех ролей игрока на его статы
 */
export function calculatePlayerRoleEffects(business: Business): StatEffect {
  const activeRoles = getPlayerActiveRoles(business)
  const { energyMultiplier } = getPlayerWorkIntensityModifiers(business.playerWorkIntensity)

  const managerialEffect: StatEffect = {
    energy: 0,
    sanity: 0,
  }
  const operationalEffect: StatEffect = {
    energy: 0,
    sanity: 0,
  }

  activeRoles.forEach((role) => {
    const config = getRoleConfig(role)
    if (!config) return
    const effects = config.playerEffects

    if (isManagerialRole(role)) {
      managerialEffect.energy = (managerialEffect.energy ?? 0) + (effects.energy ?? 0)
      managerialEffect.sanity = (managerialEffect.sanity ?? 0) + (effects.sanity ?? 0)
      managerialEffect.happiness = (managerialEffect.happiness ?? 0) + (effects.happiness ?? 0)
      managerialEffect.health = (managerialEffect.health ?? 0) + (effects.health ?? 0)
      managerialEffect.intelligence =
        (managerialEffect.intelligence ?? 0) + (effects.intelligence ?? 0)
    } else if (isOperationalRole(role)) {
      operationalEffect.energy = (operationalEffect.energy ?? 0) + (effects.energy ?? 0)
      operationalEffect.sanity = (operationalEffect.sanity ?? 0) + (effects.sanity ?? 0)
      operationalEffect.happiness = (operationalEffect.happiness ?? 0) + (effects.happiness ?? 0)
      operationalEffect.health = (operationalEffect.health ?? 0) + (effects.health ?? 0)
      operationalEffect.intelligence =
        (operationalEffect.intelligence ?? 0) + (effects.intelligence ?? 0)
    }
  })

  const totalEffect: StatEffect = {
    energy: (managerialEffect.energy ?? 0) + (operationalEffect.energy ?? 0),
    happiness: (managerialEffect.happiness ?? 0) + (operationalEffect.happiness ?? 0),
    health: (managerialEffect.health ?? 0) + (operationalEffect.health ?? 0),
    intelligence: (managerialEffect.intelligence ?? 0) + (operationalEffect.intelligence ?? 0),
    sanity: (managerialEffect.sanity ?? 0) + (operationalEffect.sanity ?? 0),
  }

  return {
    energy: (totalEffect.energy ?? 0) * energyMultiplier,
    happiness: (totalEffect.happiness ?? 0) * energyMultiplier,
    health: (totalEffect.health ?? 0) * energyMultiplier,
    intelligence: (totalEffect.intelligence ?? 0) * energyMultiplier,
    sanity: (totalEffect.sanity ?? 0) * energyMultiplier,
  }
}

/**
 * Рассчитать рост навыков игрока в зависимости от его ролей в бизнесе
 */
export function getPlayerRoleSkillGrowth(business: Business): SkillGrowthInfo[] {
  const activeRoles = getPlayerActiveRoles(business)
  const { productivityMultiplier } = getPlayerWorkIntensityModifiers(business.playerWorkIntensity)
  const skillGrowth: SkillGrowthInfo[] = []

  activeRoles.forEach((role) => {
    const config = getRoleConfig(role)
    if (config?.skillGrowth) {
      skillGrowth.push({
        progress: config.skillGrowth.progressPerQuarter * productivityMultiplier,
        skillName: config.skillGrowth.name,
      })
    }
  })

  return skillGrowth
}

/**
 * Рассчитать влияние навыков игрока на бизнес
 */
export function getPlayerRoleBusinessImpact(
  business: Business,
  playerSkills: Skill[],
): PlayerBusinessImpact {
  if (business.sharedPartnerRoles) {
    const combinedImpact: PlayerBusinessImpact = {
      efficiencyBase: 0,
      efficiencyMultiplier: 0,
      expenseReduction: 0,
      legalProtection: 0,
      reputationBonus: 0,
      salesBonus: 0,
      staffProductivityBonus: 0,
      taxReduction: 0,
    }

    business.sharedPartnerRoles.forEach((partner) => {
      const partnerSkills: Skill[] = Object.entries(partner.skillLevels).flatMap(([name, level]) =>
        level === undefined
          ? []
          : [
              {
                id: name,
                lastPracticedTurn: 0,
                level,
                name,
                progress: 0,
              },
            ],
      )

      partner.roles.forEach((role) => {
        const roleImpact = getSingleRoleImpact(role, partnerSkills, partner.playerWorkIntensity)
        combinedImpact.efficiencyBase += roleImpact.efficiencyBase
        combinedImpact.efficiencyMultiplier += roleImpact.efficiencyMultiplier
        combinedImpact.expenseReduction += roleImpact.expenseReduction
        combinedImpact.legalProtection += roleImpact.legalProtection
        combinedImpact.reputationBonus += roleImpact.reputationBonus
        combinedImpact.salesBonus += roleImpact.salesBonus
        combinedImpact.staffProductivityBonus += roleImpact.staffProductivityBonus
        combinedImpact.taxReduction += roleImpact.taxReduction
      })
    })

    return combinedImpact
  }

  const activeRoles = getPlayerActiveRoles(business)
  const { productivityMultiplier } = getPlayerWorkIntensityModifiers(business.playerWorkIntensity)

  const impact: PlayerBusinessImpact = {
    efficiencyBase: 0,
    efficiencyMultiplier: 0,
    expenseReduction: 0,
    legalProtection: 0,
    reputationBonus: 0,
    salesBonus: 0,
    staffProductivityBonus: 0,
    taxReduction: 0,
  }

  activeRoles.forEach((role) => {
    const config = getRoleConfig(role)
    if (!config?.businessImpact) return

    // Найти соответствующий навык игрока
    const skillName = config.skillGrowth?.name
    const playerSkill = skillName ? (playerSkills.find((s) => s.name === skillName) ?? null) : null

    const roleImpact = config.businessImpact

    if (roleImpact.efficiencyBase) {
      impact.efficiencyBase += roleImpact.efficiencyBase(playerSkill) * productivityMultiplier
    }

    if (roleImpact.efficiencyMultiplier) {
      impact.efficiencyMultiplier +=
        roleImpact.efficiencyMultiplier(playerSkill) * productivityMultiplier
    }

    if (roleImpact.expenseReduction) {
      impact.expenseReduction += roleImpact.expenseReduction(playerSkill) * productivityMultiplier
    }

    if (roleImpact.salesBonus) {
      impact.salesBonus += roleImpact.salesBonus(playerSkill) * productivityMultiplier
    }

    if (roleImpact.reputationBonus) {
      impact.reputationBonus += roleImpact.reputationBonus(playerSkill) * productivityMultiplier
    }
    if (roleImpact.taxReduction) {
      impact.taxReduction += roleImpact.taxReduction(playerSkill) * productivityMultiplier
    }
    if (roleImpact.legalProtection) {
      impact.legalProtection += roleImpact.legalProtection(playerSkill) * productivityMultiplier
    }
    if (roleImpact.staffProductivityBonus) {
      impact.staffProductivityBonus +=
        roleImpact.staffProductivityBonus(playerSkill) * productivityMultiplier
    }
  })

  return impact
}

/**
 * Рассчитать влияние конкретной роли игрока на бизнес
 */
export function getSingleRoleImpact(
  role: EmployeeRole,
  playerSkills: Skill[],
  intensity: PlayerWorkIntensity = 'balanced',
): PlayerBusinessImpact {
  const impact: PlayerBusinessImpact = {
    efficiencyBase: 0,
    efficiencyMultiplier: 0,
    expenseReduction: 0,
    legalProtection: 0,
    reputationBonus: 0,
    salesBonus: 0,
    staffProductivityBonus: 0,
    taxReduction: 0,
  }

  const config = getRoleConfig(role)
  if (!config?.businessImpact) return impact

  const { productivityMultiplier } = getPlayerWorkIntensityModifiers(intensity)
  const skillName = config.skillGrowth?.name
  const playerSkill = skillName ? (playerSkills.find((s) => s.name === skillName) ?? null) : null

  const roleImpact = config.businessImpact

  if (roleImpact.efficiencyBase) {
    impact.efficiencyBase = roleImpact.efficiencyBase(playerSkill) * productivityMultiplier
  }
  if (roleImpact.efficiencyMultiplier) {
    impact.efficiencyMultiplier =
      roleImpact.efficiencyMultiplier(playerSkill) * productivityMultiplier
  }
  if (roleImpact.expenseReduction) {
    impact.expenseReduction = roleImpact.expenseReduction(playerSkill) * productivityMultiplier
  }
  if (roleImpact.salesBonus) {
    impact.salesBonus = roleImpact.salesBonus(playerSkill) * productivityMultiplier
  }
  if (roleImpact.reputationBonus) {
    impact.reputationBonus = roleImpact.reputationBonus(playerSkill) * productivityMultiplier
  }
  if (roleImpact.taxReduction) {
    impact.taxReduction = roleImpact.taxReduction(playerSkill) * productivityMultiplier
  }
  if (roleImpact.legalProtection) {
    impact.legalProtection = roleImpact.legalProtection(playerSkill) * productivityMultiplier
  }
  if (roleImpact.staffProductivityBonus) {
    impact.staffProductivityBonus =
      roleImpact.staffProductivityBonus(playerSkill) * productivityMultiplier
  }

  return impact
}
