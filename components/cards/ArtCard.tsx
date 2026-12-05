'use client'

import type { Artwork } from '@/lib/contracts/artwork'
import { cardCopy } from '@/content/card-copy'
import { ENVELOPE_FONT } from '@/components/envelope/envelope.config'
import type { ArtStyle } from './cards.config'
import { HAND, INK, INK_SOFT, MONO, Sheet } from './Sheet'

const CAPTION: Record<ArtStyle, number> = { print: 30, polaroid: 50, label: 58 }

/** A print is made to its picture's proportions: the card's size follows the piece. */
export function artCardSize(artwork: Artwork, style: ArtStyle, width: number, border: number) {
  const ratio = artwork.width > 0 && artwork.height > 0 ? artwork.width / artwork.height : 0.8
  const aspect = Math.min(1.6, Math.max(0.62, ratio))
  const imgW = width - border * 2
  const imgH = Math.round(imgW / aspect)
  const caption = style === 'polaroid' ? Math.max(CAPTION.polaroid, border * 4) : CAPTION[style]
  const h = border + imgH + (style === 'polaroid' ? caption : border * 0.5 + caption)
  return { w: width, h: Math.round(h), imgW, imgH, caption }
}

export function artTitle(artwork: Artwork) {
  return artwork.title ?? cardCopy.untitled
}
export function artArtist(artwork: Artwork) {
  return artwork.artist ?? cardCopy.artistUnknown
}

const oneLine = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

/** One chosen piece as a printed card: image, then its title and artist. */
export function ArtCard({ artwork, style, width, border, seed, tone }: { artwork: Artwork; style: ArtStyle; width: number; border: number; seed: number; tone: number }) {
  const { w, h, imgW, imgH } = artCardSize(artwork, style, width, border)
  const title = artTitle(artwork)
  const artist = artArtist(artwork)
  const captionTop = border + imgH + (style === 'polaroid' ? 0 : border * 0.5)
  return (
    <Sheet w={w} h={h} seed={seed} salt={artwork.id} tone={tone}>
      {/* eslint-disable-next-line @next/next/no-img-element -- local catalog image, sized by the card */}
      <img
        src={artwork.thumb}
        alt=""
        draggable={false}
        style={{
          position: 'absolute',
          left: border,
          top: border,
          width: imgW,
          height: imgH,
          objectFit: 'cover',
          background: artwork.colors[0],
          mixBlendMode: 'multiply',
          filter: 'saturate(0.92) contrast(0.97)',
          boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,0.25)',
        }}
      />
      <div style={{ position: 'absolute', left: border, right: border, top: captionTop, color: INK }}>
        {style === 'print' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', columnGap: 8, alignItems: 'baseline', paddingTop: 2 }}>
            <span style={{ fontFamily: ENVELOPE_FONT, fontStyle: 'italic', fontSize: 11.5, ...oneLine }}>{title}</span>
            <span style={{ fontFamily: MONO, fontSize: 7.5, color: INK_SOFT }}>{artwork.dateText ?? ''}</span>
            <span style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: INK_SOFT, gridColumn: '1 / -1', ...oneLine }}>{artist}</span>
          </div>
        )}
        {style === 'polaroid' && (
          <div style={{ paddingTop: 6 }}>
            <div style={{ fontFamily: HAND, fontSize: 19, lineHeight: 1, ...oneLine }}>{title}</div>
            <div style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: '0.12em', textTransform: 'uppercase', color: INK_SOFT, marginTop: 4, ...oneLine }}>{artist}</div>
          </div>
        )}
        {style === 'label' && (
          <div style={{ borderTop: `0.5px solid ${INK_SOFT}`, paddingTop: 5 }}>
            <div style={{ fontFamily: ENVELOPE_FONT, fontStyle: 'italic', fontSize: 12.5, lineHeight: 1.15, ...oneLine }}>{title}</div>
            <div style={{ fontFamily: ENVELOPE_FONT, fontWeight: 600, fontSize: 10, marginTop: 2, ...oneLine }}>{artist}</div>
            <div style={{ fontFamily: MONO, fontSize: 7, color: INK_SOFT, marginTop: 3, ...oneLine }}>
              {[artwork.dateText, artwork.medium].filter(Boolean).join(' · ')}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  )
}
