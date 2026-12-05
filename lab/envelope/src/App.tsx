import { useReducedMotion } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CatalogEnvelope } from './CatalogEnvelope'
import { defaults, modeLabels, type EnvelopeConfig, type Mode, type StampKind } from './config'
import { FolioEnvelope } from './FolioEnvelope'
import { Panel } from './Panel'

interface Saved {
  name: string
  config: EnvelopeConfig
}

const STAGE_W = 760
const STAGE_H = 920

export function App() {
  const [cfg, setCfg] = useState<EnvelopeConfig>(defaults)
  const [open, setOpen] = useState(false)
  const [previewReduced, setPreviewReduced] = useState(false)
  const systemReduced = useReducedMotion() ?? false
  const reduced = systemReduced || previewReduced
  const [saved, setSaved] = useState<Saved[]>([])
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setScale(Math.min(width / STAGE_W, height / STAGE_H, 1.25))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const loadSaved = useCallback(async () => {
    try {
      const res = await fetch('/__configs')
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? `Listing saved envelopes failed (${res.status})`)
      setSaved(body)
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(loadSaved, 0)
    return () => clearTimeout(t)
  }, [loadSaved])

  const reseed = useCallback(() => {
    setOpen(false)
    setCfg((c) => ({ ...c, seed: Math.floor(Math.random() * 100000) }))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, button, textarea, select')) return
      if (e.key === 'r' || e.key === 'R') reseed()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reseed])

  const save = async () => {
    const json = JSON.stringify(cfg, null, 2)
    try {
      await navigator.clipboard.writeText(json).catch(() => undefined)
      const res = await fetch('/__configs', { method: 'POST', body: json, headers: { 'content-type': 'application/json' } })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? `Saving failed (${res.status})`)
      setStatus({ kind: 'ok', text: `Saved to ${body.path} and copied` })
      loadSaved()
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : String(e) })
    }
  }

  const setMode = (mode: Mode) => {
    setOpen(false)
    setCfg((c) => ({ ...c, mode }))
  }
  const setKind = (stampKind: StampKind) => setCfg((c) => ({ ...c, stampKind }))

  const Envelope = cfg.mode === 'folio' ? FolioEnvelope : CatalogEnvelope

  return (
    <div className="app">
      <main className="stage-wrap">
        <header className="bar">
          <div className="tabs" role="tablist" aria-label="Envelope style">
            {(Object.keys(modeLabels) as Mode[]).map((m) => (
              <button key={m} role="tab" aria-selected={cfg.mode === m} onClick={() => setMode(m)}>
                {modeLabels[m]}
              </button>
            ))}
          </div>
          <div className="tabs" role="tablist" aria-label="Stamp">
            {(['seal', 'postage'] as StampKind[]).map((k) => (
              <button key={k} role="tab" aria-selected={cfg.stampKind === k} onClick={() => setKind(k)}>
                {k === 'seal' ? 'Ink seal' : 'Postage stamp'}
              </button>
            ))}
          </div>
          <div className="actions">
            <span className="seed">Seed {cfg.seed}</span>
            <button onClick={reseed}>New seed</button>
            <button onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Open'}</button>
            <button className="primary" onClick={save}>Save</button>
          </div>
        </header>

        <div
          className="canvas"
          ref={canvasRef}
          onClick={(e) => {
            if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('stage')) reseed()
          }}
        >
          <div className="stage" style={{ width: STAGE_W, height: STAGE_H, transform: `translate(-50%, -50%) scale(${scale})` }}>
            <button
              className="envelope-hit"
              aria-label={open ? 'Close the envelope' : 'Open the envelope'}
              aria-pressed={open}
              onClick={(e) => {
                e.stopPropagation()
                setOpen((o) => !o)
              }}
            >
              <Envelope key={`${cfg.mode}`} cfg={cfg} open={open} reduced={reduced} />
            </button>
          </div>
        </div>

        <footer className="foot">
          <p className="hint">Click the envelope to open or close it · click the background or press R for a new seed · Save keeps it</p>
          {status && (
            <p className={`status ${status.kind}`} role="status">
              {status.text}
            </p>
          )}
          {saved.length > 0 && (
            <ul className="rail" aria-label="Saved envelopes">
              {saved.map((s) => (
                <li key={s.name}>
                  <button
                    onClick={() => {
                      setOpen(false)
                      setCfg({ ...defaults, ...s.config })
                    }}
                  >
                    {modeLabels[s.config.mode as Mode] ?? s.config.mode} · {s.config.stampKind === 'postage' ? 'postage' : 'seal'} · {s.config.seed}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </footer>
      </main>

      <aside className="side">
        <label className="row toggle reduced">
          <input type="checkbox" checked={previewReduced} onChange={(e) => setPreviewReduced(e.target.checked)} />
          Preview reduced motion{systemReduced ? ' (your system has it on)' : ''}
        </label>
        <Panel cfg={cfg} onChange={setCfg} />
      </aside>
    </div>
  )
}
