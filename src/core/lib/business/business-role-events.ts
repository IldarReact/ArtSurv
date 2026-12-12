import type {
  Business,
  BusinessEvent,
  BusinessQuality,
  EmployeeRole,
} from '../../types/business.types'
import type { Skill } from '../../types/skill.types'
import { getRoleConfig } from './employee-roles.config'
import { getPlayerWorkIntensityModifiers } from './roles/role-effects'
import { isRoleFilled } from './roles/role-utils'

const MAX_STARS = 5

function getRoleStars(
  business: Business,
  role: EmployeeRole,
  playerSkills: Skill[] | undefined,
): number | undefined {
  const employeeStars = business.employees
    .filter((employee) => employee.role === role)
    .map((employee) => employee.stars)
  const roleConfig = getRoleConfig(role)
  const skillName = roleConfig?.skillGrowth?.name
  const playerSkill = skillName
    ? playerSkills?.find((skill) => skill.name === skillName)?.level
    : undefined
  const sharedPartnerStars =
    skillName && business.sharedPartnerRoles
      ? business.sharedPartnerRoles
          .filter((partner) => partner.roles.includes(role))
          .map((partner) => {
            const stars = partner.skillLevels[skillName] ?? 1
            return (
              stars *
              getPlayerWorkIntensityModifiers(partner.playerWorkIntensity).productivityMultiplier
            )
          })
      : []

  if (isRoleFilled(business, role)) {
    const stars = business.sharedPartnerRoles
      ? Math.max(...employeeStars, ...sharedPartnerStars)
      : employeeStars.length > 0
        ? Math.max(...employeeStars, playerSkill ?? 0)
        : (playerSkill ?? 1)
    return Math.max(
      1,
      Math.min(
        MAX_STARS,
        business.sharedPartnerRoles
          ? stars
          : stars *
              (business.playerRoles.managerialRoles.includes(role) ||
              business.playerRoles.operationalRole === role
                ? getPlayerWorkIntensityModifiers(business.playerWorkIntensity)
                    .productivityMultiplier
                : 1),
      ),
    )
  }

  return undefined
}

function createRoleQualityEvent(
  business: Business,
  currentTurn: number,
  code: BusinessQuality['code'],
  title: string,
  description: string,
  kind: BusinessQuality['kind'],
  remainingQuarters: number,
  effects: BusinessQuality['effects'],
  requiredRole?: EmployeeRole,
  penaltyOnExpiry?: number,
): BusinessEvent {
  const id = `business_${business.id}_${String(currentTurn)}_${code}`
  const quality: BusinessQuality = {
    code,
    description,
    effects,
    id,
    kind,
    penaltyOnExpiry,
    remainingQuarters,
    requiredRole,
    title,
  }

  return {
    description,
    effects: {},
    id,
    quality,
    title,
    turn: currentTurn,
    type: kind === 'buff' ? 'positive' : 'negative',
  }
}

export function generateBusinessRoleEvents(
  business: Business,
  currentTurn: number,
  playerSkills: Skill[] | undefined,
  random: () => number,
): BusinessEvent[] {
  const activeCodes = new Set((business.businessQualities ?? []).map((quality) => quality.code))
  const roleEvents: BusinessEvent[] = []
  const lawyerStars = getRoleStars(business, 'lawyer', playerSkills)
  const legalProtection = Math.min(100, Math.max(0, lawyerStars ? lawyerStars * 15 : 0))
  const legalCaseChance = 0.1 * (1 - legalProtection / 100)

  if (!activeCodes.has('legal_case') && random() < legalCaseChance) {
    roleEvents.push(
      createRoleQualityEvent(
        business,
        currentTurn,
        'legal_case',
        'Юридическое дело',
        'У бизнеса появилось дело с регулятором. Решите его за два квартала, иначе будет штраф.',
        'debuff',
        2,
        { efficiency: -5 },
        'lawyer',
        100_000,
      ),
    )
  }

  const roleEvent = (
    role: EmployeeRole,
    chance: (stars: number) => number,
    createEvent: (stars: number) => BusinessEvent,
  ) => {
    const stars = getRoleStars(business, role, playerSkills)
    if (
      stars !== undefined &&
      !activeCodes.has(createEvent(stars).quality?.code ?? 'legal_case') &&
      random() < chance(stars)
    ) {
      roleEvents.push(createEvent(stars))
    }
  }

  if (business.type === 'food' || business.type === 'cafe') {
    roleEvent(
      'cook',
      (stars) => 0.02 + stars * 0.025,
      (stars) =>
        createRoleQualityEvent(
          business,
          currentTurn,
          'signature_dish',
          'Фирменное блюдо',
          'Новое блюдо понравилось клиентам и временно повысило продажи.',
          'buff',
          2,
          { reputation: stars * 2, salesBonus: Math.min(20, stars * 4) },
          'cook',
        ),
    )
  }

  const warehouseStars = getRoleStars(business, 'warehouse', playerSkills)
  if (warehouseStars !== undefined && !activeCodes.has('supplier_discount')) {
    const positiveChance = 0.02 + warehouseStars * 0.025
    const negativeChance = Math.max(0.01, 0.1 - warehouseStars * 0.015)
    const roll = random()

    if (roll < positiveChance) {
      roleEvents.push(
        createRoleQualityEvent(
          business,
          currentTurn,
          'supplier_discount',
          'Выгодная сделка с поставщиком',
          'Сотрудник склада договорился о временной скидке на закупки.',
          'buff',
          1,
          { expenseReduction: warehouseStars * 2 },
          'warehouse',
        ),
      )
    } else if (roll < positiveChance + negativeChance && !activeCodes.has('stock_discrepancy')) {
      roleEvents.push(
        createRoleQualityEvent(
          business,
          currentTurn,
          'stock_discrepancy',
          'Расхождение на складе',
          'На складе обнаружена ошибка учёта. Продажи временно снизятся.',
          'debuff',
          1,
          { salesBonus: -10 },
          'warehouse',
        ),
      )
    }
  }

  const cleanerStars = getRoleStars(business, 'cleaner', playerSkills)
  if (cleanerStars !== undefined && !activeCodes.has('clean_premises')) {
    const chance = 0.02 + cleanerStars * 0.02
    if (random() < chance) {
      roleEvents.push(
        createRoleQualityEvent(
          business,
          currentTurn,
          'clean_premises',
          'Чистое помещение',
          'Порядок в помещении улучшил впечатление клиентов.',
          'buff',
          1,
          { reputation: cleanerStars * 2 },
          'cleaner',
        ),
      )
    }
  }

  const managerStars = getRoleStars(business, 'manager', playerSkills)
  if (managerStars !== undefined && !activeCodes.has('team_cohesion')) {
    const chance = 0.01 + managerStars * 0.02
    if (random() < chance) {
      roleEvents.push(
        createRoleQualityEvent(
          business,
          currentTurn,
          'team_cohesion',
          'Сплочённая команда',
          'Слаженная работа команды повысила эффективность бизнеса.',
          'buff',
          2,
          { efficiency: managerStars * 2 },
          'manager',
        ),
      )
    }
  }

  const advertisingStars = Math.max(
    getRoleStars(business, 'ad_manager', playerSkills) ?? 0,
    getRoleStars(business, 'content_creator', playerSkills) ?? 0,
  )
  const advertisingRole =
    getRoleStars(business, 'ad_manager', playerSkills) !== undefined
      ? 'ad_manager'
      : 'content_creator'
  if (advertisingStars > 0 && !activeCodes.has('viral_campaign')) {
    const chance = 0.02 + advertisingStars * 0.02
    if (random() < chance) {
      roleEvents.push(
        createRoleQualityEvent(
          business,
          currentTurn,
          'viral_campaign',
          'Удачная рекламная кампания',
          'Контент привлёк новых клиентов и временно повысил спрос.',
          'buff',
          2,
          { reputation: advertisingStars * 2, salesBonus: advertisingStars * 2 },
          advertisingRole,
        ),
      )
    }
  }

  return roleEvents
}
