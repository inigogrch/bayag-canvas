import { inkColor, type EnvelopeConfig } from './config'
import { useSvgId } from './Paper'
import { InkFilter, Inked, PostageArt, PostmarkArt, SealArt } from './Stamp'

interface Props {
  cfg: EnvelopeConfig
  /** Where the seal (or the postage stamp) is centred, in this sheet's coordinates. */
  x: number
  y: number
  shape: 'quatrefoil' | 'circle'
  /** Leave out the stamp wherever this path covers (the part that landed on another sheet). */
  excludeD?: string
}

/**
 * The stamp as it lands on one sheet. Filters use fixed salts, so the same stamp drawn on two
 * sheets in the same coordinates breaks up identically and the halves meet cleanly.
 */
export function StampMarks({ cfg, x, y, shape, excludeD }: Props) {
  const id = useSvgId()
  const S = cfg.stampSize
  const rot = cfg.stampRotation
  const fSeal = `seal${id}`
  const fPost = `post${id}`
  const fMark = `mark${id}`
  const mask = `ex${id}`
  const P = S * 1.15
  return (
    <>
      <defs>
        <InkFilter id={fSeal} seed={cfg.seed} salt="seal" spread={cfg.inkSpread} breakup={cfg.inkBreakup} />
        <InkFilter id={fPost} seed={cfg.seed} salt="postage" spread={0.08} breakup={0.06} />
        <InkFilter id={fMark} seed={cfg.seed} salt="postmark" spread={cfg.inkSpread} breakup={Math.min(1, cfg.inkBreakup + 0.25)} />
        {excludeD && (
          <mask id={mask} maskUnits="userSpaceOnUse" x="-600" y="-600" width="2000" height="2000">
            <rect x="-600" y="-600" width="2000" height="2000" fill="#fff" />
            <path d={excludeD} fill="#000" />
          </mask>
        )}
      </defs>
      <g mask={excludeD ? `url(#${mask})` : undefined}>
        {cfg.stampKind === 'seal' ? (
          <Inked filterId={fSeal} opacity={cfg.inkAmount}>
            <g transform={`translate(${x} ${y}) rotate(${rot})`}>
              <SealArt size={S} shape={shape} color={inkColor(cfg)} uid={`sa${id}`} />
            </g>
          </Inked>
        ) : (
          <>
            <g transform={`translate(${x} ${y}) rotate(${rot * 0.25})`}>
              <PostageArt size={P} cfg={cfg} uid={`pa${id}`} inkFilter={fPost} />
            </g>
            {cfg.postmark && (
              <Inked filterId={fMark} opacity={cfg.inkAmount * 0.85}>
                <g transform={`translate(${x - P * 0.24} ${y + P * 0.08}) rotate(${rot})`}>
                  <PostmarkArt size={P} uid={`pm${id}`} />
                </g>
              </Inked>
            )}
          </>
        )}
      </g>
    </>
  )
}
