// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { Envelope } from './Envelope'

afterEach(cleanup)

const sealed = () =>
  render(
    <Envelope open={false} onOpen={() => {}} to="Ada" from="Sam" titles={['Harbour at first light']} sources={['met']}>
      <div />
    </Envelope>,
  ).container

describe('Envelope painting', () => {
  it('draws each paper texture once as a seeded image, not as live filters', () => {
    const container = sealed()
    const images = [...container.querySelectorAll('image')].map((i) => i.getAttribute('href') ?? '')
    // The base sheet plus both faces of four flaps.
    expect(images).toHaveLength(9)
    for (const href of images) {
      expect(href.startsWith('data:image/svg+xml')).toBe(true)
      expect(decodeURIComponent(href)).toContain('feTurbulence')
    }
    expect(container.querySelector('rect[filter]')).toBeNull()

    // The same envelope always draws the same paper.
    cleanup()
    expect([...sealed().querySelectorAll('image')].map((i) => i.getAttribute('href'))).toEqual(images)
  })

  it('puts no CSS filter on anything that turns or fades', () => {
    const container = sealed()
    const filtered = [...container.querySelectorAll('[style]')].filter((e) => /(^|;|\s)filter:/.test(e.getAttribute('style') ?? ''))
    // Only the card slot keeps its drop shadow; it stays still while the flaps open.
    expect(filtered).toHaveLength(1)
    expect(filtered[0].hasAttribute('inert')).toBe(true)
  })
})
