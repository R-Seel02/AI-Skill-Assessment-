import { Bell, ChevronDown, Search } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { navigate, type CourseRouteName } from '../router'
import { useWorkspace } from '../session'
import { Avatar, Logo, SignOutButton, SkipLink, ThemeToggle } from './ui'

export type InstructorNavId = 'courses' | 'dashboard' | 'review' | 'students' | 'reports' | 'settings'

const nav: { id: InstructorNavId; label: string; target: 'my-courses' | CourseRouteName; count?: boolean }[] = [
  { id: 'courses', label: 'My Courses', target: 'my-courses' },
  { id: 'dashboard', label: 'Dashboard', target: 'instructor-dashboard' },
  { id: 'review', label: 'Review Queue', target: 'review', count: true },
  { id: 'students', label: 'Student Progress', target: 'student-progress' },
  { id: 'reports', label: 'Reports', target: 'reports' },
  { id: 'settings', label: 'Settings', target: 'settings' },
]

/** Pages with a course switcher stay on the same page when the course changes. */
const tabFor: Record<InstructorNavId, CourseRouteName | null> = {
  courses: null,
  dashboard: 'instructor-dashboard',
  review: 'review',
  students: 'student-progress',
  reports: 'reports',
  settings: 'settings',
}

export function InstructorShell({ active, courseId, showCourses = true, children }: { active: InstructorNavId; courseId?: string; showCourses?: boolean; children: ReactNode }) {
  const { instructor, courses, queueCounts, refreshQueueCount } = useWorkspace()
  const approved = courses?.filter((c) => c.mapStatus === 'Approved') ?? []
  // Course-less pages (My Courses, setup) link to the first live course.
  const linkCourse = courseId && approved.some((c) => c.id === courseId) ? courseId : approved[0]?.id
  const queueCount = linkCourse ? queueCounts[linkCourse] : undefined

  useEffect(() => {
    if (linkCourse) refreshQueueCount(linkCourse)
  }, [linkCourse, refreshQueueCount])

  const go = (target: 'my-courses' | CourseRouteName) => {
    if (target === 'my-courses') navigate({ name: 'my-courses' })
    else if (linkCourse) navigate({ name: target, courseId: linkCourse })
  }

  return (
    <div className="min-h-screen bg-canvas">
      <SkipLink />
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-5 sm:px-8">
          <Logo />
          <nav aria-label="Instructor" className="hidden h-full items-stretch gap-0.5 lg:flex">
            {nav.map((item) => {
              const isActive = item.id === active
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  disabled={item.target !== 'my-courses' && !linkCourse}
                  onClick={() => go(item.target)}
                  className={cn('relative flex cursor-pointer items-center gap-2 px-3 text-sm font-medium whitespace-nowrap transition-colors', isActive ? 'text-brand-700' : 'text-slate-500 hover:text-slate-900')}
                >
                  {item.label}
                  {item.count && queueCount !== undefined && (
                    <span className="rounded-full bg-amber-100 px-1.5 text-[11px] leading-5 font-semibold text-amber-800 tabular-nums">
                      {queueCount}
                      <span className="sr-only"> held for review</span>
                    </span>
                  )}
                  {isActive && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-brand-600" />}
                </button>
              )
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <label className="relative hidden 2xl:block">
              <span className="sr-only">Search</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input placeholder="Search Skills, CLOs, submissions…" className="h-9 w-64 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm placeholder:text-slate-400 focus:border-brand-300 focus:bg-white focus:outline-none" />
            </label>
            <ThemeToggle />
            <button type="button" aria-label="Notifications" className="relative grid size-9 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100">
              <Bell className="size-[18px]" />
              <span className="absolute top-2 right-2 size-2 rounded-full bg-amber-500 ring-2 ring-white" />
            </button>
            <div className="flex items-center gap-2.5 pl-2">
              <Avatar initials={instructor.initials} tone="violet" className="size-8 text-xs" />
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-medium text-slate-900">{instructor.name}</p>
                <p className="text-xs text-slate-500">Instructor of record</p>
              </div>
              <SignOutButton />
            </div>
          </div>
        </div>

        {/* Mobile nav */}
        <nav aria-label="Instructor mobile" className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 lg:hidden">
          {nav.map((item) => (
            <button key={item.id} type="button" aria-current={item.id === active ? 'page' : undefined} onClick={() => go(item.target)} className={cn('cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap', item.id === active ? 'bg-brand-50 text-brand-700' : 'text-slate-600')}>
              {item.label}
            </button>
          ))}
        </nav>

        {showCourses && (
          <div className="border-t border-slate-100 bg-slate-50/60">
            <div className="mx-auto flex max-w-[1440px] items-center gap-3 overflow-x-auto px-5 py-2 sm:px-8">
              <span className="shrink-0 text-xs font-medium tracking-wide text-slate-400 uppercase">Course</span>
              <div role="tablist" aria-label="Course" className="flex items-center gap-1">
                {approved.map((c) => {
                  const selected = c.id === courseId
                  const tab = tabFor[active]
                  return (
                    <button
                      key={c.id}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      onClick={() => tab && navigate({ name: tab, courseId: c.id })}
                      className={cn('flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors', selected ? 'bg-white text-slate-900 shadow-card ring-1 ring-slate-200' : 'text-slate-500 hover:bg-white/70 hover:text-slate-800')}
                    >
                      <span className={cn('size-1.5 rounded-full', selected ? 'bg-brand-600' : 'bg-slate-300')} />
                      {c.code} <span className="text-slate-400">· {c.section.replace('Section ', 'Sec ')}</span>
                    </button>
                  )
                })}
              </div>
              <button type="button" className="ml-auto flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-slate-600 hover:bg-white">
                {approved[0]?.term ?? 'Term'} <ChevronDown className="size-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>
      <main id="main" tabIndex={-1} className="mx-auto outline-none w-full max-w-[1440px] px-5 pt-7 pb-28 sm:px-8">{children}</main>
    </div>
  )
}

export function PageHeader({ eyebrow, title, subtitle, actions }: { eyebrow?: ReactNode; title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm font-medium text-brand-600">{eyebrow}</p>}
        <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
