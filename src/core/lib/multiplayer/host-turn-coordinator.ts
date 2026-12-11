interface TurnSubmission<TSubmission> {
  state: TSubmission
  turn: number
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

    const results = submissions.map(({ playerId, state }) => ({
      playerId,
      result: processPlayerTurn(playerId, state),
    }))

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
