import { useSyncExternalStore } from 'react'

/**
 * Hash routes (`#/student/dashboard`). GitHub Pages serves only index.html, so hash
 * routing keeps deep links and refreshes working without a 404.html fallback.
 */
export type Route =
  | { name: 'sign-in' }
  | { name: 'student-dashboard'; section?: 'progress' }
  | { name: 'upload'; assignmentId: string; problemId: string }
  | { name: 'analyzing'; submissionId: string }
  | { name: 'report'; reportId: string }
  | { name: 'my-courses' }
  | { name: 'course-setup'; courseId: string }
  | { name: 'instructor-dashboard'; courseId: string }
  | { name: 'review'; courseId: string }
  | { name: 'student-progress'; courseId: string }
  | { name: 'reports'; courseId: string }
  | { name: 'settings'; courseId: string }

export type RouteName = Route['name']

/** Routes that need a course id when you jump to them without one. */
export type CourseRouteName = Extract<Route, { courseId: string }>['name']

export function toHash(r: Route): string {
  switch (r.name) {
    case 'sign-in':
      return '#/sign-in'
    case 'student-dashboard':
      return r.section ? '#/student/progress' : '#/student/dashboard'
    case 'upload':
      return `#/student/assignments/${enc(r.assignmentId)}/problems/${enc(r.problemId)}/submit`
    case 'analyzing':
      return `#/student/submissions/${enc(r.submissionId)}`
    case 'report':
      return `#/student/reports/${enc(r.reportId)}`
    case 'my-courses':
      return '#/instructor/courses'
    case 'course-setup':
      return `#/instructor/courses/${enc(r.courseId)}/setup`
    case 'instructor-dashboard':
      return `#/instructor/courses/${enc(r.courseId)}/dashboard`
    case 'review':
      return `#/instructor/courses/${enc(r.courseId)}/review`
    case 'student-progress':
      return `#/instructor/courses/${enc(r.courseId)}/students`
    case 'reports':
      return `#/instructor/courses/${enc(r.courseId)}/reports`
    case 'settings':
      return `#/instructor/courses/${enc(r.courseId)}/settings`
  }
}

const enc = encodeURIComponent

const courseTabs: Record<string, CourseRouteName> = {
  setup: 'course-setup',
  dashboard: 'instructor-dashboard',
  review: 'review',
  students: 'student-progress',
  reports: 'reports',
  settings: 'settings',
}

/** Parse a location hash. Unknown paths resolve to null. */
export function parseHash(hash: string): Route | null {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [area, a, b, c, d, e] = parts
  if (parts.length === 0) return null
  if (area === 'sign-in' && parts.length === 1) return { name: 'sign-in' }
  if (area === 'student') {
    if (a === 'dashboard' && parts.length === 2) return { name: 'student-dashboard' }
    if (a === 'progress' && parts.length === 2) return { name: 'student-dashboard', section: 'progress' }
    if (a === 'assignments' && c === 'problems' && e === 'submit' && parts.length === 6) return { name: 'upload', assignmentId: b, problemId: d }
    if (a === 'submissions' && b && parts.length === 3) return { name: 'analyzing', submissionId: b }
    if (a === 'reports' && b && parts.length === 3) return { name: 'report', reportId: b }
  }
  if (area === 'instructor' && a === 'courses') {
    if (parts.length === 2) return { name: 'my-courses' }
    if (b && c && parts.length === 4 && courseTabs[c]) return { name: courseTabs[c], courseId: b }
  }
  return null
}

function subscribe(cb: () => void) {
  window.addEventListener('hashchange', cb)
  return () => window.removeEventListener('hashchange', cb)
}

const getHash = () => window.location.hash

/** The current hash, kept in sync with the address bar. */
export function useHash() {
  return useSyncExternalStore(subscribe, getHash, () => '')
}

export function navigate(r: Route, opts: { replace?: boolean } = {}) {
  const hash = toHash(r)
  if (opts.replace) {
    history.replaceState(null, '', hash)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else if (window.location.hash !== hash) {
    window.location.hash = hash
  }
  window.scrollTo({ top: 0 })
}

/** Which role a route belongs to. */
export function roleOf(r: Route): 'student' | 'instructor' | null {
  if (r.name === 'sign-in') return null
  return ['student-dashboard', 'upload', 'analyzing', 'report'].includes(r.name) ? 'student' : 'instructor'
}

/** Where each role lands after signing in (SRS REQ-4). */
export const homeFor = (role: 'student' | 'instructor'): Route => (role === 'student' ? { name: 'student-dashboard' } : { name: 'my-courses' })
