import type { ArtKind } from '@/lib/contracts/artwork'

// The fields of a Met record that say what kind of thing a piece is.
export interface MetKindFields {
  classification: string | null
  objectName: string | null
  medium: string | null
  department: string | null
}

// Departments whose every piece is one kind, whatever its other fields say
// (armour with a "buff coat" is not a textile, an armour "mask" is not a sculpture).
const metDepartments = new Map<string, ArtKind>([
  ['Arms and Armor', 'object'],
  ['Musical Instruments', 'object'],
  ['Photographs', 'photograph'],
  ['Costume Institute', 'textile'],
  ['The Libraries', 'paper'],
])

// Tried in this order on the classification, then on the object name; the first match wins.
// Anything no rule names (ceramics, glass, metalwork, furniture, jewellery, arms, instruments...)
// is a designed object. Material-only classifications such as "Bronzes", "Ivories" or "Metalwork"
// match nothing, so the object name decides: a "Figure" in metalwork is a sculpture, a "Bowl" is not.
const metNameRules: [ArtKind, RegExp][] = [
  ['photograph', /photograph|negative|daguerreotype/],
  ['textile', /textile|tapestr|carpet|\brugs?\b|costume|embroider|sampler|coverlet|kosode|\bcoat\b|\bcape\b/],
  ['painting', /painting|thangka|scroll|folding screen|fresco|album leaf/],
  [
    'paper',
    /drawing|\bprints?\b|woodblock|etching|engraving|lithograph|codic|manuscript(?! cover)|\bfolio|\bbooks?\b|album|calligraph|papyr|paper|ostracon|watercolor|tughra|illustrated single work|document/,
  ],
  [
    'sculpture',
    /sculpt|statue|statuette|figur|\bbusts?\b|(^|funerary |grave )relief|\bheads?\b|torso|sphinx|\bstel[ae]\b|shabti|sarcophag|effigy|\bmasks?\b|^group\b|talatat|cippus|kouros|yaksha/,
  ],
]

// Only for a record the Met left unclassified and whose object name says nothing.
const metMediumRules: [ArtKind, RegExp][] = [
  ['photograph', /albumen|gelatin silver|daguerreotype/],
  ['painting', /\boil on\b|\btempera\b|\bon canvas\b/],
  ['paper', /\bon paper\b|\bbooks?\b|manuscript/],
]

function firstMatch(rules: [ArtKind, RegExp][], text: string | null): ArtKind | null {
  const lower = text?.trim().toLowerCase()
  if (!lower) return null
  return rules.find(([, pattern]) => pattern.test(lower))?.[0] ?? null
}

// What kind of thing a Met piece is, from the record's classification, object name, medium
// and department. The Met leaves the classification empty on about a fifth of its highlights.
export function metKind({ classification, objectName, medium, department }: MetKindFields): ArtKind {
  const byDepartment = department ? metDepartments.get(department.trim()) : undefined
  if (byDepartment) return byDepartment
  const byName = firstMatch(metNameRules, classification) ?? firstMatch(metNameRules, objectName)
  if (byName) return byName
  if (!classification?.trim()) return firstMatch(metMediumRules, medium) ?? 'object'
  return 'object'
}

const momaClassifications = new Map<string, ArtKind>([
  ['Painting', 'painting'],
  ['Sculpture', 'sculpture'],
  ['Drawing', 'paper'],
  ['Print', 'paper'],
  ['Photograph', 'photograph'],
  ['Design', 'object'],
  ['Architecture', 'object'],
])

// What kind of thing a MoMA piece is, from its Classification; null for a classification
// the museum does not take from MoMA.
export function momaKind(classification: string | null): ArtKind | null {
  return (classification && momaClassifications.get(classification)) || null
}
