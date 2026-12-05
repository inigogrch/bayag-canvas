import { describe, expect, it } from 'vitest'
import { createCatalog } from '@/lib/art/catalog'
import { artworks } from '@/tests/fixtures/artworks'
import { buildCard } from './build'
import { getFontPairing } from './fonts'
import { encodeCardPayload } from './link'
import { openCardLink } from './open'

const catalog = createCatalog(artworks)

describe('openCardLink', () => {
  it('rebuilds the card a link was made from: pieces in order, palette, facts, reading, fonts, names and lines', () => {
    const card = {
      ...buildCard([artworks[4], artworks[0], artworks[2]], { from: 'Ana', to: 'Sam', message: 'For the walk by the water.' }),
      reading: { name: 'Cool water', text: 'These pieces trade cold grounds for one warm glint.', traits: ['cool', 'quiet', 'gilded'] },
      fonts: getFontPairing('pairing-7'),
    }
    expect(openCardLink(encodeCardPayload(card), catalog)).toEqual({ ok: true, card })
  })

  it('rebuilds a card that was sent before its note was written', () => {
    const card = buildCard([artworks[1]], {})
    expect(openCardLink(encodeCardPayload(card), catalog)).toEqual({ ok: true, card })
  })

  it('says plainly when the link cannot be read', () => {
    expect(openCardLink('not-a-card-link', catalog)).toEqual({
      ok: false,
      message: 'This card link is damaged or incomplete, so the card cannot be opened.',
    })
  })

  it('treats a link that names the same piece twice as damaged', () => {
    const card = buildCard([artworks[0], artworks[1]])
    const twice = { ...card, pieces: [artworks[0], artworks[1], artworks[0]] }
    expect(openCardLink(encodeCardPayload(twice), catalog)).toEqual({
      ok: false,
      message: 'This card link is damaged or incomplete, so the card cannot be opened.',
    })
  })

  it('says how many of the pieces are no longer in the museum', () => {
    const card = buildCard(artworks.slice(0, 3))
    const smaller = createCatalog(artworks.slice(1))
    expect(openCardLink(encodeCardPayload(card), smaller)).toEqual({
      ok: false,
      message: '1 of the 3 pieces on this card is no longer in the museum, so the card cannot be opened.',
    })
    expect(openCardLink(encodeCardPayload(card), createCatalog([]))).toEqual({
      ok: false,
      message: 'The 3 pieces on this card are no longer in the museum, so the card cannot be opened.',
    })
    expect(openCardLink(encodeCardPayload(buildCard([artworks[0]])), smaller)).toEqual({
      ok: false,
      message: 'The piece on this card is no longer in the museum, so the card cannot be opened.',
    })
  })
})
