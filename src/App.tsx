import { useEffect, useMemo } from 'react'
import { api } from './api'
import { PrototypeNav } from './components/PrototypeNav'
import { Async } from './components/ui'
import { isDemoMode } from './lib/demo'
import { useApi } from './lib/useApi'
import { homeFor, navigate, parseHash, roleOf, useHash, type Route } from './router'
import { Analyzing } from './screens/Analyzing'
import { CourseSetup } from './screens/CourseSetup'
import { DiagnosticReport } from './screens/DiagnosticReport'
import { InstructorDashboard } from './screens/InstructorDashboard'
import { MasterySettingsScreen } from './screens/MasterySettings'
import { MyCourses } from './screens/MyCourses'
import { Reports } from './screens/Reports'
import { ReviewQueue } from './screens/ReviewQueue'
import { SignIn } from './screens/SignIn'
import { StudentDashboard } from './screens/StudentDashboard'
import { StudentProgress } from './screens/StudentProgress'
import { UploadWork } from './screens/UploadWork'
import { InstructorWorkspace, SessionProvider } from './providers'
import { useSession } from './session'

export default function App() {
  const initial = useApi(() => api.getSession(), [])
  return (
    <Async state={initial} label="Starting Evergrow…">
      {(session) => (
        <SessionProvider initial={session}>
          <Routes />
        </SessionProvider>
      )}
    </Async>
  )
}

function Routes() {
  const { session } = useSession()
  const hash = useHash()
  const role = session?.role ?? null
  // Signed out users only see sign-in; signed in users only see their own role's pages.
  const route = useMemo<Route | null>(() => {
    const parsed = parseHash(hash)
    if (!role) return { name: 'sign-in' }
    return parsed && parsed.name !== 'sign-in' && roleOf(parsed) === role ? parsed : null
  }, [hash, role])

  useEffect(() => {
    if (!role && parseHash(hash)?.name !== 'sign-in') navigate({ name: 'sign-in' }, { replace: true })
    else if (role && !route) navigate(homeFor(role), { replace: true })
  }, [role, hash, route])

  if (!route) return null
  return (
    <>
      <Screen route={route} />
      {/* Presentation-only screen switcher: hidden unless the URL has ?demo=1. */}
      {api.isMock && isDemoMode() && <PrototypeNav current={route.name} />}
    </>
  )
}

function Screen({ route }: { route: Route }) {
  switch (route.name) {
    case 'sign-in':
      return <SignIn />
    case 'student-dashboard':
      return <StudentDashboard section={route.section} />
    case 'upload':
      return <UploadWork assignmentId={route.assignmentId} problemId={route.problemId} />
    case 'analyzing':
      return <Analyzing key={route.submissionId} submissionId={route.submissionId} />
    case 'report':
      return <DiagnosticReport reportId={route.reportId} />
    default:
      return (
        <InstructorWorkspace>
          <InstructorScreen route={route} />
        </InstructorWorkspace>
      )
  }
}

function InstructorScreen({ route }: { route: Route }) {
  switch (route.name) {
    case 'my-courses':
      return <MyCourses />
    case 'course-setup':
      return <CourseSetup key={route.courseId} courseId={route.courseId} />
    case 'instructor-dashboard':
      return <InstructorDashboard courseId={route.courseId} />
    case 'review':
      return <ReviewQueue key={route.courseId} courseId={route.courseId} />
    case 'student-progress':
      return <StudentProgress key={route.courseId} courseId={route.courseId} />
    case 'reports':
      return <Reports courseId={route.courseId} />
    case 'settings':
      return <MasterySettingsScreen key={route.courseId} courseId={route.courseId} />
    default:
      return null
  }
}
