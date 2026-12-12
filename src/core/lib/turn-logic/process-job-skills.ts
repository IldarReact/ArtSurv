/**
 * Layer 3: Process Jobs and Skill Progression
 *
 * ✅ Pure function — processes job skills and leveling
 * ✅ No dependencies on store
 * ✅ Single responsibility: handle skill progression from work
 */

import type { Skill, SkillLevel, Job, Notification } from '@/core/types'
import { LEVEL_4 } from '@/core/types/skill.types'

import { formatGameDate } from '../quarter'
import { applySkillProgress } from '../skill-progression'

export interface JobSkillProgressionResult {
  notifications: Notification[]
  protectedSkills: Set<string>
  skillUpdates: Skill[]
}

/**
 * Processes skill progression from active jobs
 * - Protects skills being used at work
 * - Increments skill progress based on job requirements
 * - Levels up skills when progress reaches 100
 *
 * @param jobs - Player's active jobs
 * @param currentSkills - Player's current skills
 * @param currentTurn - Current game turn
 * @param currentYear - Current game year
 * @returns Updated skills, notifications, and protected skills
 */
export function processJobSkillProgression(
  jobs: Job[],
  currentSkills: Skill[],
  currentTurn: number,
  currentYear: number,
): JobSkillProgressionResult {
  const updatedSkills = [...currentSkills]
  const notifications: Notification[] = []
  const protectedSkills = new Set<string>()

  jobs.forEach((job) => {
    if (job.requirements?.skills) {
      job.requirements.skills.forEach((req) => {
        const skillName = req.name
        protectedSkills.add(skillName)
        const skillIdx = updatedSkills.findIndex((s) => s.name === skillName)

        const progression = applySkillProgress(
          skillIdx === -1 ? undefined : updatedSkills[skillIdx],
          skillName,
          15,
          currentTurn,
          LEVEL_4 as SkillLevel,
        )
        if (skillIdx === -1) {
          updatedSkills.push(progression.skill)
        } else {
          updatedSkills[skillIdx] = progression.skill
        }

        for (let levelIndex = 0; levelIndex < progression.levelsGained; levelIndex++) {
          const level = progression.skill.level - progression.levelsGained + levelIndex + 1
          notifications.push({
            date: formatGameDate(currentYear, currentTurn),
            id: `work_lvl_${String(Date.now())}_${String(Math.random())}`,
            isRead: false,
            message: `Благодаря работе ваш навык ${skillName} повысился до уровня ${String(level)}!`,
            title: 'Профессиональный рост',
            type: 'success',
          })
        }
      })
    }
  })

  return {
    notifications,
    protectedSkills,
    skillUpdates: updatedSkills,
  }
}
