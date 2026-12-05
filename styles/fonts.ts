import {
  Atkinson_Hyperlegible,
  Caveat,
  Cormorant_Garamond,
  Courier_Prime,
  EB_Garamond,
  Fraunces,
  Geist,
  IBM_Plex_Sans,
  Instrument_Serif,
  Karla,
  Libre_Baskerville,
  Libre_Franklin,
  Newsreader,
  Noto_Sans,
  Playfair_Display,
  Shippori_Mincho,
  Source_Sans_3,
  Zen_Old_Mincho,
} from 'next/font/google'

// The only file that imports next/font, and only app/layout.tsx imports it. The card reads
// these variables through the plain map in lib/card/fonts.ts, which must stay free of next/font.
// Every curated family, loaded on demand (not preloaded): a family downloads only
// when something on the page uses it. Each one sets a CSS variable on <html>.
const shipporiMincho = Shippori_Mincho({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-shippori-mincho', preload: false, display: 'swap' })
const ibmPlexSans = IBM_Plex_Sans({ subsets: ['latin'], variable: '--font-ibm-plex-sans', preload: false, display: 'swap' })
const zenOldMincho = Zen_Old_Mincho({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-zen-old-mincho', preload: false, display: 'swap' })
const notoSans = Noto_Sans({ subsets: ['latin'], variable: '--font-noto-sans', preload: false, display: 'swap' })
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', preload: false, display: 'swap' })
const sourceSans3 = Source_Sans_3({ subsets: ['latin'], variable: '--font-source-sans-3', preload: false, display: 'swap' })
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', preload: false, display: 'swap' })
const atkinsonHyperlegible = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-atkinson-hyperlegible', preload: false, display: 'swap' })
const instrumentSerif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-instrument-serif', preload: false, display: 'swap' })
const geist = Geist({ subsets: ['latin'], variable: '--font-geist', preload: false, display: 'swap' })
const playfairDisplay = Playfair_Display({ subsets: ['latin'], variable: '--font-playfair-display', preload: false, display: 'swap' })
const cormorantGaramond = Cormorant_Garamond({ subsets: ['latin'], variable: '--font-cormorant-garamond', preload: false, display: 'swap' })
const karla = Karla({ subsets: ['latin'], variable: '--font-karla', preload: false, display: 'swap' })
const libreBaskerville = Libre_Baskerville({ subsets: ['latin'], variable: '--font-libre-baskerville', preload: false, display: 'swap' })
// The envelope's print, not one of the card's pairings.
const ebGaramond = EB_Garamond({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-eb-garamond', preload: false, display: 'swap' })
// The cards' typewriter labels and the sender's handwritten lines.
const courierPrime = Courier_Prime({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-courier-prime', preload: false, display: 'swap' })
const caveat = Caveat({ subsets: ['latin'], variable: '--font-caveat', preload: false, display: 'swap' })
const libreFranklin = Libre_Franklin({ subsets: ['latin'], variable: '--font-libre-franklin', preload: false, display: 'swap' })

// Class names to put on <html> so every font variable is defined.
export const fontVariables = [
  shipporiMincho, ibmPlexSans, zenOldMincho, notoSans, newsreader, sourceSans3, fraunces,
  atkinsonHyperlegible, instrumentSerif, geist, playfairDisplay, cormorantGaramond, karla,
  libreBaskerville, libreFranklin, ebGaramond, courierPrime, caveat,
].map((font) => font.variable).join(' ')

