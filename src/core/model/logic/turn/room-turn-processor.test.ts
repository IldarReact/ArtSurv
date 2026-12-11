import { describe, expect, it } from 'vitest'

import { getCharactersForCountry } from '@/core/lib/data-loaders/characters-loader'
import { createInitialPlayer } from '@/core/lib/initial-state'
import { useGameStore } from '@/core/model/store'

import { processRoomTurn } from './room-turn-processor'

describe('processRoomTurn', () => {
  it('calculates the submitted player turn against the host room state', () => {
    const character = getCharactersForCountry('us')[0]
    const hostPlayer = createInitialPlayer(character.archetype, 'us')
    const submittedPlayer = { ...hostPlayer, id: 'guest-player' }
    const sharedState = {
      ...useGameStore.getState(),
      endReason: null,
      gameStatus: 'playing' as const,
      player: hostPlayer,
      turn: 0,
      year: 2024,
    }

    const result = processRoomTurn(sharedState, {
      connectionId: 'guest-connection',
      state: {
        endReason: null,
        gameStatus: 'playing',
        history: [],
        lifeEvents: [],
        notifications: [],
        pendingApplications: [],
        pendingFreelanceApplications: [],
        player: submittedPlayer,
        turn: 0,
        year: 2024,
      },
      turn: 0,
    })

    expect(result.turn).toBe(1)
    expect(result.player?.id).toBe('guest-player')
    expect(sharedState.player.id).toBe(hostPlayer.id)
  })
})
