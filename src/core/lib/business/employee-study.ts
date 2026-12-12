import type {
  Business,
  EmployeeAssessment,
  Employee,
  EmployeeStudyReport,
  EmployeeStars,
  Player,
  StudyPrecision,
} from '../../types'

const STUDY_OPTIONS: Record<
  StudyPrecision,
  { confidence: EmployeeStudyReport['confidence']; cost: number; accuracy: number }
> = {
  high: { accuracy: 0.9, confidence: 'high', cost: 100 },
  low: { accuracy: 0.25, confidence: 'low', cost: 25 },
  medium: { accuracy: 0.6, confidence: 'medium', cost: 60 },
}

const MIN_STARS = 1
const MAX_STARS = 5
const MIN_PERCENT = 0
const MAX_PERCENT = 100
const MIN_OBSERVER_SKILL = 1

export function getEmployeeStudyEnergyCost(
  precision: StudyPrecision,
  observerSkillLevel = MIN_STARS,
): number {
  const skill = clamp(observerSkillLevel, MIN_STARS, MAX_STARS)
  return Math.max(15, STUDY_OPTIONS[precision].cost - (skill - MIN_STARS) * 10)
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

export function canStudyBusinessEmployees(business: Business, player: Player): boolean {
  const isOwner =
    business.partners.some((partner) => partner.id === player.id) ||
    (business.partners.length === 0 && (business.playerShare ?? 100) > 0) ||
    (business.playerShare ?? 0) > 0
  const isManager =
    business.playerEmployment?.role === 'manager' ||
    business.playerRoles.managerialRoles.includes('manager') ||
    business.employees.some(
      (employee) => employee.id === `player_${player.id}` && employee.role === 'manager',
    )

  return isOwner || isManager
}

export function estimateEmployeeDetails(
  employee: Pick<Employee, 'skills' | 'stars'>,
  observerSkillLevel: number,
  precision: StudyPrecision,
  random: () => number = Math.random,
): EmployeeStudyReport {
  const option = STUDY_OPTIONS[precision]
  const skill = clamp(observerSkillLevel, MIN_STARS, MAX_STARS)
  const skillAccuracy = skill / MAX_STARS
  const uncertainty = (1 - option.accuracy) * (1.25 - skillAccuracy * 0.5)
  const starNoise = (random() * 2 - 1) * uncertainty * 2
  const efficiencyNoise = (random() * 2 - 1) * uncertainty * 30
  const confidence =
    option.accuracy >= 0.9 && skill >= 4
      ? 'high'
      : option.accuracy >= 0.6 && skill >= 4
        ? 'high'
        : option.confidence

  return {
    confidence,
    energyCost: getEmployeeStudyEnergyCost(precision, skill),
    estimatedEfficiency: Math.round(
      clamp(employee.skills.efficiency + efficiencyNoise, MIN_PERCENT, MAX_PERCENT),
    ),
    estimatedStars: clamp(
      Math.round(employee.stars + starNoise),
      MIN_STARS,
      MAX_STARS,
    ) as EmployeeStars,
    observerSkillLevel: skill as EmployeeStudyReport['observerSkillLevel'],
    precision,
  }
}

export function toEmployeeAssessment(report: EmployeeStudyReport): EmployeeAssessment {
  const { confidence, estimatedEfficiency, estimatedStars, observerSkillLevel, precision } = report
  return { confidence, estimatedEfficiency, estimatedStars, observerSkillLevel, precision }
}

export function canReplaceEmployeeAssessment(
  current: EmployeeAssessment | undefined,
  observerSkillLevel: number,
  precision: StudyPrecision,
): boolean {
  if (!current) return true

  const observerSkill = clamp(observerSkillLevel, MIN_OBSERVER_SKILL, MAX_STARS)
  if (observerSkill !== current.observerSkillLevel) {
    return observerSkill > current.observerSkillLevel
  }

  return STUDY_OPTIONS[precision].accuracy > STUDY_OPTIONS[current.precision].accuracy
}
