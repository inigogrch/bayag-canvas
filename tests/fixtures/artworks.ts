import type { Artwork } from '@/lib/contracts/artwork'

// Made-up pieces for tests and the bench. Not museum data, and nothing here points at a museum.
// Each thumbnail is a tiny banded PNG in the piece's first three colours, so it renders anywhere.
type Template = Omit<Artwork, 'id' | 'source' | 'sourceId' | 'imageSmall' | 'imageLarge' | 'museumUrl'>

const templates: Template[] = [
  {
    title: 'Harbour at first light',
    artist: 'Ines Calder',
    artistDisplayBio: 'Invented painter, 1840–1902',
    dateText: 'about 1875',
    dateStart: 1870,
    dateEnd: 1880,
    culture: null,
    medium: 'Oil on canvas',
    classification: 'Paintings',
    department: 'European Paintings',
    kind: 'painting',
    tags: ['Boats', 'Seascapes'],
    thumb: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAKCAMAAAC+Ge+yAAAACVBMVEVPbXrA1t8bKkGWF9MkAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAFElEQVQI12NgggIGPAw8gBEKMBkAE54AWRjdHqYAAAAASUVORK5CYII=',
    imageId: null,
    width: 480,
    height: 600,
    colors: ['#1B2A41', '#4F6D7A', '#C0D6DF', '#E8DAB2'],
    objectWikidataUrl: null,
    artistWikidataUrl: null,
  },
  {
    title: 'Gilded box with cranes',
    artist: 'Tomas Wrenfield',
    artistDisplayBio: 'Invented craftsman, active 1700s',
    dateText: '1720–40',
    dateStart: 1720,
    dateEnd: 1740,
    culture: 'French',
    medium: 'Gilt bronze, lacquer',
    classification: 'Metalwork',
    department: 'European Sculpture and Decorative Arts',
    kind: 'object',
    tags: ['Birds', 'Boxes'],
    thumb: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAICAMAAAD6Ou7DAAAACVBMVEXIsnqMWisrHQ4cmdXDAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAFUlEQVQI12NgQgIMuDlEAkYkgMIBABlkAGEMYYOXAAAAAElFTkSuQmCC',
    imageId: null,
    width: 600,
    height: 400,
    colors: ['#2B1D0E', '#C8B27A', '#8C5A2B'],
    objectWikidataUrl: null,
    artistWikidataUrl: null,
  },
  {
    // No artist on record, as with many older pieces.
    title: 'Pine branch in snow',
    artist: null,
    artistDisplayBio: null,
    dateText: 'Edo period',
    dateStart: 1750,
    dateEnd: 1850,
    culture: 'Japan',
    medium: 'Woodblock print; ink and color on paper',
    classification: 'Prints',
    department: 'Asian Art',
    kind: 'paper',
    tags: ['Trees', 'Winter'],
    thumb: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAMCAMAAABoQAyvAAAACVBMVEVrj3HZ5MgeOy9HFgxaAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAFUlEQVQI12NgggIGPAxiACMU4GEAABksAGGpz8DyAAAAAElFTkSuQmCC',
    imageId: null,
    width: 400,
    height: 600,
    colors: ['#1E3B2F', '#6B8F71', '#D9E4C8'],
    objectWikidataUrl: null,
    artistWikidataUrl: null,
  },
  {
    title: 'Woman in a red shawl',
    artist: 'Marguerite Osei',
    artistDisplayBio: 'Invented painter, 1861–1930',
    dateText: '1898',
    dateStart: 1898,
    dateEnd: 1898,
    culture: null,
    medium: 'Pastel on paper',
    classification: 'Drawings',
    department: 'Drawings and Prints',
    kind: 'paper',
    tags: ['Portraits', 'Women'],
    thumb: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAMAAAC67D+PAAAACVBMVEWyOkg6DxTyxsIgWHJIAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAFElEQVQI12NghAMGgkyCgAkOsDMBEgwAZXuL9qoAAAAASUVORK5CYII=',
    imageId: null,
    width: 600,
    height: 600,
    colors: ['#3A0F14', '#B23A48', '#F2C6C2', '#5C3D2E'],
    objectWikidataUrl: null,
    artistWikidataUrl: null,
  },
  {
    title: 'Linen study, pale',
    artist: 'Arno Vesk',
    artistDisplayBio: 'Invented artist, born 1931',
    dateText: '1962',
    dateStart: 1962,
    dateEnd: 1962,
    culture: 'American',
    medium: 'Graphite and gesso on linen',
    classification: 'Paintings',
    department: 'Modern and Contemporary Art',
    kind: 'painting',
    tags: ['Abstraction'],
    thumb: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAKCAMAAAC+Ge+yAAAACVBMVEXYy7C3qYvt5tatC5FIAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAFElEQVQI12NgggIGPAw8gBEKMBkAE54AWRjdHqYAAAAASUVORK5CYII=',
    imageId: null,
    width: 480,
    height: 600,
    colors: ['#EDE6D6', '#D8CBB0', '#B7A98B'],
    objectWikidataUrl: null,
    artistWikidataUrl: null,
  },
  {
    title: 'Night garden with lanterns',
    artist: 'Ren Halloway',
    artistDisplayBio: null,
    dateText: 'about 1910',
    dateStart: 1905,
    dateEnd: 1915,
    culture: null,
    medium: 'Watercolor and gouache on paper',
    classification: 'Drawings',
    department: 'Drawings and Prints',
    kind: 'paper',
    tags: ['Gardens', 'Night'],
    thumb: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAwAAAAJCAMAAAAxZj1mAAAACVBMVEVtWozJtuQkGzWVo2WZAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAFUlEQVQI12NgQgIMuDlEAkYkgJsDAB6fAG3aFGZbAAAAAElFTkSuQmCC',
    imageId: null,
    width: 600,
    height: 450,
    colors: ['#241B35', '#6D5A8C', '#C9B6E4', '#F0E9F7', '#3E3355'],
    objectWikidataUrl: null,
    artistWikidataUrl: null,
  },
]

// Piece n (from 1). The first six are distinct; later ones repeat them under new ids.
export function sampleArtwork(n: number, overrides: Partial<Artwork> = {}): Artwork {
  const template = templates[(n - 1) % templates.length]
  return {
    ...template,
    id: `met-${n}`,
    source: 'met',
    sourceId: String(n),
    title: n <= templates.length ? template.title : `${template.title} (${n})`,
    tags: [...template.tags],
    colors: [...template.colors],
    imageSmall: `https://example.test/small/${n}.jpg`,
    imageLarge: `https://example.test/large/${n}.jpg`,
    museumUrl: `https://example.test/art/${n}`,
    ...overrides,
  }
}

// Piece n (from 1) as if it came from MoMA: the same made-up templates under a moma- id.
export function sampleMomaArtwork(n: number, overrides: Partial<Artwork> = {}): Artwork {
  return sampleArtwork(n, { id: `moma-${n}`, source: 'moma', culture: null, ...overrides })
}

export function sampleArtworks(count: number): Artwork[] {
  return Array.from({ length: count }, (_, i) => sampleArtwork(i + 1))
}

// The six distinct sample pieces, met-1 to met-6. met-3 has no artist.
export const artworks: readonly Artwork[] = sampleArtworks(6)
