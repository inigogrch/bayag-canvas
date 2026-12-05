// Shadows and textures drawn once as flat images. A moving layer that only carries images can be
// slid, rotated and faded by the compositor; nothing in it has to be filtered again every frame.

export function svgUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** An image placed `pad` px outside the box it belongs to on every side. */
export interface Padded {
  src: string
  pad: number
}

/**
 * The shadow a CSS `drop-shadow(dx dy blur color)` casts from an opaque shape `d` drawn in a w × h
 * box: the shape offset and blurred (a drop-shadow's blur length is the Gaussian's standard deviation).
 */
export function dropShadowImage(d: string, w: number, h: number, dx: number, dy: number, blur: number, color: string): Padded {
  const pad = Math.ceil(3 * blur + Math.max(Math.abs(dx), Math.abs(dy))) + 2
  const W = w + 2 * pad
  const H = h + 2 * pad
  return {
    pad,
    src: svgUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-pad} ${-pad} ${W} ${H}">` +
        `<filter id="b" filterUnits="userSpaceOnUse" x="${-pad}" y="${-pad}" width="${W}" height="${H}"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
        `<path d="${d}" fill="${color}" transform="translate(${dx} ${dy})" filter="url(#b)"/>` +
        '</svg>',
    ),
  }
}

/** A w × h box filled with a black gradient (stops of [offset, alpha]) and blurred like CSS `blur(px)`. */
export function blurredGradientImage(w: number, h: number, toward: 'left' | 'right' | 'top' | 'bottom', stops: [number, number][], blur: number): Padded {
  const pad = Math.ceil(3 * blur) + 2
  const W = w + 2 * pad
  const H = h + 2 * pad
  const [x1, y1, x2, y2] = { right: [0, 0, 1, 0], left: [1, 0, 0, 0], bottom: [0, 0, 0, 1], top: [0, 1, 0, 0] }[toward]
  return {
    pad,
    src: svgUrl(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-pad} ${-pad} ${W} ${H}">` +
        `<linearGradient id="g" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">` +
        stops.map(([o, a]) => `<stop offset="${o}" stop-color="#000" stop-opacity="${a}"/>`).join('') +
        '</linearGradient>' +
        `<filter id="b" filterUnits="userSpaceOnUse" x="${-pad}" y="${-pad}" width="${W}" height="${H}"><feGaussianBlur stdDeviation="${blur}"/></filter>` +
        `<rect width="${w}" height="${h}" fill="url(#g)" filter="url(#b)"/>` +
        '</svg>',
    ),
  }
}

/** Places a padded image so it lines up with its w × h box. */
export function paddedStyle({ src, pad }: Padded, w: number, h: number) {
  return {
    position: 'absolute',
    left: -pad,
    top: -pad,
    width: w + 2 * pad,
    height: h + 2 * pad,
    backgroundImage: `url("${src}")`,
    backgroundSize: '100% 100%',
    pointerEvents: 'none',
  } as const
}
