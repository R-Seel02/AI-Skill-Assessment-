import { ArrowRight, BookOpen, BookOpenCheck, CalendarClock, CheckCircle2, ChevronRight, CircleDashed, Clock, Hourglass, Target, TrendingUp, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type Assignment, type StudentHome } from '../api'
import { Crumb, StudentShell } from '../components/StudentShell'
import { Async, Badge, Button, Card, CardHeader, CircularProgress, ProgressBar, Tex } from '../components/ui'
import { cn } from '../lib/cn'
import { cloAttained, levelClass, levelOf, skillsOf } from '../lib/mastery'
import { useApi } from '../lib/useApi'
import { navigate, type Route } from '../router'

const statusBadge: Record<Assignment['status'], { tone: 'brand' | 'warning' | 'slate' | 'success' | 'violet'; label: string }> = {
  'in-progress': { tone: 'brand', label: 'In progress' },
  'needs-revision': { tone: 'warning', label: 'Needs revision' },
  'not-started': { tone: 'slate', label: 'Not started' },
  diagnosed: { tone: 'success', label: 'Feedback ready' },
  'pending-review': { tone: 'violet', label: 'Waiting for instructor review' },
}

export function StudentDashboard({ section }: { section?: 'progress' }) {
  const home = useApi(() => api.getStudentHome(), [])
  return (
    <StudentShell active={section === 'progress' ? 'mastery' : 'dashboard'} breadcrumb={<Crumb items={['Dashboard']} />}>
      <Async state={home}>{(data) => <DashboardView home={data} section={section} />}</Async>
    </StudentShell>
  )
}

const uploadRoute = (a: Assignment): Route | null => (a.nextProblemId ? { name: 'upload', assignmentId: a.id, problemId: a.nextProblemId } : null)

function DashboardView({ home, section }: { home: StudentHome; section?: 'progress' }) {
  const { courseMap, settings, skillScores, assignments, stats, latestFeedback } = home
  const { clos, skills, lectures } = courseMap

  useEffect(() => {
    if (section === 'progress') document.getElementById('mastery')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
  }, [section])

  const [open, setOpen] = useState<string[]>(['c2'])
  const cloStatus = clos.map((c) => {
    const ks = skillsOf(skills, c.id)
    const mastered = ks.filter((k) => skillScores[k.id] >= settings.mastered).length
    return { clo: c, ks, mastered, attained: cloAttained(skillScores, ks, settings) }
  })
  const attainedCount = cloStatus.filter((c) => c.attained).length
  const assessable = cloStatus.filter((c) => c.ks.length > 0).length
  const skillsMastered = skills.filter((k) => skillScores[k.id] >= settings.mastered).length
  const errSkill = latestFeedback ? skills.find((k) => k.id === latestFeedback.skillId) : undefined
  const errClo = errSkill ? clos.find((c) => c.id === errSkill.cloId) : undefined
  const errLecture = latestFeedback ? lectures.find((l) => l.id === latestFeedback.lectureId) : undefined
  const nextUpload = assignments.map(uploadRoute).find((r) => r !== null)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-600">{home.today}</p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">{home.greeting}</h1>
          <p className="mt-1 text-slate-500">{home.summary}</p>
        </div>
        {nextUpload && (
          <Button size="lg" onClick={() => navigate(nextUpload)}>
            <Upload /> Upload Work
          </Button>
        )}
      </div>

      <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Target />} label="CLOs mastered" value={`${attainedCount} of ${assessable}`} meta="This semester" />
        <Stat icon={<TrendingUp />} label="Skills mastered" value={`${skillsMastered} of ${skills.length}`} meta={stats.skillsMasteredChange} metaTone="success" />
        <Stat icon={<CalendarClock />} label="Due this week" value={String(stats.dueThisWeek)} meta={stats.nextDue} metaTone="warning" />
        <Stat icon={<Hourglass />} label="Waiting on review" value={String(stats.waitingOnReview)} meta={stats.waitingOnReviewLabel} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader icon={<BookOpenCheck className="size-[18px]" />} title="Current Assignments" subtitle="Photograph your handwritten steps. MathDx checks every line." />
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {assignments.map((a, i) => {
              const badge = statusBadge[a.status]
              const pending = a.status === 'pending-review'
              const target = uploadRoute(a)
              return (
                <li key={a.id} className={cn('flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center', i === 0 && 'bg-brand-50/40')}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={badge.tone} icon={pending ? <Hourglass /> : undefined}>
                        {badge.label}
                      </Badge>
                      <span className="text-xs text-slate-400">{a.unit}</span>
                    </div>
                    <h3 className="mt-1.5 font-medium text-slate-900">{a.title}</h3>
                    {pending ? (
                      <p className="mt-2 text-[13px] text-slate-500">Your instructor is checking this feedback. It won’t count toward your progress until it’s reviewed.</p>
                    ) : (
                      <div className="mt-2 flex items-center gap-4">
                        <span className={cn('flex items-center gap-1.5 text-[13px]', a.dueSoon ? 'font-medium text-amber-700' : 'text-slate-500')}>
                          <Clock className="size-3.5" /> {a.due}
                        </span>
                        <div className="flex w-36 items-center gap-2">
                          <ProgressBar value={(a.done / a.total) * 100} tone={a.status === 'needs-revision' ? 'warning' : 'brand'} />
                          <span className="text-xs text-slate-500 tabular-nums">
                            {a.done}/{a.total}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                  {!pending && target && (
                    <Button variant={i === 0 ? 'primary' : 'secondary'} onClick={() => navigate(target)} aria-label={`Upload work for ${a.title}`}>
                      <Upload /> Upload Work
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>

        {/* My Progress */}
        <Card id="mastery" className="scroll-mt-24 xl:col-span-2">
          <CardHeader icon={<Target className="size-[18px]" />} title="My Progress" subtitle="Which course objectives you have and haven’t mastered this semester" />
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {cloStatus.map(({ clo, ks, mastered, attained }) => {
              const isOpen = open.includes(clo.id)
              return (
                <li key={clo.id}>
                  <button type="button" aria-expanded={ks.length ? isOpen : undefined} onClick={() => ks.length && setOpen((o) => (o.includes(clo.id) ? o.filter((x) => x !== clo.id) : [...o, clo.id]))} className="flex w-full cursor-pointer items-start gap-3 px-6 py-3.5 text-left hover:bg-slate-50/70">
                    {attained ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden /> : <CircleDashed className="mt-0.5 size-5 shrink-0 text-slate-300" aria-hidden />}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{clo.code}</p>
                        <span className={cn('text-xs font-medium', attained ? 'text-emerald-700' : ks.length ? 'text-slate-500' : 'text-slate-400')}>
                          {ks.length ? (attained ? 'Mastered' : `${mastered}/${ks.length} Skills`) : 'Not started yet'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[13px] text-slate-500">{clo.text}</p>
                    </div>
                    {ks.length > 0 && <ChevronRight className={cn('mt-0.5 size-4 shrink-0 text-slate-400 transition-transform', isOpen && 'rotate-90')} />}
                  </button>
                  {isOpen && (
                    <ul className="space-y-2 bg-slate-50/60 px-6 pt-1 pb-4 pl-14">
                      {ks.map((k) => {
                        const l = levelOf(skillScores[k.id], settings)
                        return (
                          <li key={k.id} className="flex items-center gap-2 text-[13px]">
                            <span className="min-w-0 flex-1 text-slate-600">{k.name}</span>
                            <span className={cn('shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold', levelClass[l])}>{l}</span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>
      </div>

      {latestFeedback && errSkill && (
        <Card className="mt-6">
          <CardHeader title="Latest feedback" subtitle={`${latestFeedback.assignmentTitle} · ${latestFeedback.problemLabel} · Checked automatically`} action={<Badge tone="warning">1 step to revisit</Badge>} />
          <div className="m-6 mt-4 flex flex-col gap-5 rounded-xl border border-slate-200 bg-slate-50/60 p-5 md:flex-row md:items-center">
            <CircularProgress value={Math.round((latestFeedback.stepsValid / latestFeedback.stepsTotal) * 100)} size={84} stroke={8} label={`${latestFeedback.stepsValid}/${latestFeedback.stepsTotal}`} sublabel="steps valid" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-500">Your work first broke down at Step {latestFeedback.errorStep}:</p>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-slate-800">
                <Tex>{latestFeedback.beforeTex}</Tex>
                <ArrowRight className="size-4 text-slate-400" aria-label="became" />
                <span className="rounded-md bg-amber-50 px-2 py-0.5 ring-1 ring-amber-200">
                  <Tex>{latestFeedback.wroteTex}</Tex>
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="violet">Skill · {errSkill.name}</Badge>
                {errClo && <Badge tone="brand">{errClo.code}</Badge>}
                {errLecture && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
                    <BookOpen className="size-3.5" /> Review {errLecture.title.split(' · ')[0]}
                  </span>
                )}
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate({ name: 'report', reportId: latestFeedback.reportId })}>
              Open feedback <ArrowRight />
            </Button>
          </div>
        </Card>
      )}
    </>
  )
}

function Stat({ icon, label, value, meta, metaTone }: { icon: React.ReactNode; label: string; value: string; meta: string; metaTone?: 'success' | 'warning' }) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-sm text-slate-500 [&_svg]:size-4 [&_svg]:text-slate-400">
        {icon}
        {label}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
      <p className={cn('mt-1 text-xs', metaTone === 'success' ? 'font-medium text-emerald-700' : metaTone === 'warning' ? 'font-medium text-amber-700' : 'text-slate-500')}>{meta}</p>
    </Card>
  )
}
