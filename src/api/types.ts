/**
 * Data shapes shared by the screens and the API layer.
 *
 * These mirror what the FastAPI back end will return over REST/JSON (SDS Component 1).
 * Screens only ever see these types, so swapping the mock API for real HTTP calls
 * does not change any screen.
 */

export type Role = 'student' | 'instructor'

/* ---------------- People ---------------- */

export type StudentProfile = {
  name: string
  first: string
  initials: string
  courseId: string
  courseLabel: string
  section: string
  instructorName: string
}

export type InstructorProfile = { name: string; initials: string; dept: string }

export type Session = { role: 'student'; student: StudentProfile } | { role: 'instructor'; instructor: InstructorProfile }

/* ---------------- Notifications ---------------- */

/** Where a notification leads. Mirrors the app's routes, so the back end can send it as JSON. */
export type NotificationTarget =
  | { name: 'student-dashboard' }
  | { name: 'upload'; assignmentId: string; problemId: string }
  | { name: 'report'; reportId: string }
  | { name: 'course-setup'; courseId: string }
  | { name: 'instructor-dashboard'; courseId: string }
  | { name: 'review'; courseId: string }
  | { name: 'student-progress'; courseId: string }
  | { name: 'reports'; courseId: string }

export type NotificationKind = 'feedback' | 'due' | 'review' | 'dispute' | 'setup' | 'report' | 'info'

export type AppNotification = {
  id: string
  kind: NotificationKind
  title: string
  body: string
  /** Relative time, as the back end formats it (for example "12 min ago"). */
  when: string
  read: boolean
  target: NotificationTarget
}

/* ---------------- Course Map ---------------- */

export type Lecture = { id: string; title: string; kind: 'Slides' | 'Notes' | 'Handout' | 'Video' }

/** A Course Learning Objective, exactly as written in the syllabus (or entered by the instructor). */
export type Clo = { id: string; code: string; text: string; source: string }

export type Skill = { id: string; cloId: string; name: string; lectures: string[] }

export type CourseMap = {
  courseId: string
  status: 'Draft' | 'Approved'
  clos: Clo[]
  skills: Skill[]
  lectures: Lecture[]
}

/* ---------------- Mastery ---------------- */

export type MasterySettings = { mastered: number; developing: number; cloRule: 'all' | 'most'; mostPct: number }

export type Level = 'Mastered' | 'Developing' | 'Struggling'

/** Skill id → share of recent steps correct (0–100). */
export type SkillScores = Record<string, number>

/* ---------------- Courses ---------------- */

export type Course = {
  id: string
  code: string
  name: string
  section: string
  term: string
  students: number
  mapStatus: 'Draft' | 'Approved'
  submissionsThisWeek: number
}

/* ---------------- Student side ---------------- */

export type AssignmentStatus = 'not-started' | 'in-progress' | 'needs-revision' | 'diagnosed' | 'pending-review'

export type Assignment = {
  id: string
  title: string
  unit: string
  due: string
  dueSoon?: boolean
  done: number
  total: number
  status: AssignmentStatus
  /** The next problem to work on, if any. */
  nextProblemId?: string
}

export type LatestFeedback = {
  reportId: string
  assignmentTitle: string
  problemLabel: string
  stepsValid: number
  stepsTotal: number
  errorStep: number
  /** LaTeX before and after the step that broke down. */
  beforeTex: string
  wroteTex: string
  skillId: string
  lectureId: string
}

export type StudentHome = {
  today: string
  greeting: string
  summary: string
  courseMap: CourseMap
  settings: MasterySettings
  assignments: Assignment[]
  skillScores: SkillScores
  stats: { skillsMasteredChange: string; dueThisWeek: number; nextDue: string; waitingOnReview: number; waitingOnReviewLabel: string }
  latestFeedback: LatestFeedback | null
}

export type Problem = {
  assignmentId: string
  assignmentTitle: string
  problemId: string
  number: number
  total: number
  instruction: string
  /** LaTeX of the problem statement. */
  prompt: string
  due: string
  dueSoon?: boolean
  cloLabel: string
}

/** Demo-only: which path a sample photo takes through the pipeline. The real back end ignores it. */
export type DemoScenario = 'normal' | 'mismatch' | 'pending'

export type SubmissionInput = {
  assignmentId: string
  problemId: string
  files: File[]
  /** Typed steps, one LaTeX line each. */
  typedSteps: string[]
  demoScenario?: DemoScenario
}

export type SubmissionState = 'processing' | 'awaiting-confirmation' | 'halted' | 'feedback-ready' | 'held-for-review'

export type TranscribedLine = { latex: string; confidence: number }

/** Status of one submission moving through the asynchronous pipeline (SRS REQ-34). */
export type SubmissionStatus = {
  id: string
  assignmentId: string
  problemId: string
  assignmentTitle: string
  problemLabel: string
  fileName: string
  fileSize: string
  /** What the handwritten page looks like (used by the page preview). */
  page: { label: string; prompt: string; lines: string[] }
  state: SubmissionState
  /** Index of the pipeline stage currently running (0–3); 4 when finished. */
  stage: number
  /** Progress of the current stage, 0–100. */
  stageProgress: number
  transcription: TranscribedLine[]
  confirmed: boolean
  mismatch?: { detected: string; courseLabel: string; expected: string; assignmentLabel: string }
  result?: { stepsValid: number; stepsTotal: number; reportId: string }
  instructorName: string
}

export type StepVerdict = 'valid' | 'error' | 'carried'

export type ReportStep = { tex: string; label: string; note: string; verdict: StepVerdict }

export type StudyMaterial = { lectureId: string; title: string; where: string; kind: 'reading' | 'video' }

/**
 * A student's diagnostic report (SRS 4.1.8). It never contains the reference
 * solution or the final answer (REQ-53).
 */
export type DiagnosticReport = {
  id: string
  assignmentId: string
  problemId: string
  submittedAt: string
  /** Who produced the feedback the student sees (REQ-54). */
  generatedBy: 'ai' | 'ai-reviewed-by-instructor'
  assignmentTitle: string
  problemLabel: string
  prompt: string
  page: { label: string; prompt: string; lines: string[] }
  steps: ReportStep[]
  errorIndex: number
  flagged: { label: string; wroteTex: string; checkTex: string; misconception: string; explanation: string; ruleTex: string }
  skill: Skill
  clo: Clo
  /** Hints released so far, oldest first. */
  hints: string[]
  hintsAvailable: number
  materials: StudyMaterial[]
  materialsIntro: string
  helpful: boolean | null
  disputed: boolean
}

/* ---------------- Instructor side ---------------- */

export type Misconception = {
  title: string
  example: string
  skillId: string
  students: number
  trend: 'up' | 'down' | 'flat'
  delta: string
  lectureId: string
  where: string
}

export type ReviewTag = 'Low confidence' | 'Student dispute'

export type Severity = 'Conceptual' | 'Procedural' | 'Careless slip'

export type ReviewItem = {
  id: string
  /** Anonymous student token. Never a name. */
  token: string
  submitted: string
  assignment: string
  handwriting: string[]
  latex: string[]
  flaggedStep: number
  expected: string
  errorType: string
  skillId: string
  severity: Severity
  confidence: number
  rationale: string
  hint: string
  tag?: ReviewTag
}

export type ReviewCorrection = { step: number; errorType: string; skillId: string; severity: Severity; hint: string; note: string }

export type ReviewDecision = { action: 'approve' } | { action: 'correct'; correction: ReviewCorrection }

export type ReviewQueueData = {
  items: ReviewItem[]
  courseMap: CourseMap
  errorTypes: string[]
  /** Confidence below which a diagnosis is held (percent). */
  threshold: number
}

export type HeatmapColumns = 'assignments' | 'weeks'

/** [Mastered, Developing, Struggling] shares of the class, in percent. */
export type Shares = [number, number, number]

export type DashboardData = {
  course: Course
  courseMap: CourseMap
  settings: MasterySettings
  lastUpdated: string
  kpis: { avgAttainment: number; submissionsThisWeek: number; activeNote: string; heldForReview: number; avgTimeToFeedback: string; timeToFeedbackNote: string }
  outcomes: { cloId: string; shares: Shares | null; trend: number; skills: { skillId: string; shares: Shares; trend: number }[] }[]
  heatmap: { columns: string[]; clo: Record<string, (number | null)[]>; skill: Record<string, (number | null)[]> }
  misconceptions: Misconception[]
  review: { oldestWaiting: string; items: ReviewItem[] }
  checkIns: { token: string; reason: string }[]
}

/** One student as the instructor sees them: an anonymous token and Skill scores. No name. */
export type StudentRecord = { token: string; skillScores: SkillScores }

export type ClassProgress = {
  course: Course
  courseMap: CourseMap
  settings: MasterySettings
  students: StudentRecord[]
  revealsLogged: number
}

export type CloReportRow = { clo: Clo; skills: number; attained: number | null; pct: number | null; change: number }

export type CloReport = { course: Course; settings: MasterySettings; studentsAssessed: number; rows: CloReportRow[] }

/* ---------------- Course setup ---------------- */

export type DocumentCategory = 'syllabus' | 'lectures' | 'assignments' | 'solutions' | 'other'

export type CourseDocument = { id: string; name: string; category: DocumentCategory; pages: number; scanned: boolean }

export type ScanStatus = {
  documents: (CourseDocument & { progress: number })[]
  /** 0 reading, 1 splitting, 2 pulling CLOs, 3 finding Skills; 4 when done. */
  phase: number
  done: boolean
}

export type DraftCourseMap = {
  course: Course
  syllabusName: string
  clos: Clo[]
  skills: Skill[]
  lectures: Lecture[]
  unmappedTopics: { topic: string; lectures: string[]; pages: number }[]
}
