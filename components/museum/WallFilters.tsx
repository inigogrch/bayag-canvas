import { copy } from '@/content/copy'
import { kindChoices, museumChoices, type KindChoice, type MuseumChoice, type WallChoice } from '@/lib/art/wall-filter'
import styles from './wallFilters.module.css'

export interface WallFiltersProps {
  choice: WallChoice
  museums: ReadonlySet<MuseumChoice> // the museum choices that have pieces; the rest are shown disabled
  kinds: ReadonlySet<KindChoice> // the type choices that have pieces in the chosen museum
  onMuseumChange(museum: MuseumChoice): void
  onKindChange(kind: KindChoice): void
}

// Two single choices over the top of the wall: which museum, and which type of art.
// A working default built from the tokens; restyle freely.
export function WallFilters({ choice, museums, kinds, onMuseumChange, onKindChange }: WallFiltersProps) {
  return (
    <div className={styles.filters}>
      <Group
        name="wall-museum"
        legend={copy.wallFilters.museumGroup}
        options={museumChoices}
        labels={copy.wallFilters.museums}
        value={choice.museum}
        available={museums}
        onChange={onMuseumChange}
      />
      <Group
        name="wall-kind"
        legend={copy.wallFilters.kindGroup}
        options={kindChoices}
        labels={copy.wallFilters.kinds}
        value={choice.kind}
        available={kinds}
        onChange={onKindChange}
      />
    </div>
  )
}

interface GroupProps<T extends string> {
  name: string
  legend: string
  options: readonly T[]
  labels: Record<T, string>
  value: T
  available: ReadonlySet<T>
  onChange(value: T): void
}

// Native radios: Tab reaches the group, the arrow keys move the choice and skip a disabled one.
function Group<T extends string>({ name, legend, options, labels, value, available, onChange }: GroupProps<T>) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {options.map((option) => (
        <label key={option} className={styles.option}>
          <input
            type="radio"
            className={styles.input}
            name={name}
            value={option}
            checked={value === option}
            disabled={!available.has(option)}
            onChange={() => onChange(option)}
          />
          <span className={styles.pill}>{labels[option]}</span>
        </label>
      ))}
    </fieldset>
  )
}
