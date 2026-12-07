import { ArrowRight, BookOpen, CheckCircle2, FilePen, Plus, Upload, Users } from 'lucide-react'
import type { Course } from '../api'
import { InstructorShell, PageHeader } from '../components/InstructorShell'
import { Async, Badge, Button, Card } from '../components/ui'
import { cn } from '../lib/cn'
import { navigate } from '../router'
import { useWorkspace } from '../session'

export function MyCourses() {
  const { courses, coursesError, reloadCourses } = useWorkspace()
  return (
    <InstructorShell active="courses" showCourses={false}>
      <Async state={{ data: courses, error: coursesError, reload: reloadCourses }}>{(list) => <CoursesView courses={list} />}</Async>
    </InstructorShell>
  )
}

function CoursesView({ courses }: { courses: Course[] }) {
  const firstDraft = courses.find((c) => c.mapStatus === 'Draft')
  const totalStudents = courses.reduce((a, c) => a + c.students, 0)
  const totalSubs = courses.reduce((a, c) => a + c.submissionsThisWeek, 0)
  const drafts = courses.filter((c) => c.mapStatus === 'Draft').length

  return (
    <>
      <PageHeader
        eyebrow={courses[0]?.term}
        title="My Courses"
        subtitle="Every course and section you teach. A course goes live on the dashboard once you approve its Course Map."
        actions={
          firstDraft && (
            <Button onClick={() => navigate({ name: 'course-setup', courseId: firstDraft.id })}>
              <Plus /> Set up a new course
            </Button>
          )
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Courses / sections" value={String(courses.length)} />
        <Stat label="Students enrolled" value={String(totalStudents)} />
        <Stat label="Submissions this week" value={String(totalSubs)} />
        <Stat label="Course Maps in draft" value={String(drafts)} warn={drafts > 0} />
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="hidden grid-cols-[minmax(0,2fr)_120px_150px_170px_200px] gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-3 text-xs font-medium tracking-wide text-slate-500 uppercase md:grid">
          <span>Course / section</span>
          <span>Enrolled</span>
          <span>Course Map</span>
          <span>Submissions this week</span>
          <span />
        </div>
        <ul className="divide-y divide-slate-100">
          {courses.map((c) => {
            const draft = c.mapStatus === 'Draft'
            return (
              <li key={c.id} className="grid gap-3 px-6 py-4 md:grid-cols-[minmax(0,2fr)_120px_150px_170px_200px] md:items-center md:gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', draft ? 'bg-slate-100 text-slate-500' : 'bg-brand-50 text-brand-600')}>
                    <BookOpen className="size-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      {c.code} · {c.name}
                    </p>
                    <p className="text-sm text-slate-500">{c.section}</p>
                  </div>
                </div>
                <span className="flex items-center gap-1.5 text-sm text-slate-700 tabular-nums">
                  <Users className="size-4 text-slate-400" /> {c.students}
                </span>
                <span>
                  {draft ? (
                    <Badge tone="warning" icon={<FilePen />}>
                      Draft
                    </Badge>
                  ) : (
                    <Badge tone="success" icon={<CheckCircle2 />}>
                      Approved
                    </Badge>
                  )}
                </span>
                <span className={cn('text-sm tabular-nums', draft ? 'text-slate-400' : 'text-slate-700')}>{draft ? 'Not live yet' : c.submissionsThisWeek}{!draft && <span className="text-slate-500 md:hidden"> submissions this week</span>}</span>
                <div className="md:text-right">
                  {draft ? (
                    <Button size="sm" onClick={() => navigate({ name: 'course-setup', courseId: c.id })} aria-label={`Continue setup for ${c.code} ${c.section}`}>
                      <Upload /> Continue setup
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Open dashboard for ${c.code} ${c.section}`}
                      onClick={() => navigate({ name: 'instructor-dashboard', courseId: c.id })}
                    >
                      Open dashboard <ArrowRight />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </Card>

      <p className="mt-4 text-sm text-slate-500">
        Draft courses are not used to diagnose student work. Only an approved Course Map is used when Evergrow checks a submission.
      </p>
    </>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={cn('mt-2 text-2xl font-semibold tracking-tight tabular-nums', warn ? 'text-amber-700' : 'text-slate-900')}>{value}</p>
    </Card>
  )
}
