'use client'

import { useState } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import { PaintedImage } from '@/components/painting/PaintedImage'
import { paintConfig, type PaintTiming } from '@/components/painting/paint.config'
import type { PaintSettings } from '@/components/painting/painter'

type Knob<K extends string> = { key: K; label: string; min: number; max: number; step: number; hint?: string }

const look: Knob<keyof PaintSettings>[] = [
  { key: 'radius', label: 'Brush size', min: 2, max: 28, step: 0.5, hint: 'px on screen' },
  { key: 'passes', label: 'Passes', min: 1, max: 4, step: 1, hint: 'more = broader swatches' },
  { key: 'hardness', label: 'Hardness', min: 1, max: 30, step: 0.5, hint: 'flatter patches' },
  { key: 'sharpness', label: 'Sharpness', min: 1, max: 18, step: 0.5, hint: 'crisper stroke edges' },
  { key: 'alpha', label: 'Stroke roundness', min: 1, max: 40, step: 1, hint: 'low = long strokes' },
  { key: 'depth', label: 'Paint depth', min: 0, max: 2, step: 0.05, hint: 'raised, lit strokes' },
  { key: 'lightAngle', label: 'Light angle', min: 0, max: 360, step: 1 },
  { key: 'levels', label: 'Tone steps', min: 0, max: 24, step: 1, hint: '0 = off' },
  { key: 'saturation', label: 'Saturation', min: 0.6, max: 1.6, step: 0.01 },
  { key: 'grain', label: 'Paper grain', min: 0, max: 0.4, step: 0.01 },
]

const time: Knob<keyof PaintTiming>[] = [
  { key: 'durationMs', label: 'Build-up (ms)', min: 600, max: 6000, step: 100 },
  { key: 'startShare', label: 'Starting brush', min: 0.02, max: 0.8, step: 0.01, hint: 'share of the full brush' },
  { key: 'fadeMs', label: 'Fade in (ms)', min: 0, max: 3000, step: 50 },
]

export function PaintBench({ pieces }: { pieces: Artwork[] }) {
  const [settings, setSettings] = useState<PaintSettings>(paintConfig.settings)
  const [timing, setTiming] = useState<PaintTiming>({ durationMs: paintConfig.durationMs, startShare: paintConfig.startShare, fadeMs: paintConfig.fadeMs })
  const [replay, setReplay] = useState(0)
  const [copied, setCopied] = useState(false)
  const json = JSON.stringify({ settings, ...timing }, null, 2)

  return (
    <main style={{ display: 'grid', gridTemplateColumns: '1fr 320px', minHeight: '100dvh', background: 'var(--ground)' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32, padding: 32, alignContent: 'start' }}>
        {pieces.map((a) => {
          const w = 300 * Math.min(1.6, a.width / a.height)
          return (
            <div key={a.id} style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- local thumbnail */}
                <img src={a.thumb} alt="" style={{ height: 300, width: w, objectFit: 'cover' }} />
                <div style={{ position: 'relative', height: 300, width: w }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- the photo the painting fades in over */}
                  <img src={a.thumb} alt="" style={{ position: 'absolute', inset: 0, height: '100%', width: '100%', objectFit: 'cover' }} />
                  <PaintedImage src={a.thumb} reduced={false} delayMs={200} settings={settings} timing={timing} replay={replay} />
                </div>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>{a.title}</span>
            </div>
          )
        })}
      </div>
      <aside style={{ padding: 16, borderLeft: '1px solid var(--hairline)', fontSize: 13, overflowY: 'auto', maxHeight: '100dvh', position: 'sticky', top: 0 }}>
        <p style={{ color: 'var(--text-dim)', marginTop: 0 }}>Photo left, painting right. Look sliders repaint live; Replay plays the build-up again.</p>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <button type="button" onClick={() => setReplay((r) => r + 1)} style={button(true)}>Replay</button>
          <button
            type="button"
            style={button(false)}
            onClick={() => {
              navigator.clipboard.writeText(json).then(() => {
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              })
            }}
          >
            {copied ? 'Copied' : 'Copy settings'}
          </button>
        </div>
        <Group title="Look" knobs={look} values={settings} onChange={(k, v) => setSettings((s) => ({ ...s, [k]: v }))} />
        <Group title="Timing" knobs={time} values={timing} onChange={(k, v) => setTiming((t) => ({ ...t, [k]: v }))} />
        <pre style={{ fontSize: 11, color: 'var(--text-dim)', whiteSpace: 'pre-wrap' }}>{json}</pre>
      </aside>
    </main>
  )
}

function Group<K extends string>({ title, knobs, values, onChange }: { title: string; knobs: Knob<K>[]; values: Record<K, number>; onChange(key: K, value: number): void }) {
  return (
    <fieldset style={{ border: 0, borderTop: '1px solid var(--hairline)', margin: '8px 0 0', padding: '8px 0 0' }}>
      <legend style={{ color: 'var(--text-dim)', fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', paddingRight: 6 }}>{title}</legend>
      {knobs.map((k) => (
        <label key={k.key} style={{ display: 'grid', gridTemplateColumns: '1fr 100px 44px', gap: 8, alignItems: 'center', margin: '8px 0' }}>
          <span>
            {k.label}
            {k.hint && <span style={{ display: 'block', fontSize: 11, color: 'var(--text-dim)' }}>{k.hint}</span>}
          </span>
          <input type="range" min={k.min} max={k.max} step={k.step} value={values[k.key]} onChange={(e) => onChange(k.key, Number(e.target.value))} />
          <output style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{values[k.key]}</output>
        </label>
      ))}
    </fieldset>
  )
}

const button = (primary: boolean): React.CSSProperties => ({
  padding: '6px 12px',
  borderRadius: 8,
  border: 0,
  cursor: 'pointer',
  background: primary ? 'var(--text)' : 'rgba(244,241,234,0.1)',
  color: primary ? 'var(--ground)' : 'var(--text)',
})
