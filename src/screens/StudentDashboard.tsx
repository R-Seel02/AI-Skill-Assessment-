import { ArrowRight, BookOpen, BookOpenCheck, CalendarClock, CheckCircle2, ChevronRight, CircleDashed, Clock, Hourglass, Target, TrendingUp, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Crumb, StudentShell } from '../components/StudentShell'
import { Badge, Button, Card, CardHeader, CircularProgress, ProgressBar, Tex } from '../components/ui'
import { assignments, cloById, clos, lectureById, levelClass, levelOf, mySkill, skillById, skills, student, type Assignment, type MasterySettings, type Screen } from '../data'
import { cn } from '../lib/cn'

const statusBadge: Record<Assignment['status'], { tone: 'brand' | 'warning' | 'slate' | 'success' | 'violet'; label: string }> = {
  'in-progress': { tone: 'brand', label: 'In progress' },
  'needs-revision': { tone: 'warning', label: 'Needs revision' },
  'not-started': { tone: 'slate', label: 'Not started' },
  diagnosed: { tone: 'success', label: 'Feedback ready' },
  'pending-review': { tone: 'violet', label: 'Waiting for instructor review' },
}

export function StudentDashboard({ onNavigate, anchor, settings }: { onNavigate: (s: Screen, anchor?: string) => void; anchor?: string; settings: MasterySettings }) {
  useEffect(() => {
    if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [anchor])

  const [open, setOpen] = useState<string[]>(['c2'])
  const cloStatus = clos.map((c) => {
    const ks = skills.filter((k) => k.cloId === c.id)
    const mastered = ks.filter((k) => mySkill[k.id] >= settings.mastered).length
    const attained = ks.length > 0 && (settings.cloRule === 'all' ? mastered === ks.length : mastered / ks.length >= settings.mostPct / 100)
    return { clo: c, ks, mastered, attained }
  })
  const attainedCount = cloStatus.filter((c) => c.attained).length
  const assessable = cloStatus.filter((c) => c.ks.length > 0).length
  const skillsMastered = skills.filter((k) => mySkill[k.id] >= settings.mastered).length
  const errSkill = skillById['s3']

  return (
    <StudentShell active={anchor === 'mastery' ? 'mastery' : 'dashboard'} onNavigate={onNavigate} breadcrumb={<Crumb items={['Dashboard']} />}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-brand-600">Tuesday, November 4</p>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-slate-900">Good afternoon, {student.first}</h1>
          <p className="mt-1 text-slate-500">You have 2 assignments due this week. One step at a time.</p>
        </div>
        <Button size="lg" onClick={() => onNavigate('upload')}>
          <Upload /> Upload Work
        </Button>
      </div>

      <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Target />} label="CLOs mastered" value={`${attainedCount} of ${assessable}`} meta="This semester" />
        <Stat icon={<TrendingUp />} label="Skills mastered" value={`${skillsMastered} of ${skills.length}`} meta="+2 this month" metaTone="success" />
        <Stat icon={<CalendarClock />} label="Due this week" value="2" meta="Next: tomorrow" metaTone="warning" />
        <Stat icon={<Hourglass />} label="Waiting on review" value="1" meta="Quiz 2 Prep" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader icon={<BookOpenCheck className="size-[18px]" />} title="Current Assignments" subtitle="Photograph your handwritten steps. MathDx checks every line." />
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {assignments.map((a, i) => {
              const badge = statusBadge[a.status]
              const pending = a.status === 'pending-review'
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
                  {!pending && (
                    <Button variant={i === 0 ? 'primary' : 'secondary'} onClick={() => onNavigate('upload')}>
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
                  <button type="button" onClick={() => ks.length && setOpen((o) => (o.includes(clo.id) ? o.filter((x) => x !== clo.id) : [...o, clo.id]))} className="flex w-full cursor-pointer items-start gap-3 px-6 py-3.5 text-left hover:bg-slate-50/70">
                    {attained ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" /> : <CircleDashed className="mt-0.5 size-5 shrink-0 text-slate-300" />}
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
                        const l = levelOf(mySkill[k.id], settings)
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

      <Card className="mt-6">
        <CardHeader title="Latest feedback" subtitle="Problem Set 4 · Problem 4 · Checked automatically" action={<Badge tone="warning">1 step to revisit</Badge>} />
        <div className="m-6 mt-4 flex flex-col gap-5 rounded-xl border border-slate-200 bg-slate-50/60 p-5 md:flex-row md:items-center">
          <CircularProgress value={80} size={84} stroke={8} label="4/5" sublabel="steps valid" />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-slate-500">Your work first broke down at Step 2:</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-slate-800">
              <Tex>{'3(x-4)'}</Tex>
              <ArrowRight className="size-4 text-slate-400" />
              <span className="rounded-md bg-amber-50 px-2 py-0.5 ring-1 ring-amber-200">
                <Tex>{'3x-4'}</Tex>
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Badge tone="violet">Skill · {errSkill.name}</Badge>
              <Badge tone="brand">{cloById[errSkill.cloId].code}</Badge>
              <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
                <BookOpen className="size-3.5" /> Review {lectureById['L2'].title.split(' · ')[0]}
              </span>
            </div>
          </div>
          <Button variant="secondary" onClick={() => onNavigate('report')}>
            Open feedback <ArrowRight />
          </Button>
        </div>
      </Card>
    </StudentShell>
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
