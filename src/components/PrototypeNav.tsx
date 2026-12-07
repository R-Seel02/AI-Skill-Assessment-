import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api'
import { cn } from '../lib/cn'
import { navigate, roleOf, type Route, type RouteName } from '../router'
import { useSession } from '../session'

type Persona = 'Student' | 'Instructor'

/** The 11 mockup screens, in the order the prototype presented them. */
const SCREENS: { id: Exclude<RouteName, 'sign-in'>; label: string; persona: Persona }[] = [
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

/** Demo course and records each screen opens with. */
const DEMO = { courseId: 'm2', draftCourseId: 'm4', assignmentId: 'ps4', problemId: 'p4', reportId: 'rep-p4' }

async function demoRoute(id: (typeof SCREENS)[number]['id']): Promise<Route> {
  switch (id) {
    case 'student-dashboard':
      return { name: id }
    case 'upload':
      return { name: id, assignmentId: DEMO.assignmentId, problemId: DEMO.problemId }
    case 'analyzing': {
      const { submissionId } = await api.submitWork({ assignmentId: DEMO.assignmentId, problemId: DEMO.problemId, files: [], typedSteps: [], demoScenario: 'normal' })
      return { name: id, submissionId }
    }
    case 'report':
      return { name: id, reportId: DEMO.reportId }
    case 'my-courses':
      return { name: id }
    case 'course-setup':
      return { name: id, courseId: DEMO.draftCourseId }
    default:
      return { name: id, courseId: DEMO.courseId }
  }
}

/**
 * Floating switcher for jumping between the mockup screens while the app runs on mock
 * data. It signs in with the right role for each screen. Shown only with `?demo=1` in the
 * URL (see lib/demo.ts), and never once a real API is used.
 */
export function PrototypeNav({ current }: { current: RouteName }) {
  const { session, signIn } = useSession()
  const [open, setOpen] = useState(false)
  const index = Math.max(0, SCREENS.findIndex((s) => s.id === current))

  const go = async (i: number) => {
    const screen = SCREENS[(i + SCREENS.length) % SCREENS.length]
    const role = screen.persona === 'Student' ? 'student' : 'instructor'
    if (session?.role !== role) await signIn(role)
    const route = await demoRoute(screen.id)
    if (roleOf(route) === role) navigate(route)
    setOpen(false)
  }

  return (
    <div className="theme-fixed fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
      {open && (
        <div id="demo-screens" className="absolute bottom-full left-1/2 mb-2 w-[300px] -translate-x-1/2 animate-fade-up rounded-2xl border border-slate-700 bg-slate-900 p-2 text-sm text-slate-200 shadow-float">
          {(['Instructor', 'Student'] as const).map((persona) => (
            <div key={persona} className="py-1">
              <p className="px-3 pt-1 pb-1.5 text-[11px] font-medium tracking-wide text-slate-400 uppercase">{persona === 'Instructor' ? 'Instructor / Faculty (Part A)' : 'Student (Part B)'}</p>
              {SCREENS.filter((s) => s.persona === persona).map((s) => {
                const n = SCREENS.indexOf(s)
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-current={s.id === current ? 'page' : undefined}
                    onClick={() => go(n)}
                    className={cn('flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left', s.id === current ? 'bg-white/10 text-white' : 'hover:bg-white/5')}
                  >
                    <span className={cn('grid size-5 place-items-center rounded-md text-[11px] font-semibold', s.id === current ? 'bg-brand-500 text-white' : 'bg-slate-800 text-slate-300')}>{n + 1}</span>
                    {s.label}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
      <nav aria-label="Demo screens" className="flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900/95 p-1 text-white shadow-float backdrop-blur">
        <button type="button" onClick={() => go(index - 1)} aria-label="Previous screen" className="grid size-8 cursor-pointer place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white">
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="demo-screens" className="flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium hover:bg-white/10">
          <LayoutGrid className="size-3.5 text-brand-300" />
          <span className="text-slate-300 tabular-nums">
            {current === 'sign-in' ? '–' : index + 1}/{SCREENS.length}
          </span>
          <span className="whitespace-nowrap">{current === 'sign-in' ? 'Demo screens' : SCREENS[index].label}</span>
        </button>
        <button type="button" onClick={() => go(index + 1)} aria-label="Next screen" className="grid size-8 cursor-pointer place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white">
          <ChevronRight className="size-4" />
        </button>
      </nav>
    </div>
  )
}
