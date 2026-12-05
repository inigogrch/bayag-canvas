import { describe, expect, it } from 'vitest'
import type { ArtKind } from '@/lib/contracts/artwork'
import { metKind, momaKind, type MetKindFields } from './kind'

// Real records from the Met catalog: classification, object name, medium, department.
const met = (classification: string, objectName: string, medium: string, department: string): MetKindFields => ({
  classification,
  objectName,
  medium,
  department,
})

describe('metKind', () => {
  it.each<[string, MetKindFields, ArtKind]>([
    ['a classified painting', met('Paintings', 'Painting', 'Oil on canvas', 'European Paintings'), 'painting'],
    ['a painting the Met left unclassified', met('', 'Painting', 'Oil on canvas', 'The American Wing'), 'painting'],
    ['a thangka', met('Paintings', 'Thangka', 'Distemper on cloth', 'Asian Art'), 'painting'],
    ['a wall painting filed under stone', met('Miscellaneous-Stone', 'Wall painting', 'Fresco', 'Greek and Roman Art'), 'painting'],
    ['a drawing', met('Drawings', 'Drawing', 'Pen and brown ink', 'Drawings and Prints'), 'paper'],
    ['a woodblock print', met('Prints', 'Print', 'Woodblock print', 'Asian Art'), 'paper'],
    ['a manuscript folio', met('Codices', 'Folio from an illustrated manuscript', 'Ink on paper', 'Islamic Art'), 'paper'],
    ['a calligraphy hanging scroll', met('Calligraphy', 'Hanging scroll', 'Hanging scroll; ink on paper', 'Asian Art'), 'paper'],
    ['a watercolour', met('', 'Watercolor', 'Watercolor on paper', 'The American Wing'), 'paper'],
    ['a book in the library', met('', '', 'Illustrated book', 'The Libraries'), 'paper'],
    ['a sketch on a limestone flake', met('', 'Ostracon, figured, grid, Senenmut', 'Limestone, ink', 'Egyptian Art'), 'paper'],
    ['a photograph', met('Photographs', 'Photograph', 'Albumen silver print', 'Photographs'), 'photograph'],
    ['a paper negative', met('Negatives', 'Paper negative', 'Paper negative', 'Photographs'), 'photograph'],
    ['a stone sculpture', met('Stone Sculpture', 'Figure', 'Sandstone', 'Asian Art'), 'sculpture'],
    ['a ceramic figure', met('Ceramics-Sculpture', 'Female figure', 'Ceramic', 'The Michael C. Rockefeller Wing'), 'sculpture'],
    ['a bronze deity filed under metalwork', met('Metalwork', 'Figure', 'Copper alloy', 'Asian Art'), 'sculpture'],
    ['an unclassified Egyptian statue', met('', 'Statue, scribe, Haremhab', 'Granodiorite', 'Egyptian Art'), 'sculpture'],
    ['an unclassified Egyptian head', met('', 'Head, Queen Tiye', 'Yew wood, ebony', 'Egyptian Art'), 'sculpture'],
    [
      'a bronze statue whose name mentions dress',
      met('Bronzes', 'Statue of a boy in tiara and oriental dress', 'Bronze', 'Greek and Roman Art'),
      'sculpture',
    ],
    ['a tapestry thangka', met('Textiles-Tapestries', 'Thangka', 'Silk tapestry (kesi)', 'Asian Art'), 'textile'],
    [
      'a painted and printed cloth',
      met('Textiles-Painted and Printed', 'Ceremonial cloth', 'Painted and printed gold and silver leaf', 'Asian Art'),
      'textile',
    ],
    ['an unclassified gown', met('', 'Robe à la française', 'Silk', 'Costume Institute'), 'textile'],
    ['an unclassified coat', met('', 'Coat', 'Tanned leather and pigment', 'The American Wing'), 'textile'],
    ['a ceramic bowl', met('Ceramics', 'Bowl', 'Stonepaste; painted in blue', 'Islamic Art'), 'object'],
    ['a painted enamel beaker', met('Enamels-Painted', 'Beaker', 'Silver, gilded silver, and painted enamel', 'The Cloisters'), 'object'],
    ['a cloisonné table screen', met('Cloisonné', 'Table screen', 'Cloisonné enamel on copper alloy', 'Asian Art'), 'object'],
    ['a carved wooden manuscript cover', met('Woodwork', 'Manuscript cover', 'Wood with traces of gilding and color', 'Asian Art'), 'object'],
    ['an Egyptian cosmetic box', met('', 'Cosmetic box, swivel top', 'Wood, ivory', 'Egyptian Art'), 'object'],
    ['a chalice with relief decoration', met('', 'Chalice, cup, lotiform, relief', 'Faience', 'Egyptian Art'), 'object'],
    ['a gold dress ornament', met('', 'Dress ornament', 'Gold', 'Ancient West Asian Art'), 'object'],
    [
      'armour with a buff coat',
      met('Armor for Man', "Harquebusier's armor with buff coat", 'Steel, gold, leather, textile', 'Arms and Armor'),
      'object',
    ],
    ['an armour mask', met('Armor Parts-Masks', 'Mask', 'Iron, lacquer, textile (silk)', 'Arms and Armor'), 'object'],
    ['a guitar', met('Chordophone-Lute-plucked-fretted', 'Guitar', 'Spruce, ebony', 'Musical Instruments'), 'object'],
    ['an unclassified piece known only by its medium', met('', '', 'Oil on wood panel', 'The American Wing'), 'painting'],
    ['an unclassified piece with nothing to go on', met('', '', 'Gold', 'Ancient West Asian Art'), 'object'],
  ])('%s', (_, fields, kind) => {
    expect(metKind(fields)).toBe(kind)
  })

  it('reads a frame by its classification, not by a painting medium', () => {
    expect(metKind(met('Frames', 'Frame', 'Poplar; carved, gilt, tempera', 'Robert Lehman Collection'))).toBe('object')
  })

  it('takes missing fields as empty', () => {
    expect(metKind({ classification: null, objectName: null, medium: null, department: null })).toBe('object')
  })
})

describe('momaKind', () => {
  it.each<[string, ArtKind]>([
    ['Painting', 'painting'],
    ['Sculpture', 'sculpture'],
    ['Drawing', 'paper'],
    ['Print', 'paper'],
    ['Photograph', 'photograph'],
    ['Design', 'object'],
    ['Architecture', 'object'],
  ])('reads %s as %s', (classification, kind) => {
    expect(momaKind(classification)).toBe(kind)
  })

  it('has no kind for a classification the museum does not take from MoMA', () => {
    expect(momaKind('Film')).toBeNull()
    expect(momaKind('Illustrated Book')).toBeNull()
    expect(momaKind('constructor')).toBeNull()
    expect(momaKind(null)).toBeNull()
  })
})
