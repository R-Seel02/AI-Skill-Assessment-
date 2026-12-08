/**
 * In-memory implementation of the Evergrow API, used until the FastAPI back end is ready.
 *
 * It keeps its state in module variables, simulates network latency, and runs the
 * submission pipeline and course scan on a clock so screens can poll them exactly as
 * they will poll the real endpoints.
 */
import { cloAttained, defaultSettings, levelOf, skillsOf } from '../../lib/mastery'
import type { EvergrowApi } from '../client'
import type {
  AppNotification,
  ClassProgress,
  Clo,
  CloReport,
  Course,
  CourseDocument,
  CourseMap,
  DashboardData,
  DemoScenario,
  DiagnosticReport,
  DraftCourseMap,
  HeatmapColumns,
  MasterySettings,
  Problem,
  ReviewDecision,
  ReviewItem,
  Role,
  ScanStatus,
  Session,
  Shares,
  Skill,
  SkillScores,
  StudentHome,
  SubmissionInput,
  SubmissionStatus,
} from '../types'
import * as fx from './fixtures'

/** Tweak the mock from tests: no latency, and a faster clock for the pipeline. */
export const mockConfig = { latencyMs: 120, timeScale: 1 }

const now = () => Date.now() * mockConfig.timeScale

function delay<T>(value: T): Promise<T> {
  const copy = structuredClone(value)
  if (mockConfig.latencyMs <= 0) return Promise.resolve(copy)
  return new Promise((resolve) => setTimeout(() => resolve(copy), mockConfig.latencyMs))
}

class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`)
    this.name = 'NotFoundError'
  }
}

/* ---------------- State ---------------- */

type SubmissionRecord = {
  id: string
  assignmentId: string
  problemId: string
  scenario: DemoScenario
  fileName: string
  fileSize: string
  typedSteps: string[]
  assignmentTitle: string
  problemLabel: string
  startedAt: number
  confirmedAt: number | null
  lines: string[] | null
}

type ReportState = { hintsShown: number; helpful: boolean | null; disputed: boolean }

type SetupState = { documents: CourseDocument[]; scanStartedAt: number | null; approvedMap: { clos: Clo[]; skills: Skill[] } | null }

const SESSION_KEY = 'evergrow.mock.role'

function freshState() {
  return {
    role: null as Role | null,
    courses: structuredClone(fx.courses),
    settings: {} as Record<string, MasterySettings>,
    resolvedReviews: {} as Record<string, string[]>,
    extraReviews: {} as Record<string, ReviewItem[]>,
    revealLog: {} as Record<string, { token: string; at: string }[]>,
    submissions: {} as Record<string, SubmissionRecord>,
    reports: { 'rep-p4': { hintsShown: 1, helpful: null, disputed: false } } as Record<string, ReportState>,
    setup: {} as Record<string, SetupState>,
    notifications: { student: structuredClone(fx.studentNotifications), instructor: structuredClone(fx.instructorNotifications) } as Record<Role, AppNotification[]>,
    nextId: 1,
  }
}

let state = freshState()

/** Reset all mock data (used by tests). */
export function resetMockState() {
  state = freshState()
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Storage can be unavailable (private mode); the session then lives in memory only.
  }
}

function storedRole(): Role | null {
  if (state.role) return state.role
  try {
    const r = sessionStorage.getItem(SESSION_KEY)
    if (r === 'student' || r === 'instructor') state.role = r
  } catch {
    // ignore
  }
  return state.role
}

const newId = (prefix: string) => `${prefix}-${state.nextId++}`

/* ---------------- Helpers ---------------- */

function course(courseId: string): Course {
  const c = state.courses.find((x) => x.id === courseId)
  if (!c) throw new NotFoundError(`Course ${courseId}`)
  return c
}

function settingsFor(courseId: string): MasterySettings {
  return state.settings[courseId] ?? defaultSettings
}

function courseMapFor(courseId: string): CourseMap {
  const c = course(courseId)
  const approved = state.setup[courseId]?.approvedMap
  if (approved) return { courseId, status: 'Approved', clos: approved.clos, skills: approved.skills, lectures: fx.lectures }
  return { courseId, status: c.mapStatus, clos: fx.clos, skills: fx.skills, lectures: fx.lectures }
}

/** Scores for every Skill in the map. Skills added during setup get a stable synthetic score. */
function scoresFor(entry: fx.RosterEntry, map: CourseMap): SkillScores {
  return Object.fromEntries(
    map.skills.map((k, i) => {
      if (entry.skillScores[k.id] !== undefined) return [k.id, entry.skillScores[k.id]]
      const r = fx.seeded(entry.token.charCodeAt(5) * 13 + i * 7)
      return [k.id, Math.round(45 + r() * 50)]
    }),
  )
}

function percentShares(counts: Record<'Mastered' | 'Developing' | 'Struggling', number>, total: number): Shares {
  return [Math.round((counts.Mastered / total) * 100), Math.round((counts.Developing / total) * 100), Math.round((counts.Struggling / total) * 100)]
}

function skillShares(skillId: string, students: SkillScores[], s: MasterySettings): Shares {
  const counts = { Mastered: 0, Developing: 0, Struggling: 0 }
  students.forEach((sc) => counts[levelOf(sc[skillId], s)]++)
  return percentShares(counts, students.length)
}

/** CLO shares: attained counts as Mastered; otherwise Struggling if any Skill is struggling. */
function cloShares(cloSkills: Skill[], students: SkillScores[], s: MasterySettings): Shares | null {
  if (cloSkills.length === 0) return null
  const counts = { Mastered: 0, Developing: 0, Struggling: 0 }
  students.forEach((sc) => {
    if (cloAttained(sc, cloSkills, s)) counts.Mastered++
    else if (cloSkills.some((k) => sc[k.id] < s.developing)) counts.Struggling++
    else counts.Developing++
  })
  return percentShares(counts, students.length)
}

const trendFor = (id: string) => ((id.charCodeAt(1) * 7) % 11) - 4

/** Skill rows: class average % of recent steps correct, per column. */
function buildSkillHeatmap(map: CourseMap, courseIndex: number, cols: HeatmapColumns) {
  const rand = fx.seeded(17 + courseIndex * 101 + (cols === 'weeks' ? 7 : 0))
  return Object.fromEntries(
    map.skills.map((sk) => [
      sk.id,
      Array.from({ length: 8 }, (_, c) => {
        const growth = (c - 4) * 3.5
        const noise = (rand() - 0.5) * 22
        const notYet = (sk.cloId === 'c3' && c < 4) || (sk.id === 's5' && c < 2)
        if (notYet) return null
        return Math.round(Math.max(18, Math.min(99, (fx.skillBase[sk.id] ?? 72) + growth + noise + (courseIndex - 1) * 3)))
      }),
    ]),
  ) as Record<string, (number | null)[]>
}

function normalCdf(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp((-z * z) / 2)
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return z > 0 ? 1 - p : p
}

/** CLO rows: % of the class that has attained the CLO in that column. */
function buildCloHeatmap(map: CourseMap, skillMap: Record<string, (number | null)[]>, s: MasterySettings) {
  return Object.fromEntries(
    map.clos.map((clo) => {
      const ks = skillsOf(map.skills, clo.id)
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

function reviewItemsFor(courseId: string): ReviewItem[] {
  const resolved = state.resolvedReviews[courseId] ?? []
  return [...(state.extraReviews[courseId] ?? []), ...fx.reviewQueue].filter((r) => !resolved.includes(r.id))
}

/* ---------------- Notifications ---------------- */

/** The signed-in user's notifications. The review count follows the live queue. */
function notificationsFor(role: Role): AppNotification[] {
  return state.notifications[role].flatMap((n) => {
    if (n.id !== 'n-i1') return [n]
    const waiting = reviewItemsFor('m2').length
    if (waiting === 0) return []
    return [{ ...n, title: `${waiting} ${waiting === 1 ? 'diagnosis' : 'diagnoses'} waiting for your review` }]
  })
}

function signedInRole(): Role {
  const role = storedRole()
  if (!role) throw new Error('Sign in first')
  return role
}

/* ---------------- Submission pipeline clock ---------------- */

/** How long each pipeline stage takes, in ms (uploading, reading, checking, writing feedback). */
const STAGE_MS = [1100, 2200, 2000, 2500]

function submissionStatus(rec: SubmissionRecord): SubmissionStatus {
  const t = now()
  const pending = rec.scenario === 'pending'
  const page =
    rec.scenario === 'mismatch'
      ? { label: '7)', prompt: fx.mismatchProblem.prompt, lines: fx.mismatchProblem.handwriting }
      : pending
        ? { label: '5)', prompt: fx.reviewQueue[0].handwriting[0], lines: fx.reviewQueue[0].handwriting }
        : rec.typedSteps.length && rec.fileName === 'Typed steps'
          ? { label: '4)', prompt: fx.mayaProblem.pagePrompt, lines: rec.typedSteps }
          : { label: '4)', prompt: fx.mayaProblem.pagePrompt, lines: fx.mayaProblem.handwriting }
  const baseLatex = pending ? fx.reviewQueue[0].latex : rec.fileName === 'Typed steps' ? rec.typedSteps : fx.mayaProblem.latex
  const confidences = pending ? [97, 68, 94] : rec.fileName === 'Typed steps' ? [] : fx.mayaProblem.ocrConfidence
  const transcription = (rec.lines ?? baseLatex).map((latex, i) => ({ latex, confidence: rec.lines ? 100 : (confidences[i] ?? 100) }))

  const base: SubmissionStatus = {
    id: rec.id,
    assignmentId: rec.assignmentId,
    problemId: rec.problemId,
    assignmentTitle: rec.assignmentTitle,
    problemLabel: rec.problemLabel,
    fileName: rec.fileName,
    fileSize: rec.fileSize,
    page,
    state: 'processing',
    stage: 0,
    stageProgress: 0,
    transcription,
    confirmed: rec.confirmedAt !== null,
    instructorName: fx.student.instructorName,
  }

  // Stages 0–1 run straight away.
  let elapsed = t - rec.startedAt
  for (let i = 0; i < 2; i++) {
    if (elapsed < STAGE_MS[i]) return { ...base, stage: i, stageProgress: (elapsed / STAGE_MS[i]) * 100 }
    elapsed -= STAGE_MS[i]
  }
  if (rec.scenario === 'mismatch') {
    return {
      ...base,
      state: 'halted',
      stage: 2,
      transcription: [],
      mismatch: { detected: 'integrals and derivatives', courseLabel: fx.student.courseLabel, expected: 'linear equations', assignmentLabel: `${rec.assignmentTitle.split(' · ')[0]}, ${rec.problemLabel}` },
    }
  }
  // Stage 2 waits for the student to confirm the transcription.
  if (rec.confirmedAt === null) return { ...base, state: 'awaiting-confirmation', stage: 2 }
  elapsed = t - rec.confirmedAt
  for (let i = 2; i < 4; i++) {
    if (elapsed < STAGE_MS[i]) return { ...base, stage: i, stageProgress: (elapsed / STAGE_MS[i]) * 100 }
    elapsed -= STAGE_MS[i]
  }
  if (pending) return { ...base, state: 'held-for-review', stage: 4 }
  return { ...base, state: 'feedback-ready', stage: 4, result: { stepsValid: 3, stepsTotal: 5, reportId: 'rep-p4' } }
}

/* ---------------- Course scan clock ---------------- */

const READ_MS = { typed: 800, scanned: 1500 }
const PHASE_MS = 900

function scanStatus(courseId: string): ScanStatus {
  const setup = state.setup[courseId]
  const docs = setup?.documents ?? []
  if (!setup?.scanStartedAt) return { documents: docs.map((d) => ({ ...d, progress: 0 })), phase: 0, done: false }
  const elapsed = now() - setup.scanStartedAt
  const documents = docs.map((d) => ({ ...d, progress: Math.min(100, (elapsed / (d.scanned ? READ_MS.scanned : READ_MS.typed)) * 100) }))
  const readTime = docs.some((d) => d.scanned) ? READ_MS.scanned : READ_MS.typed
  const phase = elapsed < readTime ? 0 : Math.min(4, 1 + Math.floor((elapsed - readTime) / PHASE_MS))
  return { documents, phase, done: phase >= 4 }
}

function formatSize(bytes: number) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`
}

/* ---------------- Problems and reports ---------------- */

const problems: Record<string, Problem> = {
  'ps4/p4': { assignmentId: 'ps4', assignmentTitle: 'Problem Set 4', problemId: 'p4', number: 4, total: 5, instruction: 'Solve for x', prompt: fx.mayaProblem.prompt, due: 'Due tomorrow, 11:59 PM', dueSoon: true, cloLabel: 'CLO 1 · Linear equations' },
  'ps3r/p2': { assignmentId: 'ps3r', assignmentTitle: 'Problem Set 3', problemId: 'p2', number: 2, total: 3, instruction: 'Simplify', prompt: '-2(x+3)+4x', due: 'Due Fri, Nov 7', cloLabel: 'CLO 2 · Expressions' },
}

function report(reportId: string): DiagnosticReport {
  const rs = state.reports[reportId]
  if (!rs) throw new NotFoundError(`Report ${reportId}`)
  const map = courseMapFor(fx.student.courseId)
  const skill = map.skills.find((k) => k.id === fx.mayaProblem.skillId) ?? fx.skills[2]
  const clo = map.clos.find((c) => c.id === skill.cloId) ?? fx.clos[1]
  return {
    id: reportId,
    assignmentId: 'ps4',
    problemId: 'p4',
    submittedAt: 'Nov 4, 3:42 PM',
    generatedBy: 'ai',
    assignmentTitle: 'Problem Set 4',
    problemLabel: 'Problem 4',
    prompt: fx.mayaProblem.prompt,
    page: { label: '4)', prompt: fx.mayaProblem.pagePrompt, lines: fx.mayaProblem.handwriting },
    steps: fx.reportSteps,
    errorIndex: fx.mayaProblem.errorIndex,
    flagged: {
      label: 'Distribute 3 across (x − 4)',
      wroteTex: '3x\\,\\colorbox{#fde68a}{$-\\,4$}+2=2x+5',
      checkTex: '3 \\cdot (-4) = \\;?',
      misconception: 'Partial distribution.',
      explanation: 'The 3 was multiplied by x but not by −4. Multiplication distributes over every term inside the parentheses, including subtracted ones:',
      ruleTex: 'a(b - c) = ab - ac',
    },
    skill,
    clo,
    hints: fx.reportHints.slice(0, rs.hintsShown),
    hintsAvailable: fx.reportHints.length,
    materials: fx.reportMaterials,
    materialsIntro: `From ${fx.lectures[1].title.split(' · ')[0]}, where your instructor teaches “${skill.name}”.`,
    helpful: rs.helpful,
    disputed: rs.disputed,
  }
}

/* ---------------- The API ---------------- */

function requireRole(role: Role) {
  if (storedRole() !== role) throw new Error(`Sign in as ${role} first`)
}

/** The section's students: the first `students` roster entries, so every count matches My Courses. */
function rosterFor(courseId: string) {
  return fx.roster.slice(0, course(courseId).students)
}

export const mockApi: EvergrowApi = {
  isMock: true,

  async getSession() {
    const role = storedRole()
    const session: Session | null = role === 'student' ? { role, student: fx.student } : role === 'instructor' ? { role, instructor: fx.instructor } : null
    return delay(session)
  },

  async signIn(role) {
    state.role = role
    try {
      sessionStorage.setItem(SESSION_KEY, role)
    } catch {
      // ignore
    }
    const session: Session = role === 'student' ? { role, student: fx.student } : { role, instructor: fx.instructor }
    return delay(session)
  },

  async signOut() {
    state.role = null
    try {
      sessionStorage.removeItem(SESSION_KEY)
    } catch {
      // ignore
    }
    return delay(undefined)
  },

  /* ---------- Notifications ---------- */

  async listNotifications() {
    return delay(notificationsFor(signedInRole()))
  },

  async markNotificationsRead(ids) {
    const role = signedInRole()
    for (const n of state.notifications[role]) if (!ids || ids.includes(n.id)) n.read = true
    return delay(notificationsFor(role))
  },

  /* ---------- Student ---------- */

  async getStudentHome() {
    requireRole('student')
    const home: StudentHome = {
      today: 'Wednesday, November 4',
      greeting: `Good afternoon, ${fx.student.first}`,
      summary: 'You have 2 assignments due this week. One step at a time.',
      courseMap: courseMapFor(fx.student.courseId),
      settings: settingsFor(fx.student.courseId),
      assignments: fx.assignments,
      skillScores: fx.myScores,
      stats: { skillsMasteredChange: '+2 this month', dueThisWeek: 2, nextDue: 'Next: tomorrow', waitingOnReview: 1, waitingOnReviewLabel: 'Quiz 2 Prep' },
      latestFeedback: { reportId: 'rep-p4', assignmentTitle: 'Problem Set 4', problemLabel: 'Problem 4', stepsValid: 3, stepsTotal: 5, errorStep: 2, beforeTex: '3(x-4)', wroteTex: '3x-4', skillId: fx.mayaProblem.skillId, lectureId: 'L2' },
    }
    return delay(home)
  },

  async getProblem(assignmentId, problemId) {
    requireRole('student')
    const p = problems[`${assignmentId}/${problemId}`]
    if (!p) throw new NotFoundError(`Problem ${problemId}`)
    return delay(p)
  },

  async submitWork(input: SubmissionInput) {
    requireRole('student')
    const p = problems[`${input.assignmentId}/${input.problemId}`]
    if (!p) throw new NotFoundError(`Problem ${input.problemId}`)
    if (input.files.length === 0 && input.typedSteps.length === 0 && !input.demoScenario) throw new Error('Add a photo or type your steps')
    const file = input.files[0]
    const scenario = input.demoScenario ?? 'normal'
    const sampleName = scenario === 'mismatch' ? 'IMG_1988_calc_hw.jpg' : scenario === 'pending' ? 'IMG_2056_quiz_prep.jpg' : 'IMG_2041_problem4.jpg'
    const rec: SubmissionRecord = {
      id: newId('sub'),
      assignmentId: input.assignmentId,
      problemId: input.problemId,
      scenario,
      fileName: input.demoScenario ? sampleName : file ? file.name : 'Typed steps',
      fileSize: input.demoScenario ? '2.4 MB' : file ? formatSize(file.size) : `${input.typedSteps.length} lines`,
      typedSteps: input.typedSteps,
      assignmentTitle: scenario === 'pending' ? 'Quiz 2 Prep' : p.assignmentTitle,
      problemLabel: `Problem ${p.number}`,
      startedAt: now(),
      confirmedAt: null,
      lines: null,
    }
    state.submissions[rec.id] = rec
    return delay({ submissionId: rec.id })
  },

  async getSubmission(submissionId) {
    requireRole('student')
    const rec = state.submissions[submissionId]
    if (!rec) throw new NotFoundError(`Submission ${submissionId}`)
    return delay(submissionStatus(rec))
  },

  async confirmTranscription(submissionId, lines) {
    requireRole('student')
    const rec = state.submissions[submissionId]
    if (!rec) throw new NotFoundError(`Submission ${submissionId}`)
    if (rec.confirmedAt === null) {
      rec.confirmedAt = now()
      rec.lines = lines
    }
    return delay(submissionStatus(rec))
  },

  async getReport(reportId) {
    requireRole('student')
    return delay(report(reportId))
  },

  async requestHint(reportId) {
    requireRole('student')
    const rs = state.reports[reportId]
    if (!rs) throw new NotFoundError(`Report ${reportId}`)
    rs.hintsShown = Math.min(fx.reportHints.length, rs.hintsShown + 1)
    return delay(report(reportId))
  },

  async rateReport(reportId, helpful) {
    requireRole('student')
    const rs = state.reports[reportId]
    if (!rs) throw new NotFoundError(`Report ${reportId}`)
    rs.helpful = helpful
    return delay(report(reportId))
  },

  async disputeReport(reportId, reason) {
    requireRole('student')
    const rs = state.reports[reportId]
    if (!rs) throw new NotFoundError(`Report ${reportId}`)
    if (!rs.disputed) {
      rs.disputed = true
      const courseId = fx.student.courseId
      const token = fx.roster.find((r) => r.name === fx.student.name)?.token ?? 'STU-0000'
      const item: ReviewItem = {
        id: newId('dispute'),
        token,
        submitted: 'Just now',
        assignment: 'Problem Set 4 · Problem 4',
        handwriting: fx.mayaProblem.handwriting,
        latex: fx.mayaProblem.latex,
        flaggedStep: fx.mayaProblem.errorIndex,
        expected: '3x-12+2=2x+5',
        errorType: 'Partial distribution (one term missed)',
        skillId: fx.mayaProblem.skillId,
        severity: 'Conceptual',
        confidence: 88,
        rationale: `Student disputed this diagnosis${reason ? `: “${reason}”` : '.'} The AI flagged Step 2 because −4 was not multiplied by 3.`,
        hint: fx.reportHints[0],
        tag: 'Student dispute',
      }
      state.extraReviews[courseId] = [item, ...(state.extraReviews[courseId] ?? [])]
      state.notifications.instructor.unshift({
        id: newId('n'),
        kind: 'dispute',
        title: `${token} disputed a diagnosis`,
        body: `${fx.student.courseLabel}. Problem Set 4 · Problem 4 is back in your review queue.`,
        when: 'Just now',
        read: false,
        target: { name: 'review', courseId },
      })
    }
    return delay(report(reportId))
  },

  /* ---------- Instructor ---------- */

  async listCourses() {
    requireRole('instructor')
    return delay(state.courses)
  },

  async getMasterySettings(courseId) {
    requireRole('instructor')
    course(courseId)
    return delay(settingsFor(courseId))
  },

  async saveMasterySettings(courseId, settings) {
    requireRole('instructor')
    course(courseId)
    if (settings.developing >= settings.mastered) throw new Error('Developing must be below Mastered')
    state.settings[courseId] = { ...settings }
    return delay(state.settings[courseId])
  },

  async getDashboard(courseId, columns) {
    requireRole('instructor')
    const c = course(courseId)
    const map = courseMapFor(courseId)
    const s = settingsFor(courseId)
    const students = rosterFor(courseId).map((r) => scoresFor(r, map))
    const courseIndex = state.courses.findIndex((x) => x.id === courseId)
    const skillMap = buildSkillHeatmap(map, courseIndex, columns)
    const outcomes = map.clos.map((clo) => {
      const ks = skillsOf(map.skills, clo.id)
      return { cloId: clo.id, shares: cloShares(ks, students, s), trend: trendFor(clo.id), skills: ks.map((k) => ({ skillId: k.id, shares: skillShares(k.id, students, s), trend: trendFor(k.id) })) }
    })
    const attained = outcomes.map((o) => o.shares?.[0]).filter((v): v is number => v !== undefined)
    const items = reviewItemsFor(courseId)
    const data: DashboardData = {
      course: c,
      courseMap: map,
      settings: s,
      lastUpdated: '4 minutes ago',
      kpis: {
        avgAttainment: attained.length ? Math.round(attained.reduce((a, b) => a + b, 0) / attained.length) : 0,
        submissionsThisWeek: c.submissionsThisWeek,
        activeNote: c.submissionsThisWeek ? '93% of students active' : 'Course just went live',
        heldForReview: items.length,
        avgTimeToFeedback: '4 min',
        timeToFeedbackNote: 'Down from 2 days (manual)',
      },
      outcomes,
      heatmap: { columns: columns === 'assignments' ? fx.assignmentCols : fx.weekCols, skill: skillMap, clo: buildCloHeatmap(map, skillMap, s) },
      misconceptions: fx.misconceptions.filter((m) => map.skills.some((k) => k.id === m.skillId)),
      review: { oldestWaiting: items.length ? '1 hr' : '—', items },
      checkIns: fx.checkIns.map(([i, reason]) => ({ token: fx.roster[i].token, reason })),
    }
    return delay(data)
  },

  async getClassProgress(courseId) {
    requireRole('instructor')
    const map = courseMapFor(courseId)
    const data: ClassProgress = {
      course: course(courseId),
      courseMap: map,
      settings: settingsFor(courseId),
      students: rosterFor(courseId).map((r) => ({ token: r.token, skillScores: scoresFor(r, map) })),
      revealsLogged: state.revealLog[courseId]?.length ?? 0,
    }
    return delay(data)
  },

  async revealNames(courseId, tokens) {
    requireRole('instructor')
    course(courseId)
    const log = (state.revealLog[courseId] ??= [])
    const names: Record<string, string> = {}
    for (const token of tokens) {
      const entry = fx.roster.find((r) => r.token === token)
      if (!entry) throw new NotFoundError(`Student ${token}`)
      names[token] = entry.name
      log.push({ token, at: new Date().toISOString() })
    }
    return delay({ names, revealsLogged: log.length })
  },

  async getReviewQueue(courseId) {
    requireRole('instructor')
    course(courseId)
    return delay({ items: reviewItemsFor(courseId), courseMap: courseMapFor(courseId), errorTypes: fx.errorTypeOptions, threshold: 80 })
  },

  async resolveReview(courseId, itemId, decision: ReviewDecision) {
    requireRole('instructor')
    if (!reviewItemsFor(courseId).some((r) => r.id === itemId)) throw new NotFoundError(`Review item ${itemId}`)
    if (decision.action === 'correct' && !decision.correction.hint.trim()) throw new Error('The hint cannot be empty')
    ;(state.resolvedReviews[courseId] ??= []).push(itemId)
    return delay(undefined)
  },

  async getCloReport(courseId) {
    requireRole('instructor')
    const map = courseMapFor(courseId)
    const s = settingsFor(courseId)
    const students = rosterFor(courseId).map((r) => scoresFor(r, map))
    const data: CloReport = {
      course: course(courseId),
      settings: s,
      studentsAssessed: students.length,
      rows: map.clos.map((clo) => {
        const ks = skillsOf(map.skills, clo.id)
        const attained = ks.length ? students.filter((sc) => cloAttained(sc, ks, s)).length : null
        return { clo, skills: ks.length, attained, pct: attained === null ? null : Math.round((attained / students.length) * 100), change: fx.cloChangeSinceMidterm[clo.id] ?? 0 }
      }),
    }
    return delay(data)
  },

  /* ---------- Course setup ---------- */

  async uploadCourseDocuments(courseId, files, useSample) {
    requireRole('instructor')
    course(courseId)
    const setup = (state.setup[courseId] ??= { documents: [], scanStartedAt: null, approvedMap: null })
    const added: CourseDocument[] = useSample
      ? fx.sampleDocs.map((d) => ({ ...d, id: newId('doc') }))
      : files.map((f) => ({ id: newId('doc'), name: f.name, category: fx.guessCategory(f.name), pages: Math.max(1, Math.round(f.size / 60_000)), scanned: /scan/i.test(f.name) }))
    const existing = new Set(setup.documents.map((d) => d.name))
    setup.documents = [...setup.documents, ...added.filter((d) => !existing.has(d.name))]
    setup.scanStartedAt = null
    return delay(setup.documents)
  },

  async startScan(courseId) {
    requireRole('instructor')
    const setup = state.setup[courseId]
    if (!setup?.documents.length) throw new Error('Upload course documents first')
    setup.scanStartedAt = now()
    return delay(scanStatus(courseId))
  },

  async getScanStatus(courseId) {
    requireRole('instructor')
    return delay(scanStatus(courseId))
  },

  async getDraftCourseMap(courseId) {
    requireRole('instructor')
    const setup = state.setup[courseId]
    const syllabus = setup?.documents.find((d) => d.category === 'syllabus')
    const draft: DraftCourseMap = {
      course: course(courseId),
      syllabusName: syllabus?.name ?? 'your syllabus',
      clos: setup?.approvedMap?.clos ?? fx.clos,
      skills: setup?.approvedMap?.skills ?? fx.skills,
      lectures: fx.lectures,
      unmappedTopics: fx.unmappedTopics,
    }
    return delay(draft)
  },

  async approveCourseMap(courseId, map) {
    requireRole('instructor')
    const c = course(courseId)
    if (map.clos.length === 0) throw new Error('Add at least one CLO before approving')
    const setup = (state.setup[courseId] ??= { documents: [], scanStartedAt: null, approvedMap: null })
    setup.approvedMap = structuredClone(map)
    c.mapStatus = 'Approved'
    return delay(c)
  },
}
