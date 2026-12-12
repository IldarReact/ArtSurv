import { describe, expect, it, vi } from 'vitest'

import type { Business, Employee } from '@/core/types'

import type { GameStore } from '../../../../types'
import { handleStudyEmployee } from './study-logic'

function createStore(employee: Employee, managementLevel: 2 | 3) {
  const business = {
    employees: [employee],
    id: 'business-1',
    partners: [],
    playerRoles: { managerialRoles: ['manager'], operationalRole: null },
    playerShare: 100,
  } as unknown as Business
  let state = {
    performTransaction: vi.fn(() => true),
    player: {
      businesses: [business],
      id: 'player-1',
      personal: {
        skills: [
          {
            id: 'management',
            lastPracticedTurn: 0,
            level: managementLevel,
            name: 'Менеджмент',
            progress: 0,
          },
        ],
      },
      stats: { energy: 100 },
    },
    pushNotification: vi.fn(),
    turn: 1,
  } as unknown as GameStore

  const set = (update: (current: GameStore) => Partial<GameStore>) => {
    state = { ...state, ...update(state) }
  }

  return {
    set,
    setManagementLevel(level: 2 | 3) {
      const currentPlayer = state.player
      if (!currentPlayer) return

      state = {
        ...state,
        player: {
          ...currentPlayer,
          personal: {
            ...currentPlayer.personal,
            skills: [
              {
                id: 'management',
                lastPracticedTurn: 0,
                level,
                name: 'Менеджмент',
                progress: 0,
              },
            ],
          },
        },
      }
    },
    get state() {
      return state
    },
  }
}

describe('handleStudyEmployee', () => {
  it('persists and replaces an appraisal when a more skilled manager reassesses the employee', () => {
    const employee = {
      experience: 0,
      humanTraits: [],
      id: 'employee-1',
      name: 'Candidate',
      productivity: 80,
      role: 'cook',
      salary: 1000,
      skills: { efficiency: 75 },
      stars: 2,
    } as Employee
    const store = createStore(employee, 2)
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)

    const firstAssessment = handleStudyEmployee(
      store.state,
      store.set,
      'business-1',
      employee.id,
      'medium',
    )
    expect(firstAssessment?.estimatedStars).toBe(2)

    store.setManagementLevel(3)
    random.mockReturnValue(0.99)
    const betterAssessment = handleStudyEmployee(
      store.state,
      store.set,
      'business-1',
      employee.id,
      'medium',
    )

    expect(betterAssessment?.estimatedStars).toBe(3)
    expect(store.state.player?.businesses[0]?.employees[0]?.assessment).toMatchObject({
      estimatedStars: 3,
      observerSkillLevel: 3,
    })
    random.mockRestore()
  })

  it('does not spend energy or overwrite an appraisal from a stronger manager', () => {
    const employee = {
      assessment: {
        confidence: 'medium',
        estimatedEfficiency: 75,
        estimatedStars: 3,
        observerSkillLevel: 3,
        precision: 'medium',
      },
      experience: 0,
      humanTraits: [],
      id: 'employee-1',
      name: 'Candidate',
      productivity: 80,
      role: 'cook',
      salary: 1000,
      skills: { efficiency: 75 },
      stars: 2,
    } as Employee
    const store = createStore(employee, 2)

    const result = handleStudyEmployee(store.state, store.set, 'business-1', employee.id, 'high')

    expect(result).toEqual(employee.assessment)
    expect(store.state.performTransaction).not.toHaveBeenCalled()
    expect(store.state.player?.businesses[0]?.employees[0]?.assessment).toEqual(employee.assessment)
  })
})
