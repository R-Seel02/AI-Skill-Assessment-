import { useState } from 'react'
import { PrototypeNav } from './components/PrototypeNav'
import { courses as initialCourses, defaultSettings, type Course, type MasterySettings, type Scenario, type Screen } from './data'
import { Analyzing } from './screens/Analyzing'
import { CourseSetup } from './screens/CourseSetup'
import { DiagnosticReport } from './screens/DiagnosticReport'
import { InstructorDashboard } from './screens/InstructorDashboard'
import { MasterySettingsScreen } from './screens/MasterySettings'
import { MyCourses } from './screens/MyCourses'
import { Reports } from './screens/Reports'
import { ReviewQueue } from './screens/ReviewQueue'
import { StudentDashboard } from './screens/StudentDashboard'
import { StudentProgress } from './screens/StudentProgress'
import { UploadWork } from './screens/UploadWork'

export type InstructorProps = {
  onNavigate: (s: Screen, anchor?: string) => void
  courses: Course[]
  courseIndex: number
  onCourseChange: (i: number) => void
  queueCount: number
  settings: MasterySettings
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('my-courses')
  const [anchor, setAnchor] = useState<string | undefined>()
  const [courseList, setCourseList] = useState<Course[]>(initialCourses)
  const [courseIndex, setCourseIndex] = useState(1)
  const [queueCount, setQueueCount] = useState(5)
  const [settings, setSettings] = useState<MasterySettings>(defaultSettings)
  const [scenario, setScenario] = useState<Scenario>('normal')

  const navigate = (s: Screen, a?: string) => {
    setScreen(s)
    setAnchor(a)
    if (!a) window.scrollTo({ top: 0 })
  }

  const approveCourse = (id: string) => {
    setCourseList((cs) => cs.map((c) => (c.id === id ? { ...c, mapStatus: 'Approved' } : c)))
    setCourseIndex(courseList.findIndex((c) => c.id === id))
  }

  const ip: InstructorProps = { onNavigate: navigate, courses: courseList, courseIndex, onCourseChange: setCourseIndex, queueCount, settings }

  return (
    <>
      {screen === 'student-dashboard' && <StudentDashboard onNavigate={navigate} anchor={anchor} settings={settings} />}
      {screen === 'upload' && (
        <UploadWork
          onNavigate={navigate}
          onSubmit={(sc) => {
            setScenario(sc)
            navigate('analyzing')
          }}
        />
      )}
      {screen === 'analyzing' && <Analyzing onNavigate={navigate} scenario={scenario} />}
      {screen === 'report' && <DiagnosticReport onNavigate={navigate} />}
      {screen === 'my-courses' && <MyCourses {...ip} />}
      {screen === 'course-setup' && <CourseSetup {...ip} onApprove={approveCourse} />}
      {screen === 'instructor-dashboard' && <InstructorDashboard {...ip} />}
      {screen === 'review' && <ReviewQueue {...ip} onReviewed={() => setQueueCount((n) => Math.max(1, n - 1))} />}
      {screen === 'student-progress' && <StudentProgress {...ip} />}
      {screen === 'reports' && <Reports {...ip} />}
      {screen === 'settings' && <MasterySettingsScreen {...ip} onSave={setSettings} />}
      <PrototypeNav
        current={screen}
        onChange={(s) => {
          if (s === 'analyzing') setScenario('normal')
          navigate(s)
        }}
      />
    </>
  )
}
