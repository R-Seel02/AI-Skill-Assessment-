import { describe, expect, it } from 'vitest'
import { homeFor, parseHash, roleOf, toHash, type Route } from '../src/router'

const routes: Route[] = [
  { name: 'sign-in' },
  { name: 'student-dashboard' },
  { name: 'student-dashboard', section: 'progress' },
  { name: 'upload', assignmentId: 'ps4', problemId: 'p4' },
  { name: 'analyzing', submissionId: 'sub-1' },
  { name: 'report', reportId: 'rep-p4' },
  { name: 'my-courses' },
  { name: 'course-setup', courseId: 'm4' },
  { name: 'instructor-dashboard', courseId: 'm2' },
  { name: 'review', courseId: 'm2' },
  { name: 'student-progress', courseId: 'm2' },
  { name: 'reports', courseId: 'm2' },
  { name: 'settings', courseId: 'm2' },
]

describe('router', () => {
  it.each(routes)('round-trips $name through the hash', (r) => {
    expect(parseHash(toHash(r))).toEqual(r)
  })

  it('encodes ids so odd characters survive', () => {
    const r: Route = { name: 'report', reportId: 'a/b c' }
    expect(toHash(r)).toBe('#/student/reports/a%2Fb%20c')
    expect(parseHash(toHash(r))).toEqual(r)
  })

  it('returns null for unknown or empty paths', () => {
    expect(parseHash('')).toBeNull()
    expect(parseHash('#/')).toBeNull()
    expect(parseHash('#/nope')).toBeNull()
    expect(parseHash('#/instructor/courses/m2/unknown')).toBeNull()
    expect(parseHash('#/student/dashboard/extra')).toBeNull()
  })

  it('knows which role owns each route', () => {
    expect(roleOf({ name: 'sign-in' })).toBeNull()
    expect(roleOf({ name: 'report', reportId: 'x' })).toBe('student')
    expect(roleOf({ name: 'review', courseId: 'm2' })).toBe('instructor')
    expect(homeFor('student')).toEqual({ name: 'student-dashboard' })
    expect(homeFor('instructor')).toEqual({ name: 'my-courses' })
  })
})
