import { describe, expect, it, vi } from 'vitest'

import { isRoomCreator, markRoomCreator } from './room-identity'

describe('room creator identity', () => {
  it('marks only the room creator in session storage', () => {
    const values = new Map<string, string>()
    const storage = {
      getItem: vi.fn((key: string) => values.get(key) ?? null),
      setItem: vi.fn((key: string, value: string) => values.set(key, value)),
    }

    markRoomCreator('room-1', storage)

    expect(isRoomCreator('room-1', storage)).toBe(true)
    expect(isRoomCreator('room-2', storage)).toBe(false)
  })

  it('does not mark a joining player as creator by default', () => {
    const storage = { getItem: vi.fn(() => null) }

    expect(isRoomCreator('room-1', storage)).toBe(false)
  })
})
