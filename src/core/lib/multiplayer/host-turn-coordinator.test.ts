import { describe, expect, it, vi } from 'vitest'

import { HostTurnCoordinator } from './host-turn-coordinator'

describe('HostTurnCoordinator', () => {
  it('commits once after every active player is ready and submitted', () => {
    const coordinator = new HostTurnCoordinator<number, number>()
    const processPlayerTurn = vi.fn((playerId: string, state: number) => state + playerId.length)
    coordinator.submit('host', 4, 10)
    coordinator.submit('guest', 4, 20)

    const results = coordinator.tryCommit(
      4,
      ['host', 'guest'],
      new Set(['host', 'guest']),
      processPlayerTurn,
    )

    expect(results).toEqual([
      { playerId: 'host', result: 14 },
      { playerId: 'guest', result: 25 },
    ])
    expect(processPlayerTurn).toHaveBeenCalledTimes(2)
    expect(
      coordinator.tryCommit(4, ['host', 'guest'], new Set(['host', 'guest']), processPlayerTurn),
    ).toBeNull()
    expect(processPlayerTurn).toHaveBeenCalledTimes(2)
  })

  it('waits for all active players to be ready and submitted', () => {
    const coordinator = new HostTurnCoordinator<number, number>()
    const processPlayerTurn = vi.fn((_: string, state: number) => state)
    coordinator.submit('host', 2, 8)

    expect(
      coordinator.tryCommit(2, ['host', 'guest'], new Set(['host']), processPlayerTurn),
    ).toBeNull()
    expect(processPlayerTurn).not.toHaveBeenCalled()
  })

  it('passes every ready submission to one room-level processor', () => {
    const coordinator = new HostTurnCoordinator<number, number>()
    coordinator.submit('host', 5, 10)
    coordinator.submit('guest', 5, 20)
    const processPlayerTurns = vi.fn((submissions: { playerId: string; state: number }[]) =>
      submissions.map(({ playerId, state }) => ({ playerId, result: state * 2 })),
    )

    const results = coordinator.tryCommitBatch(
      5,
      ['host', 'guest'],
      new Set(['host', 'guest']),
      processPlayerTurns,
    )

    expect(processPlayerTurns).toHaveBeenCalledTimes(1)
    expect(processPlayerTurns).toHaveBeenCalledWith([
      { playerId: 'host', state: 10 },
      { playerId: 'guest', state: 20 },
    ])
    expect(results).toEqual([
      { playerId: 'host', result: 20 },
      { playerId: 'guest', result: 40 },
    ])
  })

  it('allows a player to cancel their pending submission', () => {
    const coordinator = new HostTurnCoordinator<number, number>()
    coordinator.submit('host', 3, 10)
    coordinator.cancel('host', 3)

    expect(coordinator.tryCommit(3, ['host'], new Set(['host']), () => 1)).toBeNull()
  })
})
