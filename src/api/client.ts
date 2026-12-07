import type {
  AppNotification,
  ClassProgress,
  CloReport,
  Course,
  CourseDocument,
  DashboardData,
  DiagnosticReport,
  DraftCourseMap,
  HeatmapColumns,
  MasterySettings,
  Problem,
  ReviewDecision,
  ReviewQueueData,
  Role,
  ScanStatus,
  Session,
  StudentHome,
  SubmissionInput,
  SubmissionStatus,
  Clo,
  Skill,
} from './types'

/**
 * Everything the front end needs from the back end.
 *
 * Screens call these methods and nothing else, so the mock implementation in
 * `./mock` can be replaced by one that calls the FastAPI back end without
 * touching any screen. Each method notes the REST endpoint it is expected to map to.
 */
export interface EvergrowApi {
  /** True while the app is running on mock data. Shows the demo navigator. */
  readonly isMock: boolean

  /* ---------- Session (SRS 4.1.1) ---------- */

  /** GET /session. Resolves to null when nobody is signed in. */
  getSession(): Promise<Session | null>
  /** Stand-in for university SSO: signs in with a role. The real back end redirects to SSO instead. */
  signIn(role: Role): Promise<Session>
  /** POST /session/logout */
  signOut(): Promise<void>

  /* ---------- Notifications (both roles) ---------- */

  /** GET /me/notifications, newest first. */
  listNotifications(): Promise<AppNotification[]>
  /** POST /me/notifications/read with the ids to mark read; all of them when ids is omitted. */
  markNotificationsRead(ids?: string[]): Promise<AppNotification[]>

  /* ---------- Student ---------- */

  /** GET /me/home: assignments, My Progress and latest feedback. */
  getStudentHome(): Promise<StudentHome>
  /** GET /assignments/{assignmentId}/problems/{problemId} */
  getProblem(assignmentId: string, problemId: string): Promise<Problem>
  /** POST /submissions (multipart). Returns the new submission's id. */
  submitWork(input: SubmissionInput): Promise<{ submissionId: string }>
  /** GET /submissions/{id}. Polled while the pipeline runs (REQ-34). */
  getSubmission(submissionId: string): Promise<SubmissionStatus>
  /** POST /submissions/{id}/transcription: the student confirms or corrects the transcribed lines. */
  confirmTranscription(submissionId: string, lines: string[]): Promise<SubmissionStatus>
  /** GET /reports/{id} */
  getReport(reportId: string): Promise<DiagnosticReport>
  /** POST /reports/{id}/hints: release one more hint for the flagged step (REQ-51). */
  requestHint(reportId: string): Promise<DiagnosticReport>
  /** POST /reports/{id}/feedback (REQ-52) */
  rateReport(reportId: string, helpful: boolean): Promise<DiagnosticReport>
  /** POST /reports/{id}/dispute: sends the diagnosis to the instructor's review queue. */
  disputeReport(reportId: string, reason: string): Promise<DiagnosticReport>

  /* ---------- Instructor ---------- */

  /** GET /courses */
  listCourses(): Promise<Course[]>
  /** GET /courses/{id}/mastery-settings */
  getMasterySettings(courseId: string): Promise<MasterySettings>
  /** PUT /courses/{id}/mastery-settings */
  saveMasterySettings(courseId: string, settings: MasterySettings): Promise<MasterySettings>
  /** GET /courses/{id}/dashboard?columns=assignments|weeks */
  getDashboard(courseId: string, columns: HeatmapColumns): Promise<DashboardData>
  /** GET /courses/{id}/students. Tokens only, never names (REQ-66). */
  getClassProgress(courseId: string): Promise<ClassProgress>
  /** POST /courses/{id}/students/reveal: instructor of record only; every reveal is logged (REQ-67). */
  revealNames(courseId: string, tokens: string[]): Promise<{ names: Record<string, string>; revealsLogged: number }>
  /** GET /courses/{id}/review-queue */
  getReviewQueue(courseId: string): Promise<ReviewQueueData>
  /** POST /review-items/{id}: approve or correct a held diagnosis. */
  resolveReview(courseId: string, itemId: string, decision: ReviewDecision): Promise<void>
  /** GET /courses/{id}/reports/clo-attainment. Aggregates only, no names. */
  getCloReport(courseId: string): Promise<CloReport>

  /* ---------- Course setup (SRS 4.1.2) ---------- */

  /** POST /courses/{id}/documents (multipart). `useSample` loads the demo course files. */
  uploadCourseDocuments(courseId: string, files: File[], useSample?: boolean): Promise<CourseDocument[]>
  /** POST /courses/{id}/scan: start scanning the uploaded documents. */
  startScan(courseId: string): Promise<ScanStatus>
  /** GET /courses/{id}/scan. Polled while scanning. */
  getScanStatus(courseId: string): Promise<ScanStatus>
  /** GET /courses/{id}/course-map/draft */
  getDraftCourseMap(courseId: string): Promise<DraftCourseMap>
  /** POST /courses/{id}/course-map/approve: Draft → Approved (REQ-14). */
  approveCourseMap(courseId: string, map: { clos: Clo[]; skills: Skill[] }): Promise<Course>
}
