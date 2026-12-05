'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Artwork } from '@/lib/contracts/artwork'
import type { TasteCard } from '@/lib/contracts/taste-card'
import { CardSpread } from '@/components/cards/CardSpread'
import { cardsConfig, defaultCardsConfig, type CardsConfig } from '@/components/cards/cards.config'
import { rng } from '@/components/envelope/random'
import { sampleCard } from '@/tests/fixtures/card'
import { artStyles, envelopeAfters, knobGroups, layouts } from './knobs'
import styles from './lab.module.css'

interface Saved { name: string; config: CardsConfig }
interface Preview { pieces: number; lines: boolean; names: boolean; failed: boolean }

const FAILED = 'The note took too long to write. Please try again.'

/** Builds a believable card from real catalog pieces chosen by the seed. */
function labCard(pool: Artwork[], seed: number, p: Preview): TasteCard {
  const r = rng(seed, 'pieces')
  const picks = [...pool].sort(() => r() - 0.5).slice(0, p.pieces)
  const base = sampleCard()
  const color = (i: number, j = 0) => ({ hex: picks[i % picks.length].colors[j] ?? '#888888', fromPieceId: picks[i % picks.length].id })
  const years = picks.flatMap((a) => [a.dateStart, a.dateEnd]).filter((y): y is number => typeof y === 'number')
  return {
    ...base,
    id: `lab-${seed}`,
    pieces: picks,
    palette: { ...base.palette, primary: color(0), accent: color(1, 1), support: [color(2), color(3, 1), color(4)].slice(0, Math.max(0, picks.length - 1)) },
    facts: { ...base.facts, earliestYear: years.length ? Math.min(...years) : null, latestYear: years.length ? Math.max(...years) : null },
    reading: p.failed ? null : base.reading,
    from: p.names ? 'Ana' : null,
    to: p.names ? 'Sam' : null,
    message: p.lines ? base.message : null,
  }
}

export function CardsLab({ pool }: { pool: Artwork[] }) {
  const [cfg, setCfg] = useState<CardsConfig>(cardsConfig)
  const [preview, setPreview] = useState<Preview>({ pieces: 4, lines: true, names: true, failed: false })
  const [open, setOpen] = useState(false)
  const [saved, setSaved] = useState<Saved[]>([])
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)

  const card = useMemo(() => labCard(pool, cfg.seed, preview), [pool, cfg.seed, preview])

  const loadSaved = useCallback(async () => {
    try {
      const res = await fetch('/dev/cards/configs')
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? `Listing saved settings failed (${res.status})`)
      setSaved(body)
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(loadSaved, 0)
    return () => clearTimeout(t)
  }, [loadSaved])

  const reseed = useCallback(() => setCfg((c) => ({ ...c, seed: Math.floor(Math.random() * 100000) })), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, button, textarea, select, [tabindex]')) return
      if (e.key === 'r' || e.key === 'R') reseed()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [reseed])

  const save = async () => {
    const json = JSON.stringify(cfg, null, 2)
    try {
      await navigator.clipboard.writeText(json).catch(() => undefined)
      const res = await fetch('/dev/cards/configs', { method: 'POST', body: json, headers: { 'content-type': 'application/json' } })
      const body = await res.json()
      if (!res.ok) throw new Error(body.error ?? `Saving failed (${res.status})`)
      setStatus({ ok: true, text: `Saved to ${body.path} and copied` })
      loadSaved()
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : String(e) })
    }
  }

  const set = <K extends keyof CardsConfig>(key: K, value: CardsConfig[K]) => setCfg((c) => ({ ...c, [key]: value }))

  return (
    <div className={styles.app}>
      <main className={styles.main}>
        <header className={styles.bar}>
          <Tabs label="Layout" value={cfg.layout} options={layouts} onChange={(v) => set('layout', v)} />
          <Tabs label="Piece cards" value={cfg.artStyle} options={artStyles} onChange={(v) => set('artStyle', v)} />
          <Tabs label="Envelope after" value={cfg.envelopeAfter} options={envelopeAfters} onChange={(v) => set('envelopeAfter', v)} />
          <div className={styles.actions}>
            <span className={styles.seed}>Seed {cfg.seed}</span>
            <button type="button" onClick={reseed}>New seed</button>
            <button type="button" onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Open'}</button>
            <button type="button" className={styles.primary} onClick={save}>Save</button>
          </div>
        </header>

        <div
          className={styles.canvas}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('button, [role="group"]')) return
            reseed()
          }}
        >
          <CardSpread card={card} readingError={preview.failed ? FAILED : null} open={open} onOpen={() => setOpen(true)} config={cfg} />
        </div>

        <footer className={styles.foot}>
          <p className={styles.hint}>Click the envelope to open it · click a card (or Tab to it) to bring it forward · click the background or press R for a new seed · Save keeps it</p>
          {status && <p className={status.ok ? styles.ok : styles.error} role="status">{status.text}</p>}
          {saved.length > 0 && (
            <ul className={styles.rail} aria-label="Saved settings">
              {saved.map((s) => (
                <li key={s.name}>
                  <button type="button" onClick={() => setCfg({ ...defaultCardsConfig, ...s.config })}>
                    {layouts.find((l) => l.value === s.config.layout)?.label ?? s.config.layout} · {artStyles.find((a) => a.value === s.config.artStyle)?.label ?? s.config.artStyle} · {s.config.seed}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </footer>
      </main>

      <aside className={styles.side}>
        <fieldset>
          <legend>Test card</legend>
          <Row label="Pieces" min={1} max={5} step={1} value={preview.pieces} onChange={(v) => setPreview((p) => ({ ...p, pieces: v }))} />
          <Toggle label="Sender wrote lines" checked={preview.lines} onChange={(v) => setPreview((p) => ({ ...p, lines: v }))} />
          <Toggle label="Names entered" checked={preview.names} onChange={(v) => setPreview((p) => ({ ...p, names: v }))} />
          <Toggle label="Note failed" checked={preview.failed} onChange={(v) => setPreview((p) => ({ ...p, failed: v }))} />
        </fieldset>
        {knobGroups.map((g) => (
          <fieldset key={g.title}>
            <legend>{g.title}</legend>
            {g.title === 'Cards' && <Toggle label="Paperclip" checked={cfg.paperclip} onChange={(v) => set('paperclip', v)} />}
            {g.title === 'Cards' && <Toggle label="Follow the picks (look.config.ts)" checked={cfg.followPicks} onChange={(v) => set('followPicks', v)} />}
            {g.knobs.map((k) => (
              <Row key={k.key} label={k.label} note={k.note} min={k.min} max={k.max} step={k.step} value={cfg[k.key]} onChange={(v) => set(k.key, v)} />
            ))}
          </fieldset>
        ))}
      </aside>
    </div>
  )
}

function Tabs<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange(v: T): void }) {
  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Row({ label, note, min, max, step, value, onChange }: { label: string; note?: string; min: number; max: number; step: number; value: number; onChange(v: number): void }) {
  const id = `k-${label.replace(/\W+/g, '-')}`
  const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)))
  return (
    <div className={styles.row}>
      <label htmlFor={id}>
        {label}
        {note && <span className={styles.note}> · {note}</span>}
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output htmlFor={id}>{value.toFixed(decimals)}</output>
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <label className={styles.toggle}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}
