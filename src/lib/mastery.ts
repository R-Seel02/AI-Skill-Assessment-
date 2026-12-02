import type { Level, MasterySettings, Shares, Skill, SkillScores } from '../api/types'

export const LEVELS: Level[] = ['Mastered', 'Developing', 'Struggling']

export const defaultSettings: MasterySettings = { mastered: 80, developing: 50, cloRule: 'all', mostPct: 75 }

/** Level of one Skill score under the course's thresholds. */
export const levelOf = (value: number, s: MasterySettings): Level => (value >= s.mastered ? 'Mastered' : value >= s.developing ? 'Developing' : 'Struggling')

export const levelClass: Record<Level, string> = {
  Mastered: 'bg-brand-600 text-white',
  Developing: 'bg-brand-200 text-brand-950',
  Struggling: 'bg-amber-400 text-amber-950',
}

export const levelDot: Record<Level, string> = { Mastered: 'bg-brand-600', Developing: 'bg-brand-200', Struggling: 'bg-amber-400' }

/** Skills that belong to one CLO. */
export const skillsOf = (skills: Skill[], cloId: string) => skills.filter((k) => k.cloId === cloId)

/** Whether a student has attained a CLO under the course's attainment rule. */
export function cloAttained(scores: SkillScores, cloSkills: Skill[], s: MasterySettings) {
  if (cloSkills.length === 0) return false
  const mastered = cloSkills.filter((k) => scores[k.id] >= s.mastered).length
  return s.cloRule === 'all' ? mastered === cloSkills.length : mastered / cloSkills.length >= s.mostPct / 100
}

/** Plain-language version of the attainment rule. */
export const ruleText = (s: MasterySettings) => (s.cloRule === 'all' ? 'all of its Skills mastered' : `at least ${s.mostPct}% of its Skills mastered`)

export const sharesText = (shares: Shares) => `${shares[0]}% mastered, ${shares[1]}% developing, ${shares[2]}% struggling`
