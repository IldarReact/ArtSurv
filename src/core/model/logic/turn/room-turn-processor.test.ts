import { describe, expect, it } from 'vitest'

import { createBusinessObject } from '@/core/lib/business/create-business'
import { getCharactersForCountry } from '@/core/lib/data-loaders/characters-loader'
import { createInitialPlayer } from '@/core/lib/initial-state'
import { useGameStore } from '@/core/model/store'

import { processRoomTurn, processRoomTurnSubmissions } from './room-turn-processor'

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

  it('uses every partner role and salary for one shared business result', () => {
    const [character] = getCharactersForCountry('us')
    const hostPlayer = createInitialPlayer(character.archetype, 'us')
    const guestPlayer = { ...hostPlayer, id: 'guest-player' }
    const business = createBusinessObject({
      creationCost: { energy: 0, money: 0 },
      currentTurn: 0,
      description: 'Shared test business',
      employeeRoles: [],
      id: 'shared-business',
      maxEmployees: 10,
      minEmployees: 1,
      name: 'Shared business',
      openingQuarters: 0,
      totalCost: 1_000,
      type: 'retail',
      upfrontCost: 0,
    })
    business.partners = [
      {
        id: hostPlayer.id,
        investedAmount: 600,
        name: 'Host',
        relation: 50,
        share: 60,
        type: 'player',
      },
      {
        id: guestPlayer.id,
        investedAmount: 400,
        name: 'Guest',
        relation: 50,
        share: 40,
        type: 'player',
      },
    ]
    business.playerShare = 60
    business.playerRoles = { managerialRoles: ['manager'], operationalRole: null }
    business.playerEmployment = {
      experience: 0,
      role: 'manager',
      salary: 100,
      startedTurn: 0,
    }
    const guestBusiness = {
      ...business,
      playerEmployment: {
        experience: 0,
        role: 'worker' as const,
        salary: 200,
        startedTurn: 0,
      },
      playerRoles: { managerialRoles: [], operationalRole: 'worker' as const },
      playerShare: 40,
    }
    hostPlayer.businesses = [business]
    guestPlayer.businesses = [guestBusiness]
    const sharedState = {
      ...useGameStore.getState(),
      endReason: null,
      gameStatus: 'playing' as const,
      player: hostPlayer,
      turn: 0,
      year: 2024,
    }
    const submission = (player: typeof hostPlayer, connectionId: string) => ({
      connectionId,
      state: {
        endReason: null,
        gameStatus: 'playing' as const,
        history: [],
        lifeEvents: [],
        notifications: [],
        pendingApplications: [],
        pendingFreelanceApplications: [],
        player,
        turn: 0,
        year: 2024,
      },
      turn: 0,
    })

    const results = processRoomTurnSubmissions(sharedState, [
      { playerId: 'host-connection', state: submission(hostPlayer, 'host-connection') },
      { playerId: 'guest-connection', state: submission(guestPlayer, 'guest-connection') },
    ])
    const hostBusiness = results[0].result.player?.businesses[0]
    const guestBusinessResult = results[1].result.player?.businesses[0]

    expect(hostBusiness?.lastQuarterSummary?.expensesBreakdown?.employees).toBeGreaterThan(250)
    expect(guestBusinessResult?.lastQuarterSummary).toEqual(hostBusiness?.lastQuarterSummary)
    expect(guestBusinessResult?.inventory).toEqual(hostBusiness?.inventory)
    expect(guestBusinessResult?.playerEmployment?.salary).toBe(200)
    expect(hostBusiness?.playerEmployment?.salary).toBe(100)
  })

  it('processes a ten-player room batch on the host', () => {
    const [character] = getCharactersForCountry('us')
    const hostPlayer = createInitialPlayer(character.archetype, 'us')
    const players = Array.from({ length: 10 }, (_, index) => ({
      ...hostPlayer,
      businesses: [],
      id: `player-${String(index)}`,
    }))
    const sharedState = {
      ...useGameStore.getState(),
      endReason: null,
      gameStatus: 'playing' as const,
      player: hostPlayer,
      turn: 0,
      year: 2024,
    }

    const results = processRoomTurnSubmissions(
      sharedState,
      players.map((player, index) => ({
        playerId: `connection-${String(index)}`,
        state: {
          connectionId: `connection-${String(index)}`,
          state: {
            endReason: null,
            gameStatus: 'playing' as const,
            history: [],
            lifeEvents: [],
            notifications: [],
            pendingApplications: [],
            pendingFreelanceApplications: [],
            player,
            turn: 0,
            year: 2024,
          },
          turn: 0,
        },
      })),
    )

    expect(results).toHaveLength(10)
    expect(new Set(results.map((result) => result.result.player?.id)).size).toBe(10)
    expect(results.every((result) => result.result.turn === 1)).toBe(true)
  })
})
