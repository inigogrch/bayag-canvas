// The image step that catalog:build and catalog:build:moma share: one 480 px wide WebP per
// piece, the source image's pixel size, its dominant colours and how pale it is.
import sharp from 'sharp'
import { dominantColors } from '@/lib/art/colors'

const THUMB_WIDTH = 480
const THUMB_QUALITY = 70
// Colours are taken from a small copy of the image; that is plenty for the dominant ones.
const COLOR_SAMPLE_SIZE = 96
// A pixel reads as bare paper when it is this light (0 to 255) and this close to grey
// (largest minus smallest channel).
const PAPER_MIN_LIGHTNESS = 175
const PAPER_MAX_CHROMA = 40

export interface ImageOptions {
  // When false, an image narrower than 480 px keeps its own width.
  enlarge: boolean
}

// Writes the piece's WebP and reads its pixel size, dominant colours and pale share.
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
  const pale = paleShare(sample.data, sample.info.channels)
  await sharp(source)
    .autoOrient()
    .resize({ width: THUMB_WIDTH, withoutEnlargement: !enlarge })
    .webp({ quality: THUMB_QUALITY })
    .toFile(thumbFile)
  return { width, height, colors, pale }
}

// The share of the picture (0 to 1) that is light and nearly grey: bare paper. A pencil sketch
// on white paper, a typed sheet or a faint print scores high; a painting, a poster or a strong
// black print scores low.
export function paleShare(pixels: Uint8Array, channels: number): number {
  let paper = 0
  let total = 0
  for (let i = 0; i + 2 < pixels.length; i += channels) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]]
    const lightness = 0.299 * r + 0.587 * g + 0.114 * b
    if (lightness >= PAPER_MIN_LIGHTNESS && Math.max(r, g, b) - Math.min(r, g, b) <= PAPER_MAX_CHROMA) paper++
    total++
  }
  return total ? paper / total : 0
}
