import {
  broadcastEvent,
  getMyConnectionId,
  getOnlinePlayers,
  initMultiplayer,
  isHost,
  setPlayerGameFinished,
  setTurnReady,
  subscribeToEvents,
  subscribeToTurnReadyStatus,
} from '@/core/lib/multiplayer'
import { HostTurnCoordinator } from '@/core/lib/multiplayer/host-turn-coordinator'
import type {
  MultiplayerEvent,
  PlayerTurnCancelledEvent,
  PlayerTurnSubmittedEvent,
  RoomTurnCommittedEvent,
  RoomTurnResultState,
  RoomTurnSubmissionState,
} from '@/core/lib/multiplayer/multiplayer.types'
import { processRoomTurn } from '@/core/model/logic/turn/room-turn-processor'
import type { GameStore } from '@/core/model/slices/types'

import { useGameStore } from './store'

const hostTurnCoordinator = new HostTurnCoordinator<
  PlayerTurnSubmittedEvent['payload'],
  RoomTurnResultState
>()

let syncedRoomId: string | null = null
let unsubscribeEvents: (() => void) | null = null
let unsubscribeReadiness: (() => void) | null = null
let unsubscribeGameStatus: (() => void) | null = null

function getRoomTurnSubmission(state: GameStore): RoomTurnSubmissionState {
  return {
    endReason: state.endReason,
    gameStatus: state.gameStatus,
    history: state.history,
    lifeEvents: state.lifeEvents,
    notifications: state.notifications,
    pendingApplications: state.pendingApplications,
    pendingFreelanceApplications: state.pendingFreelanceApplications,
    player: state.player,
    turn: state.turn,
    year: state.year,
  }
}

export function setRoomTurnReady(ready: boolean): boolean {
  const connectionId = getMyConnectionId()
  const state = useGameStore.getState()

  if (!connectionId || !state.player) return false

  setTurnReady(ready)

  if (ready) {
    const event: PlayerTurnSubmittedEvent = {
      payload: {
        connectionId,
        state: getRoomTurnSubmission(state),
        turn: state.turn,
      },
      type: 'PLAYER_TURN_SUBMITTED',
    }
    broadcastEvent(event)
    if (isHost()) receiveTurnSubmission(event)
  } else {
    const event: PlayerTurnCancelledEvent = {
      payload: { connectionId, turn: state.turn },
      type: 'PLAYER_TURN_CANCELLED',
    }
    broadcastEvent(event)
    if (isHost()) receiveTurnCancellation(event)
  }

  return true
}

function applyTurnCommit(event: RoomTurnCommittedEvent) {
  if (event.payload.targetConnectionId !== getMyConnectionId()) return

  const currentState = useGameStore.getState()
  if (event.payload.state.turn <= currentState.turn) return

  useGameStore.setState({
    ...event.payload.state,
    isProcessingTurn: false,
  })
  setTurnReady(false)
}

function commitReadyRoomTurn() {
  if (!isHost()) return

  const players = getOnlinePlayers().filter((player) => !player.gameFinished)
  if (players.length === 0 || !players.every((player) => player.turnReady)) return

  const turn = useGameStore.getState().turn
  const sharedState = useGameStore.getState()
  const results = hostTurnCoordinator.tryCommit(
    turn,
    players.map((player) => player.clientId),
    new Set(players.filter((player) => player.turnReady).map((player) => player.clientId)),
    (_playerId, submission) => processRoomTurn(sharedState, submission),
  )
  if (!results) return

  const firstResult = results[0]
  const canonicalState =
    results.find((result) => result.playerId === getMyConnectionId())?.result ?? firstResult.result

  for (const result of results) {
    const state: RoomTurnResultState = {
      ...result.result,
      countries: canonicalState.countries,
      globalEvents: canonicalState.globalEvents,
      globalMarket: canonicalState.globalMarket,
      inflationNotification: canonicalState.inflationNotification,
      marketEvents: canonicalState.marketEvents,
      turn: canonicalState.turn,
      year: canonicalState.year,
    }
    const event: RoomTurnCommittedEvent = {
      payload: {
        state,
        targetConnectionId: result.playerId,
        turn,
      },
      type: 'ROOM_TURN_COMMITTED',
    }

    broadcastEvent(event)
    if (result.playerId === getMyConnectionId()) applyTurnCommit(event)
  }

  const hostConnectionId = getMyConnectionId()
  if (hostConnectionId && !results.some((result) => result.playerId === hostConnectionId)) {
    useGameStore.setState({
      countries: canonicalState.countries,
      globalEvents: canonicalState.globalEvents,
      globalMarket: canonicalState.globalMarket,
      inflationNotification: canonicalState.inflationNotification,
      marketEvents: canonicalState.marketEvents,
      turn: canonicalState.turn,
      year: canonicalState.year,
    })
  }
}

function receiveTurnSubmission(event: PlayerTurnSubmittedEvent) {
  if (!isHost() || event.payload.turn !== useGameStore.getState().turn) return

  hostTurnCoordinator.submit(event.payload.connectionId, event.payload.turn, event.payload)
  commitReadyRoomTurn()
}

function receiveTurnCancellation(event: PlayerTurnCancelledEvent) {
  if (!isHost() || event.payload.turn !== useGameStore.getState().turn) return

  hostTurnCoordinator.cancel(event.payload.connectionId, event.payload.turn)
}

function handleMultiplayerEvent(event: MultiplayerEvent) {
  if (event.type === 'PLAYER_TURN_SUBMITTED') {
    receiveTurnSubmission(event)
    return
  }

  if (event.type === 'PLAYER_TURN_CANCELLED') {
    receiveTurnCancellation(event)
    return
  }

  if (event.type === 'ROOM_TURN_COMMITTED') {
    applyTurnCommit(event)
    return
  }

  const state = useGameStore.getState()
  if (event.toPlayerId && state.player && event.toPlayerId !== state.player.id) return

  switch (event.type) {
    case 'PARTNERSHIP_ACCEPTED':
      state.onPartnershipAccepted(event)
      break
    case 'PARTNERSHIP_UPDATED':
      state.onPartnershipUpdated(event)
      break
    case 'BUSINESS_CHANGE_PROPOSED':
      state.onBusinessChangeProposed(event)
      break
    case 'BUSINESS_CHANGE_APPROVED':
      state.onBusinessChangeApproved(event)
      break
    case 'BUSINESS_CHANGE_REJECTED':
      state.onBusinessChangeRejected(event)
      break
    case 'BUSINESS_UPDATED':
      state.onBusinessUpdated(event)
      break
    case 'JOB_OFFER_ACCEPTED':
      state.onJobOfferAccepted(event)
      break
    case 'OFFER_SENT':
      state.onOfferSent(event)
      break
    case 'OFFER_REJECTED':
      state.onOfferRejected(event)
      break
    case 'OFFER_ACCEPTED':
    case 'BUSINESS_SYNC':
      break
  }
}

export function enableMultiplayerSync() {
  const urlParams = new URLSearchParams(window.location.search)
  const room = urlParams.get('room')
  if (!room) return

  initMultiplayer(room)
  if (syncedRoomId === room) return

  unsubscribeEvents?.()
  unsubscribeReadiness?.()
  unsubscribeGameStatus?.()
  hostTurnCoordinator.clear()
  syncedRoomId = room

  setPlayerGameFinished(useGameStore.getState().gameStatus === 'ended')
  unsubscribeGameStatus = useGameStore.subscribe((state, previousState) => {
    if (state.gameStatus !== previousState.gameStatus) {
      setPlayerGameFinished(state.gameStatus === 'ended')
    }
  })
  unsubscribeEvents = subscribeToEvents(handleMultiplayerEvent)
  unsubscribeReadiness = subscribeToTurnReadyStatus((_ready, _total, allReady) => {
    if (allReady) commitReadyRoomTurn()
  })
}

export function resetRoomTurnSync() {
  hostTurnCoordinator.clear()
}
