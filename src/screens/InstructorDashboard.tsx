import { AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, ChevronDown, ChevronRight, Clock, Download, Grid3x3, Minus, PauseCircle, Target } from 'lucide-react'
import { Fragment, useState } from 'react'
import { api, type DashboardData, type HeatmapColumns, type MasterySettings, type Shares } from '../api'
import { InstructorShell, PageHeader } from '../components/InstructorShell'
import { Async, Badge, Button, Card, CardHeader, Segmented, Tex } from '../components/ui'
import { cn } from '../lib/cn'
import { LEVELS as levels, levelClass, levelDot, levelOf, ruleText as describeRule, sharesText, skillsOf } from '../lib/mastery'
import { useApi } from '../lib/useApi'
import { navigate } from '../router'

export function InstructorDashboard({ courseId }: { courseId: string }) {
  const [cols, setCols] = useState<HeatmapColumns>('assignments')
  const dashboard = useApi(() => api.getDashboard(courseId, cols), [courseId, cols])
  return (
    <InstructorShell active="dashboard" courseId={courseId}>
      <Async state={dashboard}>{(d) => <DashboardView key={courseId} data={d} cols={cols} setCols={setCols} />}</Async>
    </InstructorShell>
  )
}

function DashboardView({ data, cols, setCols }: { data: DashboardData; cols: HeatmapColumns; setCols: (c: HeatmapColumns) => void }) {
  const { course, settings, kpis, outcomes, heatmap, misconceptions, review, checkIns } = data
  const { clos, skills, lectures } = data.courseMap
  const [rows, setRows] = useState<'clos' | 'skills'>('clos')
  const [expanded, setExpanded] = useState<string[]>([])
  const [outcomeOpen, setOutcomeOpen] = useState<string[]>(['c2'])
  const [hover, setHover] = useState<string | null>(null)
  const [asTable, setAsTable] = useState(false)

  const skillMap = heatmap.skill
  const cloMap = heatmap.clo
  const colLabels = heatmap.columns
  const ruleText = describeRule(settings)
  const cloById = Object.fromEntries(clos.map((c) => [c.id, c]))
  const skillById = Object.fromEntries(skills.map((k) => [k.id, k]))
  const lectureTitle = (id: string) => lectures.find((l) => l.id === id)?.title ?? id

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

  return (
    <>
      <PageHeader
        eyebrow={`Course Map approved · ${clos.length} CLOs · ${skills.length} Skills`}
        title={`${course.code} ${course.name} · ${course.section}`}
        subtitle={`${course.students} students · Last updated ${data.lastUpdated}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate({ name: 'student-progress', courseId: course.id })}>
              Student progress
            </Button>
            <Button variant="secondary" onClick={() => navigate({ name: 'reports', courseId: course.id })}>
              <Download /> CLO report
            </Button>
          </>
        }
      />

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Avg. CLO attainment" value={`${kpis.avgAttainment}%`} meta={`of class, per CLO (rule: ${settings.cloRule === 'all' ? 'all Skills' : 'most Skills'})`} />
        <Kpi label="Submissions this week" value={String(kpis.submissionsThisWeek)} meta={kpis.activeNote} />
        <Kpi label="Held for your review" value={String(kpis.heldForReview)} meta="Not counted toward mastery yet" warn={kpis.heldForReview > 0} />
        <Kpi label="Avg. time to feedback" value={kpis.avgTimeToFeedback} meta={kpis.timeToFeedbackNote} good />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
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
              {outcomes.map((o) => {
                const c = cloById[o.cloId]
                const shares = o.shares
                const open = outcomeOpen.includes(c.id)
                const ks = o.skills
                return (
                  <li key={c.id}>
                    <button type="button" aria-expanded={ks.length ? open : undefined} onClick={() => ks.length && toggle(outcomeOpen, setOutcomeOpen, c.id)} className="grid w-full cursor-pointer gap-3 px-6 py-3.5 text-left hover:bg-slate-50/70 md:grid-cols-[minmax(0,1fr)_260px_90px] md:items-center">
                      <div className="flex min-w-0 items-start gap-2">
                        {ks.length ? <ChevronRight className={cn('mt-0.5 size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-90')} /> : <span className="w-4" />}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">{c.code}</p>
                          <p className="truncate text-sm text-slate-500">{c.text}</p>
                        </div>
                      </div>
                      {shares ? <StackedBar shares={shares} /> : <span className="text-sm text-amber-700">No Skills in Course Map</span>}
                      {shares ? <Trend delta={o.trend} /> : <span />}
                    </button>
                    {open && (
                      <ul className="border-t border-slate-100 bg-slate-50/50">
                        {ks.map((k) => (
                          <li key={k.skillId} className="grid gap-3 py-2.5 pr-6 pl-12 md:grid-cols-[minmax(0,1fr)_260px_90px] md:items-center">
                            <p className="truncate text-[13px] text-slate-700">{skillById[k.skillId]?.name}</p>
                            <StackedBar shares={k.shares} small />
                            <Trend delta={k.trend} />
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
                  <Button variant="ghost" size="sm" aria-pressed={asTable} onClick={() => setAsTable((t) => !t)}>
                    {asTable ? 'Show as heatmap' : 'Show as table'}
                  </Button>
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
              {hover ?? (rows === 'clos' ? <>CLO cells show the <b className="font-semibold text-slate-800">% of the class that has attained the CLO</b> ({ruleText}). Click a CLO to see its Skills.</> : <>Skill cells show the <b className="font-semibold text-slate-800">class average % of recent steps correct</b> on that Skill. Skills are grouped under their CLO.</>)}
            </div>

            {asTable ? (
              <HeatmapTable rows={rows} columns={colLabels} clos={clos} skills={skills} cloMap={cloMap} skillMap={skillMap} settings={settings} />
            ) : (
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
                  const ks = skillsOf(skills, c.id)
                  return (
                    <Fragment key={c.id}>
                      {rows === 'clos' ? (
                        <>
                          <button type="button" aria-expanded={ks.length ? cloOpen : undefined} onClick={() => ks.length && toggle(expanded, setExpanded, c.id)} className="flex cursor-pointer items-center gap-1.5 truncate pr-3 text-left text-[13px] font-medium text-slate-800">
                            {ks.length ? <ChevronDown className={cn('size-3.5 shrink-0 text-slate-400 transition-transform', !cloOpen && '-rotate-90')} /> : <span className="w-3.5" />}
                            <span className="truncate">
                              {c.code} <span className="font-normal text-slate-500">· {c.text}</span>
                            </span>
                          </button>
                          {(cloMap[c.id] ?? []).map((v, i) => (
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
                              {(skillMap[k.id] ?? []).map((v, i) => (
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
            )}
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
                const sk = skillById[m.skillId]
                const clo = cloById[sk.cloId]
                const pct = Math.round((m.students / course.students) * 100)
                const TrendIcon = m.trend === 'up' ? ArrowUpRight : m.trend === 'down' ? ArrowDownRight : Minus
                return (
                  <li key={m.title} className="grid grid-cols-1 gap-3 px-6 py-4 md:grid-cols-[28px_minmax(0,1fr)_170px] md:items-start">
                    <span className="hidden size-7 place-items-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-500 md:grid">{i + 1}</span>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{m.title}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        e.g. <Tex>{m.example}</Tex>
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge tone="violet">Skill · {sk.name}</Badge>
                        <Badge tone="brand">{clo.code}</Badge>
                        <span className="inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-200 ring-inset">
                          <BookOpen className="size-3.5 shrink-0" aria-hidden /> {lectureTitle(m.lectureId).split(' · ')[0]}, {m.where}
                        </span>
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
                <span className="text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">{review.items.length}</span>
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
                <Clock className="size-3.5" aria-hidden /> Oldest waiting {review.oldestWaiting}
              </p>
              <Button size="lg" variant="warning" className="mt-5 w-full" disabled={review.items.length === 0} onClick={() => navigate({ name: 'review', courseId: course.id })}>
                Start reviewing <ArrowRight />
              </Button>
            </div>
            <ul className="divide-y divide-slate-100 border-t border-amber-100">
              {review.items.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => navigate({ name: 'review', courseId: course.id })} className="flex w-full cursor-pointer items-center gap-3 px-6 py-3 text-left hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{r.errorType}</p>
                      <p className="text-xs text-slate-500">
                        {r.token} · {cloById[skillById[r.skillId]?.cloId]?.code ?? '—'} · {r.submitted}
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
              {checkIns.map(({ token: n, reason: d }) => (
                <li key={n} className="flex items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 font-mono text-[10px] font-semibold text-slate-600" aria-hidden>
                    {n.slice(4, 6)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-medium text-slate-800">{n}</p>
                    <p className="truncate text-xs text-slate-500">{d}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Button variant="secondary" size="sm" className="mt-5 w-full" onClick={() => navigate({ name: 'student-progress', courseId: course.id })}>
              Open Student Progress <ArrowRight />
            </Button>
          </Card>
        </div>
      </div>
    </>
  )
}

/** The heatmap as a plain table: the same values as text, for screen readers or on request (SRS 3.1). */
function HeatmapTable({ rows, columns, clos, skills, cloMap, skillMap, settings }: { rows: 'clos' | 'skills'; columns: string[]; clos: DashboardData['courseMap']['clos']; skills: DashboardData['courseMap']['skills']; cloMap: Record<string, (number | null)[]>; skillMap: Record<string, (number | null)[]>; settings: MasterySettings }) {
  const cell = (v: number | null) => (v === null ? 'Not assessed' : `${v}% · ${levelOf(v, settings)}`)
  return (
    <div className="overflow-x-auto px-6 pt-4 pb-2">
      <table className="w-full min-w-[760px] text-left text-xs">
        <caption className="sr-only">{rows === 'clos' ? 'Percent of the class that attained each CLO' : 'Class average percent of steps correct for each Skill'}</caption>
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th scope="col" className="py-2 pr-3 font-medium">
              {rows === 'clos' ? 'CLO' : 'Skill'}
            </th>
            {columns.map((c) => (
              <th key={c} scope="col" className="px-2 py-2 text-center font-medium">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {rows === 'clos'
            ? clos.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="py-2 pr-3 font-medium">
                    {c.code}
                  </th>
                  {(cloMap[c.id] ?? []).map((v, i) => (
                    <td key={i} className="px-2 py-2 text-center tabular-nums">
                      {cell(v)}
                    </td>
                  ))}
                </tr>
              ))
            : skills.map((k) => (
                <tr key={k.id}>
                  <th scope="row" className="py-2 pr-3 font-medium">
                    {k.name}
                  </th>
                  {(skillMap[k.id] ?? []).map((v, i) => (
                    <td key={i} className="px-2 py-2 text-center tabular-nums">
                      {cell(v)}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}

function Cell({ v, settings, label, small, onHover }: { v: number | null; settings: MasterySettings; label: string; small?: boolean; onHover: (s: string | null) => void }) {
  if (v === null) return <div className={cn('rounded-[5px] border border-dashed border-slate-200', small ? 'h-6' : 'h-8')} aria-label="Not assessed yet" />
  const level = levelOf(v, settings)
  return (
    <button
      type="button"
      aria-label={`${label} · ${level}`}
      onMouseEnter={() => onHover(`${label} · ${level}`)}
      onFocus={() => onHover(`${label} · ${level}`)}
      className={cn('cursor-default rounded-[5px] text-[11px] font-semibold tabular-nums transition-transform hover:scale-105 hover:ring-2 hover:ring-white', levelClass[level], small ? 'h-6 opacity-90' : 'h-8')}
    >
      {v}%
    </button>
  )
}

function StackedBar({ shares, small }: { shares: Shares; small?: boolean }) {
  return (
    <div>
      <div role="img" aria-label={sharesText(shares)} className={cn('flex overflow-hidden rounded-full', small ? 'h-2' : 'h-2.5')}>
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
