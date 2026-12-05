import type { Metadata, Viewport } from 'next'
import { Agentation } from 'agentation'
import { fontVariables } from '@/styles/fonts'
import './globals.css'

export const metadata: Metadata = {
  title: 'Bayag Canvas',
  description: 'Walk an endless museum, pick up to five pieces, and get a card made from them.',
}

export const viewport: Viewport = {
  themeColor: '#151412',
  colorScheme: 'dark',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        {children}
        {/* Annotation toolbar for design feedback; development only. */}
        {process.env.NODE_ENV === 'development' && <Agentation />}
      </body>
    </html>
  )
}
