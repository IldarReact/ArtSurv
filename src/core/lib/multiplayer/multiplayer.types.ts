import type {
  GameState,
  GlobalMarketCondition,
  InflationNotification,
  MarketEvent,
} from '@/core/types'
import type { BaseGameEvent, GameEvent } from '@/core/types/events.types'

export interface OnlinePlayer {
  clientId: string
  color: string
  finalScore: number | null
  gameFinished: boolean
  gameStarted: boolean
  isHost: boolean
  isLocal: boolean
  isReady: boolean
  name: string
  playerId: string | null
  selectedCountryId: string
  selectedArchetype: string | null
  turnReady: boolean
}

export type RoomTurnSubmissionState = Pick<
  GameState,
  | 'endReason'
  | 'gameStatus'
  | 'history'
  | 'lifeEvents'
  | 'notifications'
  | 'pendingApplications'
  | 'pendingFreelanceApplications'
  | 'player'
  | 'turn'
  | 'year'
>

export type RoomTurnResultState = RoomTurnSubmissionState &
  Pick<GameState, 'countries' | 'globalEvents'> & {
    globalMarket: GlobalMarketCondition
    inflationNotification: InflationNotification | null
    marketEvents: MarketEvent[]
  }

export interface PlayerTurnSubmittedEvent extends BaseGameEvent {
  payload: {
    connectionId: string
    state: RoomTurnSubmissionState
    turn: number
  }
  type: 'PLAYER_TURN_SUBMITTED'
}

export interface PlayerTurnCancelledEvent extends BaseGameEvent {
  payload: {
    connectionId: string
    turn: number
  }
  type: 'PLAYER_TURN_CANCELLED'
}

export interface RoomTurnCommittedEvent extends BaseGameEvent {
  payload: {
    state: RoomTurnResultState
    targetConnectionId: string
    turn: number
  }
  type: 'ROOM_TURN_COMMITTED'
}

export type MultiplayerEvent =
  | GameEvent
  | PlayerTurnSubmittedEvent
  | PlayerTurnCancelledEvent
  | RoomTurnCommittedEvent
