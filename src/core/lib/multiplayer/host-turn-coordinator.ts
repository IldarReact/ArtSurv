interface TurnSubmission<TSubmission> {
  state: TSubmission
  turn: number
}

export interface PlayerTurnSubmission<TSubmission> {
  playerId: string
  state: TSubmission
}

export interface PlayerTurnResult<TResult> {
  playerId: string
  result: TResult
}

export class HostTurnCoordinator<TSubmission, TResult> {
  private readonly committedTurns = new Set<number>()
  private readonly submissions = new Map<string, TurnSubmission<TSubmission>>()

  cancel(playerId: string, turn: number) {
    this.submissions.delete(this.getKey(playerId, turn))
  }

  clear() {
    this.committedTurns.clear()
    this.submissions.clear()
  }

  submit(playerId: string, turn: number, state: TSubmission) {
    this.submissions.set(this.getKey(playerId, turn), { state, turn })
  }

  tryCommit(
    turn: number,
    playerIds: string[],
    readyPlayerIds: ReadonlySet<string>,
    processPlayerTurn: (playerId: string, state: TSubmission) => TResult,
  ): PlayerTurnResult<TResult>[] | null {
    return this.tryCommitBatch(turn, playerIds, readyPlayerIds, (submissions) =>
      submissions.map(({ playerId, state }) => ({
        playerId,
        result: processPlayerTurn(playerId, state),
      })),
    )
  }

  tryCommitBatch(
    turn: number,
    playerIds: string[],
    readyPlayerIds: ReadonlySet<string>,
    processPlayerTurns: (
      submissions: PlayerTurnSubmission<TSubmission>[],
    ) => PlayerTurnResult<TResult>[],
  ): PlayerTurnResult<TResult>[] | null {
    if (
      this.committedTurns.has(turn) ||
      playerIds.length === 0 ||
      !playerIds.every((playerId) => readyPlayerIds.has(playerId))
    ) {
      return null
    }

    const submissions = playerIds.flatMap((playerId) => {
      const submission = this.submissions.get(this.getKey(playerId, turn))
      return submission?.turn === turn ? [{ playerId, state: submission.state }] : []
    })
    if (submissions.length !== playerIds.length) return null

    const results = processPlayerTurns(submissions)
    if (results.length !== submissions.length) {
      throw new Error('Turn processor must return a result for every submitted player')
    }

    this.committedTurns.add(turn)
    for (const playerId of playerIds) {
      this.submissions.delete(this.getKey(playerId, turn))
    }

    return results
  }

  private getKey(playerId: string, turn: number) {
    return `${String(turn)}:${playerId}`
  }
}
