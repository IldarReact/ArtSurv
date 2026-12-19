import { describe, expect, it, vi } from 'vitest'

import { createBusinessObject, validateBusinessOpening } from '@/core/lib/business'
import { broadcastEvent } from '@/core/lib/multiplayer'
import type { GameStore } from '@/core/model/slices/types'
import type { Business, Player } from '@/core/types'

import { handleOpenBranch } from '../creation-logic'

vi.mock('@/core/lib/business', () => ({
  createBusinessObject: vi.fn(),
  validateBusinessOpening: vi.fn(),
}))
vi.mock('@/core/lib/multiplayer', () => ({ broadcastEvent: vi.fn() }))

describe('handleOpenBranch synchronization', () => {
  it('sends branch network snapshots to every player partner after a direct opening', () => {
    const sourceBusiness = {
      creationCost: { energy: 0, money: 0 },
      id: 'source-business',
      initialCost: 100,
      isMainBranch: false,
      name: 'Shared business',
      partners: [
        { id: 'owner-a', share: 60, type: 'player' },
        { id: 'owner-b', share: 40, type: 'player' },
      ],
      playerShare: 60,
      state: 'active',
      type: 'retail',
    } as Business
    const newBranch = {
      ...sourceBusiness,
      id: 'new-branch',
      name: 'Shared business (Branch)',
      playerShare: 60,
      state: 'opening',
    } as Business
    vi.mocked(createBusinessObject).mockReturnValue(newBranch)
    vi.mocked(validateBusinessOpening).mockReturnValue({
      details: { hasEnoughEnergy: true, hasEnoughMoney: true },
      isValid: true,
    })

    const player = {
      businesses: [sourceBusiness],
      id: 'owner-a',
      name: 'Owner A',
      stats: { energy: 100, money: 1_000 },
    } as unknown as Player
    const state = {
      businessProposals: [],
      performTransaction: vi.fn(() => true),
      player,
      pushNotification: vi.fn(),
      turn: 1,
      updatePlayer: (updater: Partial<Player> | ((previous: Player) => Partial<Player>)) => {
        Object.assign(player, typeof updater === 'function' ? updater(player) : updater)
      },
    } as unknown as GameStore
    const get = () => state

    handleOpenBranch(get, vi.fn(), sourceBusiness.id)

    expect(broadcastEvent).toHaveBeenCalledTimes(2)
    expect(broadcastEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          business: expect.objectContaining({ id: 'new-branch' }),
          targetPlayerId: 'owner-b',
        }),
        toPlayerId: 'owner-b',
        type: 'BUSINESS_SYNC',
      }),
    )
    expect(broadcastEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          business: expect.objectContaining({ id: sourceBusiness.id, isMainBranch: true }),
          targetPlayerId: 'owner-b',
        }),
        toPlayerId: 'owner-b',
        type: 'BUSINESS_SYNC',
      }),
    )
  })
})
