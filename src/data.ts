export type Screen =
  | 'student-dashboard'
  | 'upload'
  | 'analyzing'
  | 'report'
  | 'my-courses'
  | 'course-setup'
  | 'instructor-dashboard'
  | 'review'
  | 'student-progress'
  | 'reports'
  | 'settings'

export const SCREENS: { id: Screen; label: string; persona: 'Student' | 'Instructor' }[] = [
  { id: 'my-courses', label: 'My Courses', persona: 'Instructor' },
  { id: 'course-setup', label: 'Course Setup', persona: 'Instructor' },
  { id: 'instructor-dashboard', label: 'Faculty Dashboard', persona: 'Instructor' },
  { id: 'review', label: 'Review Queue', persona: 'Instructor' },
  { id: 'student-progress', label: 'Student Progress', persona: 'Instructor' },
  { id: 'reports', label: 'Reports', persona: 'Instructor' },
  { id: 'settings', label: 'Mastery Settings', persona: 'Instructor' },
  { id: 'student-dashboard', label: 'Student Dashboard', persona: 'Student' },
  { id: 'upload', label: 'Work Upload', persona: 'Student' },
  { id: 'analyzing', label: 'Analyzing Document', persona: 'Student' },
  { id: 'report', label: 'Feedback Report', persona: 'Student' },
]

/** Which path a student submission takes through the pipeline (prototype only). */
export type Scenario = 'normal' | 'mismatch' | 'pending'

export const student = {
  name: 'Maya Rodriguez',
  first: 'Maya',
  initials: 'MR',
  course: 'MATH 1101 · College Algebra',
  section: 'Section 02',
  instructor: 'Prof. Okafor',
}

export const instructor = { name: 'Prof. Adaeze Okafor', initials: 'AO', dept: 'Mathematics' }

/* ---------------- Course Map: CLOs, Skills, lectures ---------------- */

export type Lecture = { id: string; title: string; kind: 'Slides' | 'Notes' | 'Handout' | 'Video' }

export const lectures: Lecture[] = [
  { id: 'L1', title: 'Lecture 1 · Real numbers & order of operations', kind: 'Slides' },
  { id: 'L2', title: 'Lecture 2 · Algebraic expressions & the distributive property', kind: 'Slides' },
  { id: 'L3', title: 'Lecture 3 · Solving linear equations', kind: 'Slides' },
  { id: 'L4', title: 'Lecture 4 · Linear inequalities', kind: 'Slides' },
  { id: 'L5', title: 'Lecture 5 · Rules of exponents', kind: 'Slides' },
  { id: 'L6', title: 'Lecture 6 · Polynomials & factoring', kind: 'Slides' },
  { id: 'L7', title: 'Lecture 7 · Solving quadratics by factoring', kind: 'Slides' },
  { id: 'L8', title: 'Lecture 8 · Function notation', kind: 'Slides' },
  { id: 'L9', title: 'Lecture 9 · Domain & range', kind: 'Slides' },
  { id: 'H2', title: 'Worked examples: distributing negatives', kind: 'Handout' },
  { id: 'H4', title: 'Inequalities practice sheet', kind: 'Handout' },
]

export const lectureById = Object.fromEntries(lectures.map((l) => [l.id, l])) as Record<string, Lecture>

export type Clo = { id: string; code: string; text: string; source: string }
export type Skill = { id: string; cloId: string; name: string; lectures: string[] }

/** CLOs exactly as written in the uploaded syllabus. MathDx never generates or rewords these. */
export const clos: Clo[] = [
  { id: 'c1', code: 'CLO 1', text: 'Solve linear equations and inequalities in one variable.', source: 'Syllabus p. 2' },
  { id: 'c2', code: 'CLO 2', text: 'Simplify algebraic expressions using the properties of real numbers and the rules of exponents.', source: 'Syllabus p. 2' },
  { id: 'c3', code: 'CLO 3', text: 'Factor polynomials and solve quadratic equations by factoring.', source: 'Syllabus p. 2' },
  { id: 'c4', code: 'CLO 4', text: 'Solve systems of linear equations in two variables.', source: 'Syllabus p. 2' },
]

export const skills: Skill[] = [
  { id: 's1', cloId: 'c1', name: 'Solve multi-step linear equations', lectures: ['L3'] },
  { id: 's2', cloId: 'c1', name: 'Solve linear inequalities, reversing the sign when dividing by a negative', lectures: ['L4', 'H4'] },
  { id: 's3', cloId: 'c2', name: 'Apply the distributive property, including with negative numbers', lectures: ['L2', 'H2'] },
  { id: 's4', cloId: 'c2', name: 'Combine like terms', lectures: ['L2'] },
  { id: 's5', cloId: 'c2', name: 'Apply the product, quotient and power rules of exponents', lectures: ['L5'] },
  { id: 's6', cloId: 'c3', name: 'Factor trinomials of the form x² + bx + c', lectures: ['L6'] },
  { id: 's7', cloId: 'c3', name: 'Solve quadratic equations using the zero-product property', lectures: ['L7'] },
]

export const skillById = Object.fromEntries(skills.map((s) => [s.id, s])) as Record<string, Skill>
export const cloById = Object.fromEntries(clos.map((c) => [c.id, c])) as Record<string, Clo>

/** Heavily covered material that maps to no CLO (shown as a gap flag during setup). */
export const unmappedTopics = [{ topic: 'Function notation, domain & range', lectures: ['L8', 'L9'], pages: 46 }]

/* ---------------- Mastery settings ---------------- */

export type MasterySettings = { mastered: number; developing: number; cloRule: 'all' | 'most'; mostPct: number }
export const defaultSettings: MasterySettings = { mastered: 80, developing: 50, cloRule: 'all', mostPct: 75 }

export type Level = 'Mastered' | 'Developing' | 'Struggling'
export const levelOf = (v: number, s: MasterySettings): Level => (v >= s.mastered ? 'Mastered' : v >= s.developing ? 'Developing' : 'Struggling')
export const levelClass: Record<Level, string> = {
  Mastered: 'bg-brand-600 text-white',
  Developing: 'bg-brand-200 text-brand-950',
  Struggling: 'bg-amber-400 text-amber-950',
}
export const levelDot: Record<Level, string> = { Mastered: 'bg-brand-600', Developing: 'bg-brand-200', Struggling: 'bg-amber-400' }

/* ---------------- Courses ---------------- */

export type Course = { id: string; code: string; name: string; section: string; students: number; mapStatus: 'Draft' | 'Approved'; submissionsThisWeek: number }

export const courses: Course[] = [
  { id: 'm1', code: 'MATH 1101', name: 'College Algebra', section: 'Section 01', students: 31, mapStatus: 'Approved', submissionsThisWeek: 118 },
  { id: 'm2', code: 'MATH 1101', name: 'College Algebra', section: 'Section 02', students: 28, mapStatus: 'Approved', submissionsThisWeek: 104 },
  { id: 'm3', code: 'MATH 1117', name: 'Precalculus', section: 'Section 01', students: 24, mapStatus: 'Approved', submissionsThisWeek: 77 },
  { id: 'm4', code: 'MATH 1101', name: 'College Algebra', section: 'Section 03', students: 26, mapStatus: 'Draft', submissionsThisWeek: 0 },
]

/* ---------------- Students (anonymous tokens) ---------------- */

export type ClassStudent = { token: string; name: string; skill: Record<string, number> }

const names = ['Ava Chen', 'Ben Okoye', 'Chloe Patel', 'Daniel Kim', 'Elena Nguyen', 'Felix Garcia', 'Grace Ali', 'Henry Brooks', 'Isla Moreau', 'Jonah Silva', 'Kai Haddad', 'Lena Rossi', 'Maya Rodriguez', 'Noah Ivanov', 'Olivia Mensah', 'Priya Tanaka']
const tokenChars = '0123456789ABCDEF'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

const skillBase: Record<string, number> = { s1: 90, s2: 74, s3: 70, s4: 88, s5: 82, s6: 66, s7: 76 }

export const classStudents: ClassStudent[] = names.map((name, i) => {
  const r = seeded(31 + i * 17)
  const token = 'STU-' + Array.from({ length: 4 }, () => tokenChars[Math.floor(r() * 16)]).join('')
  const ability = Math.sin(i * 1.9) * 16
  const skill = Object.fromEntries(skills.map((s) => [s.id, Math.round(Math.max(15, Math.min(99, skillBase[s.id] + ability + (r() - 0.5) * 24)))]))
  return { token, name, skill }
})

export function cloAttained(st: ClassStudent, cloId: string, s: MasterySettings) {
  const ks = skills.filter((k) => k.cloId === cloId)
  if (ks.length === 0) return false
  const mastered = ks.filter((k) => st.skill[k.id] >= s.mastered).length
  return s.cloRule === 'all' ? mastered === ks.length : mastered / ks.length >= s.mostPct / 100
}

/* ---------------- Heatmap ---------------- */

export const assignmentCols = ['PS 1', 'PS 2', 'PS 3', 'Quiz 1', 'PS 4', 'PS 5', 'Quiz 2', 'PS 6']
export const weekCols = ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6', 'Wk 7', 'Wk 8']

/** Skill rows: class average % of recent steps correct, per column. */
export function buildSkillHeatmap(courseIndex: number, cols: 'assignments' | 'weeks') {
  const rand = seeded(17 + courseIndex * 101 + (cols === 'weeks' ? 7 : 0))
  return Object.fromEntries(
    skills.map((sk) => [
      sk.id,
      Array.from({ length: 8 }, (_, c) => {
        const growth = (c - 4) * 3.5
        const noise = (rand() - 0.5) * 22
        const notYet = (sk.cloId === 'c3' && c < 4) || (sk.id === 's5' && c < 2)
        if (notYet) return null
        return Math.round(Math.max(18, Math.min(99, skillBase[sk.id] + growth + noise + (courseIndex - 1) * 3)))
      }),
    ]),
  ) as Record<string, (number | null)[]>
}

/**
 * CLO rows: % of the class that has attained the CLO in that column.
 * Derived from the Skill cells using a spread of student ability around each Skill's class average.
 */
export function buildCloHeatmap(skillMap: Record<string, (number | null)[]>, s: MasterySettings) {
  return Object.fromEntries(
    clos.map((clo) => {
      const ks = skills.filter((k) => k.cloId === clo.id)
      return [
        clo.id,
        Array.from({ length: 8 }, (_, c) => {
          if (ks.length === 0) return null
          const vals = ks.map((k) => skillMap[k.id][c])
          if (vals.some((v) => v === null)) return null
          const nums = vals as number[]
          const mean = nums.reduce((x, y) => x + y, 0) / nums.length
          const min = Math.min(...nums)
          // Students vary around the class average, so model attainment with a normal spread (sd ≈ 12 points).
          const effective = s.cloRule === 'all' ? mean - 0.3 * (mean - min) + 6 : mean + 6 - (s.mostPct - 50) / 10
          return Math.round(normalCdf((effective - s.mastered) / 12) * 100)
        }),
      ]
    }),
  ) as Record<string, (number | null)[]>
}

function normalCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp((-z * z) / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

/* ---------------- Misconceptions ---------------- */

export const misconceptions = [
  { title: 'Partial distribution over subtraction', example: '3(x-4) \\;\\to\\; 3x-4', skill: 's3', students: 11, trend: 'up' as const, delta: '+4 this week', material: 'L2', where: 'slides 14–19' },
  { title: 'Inequality not reversed after dividing by a negative', example: '-3x>9 \\;\\to\\; x>-3', skill: 's2', students: 9, trend: 'flat' as const, delta: 'No change', material: 'L4', where: 'slides 8–11' },
  { title: 'Sign error distributing a negative coefficient', example: '-2(x+3) \\;\\to\\; -2x+6', skill: 's3', students: 8, trend: 'down' as const, delta: '−3 this week', material: 'H2', where: 'examples 3–5' },
  { title: 'Factor pairs chosen without checking the middle term', example: 'x^2-5x+6 \\;\\to\\; (x-2)(x+3)', skill: 's6', students: 6, trend: 'up' as const, delta: '+2 this week', material: 'L6', where: 'slides 21–26' },
]

/* ---------------- Student-side data ---------------- */

export type Assignment = { id: string; title: string; unit: string; due: string; dueSoon?: boolean; done: number; total: number; status: 'not-started' | 'in-progress' | 'needs-revision' | 'diagnosed' | 'pending-review' }

export const assignments: Assignment[] = [
  { id: 'ps4', title: 'Problem Set 4 · Multi-step Equations', unit: 'CLO 1 · Linear equations', due: 'Due tomorrow, 11:59 PM', dueSoon: true, done: 3, total: 5, status: 'in-progress' },
  { id: 'ps3r', title: 'Problem Set 3 · Distribution Revision', unit: 'CLO 2 · Expressions', due: 'Due Fri, Nov 7', done: 1, total: 3, status: 'needs-revision' },
  { id: 'q2', title: 'Quiz 2 Prep · Factoring', unit: 'CLO 3 · Factoring', due: 'Submitted 2 hr ago', done: 6, total: 6, status: 'pending-review' },
]

/** Maya's own Skill mastery (% of recent steps correct). */
export const mySkill: Record<string, number> = { s1: 88, s2: 67, s3: 54, s4: 84, s5: 81, s6: 48, s7: 62 }

/** The running example: Maya's Problem 4. Step 2 is the first breakdown (partial distribution). */
export const mayaProblem = {
  title: 'Problem 4',
  prompt: '3(x - 4) + 2 = 2x + 5',
  handwriting: ['3(x − 4) + 2 = 2x + 5', '3x − 4 + 2 = 2x + 5', '3x − 2 = 2x + 5', '3x − 2x = 5 + 2', 'x = 7'],
  latex: ['3(x-4)+2=2x+5', '3x-4+2=2x+5', '3x-2=2x+5', '3x-2x=5+2', 'x=7'],
  ocrConfidence: [99, 91, 98, 97, 99],
  errorIndex: 1,
  skill: 's3',
}

/** A photo that doesn't match the course (used for the mismatch notice). */
export const mismatchProblem = {
  prompt: '∫ x² dx',
  handwriting: ['∫ x² dx = x³/3 + C', 'd/dx (sin x) = cos x'],
}

/* ---------------- Review queue ---------------- */

export type ReviewItem = {
  id: string
  submitted: string
  assignment: string
  prompt: string
  handwriting: string[]
  latex: string[]
  flaggedStep: number
  expected: string
  errorType: string
  skill: string
  severity: 'Conceptual' | 'Procedural' | 'Careless slip'
  confidence: number
  rationale: string
  hint: string
  tag?: 'Low confidence' | 'Student dispute'
}

export const reviewQueue: ReviewItem[] = [
  {
    id: 'STU-B2C8',
    submitted: '41 min ago',
    assignment: 'Quiz 2 Prep · Problem 5',
    prompt: 'x^2 - 5x + 6 = 0',
    handwriting: ['x² − 5x + 6 = 0', '(x − 2)(x + 3) = 0', 'x = 2,  x = −3'],
    latex: ['x^2-5x+6=0', '(x-2)(x+3)=0', 'x=2,\\; x=-3'],
    flaggedStep: 1,
    expected: '(x-2)(x-3)=0',
    errorType: 'Factor signs do not match middle term',
    skill: 's6',
    severity: 'Conceptual',
    confidence: 62,
    rationale: 'The chosen factors multiply to −6, not +6, and sum to +1, not −5. The student may be pairing factors of 6 without checking the sign of the middle term. Lower confidence: the "3" is partially smudged in the scan.',
    hint: 'Multiply your two factors back out. Does the result match x² − 5x + 6 exactly? Check both the constant and the middle term.',
    tag: 'Low confidence',
  },
  {
    id: 'STU-A447',
    submitted: '18 min ago',
    assignment: 'Problem Set 4 · Problem 2',
    prompt: '5 - 2(x + 3) = 11',
    handwriting: ['5 − 2(x + 3) = 11', '5 − 2x + 6 = 11', '11 − 2x = 11', '−2x = 0', 'x = 0'],
    latex: ['5-2(x+3)=11', '5-2x+6=11', '11-2x=11', '-2x=0', 'x=0'],
    flaggedStep: 1,
    expected: '5-2x-6=11',
    errorType: 'Sign error distributing a negative',
    skill: 's3',
    severity: 'Procedural',
    confidence: 71,
    rationale: 'The student multiplied −2 by x correctly but wrote +6 instead of −6 for −2 · 3. Steps 3–5 are algebraically consistent with this error, indicating the misconception is isolated to distributing the negative sign.',
    hint: 'You distributed −2 to the x. What do you get when you multiply −2 by the +3 inside the parentheses?',
    tag: 'Low confidence',
  },
  {
    id: 'STU-C901',
    submitted: '1 hr ago',
    assignment: 'Problem Set 5 · Problem 2',
    prompt: '-3x + 2 > 11',
    handwriting: ['−3x + 2 > 11', '−3x > 9', 'x > −3'],
    latex: ['-3x+2>11', '-3x>9', 'x>-3'],
    flaggedStep: 2,
    expected: 'x<-3',
    errorType: 'Inequality not reversed when dividing by a negative',
    skill: 's2',
    severity: 'Conceptual',
    confidence: 74,
    rationale: 'Division by −3 was performed correctly on the values, but the inequality symbol was not reversed. Confidence is reduced because the student wrote a note next to step 2 that could not be read.',
    hint: 'Try substituting x = 0 into the original inequality. Is it true? What does that tell you about the direction of your answer?',
    tag: 'Low confidence',
  },
]

export const errorTypeOptions = [
  'Sign error distributing a negative',
  'Partial distribution (one term missed)',
  'Factor signs do not match middle term',
  'Inequality not reversed when dividing by a negative',
  'Combining unlike terms',
  'Arithmetic slip',
  'Transcription / copying error',
  'No error — AI misread the work',
]

export const skillLabel = (id: string) => {
  const s = skillById[id]
  return `${s.name} · ${cloById[s.cloId].code}`
}
