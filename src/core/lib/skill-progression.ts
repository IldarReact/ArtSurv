import type { Skill, SkillLevel } from '@/core/types'
import { LEVEL_0, LEVEL_5 } from '@/core/types/skill.types'

const SKILL_PROGRESS_PER_LEVEL = 100

export interface SkillProgressionUpdate {
  levelsGained: number
  skill: Skill
}

export function applySkillProgress(
  currentSkill: Skill | undefined,
  skillName: string,
  progress: number,
  currentTurn: number,
  maxLevel: SkillLevel = LEVEL_5,
): SkillProgressionUpdate {
  const skill =
    currentSkill ??
    ({
      id: `skill_${String(Date.now())}_${String(Math.random())}`,
      lastPracticedTurn: currentTurn,
      level: LEVEL_0,
      name: skillName,
      progress: 0,
    } satisfies Skill)

  if (skill.level >= maxLevel) {
    return {
      levelsGained: 0,
      skill: { ...skill, isBeingUsedAtWork: true, lastPracticedTurn: currentTurn, progress: 0 },
    }
  }

  const totalProgress = skill.progress + Math.max(0, Number.isFinite(progress) ? progress : 0)
  const levelsGained = Math.min(
    maxLevel - skill.level,
    Math.floor(totalProgress / SKILL_PROGRESS_PER_LEVEL),
  )
  const level = (skill.level + levelsGained) as SkillLevel

  return {
    levelsGained,
    skill: {
      ...skill,
      isBeingUsedAtWork: true,
      lastPracticedTurn: currentTurn,
      level,
      progress: level >= maxLevel ? 0 : totalProgress - levelsGained * SKILL_PROGRESS_PER_LEVEL,
    },
  }
}
