import { AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, ChevronDown, ChevronRight, Clock, Download, Grid3x3, Minus, PauseCircle, Target } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import type { InstructorProps } from '../App'
import { InstructorShell, PageHeader } from '../components/InstructorShell'
import { Badge, Button, Card, CardHeader, Segmented, Tex } from '../components/ui'
import {
  assignmentCols,
  buildCloHeatmap,
  buildSkillHeatmap,
  classStudents,
  cloById,
  clos,
  lectureById,
  levelClass,
  levelDot,
  levelOf,
  misconceptions,
  reviewQueue,
  skillById,
  skills,
  weekCols,
  type Level,
  type MasterySettings,
} from '../data'
import { cn } from '../lib/cn'

const levels: Level[] = ['Mastered', 'Developing', 'Struggling']

/** Share of the class at each level for one Skill. */
function skillShares(skillId: string, s: MasterySettings) {
  const counts = { Mastered: 0, Developing: 0, Struggling: 0 }
  classStudents.forEach((st) => counts[levelOf(st.skill[skillId], s)]++)
  return levels.map((l) => Math.round((counts[l] / classStudents.length) * 100))
}

/** Share of the class at each level for one CLO (attained = Mastered; otherwise by weakest Skill). */
function cloShares(cloId: string, s: MasterySettings) {
  const ks = skills.filter((k) => k.cloId === cloId)
  if (ks.length === 0) return null
  const counts = { Mastered: 0, Developing: 0, Struggling: 0 }
  classStudents.forEach((st) => {
    const mastered = ks.filter((k) => st.skill[k.id] >= s.mastered).length
    const attained = s.cloRule === 'all' ? mastered === ks.length : mastered / ks.length >= s.mostPct / 100
    if (attained) counts.Mastered++
    else if (ks.some((k) => st.skill[k.id] < s.developing)) counts.Struggling++
    else counts.Developing++
  })
  return levels.map((l) => Math.round((counts[l] / classStudents.length) * 100))
}

const trendFor = (id: string) => {
  const n = (id.charCodeAt(1) * 7) % 11
  return n - 4
}

export function InstructorDashboard({ onNavigate, courses, courseIndex, onCourseChange, queueCount, settings }: InstructorProps) {
  const course = courses[courseIndex]
  const [rows, setRows] = useState<'clos' | 'skills'>('clos')
  const [cols, setCols] = useState<'assignments' | 'weeks'>('assignments')
  const [expanded, setExpanded] = useState<string[]>([])
  const [outcomeOpen, setOutcomeOpen] = useState<string[]>(['c2'])
  const [hover, setHover] = useState<string | null>(null)

  const skillMap = useMemo(() => buildSkillHeatmap(courseIndex, cols), [courseIndex, cols])
  const cloMap = useMemo(() => buildCloHeatmap(skillMap, settings), [skillMap, settings])
  const colLabels = cols === 'assignments' ? assignmentCols : weekCols

  const cloAttainNow = clos.map((c) => cloShares(c.id, settings)?.[0]).filter((v): v is number => v !== undefined)
  const avgAttain = Math.round(cloAttainNow.reduce((a, b) => a + b, 0) / cloAttainNow.length)
  const ruleText = settings.cloRule === 'all' ? 'all of its Skills' : `at least ${settings.mostPct}% of its Skills`

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

  return (
    <InstructorShell active="dashboard" onNavigate={onNavigate} courses={courses} courseIndex={courseIndex} onCourseChange={onCourseChange} queueCount={queueCount}>
      <PageHeader
        eyebrow={`Course Map approved · ${clos.length} CLOs · ${skills.length} Skills`}
        title={`${course.code} ${course.name} · ${course.section}`}
        subtitle={`${course.students} students · Last updated 4 minutes ago`}
        actions={
          <>
            <Button variant="secondary" onClick={() => onNavigate('student-progress')}>
              Student progress
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('reports')}>
              <Download /> CLO report
            </Button>
          </>
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Avg. CLO attainment" value={`${avgAttain}%`} meta={`of class, per CLO (rule: ${settings.cloRule === 'all' ? 'all Skills' : 'most Skills'})`} />
        <Kpi label="Submissions this week" value={String(course.submissionsThisWeek)} meta={course.submissionsThisWeek ? '93% of students active' : 'Course just went live'} />
        <Kpi label="Held for your review" value={String(queueCount)} meta="Not counted toward mastery yet" warn />
        <Kpi label="Avg. time to feedback" value="4 min" meta="Down from 2 days (manual)" good />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          {/* Course outcomes */}
          <Card>
            <CardHeader
              icon={<Target className="size-[18px]" />}
              title="Course Outcomes"
              subtitle="Share of the class Mastered / Developing / Struggling on each CLO and its Skills, with change since last week"
              action={<Legend settings={settings} />}
            />
            <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {clos.map((c) => {
                const shares = cloShares(c.id, settings)
                const open = outcomeOpen.includes(c.id)
                const ks = skills.filter((k) => k.cloId === c.id)
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => ks.length && toggle(outcomeOpen, setOutcomeOpen, c.id)} className="grid w-full cursor-pointer gap-3 px-6 py-3.5 text-left hover:bg-slate-50/70 md:grid-cols-[minmax(0,1fr)_260px_90px] md:items-center">
                      <div className="flex min-w-0 items-start gap-2">
                        {ks.length ? <ChevronRight className={cn('mt-0.5 size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-90')} /> : <span className="w-4" />}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{c.code}</p>
                          <p className="truncate text-sm text-slate-500">{c.text}</p>
                        </div>
                      </div>
                      {shares ? <StackedBar shares={shares} /> : <span className="text-sm text-amber-700">No Skills in Course Map</span>}
                      {shares ? <Trend delta={trendFor(c.id)} /> : <span />}
                    </button>
                    {open && (
                      <ul className="border-t border-slate-100 bg-slate-50/50">
                        {ks.map((k) => (
                          <li key={k.id} className="grid gap-3 py-2.5 pr-6 pl-12 md:grid-cols-[minmax(0,1fr)_260px_90px] md:items-center">
                            <p className="truncate text-[13px] text-slate-700">{k.name}</p>
                            <StackedBar shares={skillShares(k.id, settings)} small />
                            <Trend delta={trendFor(k.id)} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          </Card>

          {/* Heatmap */}
          <Card>
            <CardHeader
              icon={<Grid3x3 className="size-[18px]" />}
              title="Class Heatmap"
              subtitle="Where errors cluster, by assignment or week"
              action={
                <div className="flex flex-wrap gap-2">
                  <Segmented
                    label="Heatmap rows"
                    value={rows}
                    onChange={setRows}
                    options={[
                      ['clos', 'CLOs'],
                      ['skills', 'Skills'],
                    ]}
                  />
                  <Segmented
                    label="Heatmap columns"
                    value={cols}
                    onChange={setCols}
                    options={[
                      ['assignments', 'By assignment'],
                      ['weeks', 'By week'],
                    ]}
                  />
                </div>
              }
            />
            <div className="mx-6 mt-4 rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-600" aria-live="polite">
              {hover ?? (rows === 'clos' ? <>CLO cells show the <b className="font-semibold text-slate-800">% of the class that has attained the CLO</b> ({ruleText} mastered). Click a CLO to see its Skills.</> : <>Skill cells show the <b className="font-semibold text-slate-800">class average % of recent steps correct</b> on that Skill. Skills are grouped under their CLO.</>)}
            </div>

            <div className="overflow-x-auto px-6 pt-4 pb-2">
              <div className="grid min-w-[760px] gap-[3px]" style={{ gridTemplateColumns: `260px repeat(${colLabels.length}, minmax(0, 1fr))` }} onMouseLeave={() => setHover(null)}>
                <div />
                {colLabels.map((c) => (
                  <div key={c} className="truncate pb-1 text-center text-[11px] font-medium text-slate-400">
                    {c}
                  </div>
                ))}

                {clos.map((c) => {
                  const cloOpen = rows === 'skills' || expanded.includes(c.id)
                  const ks = skills.filter((k) => k.cloId === c.id)
                  return (
                    <Fragment key={c.id}>
                      {rows === 'clos' ? (
                        <>
                          <button type="button" onClick={() => ks.length && toggle(expanded, setExpanded, c.id)} className="flex cursor-pointer items-center gap-1.5 truncate pr-3 text-left text-[13px] font-medium text-slate-800">
                            {ks.length ? <ChevronDown className={cn('size-3.5 shrink-0 text-slate-400 transition-transform', !cloOpen && '-rotate-90')} /> : <span className="w-3.5" />}
                            <span className="truncate">
                              {c.code} <span className="font-normal text-slate-500">· {c.text}</span>
                            </span>
                          </button>
                          {cloMap[c.id].map((v, i) => (
                            <Cell key={i} v={v} settings={settings} label={`${c.code}, ${colLabels[i]}: ${v}% of class attained`} onHover={setHover} />
                          ))}
                        </>
                      ) : (
                        <div className="col-span-full pt-2 pb-0.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                          {c.code} · <span className="font-medium normal-case">{c.text}</span>
                        </div>
                      )}
                      {cloOpen &&
                        (ks.length === 0 && rows === 'skills' ? (
                          <div className="col-span-full pb-1 pl-5 text-xs text-amber-700">No Skills in Course Map yet</div>
                        ) : (
                          ks.map((k) => (
                            <Fragment key={k.id}>
                              <div className="flex items-center truncate pr-3 pl-5 text-[12px] text-slate-600" title={k.name}>
                                <span className="truncate">{k.name}</span>
                              </div>
                              {skillMap[k.id].map((v, i) => (
                                <Cell key={i} v={v} settings={settings} small={rows === 'clos'} label={`${k.name}, ${colLabels[i]}: class average ${v}%`} onHover={setHover} />
                              ))}
                            </Fragment>
                          ))
                        ))}
                    </Fragment>
                  )
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
              <Legend settings={settings} />
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-[3px] border border-dashed border-slate-300 bg-white" /> Not assessed yet
              </span>
            </div>
          </Card>

          {/* Misconceptions */}
          <Card>
            <CardHeader icon={<BrainCircuit className="size-[18px]" />} title="Common Misconceptions" subtitle="Most frequent mistakes this week, each linked to its Skill, CLO, and the material that teaches it" />
            <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {misconceptions.map((m, i) => {
                const sk = skillById[m.skill]
                const clo = cloById[sk.cloId]
                const pct = Math.round((m.students / course.students) * 100)
                const TrendIcon = m.trend === 'up' ? ArrowUpRight : m.trend === 'down' ? ArrowDownRight : Minus
                return (
                  <li key={m.title} className="grid gap-3 px-6 py-4 md:grid-cols-[28px_minmax(0,1fr)_170px] md:items-start">
                    <span className="hidden size-7 place-items-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500 md:grid">{i + 1}</span>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{m.title}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        e.g. <Tex>{m.example}</Tex>
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone="violet">Skill · {sk.name}</Badge>
                        <Badge tone="brand">{clo.code}</Badge>
                        <a href="#" onClick={(e) => e.preventDefault()} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset hover:bg-brand-50">
                          <BookOpen className="size-3.5" /> {lectureById[m.material].title.split(' · ')[0]}, {m.where}
                        </a>
                      </div>
                    </div>
                    <div className="text-xs md:text-right">
                      <p className="text-slate-700 tabular-nums">
                        {m.students} students · {pct}%
                      </p>
                      <p className={cn('mt-1 flex items-center gap-0.5 font-medium md:justify-end', m.trend === 'up' ? 'text-amber-700' : m.trend === 'down' ? 'text-emerald-700' : 'text-slate-400')}>
                        <TrendIcon className="size-3.5" /> {m.delta}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          <Card className="overflow-hidden border-amber-200">
            <div className="bg-gradient-to-br from-amber-50 via-amber-50/60 to-white p-6">
              <div className="flex items-center gap-2 text-sm font-medium text-amber-800">
                <AlertCircle className="size-4" /> Review Queue
              </div>
              <div className="mt-4 flex items-end gap-3">
                <span className="text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">{queueCount}</span>
                <span className="pb-1.5 text-sm leading-tight text-slate-600">
                  low-confidence diagnoses
                  <br />
                  held for you to check
                </span>
              </div>
              <p className="mt-4 flex items-start gap-2 rounded-lg bg-white/80 p-3 text-xs leading-relaxed text-slate-600 ring-1 ring-amber-100">
                <PauseCircle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                Held items don’t count toward any student’s mastery, and students don’t see the feedback until you review it.
              </p>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                <Clock className="size-3.5" /> Oldest waiting 1 hr
              </p>
              <Button size="lg" variant="warning" className="mt-5 w-full" onClick={() => onNavigate('review')}>
                Start reviewing <ArrowRight />
              </Button>
            </div>
            <ul className="divide-y divide-slate-100 border-t border-amber-100">
              {reviewQueue.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => onNavigate('review')} className="flex w-full cursor-pointer items-center gap-3 px-6 py-3 text-left hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{r.errorType}</p>
                      <p className="text-xs text-slate-500">
                        {r.id} · {cloById[skillById[r.skill].cloId].code} · {r.submitted}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-amber-700 tabular-nums">{r.confidence}%</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6">
            <h2 className="text-[15px] font-semibold text-slate-900">Students to check in with</h2>
            <p className="mt-0.5 text-xs text-slate-500">Shown by anonymous token. Reveal names from Student Progress.</p>
            <ul className="mt-4 space-y-3">
              {[
                [classStudents[10].token, 'Distributive property · 3 breakdowns in a row'],
                [classStudents[3].token, 'No submissions in 6 days'],
                [classStudents[7].token, 'CLO 3 · factoring dropped 18%'],
              ].map(([n, d]) => (
                <li key={n} className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 font-mono text-[10px] font-semibold text-slate-600">{n.slice(4, 6)}</span>
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium text-slate-800">{n}</p>
                    <p className="truncate text-xs text-slate-500">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Button variant="secondary" size="sm" className="mt-5 w-full" onClick={() => onNavigate('student-progress')}>
              Open Student Progress <ArrowRight />
            </Button>
          </Card>
        </div>
      </div>
    </InstructorShell>
  )
}

function Cell({ v, settings, label, small, onHover }: { v: number | null; settings: MasterySettings; label: string; small?: boolean; onHover: (s: string | null) => void }) {
  if (v === null) return <div className={cn('rounded-[5px] border border-dashed border-slate-200', small ? 'h-6' : 'h-8')} aria-label="Not assessed yet" />
  const level = levelOf(v, settings)
  return (
    <button
      type="button"
      aria-label={label}
      onMouseEnter={() => onHover(`${label} · ${level}`)}
      onFocus={() => onHover(`${label} · ${level}`)}
      className={cn('cursor-default rounded-[5px] text-[11px] font-semibold tabular-nums transition-transform hover:scale-105 hover:ring-2 hover:ring-white', levelClass[level], small ? 'h-6 opacity-90' : 'h-8')}
    >
      {v}%
    </button>
  )
}

function StackedBar({ shares, small }: { shares: number[]; small?: boolean }) {
  return (
    <div>
      <div className={cn('flex overflow-hidden rounded-full', small ? 'h-2' : 'h-2.5')}>
        {shares.map((s, i) => (
          <div key={i} className={levelDot[levels[i]]} style={{ width: `${s}%` }} />
        ))}
      </div>
      {!small && (
        <div className="mt-1.5 flex justify-between text-[11px] text-slate-500 tabular-nums">
          <span>{shares[0]}% mastered</span>
          <span>{shares[1]}% developing</span>
          <span className="text-amber-700">{shares[2]}% struggling</span>
        </div>
      )}
    </div>
  )
}

function Trend({ delta }: { delta: number }) {
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus
  return (
    <span className={cn('flex items-center gap-0.5 text-xs font-medium md:justify-end', delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-amber-700' : 'text-slate-400')}>
      <Icon className="size-3.5" />
      {delta > 0 ? '+' : ''}
      {delta}% wk
    </span>
  )
}

function Legend({ settings }: { settings: MasterySettings }) {
  const ranges = [`≥${settings.mastered}%`, `${settings.developing}–${settings.mastered - 1}%`, `<${settings.developing}%`]
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
      {levels.map((l, i) => (
        <span key={l} className="flex items-center gap-1.5">
          <span className={cn('size-3 rounded-[3px]', levelDot[l])} />
          {l} <span className="text-slate-400">{ranges[i]}</span>
        </span>
      ))}
    </div>
  )
}

function Kpi({ label, value, meta, good, warn }: { label: string; value: string; meta: string; good?: boolean; warn?: boolean }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={cn('mt-2 text-2xl font-semibold tracking-tight tabular-nums', warn ? 'text-amber-700' : 'text-slate-900')}>{value}</p>
      <p className={cn('mt-1 text-xs', good ? 'font-medium text-emerald-700' : 'text-slate-500')}>{meta}</p>
    </Card>
  )
}
