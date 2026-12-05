import { knobGroups, type EnvelopeConfig } from './config'

export function Panel({ cfg, onChange }: { cfg: EnvelopeConfig; onChange: (next: EnvelopeConfig) => void }) {
  return (
    <div className="panel">
      {knobGroups.map((g) => (
        <fieldset key={g.title}>
          <legend>{g.title}</legend>
          {g.title === 'Stamp' && (
            <div className="row toggle">
              <label htmlFor="k-postmark">Postmark</label>
              <input
                id="k-postmark"
                type="checkbox"
                checked={cfg.postmark}
                onChange={(e) => onChange({ ...cfg, postmark: e.target.checked })}
              />
              <span className="note">Postage only</span>
            </div>
          )}
          {g.knobs.map((k) => (
            <div className="row" key={k.key}>
              <label htmlFor={`k-${k.key}`}>
                {k.label}
                {k.note && <span className="note"> · {k.note}</span>}
              </label>
              <input
                id={`k-${k.key}`}
                type="range"
                min={k.min}
                max={k.max}
                step={k.step}
                value={cfg[k.key]}
                onChange={(e) => onChange({ ...cfg, [k.key]: Number(e.target.value) })}
              />
              <output htmlFor={`k-${k.key}`}>{format(cfg[k.key], k.step)}</output>
            </div>
          ))}
        </fieldset>
      ))}
    </div>
  )
}

function format(v: number, step: number) {
  const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)))
  return v.toFixed(decimals)
}
