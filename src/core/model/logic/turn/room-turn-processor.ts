import type {
  PlayerTurnSubmittedEvent,
  RoomTurnResultState,
} from '@/core/lib/multiplayer/multiplayer.types'

import type { GameStore } from '../../slices/types'
import { processTurn } from './turn-orchestrator'

export function processRoomTurn(
  sharedState: GameStore,
  submission: PlayerTurnSubmittedEvent['payload'],
): RoomTurnResultState {
  if (submission.turn !== sharedState.turn) {
    throw new Error(
      `Cannot process turn ${String(submission.turn)} while room is on turn ${String(sharedState.turn)}`,
    )
  }

  if (submission.state.turn !== submission.turn) {
    throw new Error(
      `Submitted state turn ${String(submission.state.turn)} does not match submission turn ${String(submission.turn)}`,
    )
  }

  if (!submission.state.player) {
    throw new Error('Cannot process a room turn without a player')
  }

  let state: GameStore = {
    ...sharedState,
    ...submission.state,
    countries: sharedState.countries,
    globalEvents: sharedState.globalEvents,
    globalMarket: sharedState.globalMarket,
    marketEvents: sharedState.marketEvents,
  }

  processTurn(
    () => state,
    (partial) => {
      const patch = typeof partial === 'function' ? partial(state) : partial
      state = { ...state, ...patch }
    },
  )

  return {
    countries: state.countries,
    endReason: state.endReason,
    gameStatus: state.gameStatus,
    globalEvents: state.globalEvents,
    globalMarket: state.globalMarket,
    history: state.history,
    inflationNotification: state.inflationNotification,
    lifeEvents: state.lifeEvents,
    marketEvents: state.marketEvents,
    notifications: state.notifications,
    pendingApplications: state.pendingApplications,
    pendingFreelanceApplications: state.pendingFreelanceApplications,
    player: state.player,
    turn: state.turn,
    year: state.year,
  }
}
