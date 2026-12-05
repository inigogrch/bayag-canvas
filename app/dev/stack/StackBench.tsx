'use client'

import { useState } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import { PicksBoard } from '@/components/flow/PicksBoard'
import { stackConfig, type StackConfig } from '@/components/flow/stack.config'

const knobs: { key: keyof StackConfig; label: string; min: number; max: number; step: number; hint?: string }[] = [
  { key: 'frontHeight', label: 'Front size', min: 0.3, max: 0.85, step: 0.01, hint: 'share of the page height' },
  { key: 'frontMaxWidth', label: 'Front max width', min: 0.3, max: 0.9, step: 0.01, hint: 'share of the page width' },
  { key: 'backScale', label: 'Behind: size', min: 0.5, max: 1, step: 0.01, hint: 'each one smaller than the last' },
  { key: 'peekX', label: 'Behind: shift right', min: -60, max: 60, step: 1, hint: 'px per piece' },
  { key: 'peekY', label: 'Behind: shift down', min: -60, max: 60, step: 1, hint: 'px per piece' },
  { key: 'backTilt', label: 'Behind: tilt', min: 0, max: 12, step: 0.5, hint: 'degrees, alternating' },
  { key: 'backDim', label: 'Behind: brightness', min: 0, max: 1, step: 0.01 },
  { key: 'visibleBehind', label: 'Behind: how many show', min: 0, max: 4, step: 1 },
]

export function StackBench({ pieces }: { pieces: Artwork[] }) {
  const [cfg, setCfg] = useState<StackConfig>(stackConfig)
  const [count, setCount] = useState(4)
  const [making, setMaking] = useState(true)
  const [round, setRound] = useState(0)
  const [copied, setCopied] = useState(false)
  const json = JSON.stringify(cfg, null, 2)

  return (
    <main style={{ display: 'grid', gridTemplateColumns: '1fr 320px', height: '100dvh', background: 'var(--ground)' }}>
      <div style={{ position: 'relative', overflow: 'hidden' }}>
        <PicksBoard key={`${count}-${round}`} picks={pieces.slice(0, count)} mode={making ? 'making' : 'details'} stack={cfg} status="Creating your card" />
      </div>
      <aside style={{ padding: 16, borderLeft: '1px solid var(--hairline)', fontSize: 13, overflowY: 'auto' }}>
        <p style={{ color: 'var(--text-dim)', marginTop: 0 }}>The pieces as they stack while a card is made. Sliders update live.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <button type="button" style={button(true)} onClick={() => setMaking((v) => !v)}>
            {making ? 'Back to the table' : 'Stack them'}
          </button>
          <button
            type="button"
            style={button(false)}
            onClick={() => {
              setMaking(false)
              setRound((r) => r + 1)
              setTimeout(() => setMaking(true), 600)
            }}
          >
            Replay
          </button>
          <button
            type="button"
            style={button(false)}
            onClick={() =>
              navigator.clipboard.writeText(json).then(() => {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              })
            }
          >
            {copied ? 'Copied' : 'Copy settings'}
          </button>
        </div>
        <label style={row}>
          <span>Pieces</span>
          <input type="range" min={1} max={5} step={1} value={count} onChange={(e) => setCount(Number(e.target.value))} />
          <output style={out}>{count}</output>
        </label>
        {knobs.map((k) => (
          <label key={k.key} style={row}>
            <span>
              {k.label}
              {k.hint && <span style={{ display: 'block', fontSize: 11, color: 'var(--text-dim)' }}>{k.hint}</span>}
            </span>
            <input type="range" min={k.min} max={k.max} step={k.step} value={cfg[k.key]} onChange={(e) => setCfg((c) => ({ ...c, [k.key]: Number(e.target.value) }))} />
            <output style={out}>{cfg[k.key]}</output>
          </label>
        ))}
        <pre style={{ fontSize: 11, color: 'var(--text-dim)', whiteSpace: 'pre-wrap' }}>{json}</pre>
        <p style={{ color: 'var(--text-dim)', fontSize: 12 }}>Paste the values into components/flow/stack.config.ts, or send them over.</p>
      </aside>
    </main>
  )
}

const row: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 100px 40px', gap: 8, alignItems: 'center', margin: '10px 0' }
const out: React.CSSProperties = { textAlign: 'right', fontVariantNumeric: 'tabular-nums' }
const button = (primary: boolean): React.CSSProperties => ({
  padding: '6px 12px',
  borderRadius: 8,
  border: 0,
  cursor: 'pointer',
  background: primary ? 'var(--text)' : 'rgba(244,241,234,0.1)',
  color: primary ? 'var(--ground)' : 'var(--text)',
})
