// The image step that catalog:build and catalog:build:moma share: one 480 px wide WebP per
// piece, the source image's pixel size, its dominant colours and how much of it is drawn on.
import sharp from 'sharp'
import { dominantColors } from '@/lib/art/colors'

const THUMB_WIDTH = 480
const THUMB_QUALITY = 70
// Colours are taken from a small copy of the image; that is plenty for the dominant ones.
const COLOR_SAMPLE_SIZE = 96
// The ground of a picture is its median colour. It reads as bare paper when it is at least this
// light (0 to 255) and at most this far from grey (largest minus smallest channel): white, cream
// and pale tan paper, or the light grey behind a photographed object.
const PAPER_MIN_LIGHTNESS = 150
const PAPER_MAX_CHROMA = 80
// A pixel is ink when it is at least this far from the ground colour (distance in RGB).
const INK_MIN_DISTANCE = 80

export interface ImageOptions {
  // When false, an image narrower than 480 px keeps its own width.
  enlarge: boolean
}

// Writes the piece's WebP and reads its pixel size, dominant colours and ink share.
export async function processImage(source: string, thumbFile: string, { enlarge }: ImageOptions = { enlarge: true }) {
  const meta = await sharp(source).metadata()
  const { width, height } = meta.autoOrient
  const sample = await sharp(source)
    .autoOrient()
    .resize(COLOR_SAMPLE_SIZE, COLOR_SAMPLE_SIZE, { fit: 'inside' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  const colors = dominantColors(sample.data, sample.info.channels)
  const ink = inkShare(sample.data, sample.info.channels)
  await sharp(source)
    .autoOrient()
    .resize({ width: THUMB_WIDTH, withoutEnlargement: !enlarge })
    .webp({ quality: THUMB_QUALITY })
    .toFile(thumbFile)
  return { width, height, colors, ink }
}

// How much of the picture (0 to 1) is drawn on, as opposed to bare paper: the share of pixels
// that stand well apart from the ground colour. A pencil sketch, a typed sheet or a faint print
// scores near 0; a strong print in a wide white mount still scores well, because its black is far
// from the paper. A picture whose ground is not bare paper (a painted, dark or strongly coloured
// ground) scores 1.
export function inkShare(pixels: Uint8Array, channels: number): number {
  const count = Math.floor(pixels.length / channels)
  if (count === 0) return 1
  const ground = [0, 1, 2].map((c) => {
    const values = Array.from({ length: count }, (_, i) => pixels[i * channels + c]).sort((a, b) => a - b)
    return values[Math.floor(count / 2)]
  })
  const [gr, gg, gb] = ground
  const groundLightness = 0.299 * gr + 0.587 * gg + 0.114 * gb
  if (groundLightness < PAPER_MIN_LIGHTNESS || Math.max(...ground) - Math.min(...ground) > PAPER_MAX_CHROMA) return 1
  let ink = 0
  for (let i = 0; i < count; i++) {
    const p = i * channels
    if (Math.hypot(pixels[p] - gr, pixels[p + 1] - gg, pixels[p + 2] - gb) >= INK_MIN_DISTANCE) ink++
  }
  return ink / count
}
