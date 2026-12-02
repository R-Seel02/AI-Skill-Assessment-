import { describe, expect, it } from 'vitest'
import type { Skill } from '../src/api/types'
import { cloAttained, defaultSettings, levelOf, ruleText, sharesText } from '../src/lib/mastery'

const skills: Skill[] = [
  { id: 'a', cloId: 'c', name: 'A', lectures: [] },
  { id: 'b', cloId: 'c', name: 'B', lectures: [] },
  { id: 'd', cloId: 'c', name: 'D', lectures: [] },
  { id: 'e', cloId: 'c', name: 'E', lectures: [] },
]

describe('mastery', () => {
  it('puts scores into levels at the thresholds', () => {
    expect(levelOf(80, defaultSettings)).toBe('Mastered')
    expect(levelOf(79, defaultSettings)).toBe('Developing')
    expect(levelOf(50, defaultSettings)).toBe('Developing')
    expect(levelOf(49, defaultSettings)).toBe('Struggling')
  })

  it('applies the "all" rule', () => {
    expect(cloAttained({ a: 90, b: 90, d: 90, e: 90 }, skills, defaultSettings)).toBe(true)
    expect(cloAttained({ a: 90, b: 90, d: 90, e: 70 }, skills, defaultSettings)).toBe(false)
  })

  it('applies the "most" rule', () => {
    const most = { ...defaultSettings, cloRule: 'most' as const, mostPct: 75 }
    expect(cloAttained({ a: 90, b: 90, d: 90, e: 10 }, skills, most)).toBe(true)
    expect(cloAttained({ a: 90, b: 90, d: 10, e: 10 }, skills, most)).toBe(false)
    expect(ruleText(most)).toBe('at least 75% of its Skills mastered')
  })

  it('never attains a CLO with no Skills', () => {
    expect(cloAttained({}, [], defaultSettings)).toBe(false)
  })

  it('describes shares in words for screen readers', () => {
    expect(sharesText([50, 30, 20])).toBe('50% mastered, 30% developing, 20% struggling')
  })
})
