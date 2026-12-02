import { ChevronRight, Eye, EyeOff, Search, ShieldCheck, X } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { api, type ClassProgress, type StudentRecord } from '../api'
import { InstructorShell, PageHeader } from '../components/InstructorShell'
import { Async, Badge, Button, Card, Modal } from '../components/ui'
import { cn } from '../lib/cn'
import { cloAttained, levelClass, levelOf, skillsOf } from '../lib/mastery'
import { useApi } from '../lib/useApi'

export function StudentProgress({ courseId }: { courseId: string }) {
  const progress = useApi(() => api.getClassProgress(courseId), [courseId])
  return (
    <InstructorShell active="students" courseId={courseId}>
      <Async state={progress}>{(p) => <ProgressView data={p} />}</Async>
    </InstructorShell>
  )
}

function ProgressView({ data }: { data: ClassProgress }) {
  const { course, settings, students: classStudents } = data
  const { clos, skills } = data.courseMap
  /** Names revealed this session, by token. Cleared when the page or session ends (REQ-68). */
  const [names, setNames] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState<StudentRecord | null>(null)
  const [open, setOpen] = useState<string | null>(classStudents[0]?.token ?? null)
  const [logged, setLogged] = useState(data.revealsLogged)
  const [revealError, setRevealError] = useState<string | null>(null)
  const [confirmAll, setConfirmAll] = useState(false)
  const revealed = names
  const [query, setQuery] = useState('')
  const [cloFilter, setCloFilter] = useState('all')
  const [status, setStatus] = useState<'any' | 'attained' | 'not-yet'>('any')
  const [skillFilter, setSkillFilter] = useState('any')

  const mappedClos = clos.filter((c) => skills.some((k) => k.cloId === c.id))
  const attainedOn = (st: StudentRecord, cloId: string) => cloAttained(st.skillScores, skillsOf(skills, cloId), settings)

  const reveal = async (tokens: string[]) => {
    setRevealError(null)
    try {
      const res = await api.revealNames(course.id, tokens)
      setNames((n) => ({ ...n, ...res.names }))
      setLogged(res.revealsLogged)
    } catch (e) {
      setRevealError(e instanceof Error ? e.message : 'Could not reveal names')
    }
  }
  const hide = (token?: string) =>
    setNames((n) => {
      if (!token) return {}
      const next = { ...n }
      delete next[token]
      return next
    })
  const allRevealed = classStudents.every((st) => revealed[st.token])
  const anyRevealed = classStudents.some((st) => revealed[st.token])
  const filtersOn = query !== '' || cloFilter !== 'all' || status !== 'any' || skillFilter !== 'any'

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return classStudents.filter((st) => {
      if (q && !st.token.toLowerCase().includes(q) && !names[st.token]?.toLowerCase().includes(q)) return false
      if (status !== 'any') {
        const ids = cloFilter === 'all' ? mappedClos.map((c) => c.id) : [cloFilter]
        const attained = ids.every((id) => attainedOn(st, id))
        if (status === 'attained' ? !attained : attained) return false
      }
      if (skillFilter !== 'any') {
        const pool = skillFilter === 'struggling-any' ? skills.filter((k) => cloFilter === 'all' || k.cloId === cloFilter) : skills.filter((k) => k.id === skillFilter)
        if (!pool.some((k) => levelOf(st.skillScores[k.id], settings) === 'Struggling')) return false
      }
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, cloFilter, status, skillFilter, names, settings, classStudents, skills])

  const clearFilters = () => {
    setQuery('')
    setCloFilter('all')
    setStatus('any')
    setSkillFilter('any')
  }
  const field = 'h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-brand-300 focus:outline-none'

  return (
    <>
      <PageHeader
        eyebrow={`${course.code} · ${course.section}`}
        title="Student Progress"
        subtitle="Each student’s mastery of every CLO and Skill. Students appear as anonymous tokens by default."
        actions={
          allRevealed ? (
            <Button variant="secondary" onClick={() => hide()}>
              <EyeOff /> Hide all names
            </Button>
          ) : (
            <>
              {anyRevealed && (
                <Button variant="ghost" onClick={() => hide()}>
                  <EyeOff /> Hide all
                </Button>
              )}
              <Button variant="secondary" onClick={() => setConfirmAll(true)}>
                <Eye /> Reveal all names
              </Button>
            </>
          )
        }
      />

      <div className="mt-6 flex flex-wrap items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-card">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-600" />
        <p className="min-w-0 flex-1">
          Names are hidden by default. <span className="font-medium text-slate-800">Only the instructor of record</span> can reveal a name, and <span className="font-medium text-slate-800">every reveal is logged</span> with your name, the student token, and the time.
        </p>
        {logged > 0 && (
          <Badge tone="slate">
            {logged} reveal{logged > 1 ? 's' : ''} logged
          </Badge>
        )}
      </div>
      {revealError && (
        <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">
          {revealError}
        </p>
      )}

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-6 py-4">
          <label className="relative w-full sm:w-60">
            <span className="sr-only">Search students</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={anyRevealed ? 'Search token or name' : 'Search token'} className={cn(field, 'w-full pl-9 placeholder:text-slate-400')} />
          </label>
          <label className="sr-only" htmlFor="sp-clo">CLO</label>
          <select id="sp-clo" value={cloFilter} onChange={(e) => {
              setCloFilter(e.target.value)
              if (skillFilter !== 'any' && skillFilter !== 'struggling-any') setSkillFilter('any')
            }} className={field}>
            <option value="all">All CLOs</option>
            {mappedClos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="sp-status">CLO status</label>
          <select id="sp-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className={field}>
            <option value="any">Any status</option>
            <option value="attained">{cloFilter === 'all' ? 'Attained all CLOs' : 'Attained'}</option>
            <option value="not-yet">{cloFilter === 'all' ? 'Not yet on a CLO' : 'Not yet'}</option>
          </select>
          <label className="sr-only" htmlFor="sp-skill">Skill</label>
          <select id="sp-skill" value={skillFilter} onChange={(e) => setSkillFilter(e.target.value)} className={cn(field, 'max-w-full sm:max-w-64')}>
            <option value="any">Any Skill level</option>
            <option value="struggling-any">Struggling on any Skill</option>
            {skills
              .filter((k) => cloFilter === 'all' || k.cloId === cloFilter)
              .map((k) => (
                <option key={k.id} value={k.id}>
                  Struggling: {k.name}
                </option>
              ))}
          </select>
          {filtersOn && (
            <Button size="sm" variant="ghost" onClick={clearFilters}>
              <X /> Clear
            </Button>
          )}
          <p className="ml-auto text-sm text-slate-500 tabular-nums">
            Showing <span className="font-medium text-slate-800">{shown.length}</span> of {classStudents.length}
          </p>
        </div>
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                <th className="px-6 py-3">Student</th>
                {clos.map((c) => (
                  <th key={c.id} className="px-3 py-3 text-center" title={c.text}>
                    {c.code}
                  </th>
                ))}
                <th className="px-3 py-3 text-center">Skills mastered</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.length === 0 && (
                <tr>
                  <td colSpan={clos.length + 3} className="px-6 py-10 text-center text-slate-500">
                    No students match these filters.{' '}
                    <button type="button" onClick={clearFilters} className="cursor-pointer font-medium text-brand-600 hover:underline">
                      Clear filters
                    </button>
                  </td>
                </tr>
              )}
              {shown.map((st) => {
                const isOpen = open === st.token
                const mastered = skills.filter((k) => st.skillScores[k.id] >= settings.mastered).length
                return (
                  <Fragment key={st.token}>
                    <tr className={cn('hover:bg-slate-50/60', isOpen && 'bg-slate-50/60')}>
                      <td className="px-6 py-3">
                        <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : st.token)} className="flex cursor-pointer items-center gap-2 text-left">
                          <ChevronRight className={cn('size-4 text-slate-400 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                          <span className="font-mono font-medium text-slate-800">{st.token}</span>
                          {revealed[st.token] && <span className="text-slate-500">· {revealed[st.token]}</span>}
                        </button>
                      </td>
                      {clos.map((c) => {
                        const hasSkills = skills.some((k) => k.cloId === c.id)
                        const ok = attainedOn(st, c.id)
                        return (
                          <td key={c.id} className="px-3 py-3 text-center">
                            {!hasSkills ? <span className="text-xs text-slate-400">n/a</span> : ok ? <Badge tone="success">Attained</Badge> : <Badge tone="slate">Not yet</Badge>}
                          </td>
                        )
                      })}
                      <td className="px-3 py-3 text-center text-slate-700 tabular-nums">
                        {mastered}/{skills.length}
                      </td>
                      <td className="px-6 py-3 text-right">
                        {revealed[st.token] ? (
                          <Button size="sm" variant="ghost" onClick={() => hide(st.token)} aria-label={`Hide name for ${st.token}`}>
                            <EyeOff /> Hide name
                          </Button>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => setConfirming(st)} aria-label={`Reveal name for ${st.token}`}>
                            <Eye /> Reveal name
                          </Button>
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/60">
                        <td colSpan={clos.length + 3} className="px-6 pt-1 pb-4">
                          <div className="grid gap-3 md:grid-cols-3">
                            {clos.map((c) => {
                              const ks = skills.filter((k) => k.cloId === c.id)
                              if (!ks.length) return null
                              return (
                                <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-3">
                                  <p className="text-xs font-semibold text-slate-700">{c.code}</p>
                                  <ul className="mt-2 space-y-1.5">
                                    {ks.map((k) => {
                                      const v = st.skillScores[k.id]
                                      const l = levelOf(v, settings)
                                      return (
                                        <li key={k.id} className="flex items-center gap-2 text-xs">
                                          <span className="min-w-0 flex-1 truncate text-slate-600" title={k.name}>
                                            {k.name}
                                          </span>
                                          <span className={cn('rounded px-1.5 py-0.5 font-semibold tabular-nums', levelClass[l])} title={l}>
                                            {v}%<span className="sr-only"> ({l})</span>
                                          </span>
                                        </li>
                                      )
                                    })}
                                  </ul>
                                </div>
                              )
                            })}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!confirming} onClose={() => setConfirming(null)} title="Reveal this student’s name?">
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          You are the instructor of record for this section. Revealing <span className="font-mono font-medium text-slate-800">{confirming?.token}</span> will be recorded in the access log with your name and the time. The AI never sees student names.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirming(null)}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              if (confirming) await reveal([confirming.token])
              setConfirming(null)
            }}
          >
            <Eye /> Reveal and log
          </Button>
        </div>
      </Modal>

      <Modal open={confirmAll} onClose={() => setConfirmAll(false)} title="Reveal all student names?">
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          This shows the names of all <span className="font-medium text-slate-800">{classStudents.length} students</span> in {course.code} {course.section}. Only the instructor of record can do this, and each name revealed is recorded in the access log with your name and the time. The AI never sees student names.
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmAll(false)}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              await reveal(classStudents.filter((st) => !revealed[st.token]).map((st) => st.token))
              setConfirmAll(false)
            }}
          >
            <Eye /> Reveal all and log
          </Button>
        </div>
      </Modal>
    </>
  )
}
