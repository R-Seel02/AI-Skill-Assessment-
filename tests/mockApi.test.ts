import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockApi as api } from '../src/api/mock/mockApi'

let clock = 1_000_000
const advance = (ms: number) => {
  clock += ms
}

beforeEach(() => {
  clock = 1_000_000
  vi.spyOn(Date, 'now').mockImplementation(() => clock)
})
afterEach(() => vi.restoreAllMocks())

describe('mock API: sessions', () => {
  it('starts signed out and remembers the role', async () => {
    expect(await api.getSession()).toBeNull()
    const s = await api.signIn('student')
    expect(s.role).toBe('student')
    expect((await api.getSession())?.role).toBe('student')
    await api.signOut()
    expect(await api.getSession()).toBeNull()
  })

  it('refuses calls from the wrong role', async () => {
    await api.signIn('student')
    await expect(api.listCourses()).rejects.toThrow(/instructor/)
    await api.signIn('instructor')
    await expect(api.getStudentHome()).rejects.toThrow(/student/)
  })
})

describe('mock API: submission pipeline', () => {
  beforeEach(() => api.signIn('student'))

  it('waits for the student to confirm the transcription, then writes feedback', async () => {
    const { submissionId } = await api.submitWork({ assignmentId: 'ps4', problemId: 'p4', files: [], typedSteps: [], demoScenario: 'normal' })
    expect((await api.getSubmission(submissionId)).state).toBe('processing')
    advance(4000)
    const waiting = await api.getSubmission(submissionId)
    expect(waiting.state).toBe('awaiting-confirmation')
    expect(waiting.transcription.length).toBeGreaterThan(0)
    advance(60_000)
    expect((await api.getSubmission(submissionId)).state).toBe('awaiting-confirmation')

    await api.confirmTranscription(submissionId, waiting.transcription.map((l) => l.latex))
    advance(5000)
    const done = await api.getSubmission(submissionId)
    expect(done.state).toBe('feedback-ready')
    expect(done.result?.reportId).toBe('rep-p4')
  })

  it('halts on a photo from another course', async () => {
    const { submissionId } = await api.submitWork({ assignmentId: 'ps4', problemId: 'p4', files: [], typedSteps: [], demoScenario: 'mismatch' })
    advance(4000)
    const s = await api.getSubmission(submissionId)
    expect(s.state).toBe('halted')
    expect(s.mismatch?.expected).toBe('linear equations')
  })

  it('holds a low-confidence diagnosis for instructor review', async () => {
    const { submissionId } = await api.submitWork({ assignmentId: 'ps4', problemId: 'p4', files: [], typedSteps: [], demoScenario: 'pending' })
    advance(4000)
    await api.confirmTranscription(submissionId, ['x'])
    advance(5000)
    expect((await api.getSubmission(submissionId)).state).toBe('held-for-review')
  })

  it('rejects an empty submission and an unknown problem', async () => {
    await expect(api.submitWork({ assignmentId: 'ps4', problemId: 'p4', files: [], typedSteps: [] })).rejects.toThrow(/photo/)
    await expect(api.submitWork({ assignmentId: 'ps4', problemId: 'nope', files: [], typedSteps: ['x'] })).rejects.toThrow()
  })
})

describe('mock API: diagnostic report', () => {
  beforeEach(() => api.signIn('student'))

  it('is labelled AI-generated and never contains the correct final answer (REQ-53/54)', async () => {
    const r = await api.getReport('rep-p4')
    expect(r.generatedBy).toBe('ai')
    // 3(x - 4) + 2 = 2x + 5 solves to x = 15.
    expect(JSON.stringify(r)).not.toMatch(/x\s*=\s*15/)
  })

  it('releases hints one at a time, up to the limit', async () => {
    let r = await api.getReport('rep-p4')
    const start = r.hints.length
    r = await api.requestHint('rep-p4')
    expect(r.hints.length).toBe(start + 1)
    for (let i = 0; i < 10; i++) r = await api.requestHint('rep-p4')
    expect(r.hints.length).toBe(r.hintsAvailable)
  })

  it('sends a dispute to the review queue once, under a token', async () => {
    await api.disputeReport('rep-p4', 'I think step 2 is right')
    await api.disputeReport('rep-p4', 'again')
    await api.signIn('instructor')
    const q = await api.getReviewQueue('m2')
    const disputes = q.items.filter((i) => i.tag === 'Student dispute')
    expect(disputes).toHaveLength(1)
    expect(disputes[0].token).toMatch(/^STU-/)
  })
})

describe('mock API: instructor', () => {
  beforeEach(() => api.signIn('instructor'))

  it('shows students only by token until names are revealed, and logs each reveal (REQ-66–68)', async () => {
    const progress = await api.getClassProgress('m2')
    expect(progress.revealsLogged).toBe(0)
    const first = progress.students[0]
    expect(Object.keys(first)).toEqual(['token', 'skillScores'])
    const { names, revealsLogged } = await api.revealNames('m2', [first.token])
    expect(names[first.token]).toBeTruthy()
    expect(revealsLogged).toBe(1)
    expect((await api.getClassProgress('m2')).revealsLogged).toBe(1)
  })

  it('removes a resolved review item and validates corrections', async () => {
    const before = await api.getReviewQueue('m2')
    const id = before.items[0].id
    await expect(api.resolveReview('m2', id, { action: 'correct', correction: { step: 1, errorType: 'x', skillId: 's1', severity: 'Procedural', hint: ' ', note: '' } })).rejects.toThrow(/hint/)
    await api.resolveReview('m2', id, { action: 'approve' })
    const after = await api.getReviewQueue('m2')
    expect(after.items.map((i) => i.id)).not.toContain(id)
    await expect(api.resolveReview('m2', id, { action: 'approve' })).rejects.toThrow()
  })

  it('saves mastery settings and rejects inverted thresholds', async () => {
    const s = await api.getMasterySettings('m2')
    await expect(api.saveMasterySettings('m2', { ...s, developing: 90, mastered: 80 })).rejects.toThrow()
    await api.saveMasterySettings('m2', { ...s, mastered: 85 })
    expect((await api.getMasterySettings('m2')).mastered).toBe(85)
  })

  it('builds the dashboard heatmap for both column types', async () => {
    const byAssignment = await api.getDashboard('m2', 'assignments')
    const byWeek = await api.getDashboard('m2', 'weeks')
    expect(byAssignment.heatmap.columns[0]).toMatch(/PS/)
    expect(byWeek.heatmap.columns[0]).toMatch(/Wk/)
    for (const o of byAssignment.outcomes) if (o.shares) expect(o.shares.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(99)
  })

  it('runs course setup: upload, scan, approve', async () => {
    await expect(api.startScan('m4')).rejects.toThrow(/Upload/)
    const docs = await api.uploadCourseDocuments('m4', [], true)
    expect(docs.length).toBeGreaterThan(0)
    await api.startScan('m4')
    expect((await api.getScanStatus('m4')).done).toBe(false)
    advance(10_000)
    expect((await api.getScanStatus('m4')).done).toBe(true)
    const draft = await api.getDraftCourseMap('m4')
    await expect(api.approveCourseMap('m4', { ...draft, clos: [] })).rejects.toThrow()
    const course = await api.approveCourseMap('m4', draft)
    expect(course.mapStatus).toBe('Approved')
    expect((await api.listCourses()).find((c) => c.id === 'm4')?.mapStatus).toBe('Approved')
  })
})

describe('mock API: notifications', () => {
  it('needs a signed-in user', async () => {
    await expect(api.listNotifications()).rejects.toThrow(/Sign in/)
  })

  it('marks one or all notifications read', async () => {
    await api.signIn('student')
    const list = await api.listNotifications()
    const unread = list.filter((n) => !n.read)
    expect(unread.length).toBeGreaterThan(1)
    let after = await api.markNotificationsRead([unread[0].id])
    expect(after.filter((n) => !n.read)).toHaveLength(unread.length - 1)
    after = await api.markNotificationsRead()
    expect(after.every((n) => n.read)).toBe(true)
  })

  it('keeps the review count in step with the queue and tells the instructor about disputes', async () => {
    await api.signIn('instructor')
    const count = (await api.getReviewQueue('m2')).items.length
    expect((await api.listNotifications())[0].title).toBe(`${count} diagnoses waiting for your review`)

    await api.signIn('student')
    await api.disputeReport('rep-p4', '')
    await api.signIn('instructor')
    const [latest] = await api.listNotifications()
    expect(latest.kind).toBe('dispute')
    expect(latest.title).toMatch(/^STU-.* disputed a diagnosis$/)
    expect(latest.target).toEqual({ name: 'review', courseId: 'm2' })
  })
})
