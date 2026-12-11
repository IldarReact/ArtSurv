const HOST_SESSION_KEY_PREFIX = 'life_sim_host_'

type SessionStorageReader = Pick<Storage, 'getItem'>
type SessionStorageWriter = Pick<Storage, 'setItem'>

function getSessionStorage(): Storage | null {
  return typeof window === 'undefined' ? null : window.sessionStorage
}

export function markRoomCreator(roomId: string, storage?: SessionStorageWriter) {
  const targetStorage = storage ?? getSessionStorage()
  targetStorage?.setItem(`${HOST_SESSION_KEY_PREFIX}${roomId}`, 'true')
}

export function isRoomCreator(roomId: string, storage?: SessionStorageReader) {
  const targetStorage = storage ?? getSessionStorage()
  return targetStorage?.getItem(`${HOST_SESSION_KEY_PREFIX}${roomId}`) === 'true'
}
