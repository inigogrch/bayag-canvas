import { describe, expect, it } from 'vitest'
import { formatYear, formatYearSpan } from './years'

describe('formatYear', () => {
  it('writes years before the common era as BCE, never as a negative number', () => {
    expect(formatYear(-1400)).toBe('1400 BCE')
    expect(formatYear(-1)).toBe('1 BCE')
  })

  it('writes common-era years as they are', () => {
    expect(formatYear(1799)).toBe('1799')
    expect(formatYear(30)).toBe('30')
  })
})

describe('formatYearSpan', () => {
  it('writes a span from the earliest to the latest year', () => {
    expect(formatYearSpan(-1400, 1799)).toBe('1400 BCE to 1799')
    expect(formatYearSpan(-2000, -1500)).toBe('2000 BCE to 1500 BCE')
    expect(formatYearSpan(1850, 1890)).toBe('1850 to 1890')
  })

  it('writes a single year when both ends are the same', () => {
    expect(formatYearSpan(-300, -300)).toBe('300 BCE')
    expect(formatYearSpan(1665, 1665)).toBe('1665')
  })

  it('writes the one year it has when the other end is missing', () => {
    expect(formatYearSpan(-300, null)).toBe('300 BCE')
    expect(formatYearSpan(null, 1665)).toBe('1665')
  })

  it('writes nothing when neither year is known', () => {
    expect(formatYearSpan(null, null)).toBeNull()
  })
})
