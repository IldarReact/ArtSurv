import { describe, expect, it, vi } from 'vitest'

import type { Business, Player } from '@/core/types'
import type { StatEffect } from '@/core/types/stats.types'

import { createPricingProductionSlice } from '../activities/work/business/pricing-production-slice'
import type { GameStore } from '../types'
import type { LocalGameState, LocalPlayer } from '../types'

function createMockState(initial?: Partial<LocalGameState>) {
  const pushNotification = vi.fn()
  let state = {
    offers: [],
    player: {
      businesses: [],
      id: 'p1',
      name: 'Player',
      stats: { money: 0 },
    } as unknown as LocalPlayer,
    turn: 1,
    ...initial,
  } as unknown as GameStore

  const get = () => ({
    ...state,
    performTransaction: (cost: StatEffect) => {
      if (cost.money && state.player!.stats.money + cost.money < 0) return false
      state.player!.stats.money += cost.money ?? 0
      return true
    },
    pushNotification,
    updatePlayer: (updater: Partial<Player> | ((prev: Player) => Partial<Player>)) => {
      const patch = typeof updater === 'function' ? updater(state.player!) : updater
      state.player = { ...state.player, ...patch } as unknown as Player
    },
  })
  const set = (patch: Partial<GameStore> | ((s: GameStore) => Partial<GameStore>)) => {
    const newState = typeof patch === 'function' ? patch(state) : patch
    state = { ...state, ...newState } as GameStore
  }
  return { get, pushNotification, set, state: () => state }
}

describe('pricing-production-slice', () => {
  it('exports a creator function', () => {
    expect(typeof createPricingProductionSlice).toBe('function')
  })

  it('changePrice updates business.price and inventory.pricePerUnit for product business', () => {
    const { get, set, state } = createMockState({
      player: {
        businesses: [
          {
            autoPurchaseAmount: 0,
            createdAt: 0,
            creationCost: { energy: 0, money: 0 },
            currentValue: 10000,
            description: 'Test',
            efficiency: 50,
            employeeRoles: [],
            employees: [],
            eventsHistory: [],
            foundedTurn: 1,
            hasInsurance: false,
            id: 'biz_1',
            initialCost: 10000,
            insuranceCost: 0,
            inventory: {
              autoPurchaseAmount: 0,
              currentStock: 1000,
              maxStock: 1000,
              pricePerUnit: 50,
              purchaseCost: 20,
            },
            isMainBranch: true,
            isServiceBased: false,
            lastQuarterlyUpdate: 0,
            maxEmployees: 5,
            minEmployees: 1,
            monthlyExpenses: 0,
            monthlyIncome: 0,
            name: 'Shop',
            networkId: undefined,
            openingProgress: {
              investedAmount: 0,
              quartersLeft: 0,
              totalCost: 0,
              totalQuarters: 0,
              upfrontCost: 0,
            },
            partners: [],
            playerRoles: { managerialRoles: [], operationalRole: null },
            price: 5,
            proposals: [],
            quantity: 100,
            quarterlyExpenses: 0,
            quarterlyIncome: 0,
            reputation: 50,
            state: 'active',
            taxRate: 15,
            type: 'retail',
          },
        ],
        id: 'p1',
        name: 'Player',
        stats: { money: 0 },
      },
    } as unknown as LocalGameState)

    const slice = createPricingProductionSlice(
      set as unknown as Parameters<typeof createPricingProductionSlice>[0],
      get as unknown as Parameters<typeof createPricingProductionSlice>[1],
      {} as unknown as Parameters<typeof createPricingProductionSlice>[2],
    )
    slice.changePrice('biz_1', 8)

    const b = state().player!.businesses[0] as unknown as Business
    expect(b.price).toBe(8)
    const expectedPricePerUnit = Math.round(20 * (1 + (15 / 100) * (8 - 5)))
    expect(b.inventory.pricePerUnit).toBe(expectedPricePerUnit)
  })

  it('changePrice clamps values to allowed range', () => {
    const { get, set, state } = createMockState({
      player: {
        businesses: [
          {
            id: 'biz_1',
            inventory: {
              autoPurchaseAmount: 0,
              currentStock: 0,
              maxStock: 100,
              pricePerUnit: 10,
              purchaseCost: 10,
            },
            isServiceBased: false,
            price: 5,
            state: 'active',
          },
        ],
        id: 'p1',
        name: 'Player',
        stats: { money: 0 },
      },
    } as unknown as LocalGameState)

    const slice = createPricingProductionSlice(
      set as unknown as Parameters<typeof createPricingProductionSlice>[0],
      get as unknown as Parameters<typeof createPricingProductionSlice>[1],
      {} as unknown as Parameters<typeof createPricingProductionSlice>[2],
    )
    slice.changePrice('biz_1', 99)
    expect((state().player!.businesses[0] as any).price).toBe(10)
    slice.changePrice('biz_1', -10)
    expect((state().player!.businesses[0] as any).price).toBe(1)
  })

  it('setAutoPurchase updates inventory autoPurchaseAmount', () => {
    const { get, set, state } = createMockState({
      player: {
        businesses: [
          {
            id: 'biz_1',
            inventory: {
              autoPurchaseAmount: 0,
              currentStock: 0,
              maxStock: 100,
              pricePerUnit: 10,
              purchaseCost: 10,
            },
            isServiceBased: false,
            price: 5,
            state: 'active',
          },
        ],
        id: 'p1',
        name: 'Player',
        stats: { money: 0 },
      },
    } as unknown as LocalGameState)
    const slice = createPricingProductionSlice(
      set as unknown as Parameters<typeof createPricingProductionSlice>[0],
      get as unknown as Parameters<typeof createPricingProductionSlice>[1],
      {} as unknown as Parameters<typeof createPricingProductionSlice>[2],
    )
    slice.setAutoPurchase('biz_1', 250)
    expect((state().player!.businesses[0] as any).inventory.autoPurchaseAmount).toBe(250)
    expect((state().player!.businesses[0] as any).autoPurchaseAmount).toBe(250)
  })

  it('rejects direct quantity changes for an equal-share partner', () => {
    const { get, pushNotification, set, state } = createMockState({
      player: {
        businesses: [
          {
            id: 'biz_shared',
            isServiceBased: false,
            partners: [
              { id: 'p1', share: 50, type: 'player' },
              { id: 'p2', share: 50, type: 'player' },
            ],
            playerShare: 50,
            quantity: 100,
          },
        ],
        id: 'p1',
        name: 'Player',
        stats: { money: 0 },
      },
    } as unknown as LocalGameState)

    const slice = createPricingProductionSlice(
      set as unknown as Parameters<typeof createPricingProductionSlice>[0],
      get as unknown as Parameters<typeof createPricingProductionSlice>[1],
      {} as unknown as Parameters<typeof createPricingProductionSlice>[2],
    )
    slice.setQuantity('biz_shared', 250)

    expect((state().player!.businesses[0] as any).quantity).toBe(100)
    expect(pushNotification).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Недостаточно прав', type: 'error' }),
    )
  })
})
