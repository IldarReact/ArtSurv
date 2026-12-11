import { create } from 'zustand'
import { persist, createJSONStorage, devtools } from 'zustand/middleware'

import { WORLD_COUNTRIES } from '@/core/lib/data-loaders/economy-loader'
import { saveManager } from '@/core/lib/persistence/save-manager'
import type { GameState } from '@/core/schemas/game.schema'

import { createShopSlice } from './slices'
import { createBankSlice } from './slices/activities/bank/bank-slice'
import { createEducationSlice } from './slices/activities/education/education-slice'
import { createFamilySlice } from './slices/activities/family/family-slice'
import { createInvestmentSlice } from './slices/activities/investments/investment-slice'
import { createRelocationSlice } from './slices/activities/relocation/relocation-slice'
import { createBusinessSlice } from './slices/activities/work/business/business-slice'
import { createCoreBusinessSlice } from './slices/activities/work/business/core-business-slice'
import { createEmployeesSlice } from './slices/activities/work/business/employees-slice'
import { createGameOffersSlice } from './slices/activities/work/business/game-offers-slice'
import { createPartnershipBusinessSlice } from './slices/activities/work/business/partnership-business-slice'
import { createPartnershipsSlice } from './slices/activities/work/business/partnerships-slice'
import { createPricingProductionSlice } from './slices/activities/work/business/pricing-production-slice'
import { createRolesSlice } from './slices/activities/work/business/roles-slice'
import { createSharedBusinessSlice } from './slices/activities/work/business/shared-business-slice'
import { createFreelanceSlice } from './slices/activities/work/freelance-slice'
import { createIdeaSlice } from './slices/activities/work/idea-slice'
import { createJobSlice } from './slices/activities/work/job-slice'
import { createDealSlice } from './slices/deals-slice'
import { createGameSlice } from './slices/game-slice'
import { createMarketSlice } from './slices/market-slice'
import { createNotificationSlice } from './slices/notification-slice'
import { createPlayerSlice } from './slices/player-slice'
import type { GameStore } from './slices/types'

// Custom storage using saveManager for unified validation and checksum
const validatedStorage = createJSONStorage(() => ({
  getItem: async (_name: string) => {
    void _name
    const state = await saveManager.load()
    if (!state) return null

    // Zustand expects a JSON string
    return JSON.stringify(state)
  },
  removeItem: (_name: string) => {
    void _name
    saveManager.clear()
  },
  setItem: (name: string, value: string) => {
    try {
      const state = JSON.parse(value) as GameState
      saveManager.save(state)
    } catch {
      // Failed to save via Zustand
    }
  },
}))

export const useGameStore = create<GameStore>()(
  devtools(
    persist(
      (...a) => ({
        // Shared state
        countries: WORLD_COUNTRIES,
        globalEvents: [],
        history: [],
        lifeEvents: [],

        // Combine all slices
        ...createGameSlice(...a),
        ...createPlayerSlice(...a),
        ...createEducationSlice(...a),
        ...createJobSlice(...a),
        ...createFreelanceSlice(...a),
        ...createFamilySlice(...a),
        ...createBusinessSlice(...a),
        ...createCoreBusinessSlice(...a),
        ...createPricingProductionSlice(...a),
        ...createPartnershipsSlice(...a),
        ...createSharedBusinessSlice(...a),
        ...createEmployeesSlice(...a),
        ...createRolesSlice(...a),
        ...createNotificationSlice(...a),
        ...createMarketSlice(...a),
        ...createIdeaSlice(...a),
        ...createShopSlice(...a),
        ...createBankSlice(...a),
        ...createInvestmentSlice(...a),
        ...createRelocationSlice(...a),
        ...createGameOffersSlice(...a),
        ...createDealSlice(...a),
        ...createPartnershipBusinessSlice(...a),
      }),
      {
        name: 'artsurv-save-v1',
        // Only persist when game is actually running
        partialize: (state) => {
          // Don't persist during menu, setup, or character selection
          if (
            state.gameStatus === 'menu' ||
            state.gameStatus === 'setup' ||
            state.gameStatus === 'select_country' ||
            state.gameStatus === 'select_character'
          ) {
            return {} // Don't persist incomplete state
          }
          return state // Persist everything else
        },
        storage: validatedStorage,
        version: 1,
      },
    ),
    { name: 'ArtSurv Game Store' },
  ),
)
