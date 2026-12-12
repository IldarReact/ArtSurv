import { authorizeBusinessUpdate } from '@/core/lib/business'
import {
  broadcastEvent,
  getMyConnectionId,
  getOnlinePlayers,
  initMultiplayer,
  isHost,
  setPlayerGameFinished,
  setPlayerIdentity,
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
import { processRoomTurnSubmissions } from '@/core/model/logic/turn/room-turn-processor'
import type { GameStore } from '@/core/model/slices/types'
import { BusinessUpdatedEventSchema } from '@/core/schemas/business-update.schema'
import type { Business } from '@/core/types/business.types'
import type { BusinessUpdateChanges } from '@/core/types/events.types'

import { useGameStore } from './store'

const hostTurnCoordinator = new HostTurnCoordinator<
  PlayerTurnSubmittedEvent['payload'],
  RoomTurnResultState
>()
const hostBusinessProposals = new Map<
  string,
  { approverId: string; businessId: string; initiatorId: string; isApproved: boolean }
>()
const hostBusinessRegistry = new Map<string, Business>()

let syncedRoomId: string | null = null
let unsubscribeEvents: (() => void) | null = null
let unsubscribeReadiness: (() => void) | null = null
let unsubscribeGameStatus: (() => void) | null = null

function registerHostBusiness(state: GameStore, business: Business) {
  if (!isHost()) return
  hostBusinessRegistry.set(business.id, business)
}

function registerHostBusinesses(state: GameStore) {
  if (!isHost() || !state.player) return
  for (const business of state.player.businesses) {
    registerHostBusiness(state, business)
  }
}

function trackBusinessProposal(event: MultiplayerEvent) {
  if (!isHost()) return

  if (event.type === 'BUSINESS_CHANGE_PROPOSED') {
    hostBusinessProposals.set(event.payload.proposalId, {
      approverId: event.toPlayerId ?? '',
      businessId: event.payload.businessId,
      initiatorId: event.payload.initiatorId,
      isApproved: false,
    })
  } else if (event.type === 'BUSINESS_CHANGE_APPROVED') {
    const proposal = hostBusinessProposals.get(event.payload.proposalId)
    if (
      proposal &&
      proposal.businessId === event.payload.businessId &&
      proposal.approverId === event.payload.approverId
    ) {
      proposal.isApproved = true
    }
  }
}

function isAssessmentOnlyBusinessUpdate(
  business: Business | undefined,
  changes: BusinessUpdateChanges,
): boolean {
  if (
    !business ||
    Object.keys(changes).length !== 1 ||
    !Array.isArray(changes.employees) ||
    changes.employees.length !== business.employees.length
  ) {
    return false
  }

  const existingEmployees = new Map(business.employees.map((employee) => [employee.id, employee]))
  return changes.employees.every((employee) => {
    const existing = existingEmployees.get(employee.id)
    return (
      existing !== undefined &&
      existing.name === employee.name &&
      existing.avatar === employee.avatar &&
      existing.role === employee.role &&
      existing.salary === employee.salary
    )
  })
}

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
  const results = hostTurnCoordinator.tryCommitBatch(
    turn,
    players.map((player) => player.clientId),
    new Set(players.filter((player) => player.turnReady).map((player) => player.clientId)),
    (submissions) => processRoomTurnSubmissions(sharedState, submissions),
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

  for (const business of event.payload.state.player?.businesses ?? []) {
    hostBusinessRegistry.set(business.id, business)
  }
  hostTurnCoordinator.submit(event.payload.connectionId, event.payload.turn, event.payload)
  commitReadyRoomTurn()
}

function receiveTurnCancellation(event: PlayerTurnCancelledEvent) {
  if (!isHost() || event.payload.turn !== useGameStore.getState().turn) return

  hostTurnCoordinator.cancel(event.payload.connectionId, event.payload.turn)
}

function handleBusinessUpdated(event: Extract<MultiplayerEvent, { type: 'BUSINESS_UPDATED' }>) {
  const state = useGameStore.getState()
  const roomPlayers = getOnlinePlayers()

  if (!isHost()) {
    if (event.toPlayerId && state.player?.id !== event.toPlayerId) return
    const hostPlayerId = roomPlayers.find((player) => player.isHost)?.playerId
    if (event.payload.authoritative && event.fromPlayerId === hostPlayerId) {
      state.onBusinessUpdated(event)
    }
    return
  }

  const parsedEvent = BusinessUpdatedEventSchema.safeParse(event)
  if (!parsedEvent.success) {
    if (
      state.player &&
      typeof event.fromPlayerId === 'string' &&
      typeof event.payload.businessId === 'string'
    ) {
      broadcastEvent({
        fromPlayerId: state.player.id,
        payload: {
          businessId: event.payload.businessId,
          reason: 'Обновление бизнеса имеет неверный формат.',
        },
        toPlayerId: event.fromPlayerId,
        type: 'BUSINESS_UPDATE_REJECTED',
      })
    }
    state.pushNotification({
      message: 'Получено некорректное обновление бизнеса; изменение не применено.',
      title: 'Обновление бизнеса отклонено',
      type: 'error',
    })
    return
  }
  if (parsedEvent.data.payload.authoritative || !state.player) return

  const business =
    state.player.businesses.find((item) => item.id === parsedEvent.data.payload.businessId) ??
    hostBusinessRegistry.get(parsedEvent.data.payload.businessId)
  const proposalId = parsedEvent.data.payload.approvedProposalId
  const trackedProposal = proposalId ? hostBusinessProposals.get(proposalId) : undefined
  const storedProposal = proposalId
    ? state.businessProposals.find((item) => item.id === proposalId)
    : undefined
  const storedProposalProof = storedProposal
    ? {
        approverId: parsedEvent.data.fromPlayerId,
        businessId: storedProposal.businessId,
        initiatorId: storedProposal.initiatorId,
        isApproved: storedProposal.status === 'approved',
      }
    : undefined
  const proposal =
    trackedProposal?.isApproved === true
      ? trackedProposal
      : storedProposalProof?.isApproved
        ? storedProposalProof
        : (trackedProposal ?? storedProposalProof)
  const authorization = authorizeBusinessUpdate({
    actorId: parsedEvent.data.fromPlayerId,
    approvedProposal: proposal,
    assessmentOnlyUpdate: isAssessmentOnlyBusinessUpdate(
      business,
      parsedEvent.data.payload.changes,
    ),
    business,
    connectedPlayerIds: new Set(
      roomPlayers.flatMap((player) => (player.playerId ? [player.playerId] : [])),
    ),
    hostPlayerId: state.player.id,
    requestedProposalId: proposalId,
    targetPlayerId: parsedEvent.data.toPlayerId,
  })
  if (!authorization.allowed) {
    broadcastEvent({
      fromPlayerId: state.player.id,
      payload: {
        businessId: parsedEvent.data.payload.businessId,
        reason: authorization.reason ?? 'Недостаточно прав для изменения бизнеса.',
      },
      toPlayerId: parsedEvent.data.fromPlayerId,
      type: 'BUSINESS_UPDATE_REJECTED',
    })
    return
  }

  if (proposalId && proposal?.isApproved) hostBusinessProposals.delete(proposalId)

  state.onBusinessUpdated(event)
  const updatedBusiness = state.player.businesses.find(
    (item) => item.id === parsedEvent.data.payload.businessId,
  )
  if (updatedBusiness) registerHostBusiness(state, updatedBusiness)

  broadcastEvent({
    ...event,
    fromPlayerId: state.player.id,
    payload: {
      ...event.payload,
      authoritative: true,
    },
  })
}

function handleMultiplayerEvent(event: MultiplayerEvent) {
  if (event.type === 'BUSINESS_SYNC') {
    if (isHost()) {
      hostBusinessRegistry.set(event.payload.business.id, event.payload.business)
    }
  }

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

  if (event.type === 'BUSINESS_UPDATED') {
    handleBusinessUpdated(event)
    return
  }

  trackBusinessProposal(event)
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
    case 'BUSINESS_UPDATE_REJECTED':
      state.pushNotification({
        message: event.payload.reason,
        title: 'Действие с бизнесом отклонено',
        type: 'error',
      })
      break
    case 'DEAL_PROPOSED':
    case 'DEAL_ACCEPTANCE_REQUESTED':
    case 'DEAL_COMMITTED':
    case 'DEAL_REJECTED':
    case 'DEAL_CANCELLED':
    case 'DEAL_FAILED':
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
  hostBusinessProposals.clear()
  hostBusinessRegistry.clear()
  syncedRoomId = room

  registerHostBusinesses(useGameStore.getState())
  setPlayerGameFinished(useGameStore.getState().gameStatus === 'ended')
  setPlayerIdentity(useGameStore.getState().player?.id ?? null)
  unsubscribeGameStatus = useGameStore.subscribe((state, previousState) => {
    if (state.gameStatus !== previousState.gameStatus) {
      setPlayerGameFinished(state.gameStatus === 'ended')
    }
    if (state.player?.id !== previousState.player?.id) {
      setPlayerIdentity(state.player?.id ?? null)
    }
  })
  unsubscribeEvents = subscribeToEvents(handleMultiplayerEvent)
  unsubscribeReadiness = subscribeToTurnReadyStatus((_ready, _total, allReady) => {
    if (allReady) commitReadyRoomTurn()
  })
}

export function resetRoomTurnSync() {
  hostTurnCoordinator.clear()
  hostBusinessRegistry.clear()
}
