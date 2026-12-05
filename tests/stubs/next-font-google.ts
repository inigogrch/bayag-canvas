// Stand-in for next/font/google in tests: the real loaders only run inside the Next.js compiler.
interface FontOptions { variable?: string }

function loader(family: string) {
  return (options: FontOptions = {}) => ({
    className: `font-${family}`,
    variable: options.variable ? `variable${options.variable}` : '',
    style: { fontFamily: family },
  })
}

export const Atkinson_Hyperlegible = loader('Atkinson Hyperlegible')
export const Cormorant_Garamond = loader('Cormorant Garamond')
export const Fraunces = loader('Fraunces')
export const Geist = loader('Geist')
export const IBM_Plex_Sans = loader('IBM Plex Sans')
export const Instrument_Serif = loader('Instrument Serif')
export const Karla = loader('Karla')
export const Libre_Baskerville = loader('Libre Baskerville')
export const Libre_Franklin = loader('Libre Franklin')
export const Newsreader = loader('Newsreader')
export const Noto_Sans = loader('Noto Sans')
export const Playfair_Display = loader('Playfair Display')
export const Shippori_Mincho = loader('Shippori Mincho')
export const Source_Sans_3 = loader('Source Sans 3')
export const Zen_Old_Mincho = loader('Zen Old Mincho')
