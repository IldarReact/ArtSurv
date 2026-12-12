import { describe, expect, it } from 'vitest'

import type { Job } from '@/core/types'

import { processJobSkillProgression } from './process-job-skills'

describe('processJobSkillProgression', () => {
  it('starts progressing a required specialization even if the player has not studied it yet', () => {
    const job = {
      company: 'Test company',
      cost: {},
      id: 'job-1',
      imageUrl: '',
      requirements: { skills: [{ level: 0, name: 'Продажи' }] },
      salary: 1000,
      title: 'Продавец',
    } as Job

    const result = processJobSkillProgression([job], [], 4, 2026)

    expect(result.skillUpdates).toEqual([
      expect.objectContaining({
        isBeingUsedAtWork: true,
        lastPracticedTurn: 4,
        level: 0,
        name: 'Продажи',
        progress: 15,
      }),
    ])
    expect(result.protectedSkills.has('Продажи')).toBe(true)
  })
})
