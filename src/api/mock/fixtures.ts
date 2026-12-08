/**
 * Synthetic demo data for the mock API. Every person, token and score here is made up;
 * no real student data belongs in this file (see AGENTS.md).
 *
 * Ported from the UI Prototype v3 (Figma Make, Nov 11, 2026).
 */
import type {
  AppNotification,
  Assignment,
  Clo,
  Course,
  CourseDocument,
  DocumentCategory,
  InstructorProfile,
  Lecture,
  Misconception,
  ReportStep,
  ReviewItem,
  Skill,
  SkillScores,
  StudentProfile,
  StudyMaterial,
} from '../types'

export const TERM = 'Fall 2026'

/* ---------------- People ---------------- */

export const student: StudentProfile = {
  name: 'Maya Rodriguez',
  first: 'Maya',
  initials: 'MR',
  courseId: 'm2',
  courseLabel: 'MATH 1101 · College Algebra',
  section: 'Section 02',
  instructorName: 'Prof. Okafor',
}

export const instructor: InstructorProfile = { name: 'Prof. Adaeze Okafor', initials: 'AO', dept: 'Mathematics' }

/* ---------------- Course Map: CLOs, Skills, lectures ---------------- */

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

/** CLOs exactly as written in the uploaded syllabus. Evergrow never generates or rewords these. */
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

/** Heavily covered material that maps to no CLO (shown as a gap flag during setup). */
export const unmappedTopics = [{ topic: 'Function notation, domain & range', lectures: ['L8', 'L9'], pages: 46 }]

/* ---------------- Courses ---------------- */

export const courses: Course[] = [
  { id: 'm1', code: 'MATH 1101', name: 'College Algebra', section: 'Section 01', term: TERM, students: 31, mapStatus: 'Approved', submissionsThisWeek: 118 },
  { id: 'm2', code: 'MATH 1101', name: 'College Algebra', section: 'Section 02', term: TERM, students: 28, mapStatus: 'Approved', submissionsThisWeek: 104 },
  { id: 'm3', code: 'MATH 1117', name: 'Precalculus', section: 'Section 01', term: TERM, students: 24, mapStatus: 'Approved', submissionsThisWeek: 77 },
  { id: 'm4', code: 'MATH 1101', name: 'College Algebra', section: 'Section 03', term: TERM, students: 26, mapStatus: 'Draft', submissionsThisWeek: 0 },
]

/* ---------------- Students (anonymous tokens) ---------------- */

/** Made-up names, only ever returned by the reveal endpoint. Enough for the largest section
 *  (31 students); each course uses the first `students` entries, so counts match My Courses. */
const names = ['Ava Chen', 'Ben Okoye', 'Chloe Patel', 'Daniel Kim', 'Elena Nguyen', 'Felix Garcia', 'Grace Ali', 'Henry Brooks', 'Isla Moreau', 'Jonah Silva', 'Kai Haddad', 'Lena Rossi', 'Maya Rodriguez', 'Noah Ivanov', 'Olivia Mensah', 'Priya Tanaka',
  'Quinn Adeyemi', 'Rosa Lindqvist', 'Samir Bashir', 'Tessa Wright', 'Umar Farouk', 'Vera Kowalski', 'Wes Delgado', 'Xena Park', 'Yusuf Demir', 'Zoe Laurent', 'Arjun Mehta', 'Bianca Ferreira', 'Caleb Osei', 'Dana Whitfield', 'Emil Novak']
const tokenChars = '0123456789ABCDEF'

export function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

export const skillBase: Record<string, number> = { s1: 90, s2: 74, s3: 70, s4: 88, s5: 82, s6: 66, s7: 76 }

export type RosterEntry = { token: string; name: string; skillScores: SkillScores }

export const roster: RosterEntry[] = names.map((name, i) => {
  const r = seeded(31 + i * 17)
  const token = 'STU-' + Array.from({ length: 4 }, () => tokenChars[Math.floor(r() * 16)]).join('')
  const ability = Math.sin(i * 1.9) * 16
  const skillScores = Object.fromEntries(skills.map((s) => [s.id, Math.round(Math.max(15, Math.min(99, skillBase[s.id] + ability + (r() - 0.5) * 24)))]))
  return { token, name, skillScores }
})

/* ---------------- Dashboard ---------------- */

export const assignmentCols = ['PS 1', 'PS 2', 'PS 3', 'Quiz 1', 'PS 4', 'PS 5', 'Quiz 2', 'PS 6']
export const weekCols = ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6', 'Wk 7', 'Wk 8']

export const misconceptions: Misconception[] = [
  { title: 'Partial distribution over subtraction', example: '3(x-4) \\;\\to\\; 3x-4', skillId: 's3', students: 11, trend: 'up', delta: '+4 this week', lectureId: 'L2', where: 'slides 14–19' },
  { title: 'Inequality not reversed after dividing by a negative', example: '-3x>9 \\;\\to\\; x>-3', skillId: 's2', students: 9, trend: 'flat', delta: 'No change', lectureId: 'L4', where: 'slides 8–11' },
  { title: 'Sign error distributing a negative coefficient', example: '-2(x+3) \\;\\to\\; -2x+6', skillId: 's3', students: 8, trend: 'down', delta: '−3 this week', lectureId: 'H2', where: 'examples 3–5' },
  { title: 'Factor pairs chosen without checking the middle term', example: 'x^2-5x+6 \\;\\to\\; (x-2)(x+3)', skillId: 's6', students: 6, trend: 'up', delta: '+2 this week', lectureId: 'L6', where: 'slides 21–26' },
]

/** Index into the roster, and why the student is worth a check-in. */
export const checkIns: [number, string][] = [
  [10, 'Distributive property · 3 breakdowns in a row'],
  [3, 'No submissions in 6 days'],
  [7, 'CLO 3 · factoring dropped 18%'],
]

/** Change in CLO attainment since mid-term, per CLO (Reports). */
export const cloChangeSinceMidterm: Record<string, number> = { c1: 6, c2: -2, c3: 4, c4: 0 }

/* ---------------- Student-side data ---------------- */

export const assignments: Assignment[] = [
  { id: 'ps4', title: 'Problem Set 4 · Multi-step Equations', unit: 'CLO 1 · Linear equations', due: 'Due tomorrow, 11:59 PM', dueSoon: true, done: 3, total: 5, status: 'in-progress', nextProblemId: 'p4' },
  { id: 'ps3r', title: 'Problem Set 3 · Distribution Revision', unit: 'CLO 2 · Expressions', due: 'Due Fri, Nov 6', done: 1, total: 3, status: 'needs-revision', nextProblemId: 'p2' },
  { id: 'q2', title: 'Quiz 2 Prep · Factoring', unit: 'CLO 3 · Factoring', due: 'Submitted 41 min ago', done: 6, total: 6, status: 'pending-review' },
]

/** Maya's own Skill scores (% of recent steps correct). */
export const myScores: SkillScores = { s1: 88, s2: 67, s3: 54, s4: 84, s5: 81, s6: 48, s7: 62 }

/** The running example: Maya's Problem 4. Step 2 is the first breakdown (partial distribution). */
export const mayaProblem = {
  prompt: '3(x-4)+2=2x+5',
  pagePrompt: '3(x − 4) + 2 = 2x + 5',
  handwriting: ['3(x − 4) + 2 = 2x + 5', '3x − 4 + 2 = 2x + 5', '3x − 2 = 2x + 5', '3x − 2x = 5 + 2', 'x = 7'],
  latex: ['3(x-4)+2=2x+5', '3x-4+2=2x+5', '3x-2=2x+5', '3x-2x=5+2', 'x=7'],
  ocrConfidence: [99, 91, 98, 97, 99],
  errorIndex: 1,
  skillId: 's3',
}

/** A photo that doesn't match the course (used for the mismatch notice). */
export const mismatchProblem = {
  prompt: '∫ x² dx',
  handwriting: ['∫ x² dx = x³/3 + C', 'd/dx (sin x) = cos x'],
}

export const reportSteps: ReportStep[] = [
  { tex: '3(x-4)+2=2x+5', label: 'Original equation', note: 'Copied correctly from the problem.', verdict: 'valid' },
  { tex: '3x-4+2=2x+5', label: 'Distribute 3 across (x − 4)', note: '', verdict: 'error' },
  { tex: '3x-2=2x+5', label: 'Combine constants on the left', note: 'Correct: −4 + 2 = −2 follows from Step 2.', verdict: 'valid' },
  { tex: '3x-2x=5+2', label: 'Collect x-terms and constants', note: 'Correct: subtracting 2x and adding 2 to both sides.', verdict: 'valid' },
  { tex: 'x=7', label: 'Your final answer', note: 'Your arithmetic is right, but this result carries the Step 2 error.', verdict: 'carried' },
]

/** Socratic hints for the flagged step, released one at a time. None reveals the answer. */
export const reportHints = [
  'When you multiply 3 by (x − 4), every term inside the parentheses gets multiplied. What is 3 · x? And what is 3 · (−4)?',
  'Try checking with a number: if x = 5, what does 3(x − 4) equal? Does 3x − 4 give the same value?',
  'Rewrite the step as 3 · x + 3 · (−4), then simplify both products before moving on.',
]

export const reportMaterials: StudyMaterial[] = [
  { lectureId: 'L2', title: lectures[1].title, where: 'Slides 14–19 · “Distributing over subtraction”', kind: 'reading' },
  { lectureId: 'H2', title: lectures[9].title, where: 'Examples 1–3', kind: 'reading' },
  { lectureId: 'L3', title: lectures[2].title, where: 'Recording 12:40–18:05', kind: 'video' },
]

/* ---------------- Review queue ---------------- */

const tokenOf = (name: string) => roster.find((r) => r.name === name)!.token

export const reviewQueue: ReviewItem[] = [
  {
    id: 'r1',
    token: tokenOf('Maya Rodriguez'), // the demo student's own Quiz 2 Prep, shown to her as waiting for review
    submitted: '41 min ago',
    assignment: 'Quiz 2 Prep · Problem 5',
    handwriting: ['x² − 5x + 6 = 0', '(x − 2)(x + 3) = 0', 'x = 2,  x = −3'],
    latex: ['x^2-5x+6=0', '(x-2)(x+3)=0', 'x=2,\\; x=-3'],
    flaggedStep: 1,
    expected: '(x-2)(x-3)=0',
    errorType: 'Factor signs do not match middle term',
    skillId: 's6',
    severity: 'Conceptual',
    confidence: 62,
    rationale: 'The chosen factors multiply to −6, not +6, and sum to +1, not −5. The student may be pairing factors of 6 without checking the sign of the middle term. Lower confidence: the "3" is partially smudged in the scan.',
    hint: 'Multiply your two factors back out. Does the result match x² − 5x + 6 exactly? Check both the constant and the middle term.',
    tag: 'Low confidence',
  },
  {
    id: 'r2',
    token: tokenOf('Kai Haddad'), // also a check-in for repeated distribution breakdowns
    submitted: '18 min ago',
    assignment: 'Problem Set 4 · Problem 2',
    handwriting: ['5 − 2(x + 3) = 11', '5 − 2x + 6 = 11', '11 − 2x = 11', '−2x = 0', 'x = 0'],
    latex: ['5-2(x+3)=11', '5-2x+6=11', '11-2x=11', '-2x=0', 'x=0'],
    flaggedStep: 1,
    expected: '5-2x-6=11',
    errorType: 'Sign error distributing a negative',
    skillId: 's3',
    severity: 'Procedural',
    confidence: 71,
    rationale: 'The student multiplied −2 by x correctly but wrote +6 instead of −6 for −2 · 3. Steps 3–5 are algebraically consistent with this error, indicating the misconception is isolated to distributing the negative sign.',
    hint: 'You distributed −2 to the x. What do you get when you multiply −2 by the +3 inside the parentheses?',
    tag: 'Low confidence',
  },
  {
    id: 'r3',
    token: tokenOf('Henry Brooks'),
    submitted: '1 hr ago',
    assignment: 'Problem Set 5 · Problem 2',
    handwriting: ['−3x + 2 > 11', '−3x > 9', 'x > −3'],
    latex: ['-3x+2>11', '-3x>9', 'x>-3'],
    flaggedStep: 2,
    expected: 'x<-3',
    errorType: 'Inequality not reversed when dividing by a negative',
    skillId: 's2',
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

/* ---------------- Course setup ---------------- */

export const sampleDocs: Omit<CourseDocument, 'id'>[] = [
  { name: 'MATH1101_Syllabus_Fall26.pdf', category: 'syllabus', pages: 6, scanned: false },
  { name: 'Lectures_01-09_slides.pptx', category: 'lectures', pages: 212, scanned: false },
  { name: 'Week3_board_notes_scan.pdf', category: 'lectures', pages: 9, scanned: true },
  { name: 'Problem_Sets_1-6.docx', category: 'assignments', pages: 18, scanned: false },
  { name: 'PS1-6_solutions_handwritten.pdf', category: 'solutions', pages: 24, scanned: true },
  { name: 'Distributing_negatives_handout.pdf', category: 'other', pages: 2, scanned: false },
]

/** Guess a document's category from its file name (the real back end classifies on content). */
export function guessCategory(name: string): DocumentCategory {
  const n = name.toLowerCase()
  if (n.includes('syllabus')) return 'syllabus'
  if (n.includes('solution')) return 'solutions'
  if (/lecture|slides|notes|\.pptx?$/.test(n)) return 'lectures'
  if (/problem|quiz|exam|homework|hw|assignment/.test(n)) return 'assignments'
  return 'other'
}

/* ---------------- Notifications ---------------- */

export const studentNotifications: AppNotification[] = [
  { id: 'n-s1', kind: 'feedback', title: 'Your feedback is ready', body: 'Problem Set 4 · Problem 4: 3 of 5 steps valid. See where your work first went off track.', when: '12 min ago', read: false, target: { name: 'report', reportId: 'rep-p4' } },
  { id: 'n-s2', kind: 'due', title: 'Problem Set 4 is due tomorrow', body: '1 problem left. Due tomorrow at 11:59 PM.', when: '2 hr ago', read: false, target: { name: 'upload', assignmentId: 'ps4', problemId: 'p4' } },
  { id: 'n-s3', kind: 'review', title: 'Quiz 2 Prep is with your instructor', body: 'Evergrow was not sure about one step, so your instructor will check it before it counts toward your progress.', when: '40 min ago', read: true, target: { name: 'student-dashboard' } },
]

export const instructorNotifications: AppNotification[] = [
  { id: 'n-i1', kind: 'review', title: '3 diagnoses waiting for your review', body: 'MATH 1101 · Sec 02. The oldest has waited 1 hr. They do not count toward mastery until you review them.', when: '41 min ago', read: false, target: { name: 'review', courseId: 'm2' } },
  { id: 'n-i2', kind: 'setup', title: 'Finish the Course Map for Sec 03', body: 'MATH 1101 · Sec 03 is still a draft. Students cannot submit work until you approve it.', when: '3 hr ago', read: false, target: { name: 'course-setup', courseId: 'm4' } },
  { id: 'n-i3', kind: 'info', title: 'Partial distribution errors are up', body: 'MATH 1101 · Sec 02: 11 students missed a term when distributing this week, up 4 from last week.', when: 'Yesterday', read: true, target: { name: 'instructor-dashboard', courseId: 'm2' } },
  { id: 'n-i4', kind: 'report', title: 'Midterm CLO report is ready', body: 'MATH 1101 · Sec 02. Download the CLO attainment summary for program assessment.', when: 'Mon', read: true, target: { name: 'reports', courseId: 'm2' } },
]
