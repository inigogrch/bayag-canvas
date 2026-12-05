// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import type { FoldState, ReadingStatus } from '@/lib/contracts/flow'
import { sampleCard } from '@/tests/fixtures/card'

// Motion reads the reduced-motion preference once, when it is first asked, so the preference is
// set before CardScene (and motion with it) is loaded.
vi.stubGlobal(
  'matchMedia',
  (query: string) =>
    ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    }) as unknown as MediaQueryList,
)
const { CardScene } = await import('./CardScene')

afterEach(cleanup)

const noop = () => {}
const reading: ReadingStatus = { status: 'ready' }

function scene(fold: FoldState) {
  return (
    <CardScene card={sampleCard()} fold={fold} reading={reading} onOpen={noop} onClose={noop} onFlip={noop}
      onRetryReading={noop} />
  )
}

describe('CardScene under reduced motion', () => {
  it('moves every part straight to where the fold state puts it, with no swing', async () => {
    const { container, rerender } = render(scene('closed'))
    const transform = (part: string) => (container.querySelector(`[data-part="${part}"]`) as HTMLElement).style.transform
    const oneFrame = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve))))

    rerender(scene('open'))
    await oneFrame()
    expect(transform('cover')).toBe('rotateY(-180deg)')
    expect(transform('card')).toBe('none')

    rerender(scene('back'))
    await oneFrame()
    expect(transform('cover')).toBe('none')
    expect(transform('card')).toBe('rotateY(180deg)')

    rerender(scene('closed'))
    await oneFrame()
    expect(transform('cover')).toBe('none')
    expect(transform('card')).toBe('none')
  })
})
