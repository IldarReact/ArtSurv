// core/lib/multiplayer/index.ts
import { createClient, type JsonObject, type Room } from '@liveblocks/client'

import type { MultiplayerEvent, OnlinePlayer as Player } from './multiplayer.types'
import { isRoomCreator } from './room-identity'

interface Presence extends JsonObject {
  color: string
  finalScore: number | null
  gameFinished: boolean
  gameStarted: boolean
  isHost: boolean
  isReady: boolean
  name: string
  playerId: string | null
  selectedCountryId: string
  selectedArchetype: string | null
  turnReady: boolean
}

const RADIX_36 = 36
const ID_SLICE_START = 2
const ID_SLICE_END = 10
const NAME_SLICE_START = -4

type RoomInstance = Room<
  Presence,
  JsonObject,
  JsonObject,
  MultiplayerEvent,
  Record<string, string | number | boolean | undefined>
>

let client: ReturnType<typeof createClient> | null = null
let roomInstance: RoomInstance | null = null
let activeRoomId: string | null = null
let leaveRoom: (() => void) | null = null

function getClient() {
  if (!client) {
    const publicKey = process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY
    if (!publicKey) {
      // console.warn(
      //   'NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY is not set. Multiplayer features are disabled.',
      // )
      return null
    }
    client = createClient({
      publicApiKey: publicKey,
    })
  }
  return client
}

export function initMultiplayer(inputRoomId?: string, isCreator?: boolean): string {
  const id = inputRoomId ?? Math.random().toString(RADIX_36).slice(ID_SLICE_START, ID_SLICE_END)
  const creator = isCreator ?? isRoomCreator(id)

  if (typeof window !== 'undefined') {
    const url = new URL(window.location.href)
    url.searchParams.set('room', id)
    window.history.replaceState({}, '', url.toString())
  }

  if (roomInstance && activeRoomId === id) {
    if (creator && !isHost()) {
      roomInstance.updatePresence({ isHost: true })
    }
    return id
  }

  leaveRoom?.()
  roomInstance = null
  activeRoomId = null
  leaveRoom = null

  const HSL_MAX_HUE = 360
  const randomColor = `hsl(${String(Math.random() * HSL_MAX_HUE)}, 70%, 60%)`
  const randomName = `Игрок ${String(Date.now()).slice(NAME_SLICE_START)}`

  const clientInstance = getClient()
  if (!clientInstance) {
    // console.info('[Multiplayer] Liveblocks client not available — multiplayer disabled')
    return id
  }

  const { leave, room } = clientInstance.enterRoom<
    Presence,
    JsonObject,
    MultiplayerEvent,
    Record<string, string | number | boolean | undefined>
  >(id, {
    initialPresence: {
      color: randomColor,
      finalScore: null,
      gameFinished: false,
      gameStarted: false,
      isHost: creator,
      isReady: false,
      name: randomName,
      playerId: null,
      selectedArchetype: null,
      selectedCountryId: 'us',
      turnReady: false,
    },
  })

  roomInstance = room as unknown as RoomInstance
  activeRoomId = id
  leaveRoom = leave

  return id
}

export const isMultiplayerActive = () => !!roomInstance

export function isMultiplayerRoom(): boolean {
  if (roomInstance) return true
  if (typeof window === 'undefined') return false

  return new URLSearchParams(window.location.search).has('room')
}

export const isHost = (): boolean => {
  if (!roomInstance) return false
  const self = roomInstance.getSelf()
  return self?.presence.isHost ?? false
}

export const getMyConnectionId = () => {
  if (!roomInstance) return null
  const self = roomInstance.getSelf()
  return self ? String(self.connectionId) : null
}

export function getOnlinePlayers(): Player[] {
  if (!roomInstance) return []

  const others = roomInstance.getOthers()
  const self = roomInstance.getSelf()

  const players: Player[] = others.map((other) => ({
    clientId: String(other.connectionId),
    color: other.presence.color,
    finalScore: other.presence.finalScore ?? null,
    gameFinished: other.presence.gameFinished,
    gameStarted: other.presence.gameStarted,
    isHost: other.presence.isHost,
    isLocal: false,
    isReady: other.presence.isReady,
    name: other.presence.name,
    playerId: other.presence.playerId ?? null,
    selectedArchetype: other.presence.selectedArchetype,
    selectedCountryId: other.presence.selectedCountryId,
    turnReady: other.presence.turnReady,
  }))

  if (self) {
    players.unshift({
      clientId: String(self.connectionId),
      color: self.presence.color,
      finalScore: self.presence.finalScore ?? null,
      gameFinished: self.presence.gameFinished,
      gameStarted: self.presence.gameStarted,
      isHost: self.presence.isHost,
      isLocal: true,
      isReady: self.presence.isReady,
      name: self.presence.name,
      playerId: self.presence.playerId ?? null,
      selectedArchetype: self.presence.selectedArchetype,
      selectedCountryId: self.presence.selectedCountryId,
      turnReady: self.presence.turnReady,
    })
  }

  return players
}

export function setPlayerName(name: string) {
  if (!roomInstance) return
  roomInstance.updatePresence({ name })
}

export function setPlayerIdentity(playerId: string | null) {
  if (!roomInstance) return
  roomInstance.updatePresence({ playerId })
}

export function setFinalScore(finalScore: number | null) {
  if (!roomInstance) return
  roomInstance.updatePresence({ finalScore })
}

export function subscribeToFinalScoreChanges(callback: () => void): () => void {
  if (!roomInstance)
    return () => {
      // no-op when multiplayer is disabled
    }
  return roomInstance.subscribe('others', callback)
}

export function subscribeToPresenceChanges(callback: () => void): () => void {
  if (!roomInstance)
    return () => {
      // no-op when multiplayer is disabled
    }

  const unsubscribeOthers = roomInstance.subscribe('others', callback)
  const unsubscribeSelf = roomInstance.subscribe('my-presence', callback)
  return () => {
    unsubscribeOthers()
    unsubscribeSelf()
  }
}

export function setPlayerReady(ready: boolean) {
  if (!roomInstance) return
  roomInstance.updatePresence({ isReady: ready })
}

export function setPlayerGameFinished(gameFinished: boolean) {
  if (!roomInstance) return
  roomInstance.updatePresence({ gameFinished })
}

export function setTurnReady(ready: boolean) {
  if (!roomInstance) return
  roomInstance.updatePresence({ turnReady: ready })
}

export function setSelectedArchetype(archetype: string | null) {
  if (!roomInstance) return
  roomInstance.updatePresence({ selectedArchetype: archetype })
}

export function setSelectedCountry(countryId: string) {
  if (!roomInstance || !isHost()) return
  roomInstance.updatePresence({ selectedCountryId: countryId })
}

export function startGame(countryId: string) {
  if (!roomInstance) return
  if (!isHost()) {
    // console.warn('Only host can start the game')
    return
  }
  roomInstance.updatePresence({
    gameFinished: false,
    gameStarted: true,
    selectedCountryId: countryId,
  })
}

function subscribeToPlayersReady(
  readyField: 'isReady' | 'turnReady',
  callback: (readyCount: number, totalPlayers: number, allReady: boolean) => void,
  includeSelf = true,
): () => void {
  if (!roomInstance)
    return () => {
      /* no-op */
    }

  const handler = () => {
    const players = getOnlinePlayers()
    const activePlayers =
      readyField === 'turnReady' ? players.filter((player) => !player.gameFinished) : players
    const readyCount = activePlayers.filter((p) => p[readyField]).length
    const totalPlayers = activePlayers.length
    const allReady = totalPlayers > 0 && readyCount === totalPlayers

    callback(readyCount, totalPlayers, allReady)
  }

  const unsubscribeOthers = roomInstance.subscribe('others', handler)
  const unsubscribeSelf = includeSelf
    ? roomInstance.subscribe('my-presence', handler)
    : () => {
        /* no-op */
      }
  handler()

  return () => {
    unsubscribeOthers()
    unsubscribeSelf()
  }
}

export function subscribeToReadyStatus(
  callback: (readyCount: number, totalPlayers: number, allReady: boolean) => void,
): () => void {
  return subscribeToPlayersReady('isReady', callback, false)
}

export function subscribeToTurnReadyStatus(
  callback: (readyCount: number, totalPlayers: number, allReady: boolean) => void,
): () => void {
  return subscribeToPlayersReady('turnReady', callback, true)
}

export function subscribeToGameStart(callback: () => void): () => void {
  if (!roomInstance)
    return () => {
      /* no-op */
    }

  const handler = () => {
    const players = getOnlinePlayers()
    const hostPlayer = players.find((p) => p.isHost)

    if (hostPlayer?.gameStarted) {
      callback()
    }
  }

  const unsubscribe = roomInstance.subscribe('others', handler)
  const unsubscribeSelf = roomInstance.subscribe('my-presence', handler)

  return () => {
    unsubscribe()
    unsubscribeSelf()
  }
}

export function syncTurnAdvance() {
  if (!roomInstance)
    return () => {
      /* no-op */
    }
  return () => {
    /* no-op */
  }
}

export function triggerTurnAdvance() {
  // Не используем
}

export function broadcastEvent(event: MultiplayerEvent) {
  if (!roomInstance) return
  if (isHost() && event.type === 'BUSINESS_UPDATED') {
    roomInstance.broadcastEvent({
      ...event,
      payload: {
        ...event.payload,
        authoritative: true,
      },
    })
    return
  }
  roomInstance.broadcastEvent(event)
}

export function subscribeToEvents(callback: (event: MultiplayerEvent) => void): () => void {
  if (!roomInstance)
    return () => {
      /* no-op */
    }
  return roomInstance.subscribe('event', ({ event }: { event: MultiplayerEvent }) => {
    callback(event)
  })
}

export const getSharedState = () => ({
  getStorage: () => null,
  setStorage: () => {
    // Не используем storage
  },
  subscribeToPresenceChanges: (cb: () => void) => {
    if (!roomInstance)
      return () => {
        /* no-op */
      }
    return roomInstance.subscribe('others', cb)
  },
  subscribeToStorageChanges: (cb: () => void) => {
    if (!roomInstance)
      return () => {
        /* no-op */
      }
    return roomInstance.subscribe('others', cb)
  },
})
