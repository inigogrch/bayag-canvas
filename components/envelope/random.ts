export function hashSeed(seed: number, salt: string): number {
  let h = (2166136261 ^ seed) >>> 0
  for (let i = 0; i < salt.length; i++) {
    h ^= salt.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mulberry32(a: number) {
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Rand = () => number

export function rng(seed: number, salt: string): Rand {
  return mulberry32(hashSeed(seed, salt))
}

/** Seed for an SVG feTurbulence, derived from the config seed. */
export function turb(seed: number, salt: string): number {
  return hashSeed(seed, salt) % 9973
}

export function noise1D(rand: Rand) {
  const N = 256
  const v = Array.from({ length: N }, () => rand())
  return (x: number) => {
    const i = Math.floor(x)
    const f = x - i
    const a = v[((i % N) + N) % N]
    const b = v[(((i + 1) % N) + N) % N]
    const t = f * f * (3 - 2 * f)
    return a + (b - a) * t
  }
}
