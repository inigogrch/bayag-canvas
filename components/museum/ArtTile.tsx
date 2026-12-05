import type { ComponentPropsWithRef } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import styles from './museum.module.css'

export interface ArtTileProps {
  artwork: Artwork
  picked: boolean
  pickNumber: number | null
  canPick: boolean
  active: boolean
  controls: ComponentPropsWithRef<'button'> // spread on the root <button>
}

export function ArtTile({ artwork, picked, pickNumber, canPick, active, controls }: ArtTileProps) {
  return (
    <button
      type="button"
      className={styles.tile}
      aria-pressed={picked}
      aria-label={artwork.artist ? `${artwork.title}, ${artwork.artist}` : artwork.title}
      data-picked={picked}
      data-can-pick={canPick}
      data-active={active}
      {...controls}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail, already sized */}
      <img src={artwork.thumb} alt="" width={artwork.width} height={artwork.height} draggable={false} />
      {pickNumber !== null && <span className={styles.pickNumber}>{pickNumber}</span>}
    </button>
  )
}
