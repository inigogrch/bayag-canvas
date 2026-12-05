// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CAMERA_KEY, PICKS_KEY, forgetPicks } from './picks'

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
})

describe('forgetPicks', () => {
  it('keeps the keys the wall has always saved under', () => {
    expect(PICKS_KEY).toBe('museum-card:picks')
    expect(CAMERA_KEY).toBe('museum-card:camera')
  })

  it('forgets the picks and leaves the place on the wall', () => {
    sessionStorage.setItem(PICKS_KEY, JSON.stringify(['met-1', 'met-2']))
    sessionStorage.setItem(CAMERA_KEY, JSON.stringify({ x: 1, y: 2 }))
    forgetPicks()
    expect(sessionStorage.getItem(PICKS_KEY)).toBeNull()
    expect(sessionStorage.getItem(CAMERA_KEY)).not.toBeNull()
  })

  it('does not throw when storage is switched off', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Storage is disabled', 'SecurityError')
    })
    expect(() => forgetPicks()).not.toThrow()
  })
})
