import { ArrowLeft, Bot, Check, ChevronLeft, ChevronRight, EyeOff, Flag, PauseCircle, PenLine, RotateCcw, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { InstructorProps } from '../App'
import { HandwrittenWork } from '../components/HandwrittenWork'
import { InstructorShell } from '../components/InstructorShell'
import { Badge, Button, Card, Tex } from '../components/ui'
import { cloById, errorTypeOptions, reviewQueue, skillById, skills, type ReviewItem } from '../data'
import { cn } from '../lib/cn'

const severities: ReviewItem['severity'][] = ['Conceptual', 'Procedural', 'Careless slip']

export function ReviewQueue({ onNavigate, courses, courseIndex, onCourseChange, queueCount, onReviewed }: InstructorProps & { onReviewed: () => void }) {
  const [index, setIndex] = useState(0)
  const [toast, setToast] = useState<{ kind: 'approved' | 'override'; id: string } | null>(null)
  const item = reviewQueue[index]

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const resolve = (kind: 'approved' | 'override') => {
    setToast({ kind, id: item.id })
    onReviewed()
    setIndex((i) => (i + 1) % reviewQueue.length)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <InstructorShell active="review" onNavigate={onNavigate} courses={courses} courseIndex={courseIndex} onCourseChange={onCourseChange} queueCount={queueCount}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <button type="button" onClick={() => onNavigate('instructor-dashboard')} className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
            <ArrowLeft className="size-4" /> Dashboard
          </button>
          <h1 className="mt-2 text-[28px] font-semibold tracking-tight text-slate-900">Review Queue</h1>
          <p className="mt-1 text-slate-500">The AI was unsure about these diagnoses, so it held them for you to check and correct.</p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-card">
          <button type="button" aria-label="Previous" onClick={() => setIndex((i) => (i - 1 + reviewQueue.length) % reviewQueue.length)} className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
            <ChevronLeft className="size-4" />
          </button>
          <span className="px-2 text-sm text-slate-600 tabular-nums">
            <b className="font-semibold text-slate-900">{index + 1}</b> of {queueCount}
          </span>
          <button type="button" aria-label="Next" onClick={() => setIndex((i) => (i + 1) % reviewQueue.length)} className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <PauseCircle className="mt-0.5 size-4 shrink-0" />
        <p>
          <span className="font-medium">Held items don’t count toward mastery until you review them.</span> The student sees “waiting for instructor review” until you approve or correct the diagnosis.
        </p>
      </div>

      <div key={item.id} className="mt-6 grid animate-fade-up gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden lg:sticky lg:top-36 lg:self-start">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-500">
                <EyeOff className="size-4" />
              </span>
              <div>
                <p className="font-mono text-sm font-semibold text-slate-900">{item.id}</p>
                <p className="text-xs text-slate-500">
                  {item.assignment} · {item.submitted}
                </p>
              </div>
            </div>
            {item.tag && (
              <Badge tone="warning" icon={<Flag />}>
                {item.tag}
              </Badge>
            )}
          </div>
          <div className="p-4">
            <HandwrittenWork prompt={item.handwriting[0]} label="#" author="" lines={item.handwriting} highlight={item.flaggedStep} />
          </div>
          <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-xs text-slate-500">
            <ShieldCheck className="size-3.5 text-slate-400" /> Anonymous token only. Name, email and ID were removed before the AI saw this work.
          </div>
        </Card>

        <div className="space-y-6">
          <ProposedDiagnosis item={item} />
          <ReviewForm item={item} onResolve={resolve} />
        </div>
      </div>

      {toast && (
        <div role="status" className="fixed top-24 right-6 z-50 flex animate-fade-up items-center gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-float">
          <span className={cn('grid size-6 place-items-center rounded-full', toast.kind === 'approved' ? 'bg-emerald-500' : 'bg-amber-500')}>
            {toast.kind === 'approved' ? <Check className="size-3.5" /> : <PenLine className="size-3.5" />}
          </span>
          {toast.id} {toast.kind === 'approved' ? 'approved, released to student, now counts toward mastery' : 'corrected, released to student, label saved'}
        </div>
      )}
    </InstructorShell>
  )
}

function ProposedDiagnosis({ item }: { item: ReviewItem }) {
  const sk = skillById[item.skill]
  const clo = cloById[sk.cloId]
  return (
    <Card>
      <div className="flex items-center gap-2.5 px-6 pt-5">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Bot className="size-[18px]" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">AI proposed diagnosis</h2>
          <p className="text-xs text-slate-500">Held because confidence is below the review threshold (80%)</p>
        </div>
      </div>

      <div className="mx-6 mt-5 grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-3">
        <div className="bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Flagged step</p>
          <p className="mt-1 text-lg font-semibold text-amber-700">Step {item.flaggedStep + 1}</p>
        </div>
        <div className="bg-white p-4 sm:col-span-2">
          <p className="text-xs font-medium text-slate-500">Confidence</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-lg font-semibold text-slate-900 tabular-nums">{item.confidence}%</span>
            <span className="text-xs font-medium text-amber-700">Low</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-amber-400" style={{ width: `${item.confidence}%` }} />
          </div>
        </div>
      </div>

      <div className="space-y-4 px-6 py-5">
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
            <p className="text-xs font-medium text-amber-700">Student wrote</p>
            <Tex className="mt-1 block text-lg text-slate-900">{item.latex[item.flaggedStep]}</Tex>
          </div>
          <div className="rounded-xl bg-emerald-50/60 px-4 py-3 ring-1 ring-emerald-200">
            <p className="text-xs font-medium text-emerald-700">Expected (SymPy check)</p>
            <Tex className="mt-1 block text-lg text-slate-900">{item.expected}</Tex>
          </div>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-[120px_1fr]">
          <dt className="text-slate-500">Misconception</dt>
          <dd className="font-medium text-slate-900">{item.errorType}</dd>
          <dt className="text-slate-500">Skill</dt>
          <dd>
            <Badge tone="violet">{sk.name}</Badge>
          </dd>
          <dt className="text-slate-500">CLO</dt>
          <dd className="text-slate-700">
            <span className="font-medium">{clo.code}</span> · {clo.text}
          </dd>
          <dt className="text-slate-500">Rationale</dt>
          <dd className="leading-relaxed text-slate-600">{item.rationale}</dd>
        </dl>
      </div>
    </Card>
  )
}

function ReviewForm({ item, onResolve }: { item: ReviewItem; onResolve: (k: 'approved' | 'override') => void }) {
  const initial = { step: item.flaggedStep, errorType: item.errorType, skill: item.skill, severity: item.severity, hint: item.hint, note: '' }
  const [form, setForm] = useState(initial)
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const changed = (['step', 'errorType', 'skill', 'severity', 'hint'] as const).filter((k) => form[k] !== initial[k])
  const field = 'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none'

  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-slate-600">
            <PenLine className="size-[18px]" />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">Your corrections</h2>
            <p className="text-xs text-slate-500">Corrected diagnoses become verified labels</p>
          </div>
        </div>
        {changed.length > 0 && (
          <button type="button" onClick={() => setForm(initial)} className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800">
            <RotateCcw className="size-3.5" /> Reset
          </button>
        )}
      </div>

      <div className="space-y-5 p-6">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Flagged step</legend>
          <div className="flex flex-wrap gap-2">
            {item.latex.map((l, i) => (
              <button
                key={i}
                type="button"
                aria-pressed={form.step === i}
                onClick={() => set('step', i)}
                className={cn('cursor-pointer rounded-xl border px-3 py-2 text-left text-sm transition-colors', form.step === i ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300')}
              >
                <span className="block text-[11px] font-medium text-slate-500">Step {i + 1}</span>
                <Tex className="text-slate-900">{l}</Tex>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Misconception</span>
            <select value={form.errorType} onChange={(e) => set('errorType', e.target.value)} className={field}>
              {errorTypeOptions.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">Skill (from approved Course Map)</span>
            <select value={form.skill} onChange={(e) => set('skill', e.target.value)} className={field}>
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {cloById[s.cloId].code} · {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Severity</legend>
          <div className="grid grid-cols-3 gap-2">
            {severities.map((s) => (
              <label key={s} className={cn('flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium', form.severity === s ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 text-slate-600 hover:border-slate-300')}>
                <input type="radio" name="severity" className="sr-only" checked={form.severity === s} onChange={() => set('severity', s)} />
                {s}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-2 flex items-center justify-between text-sm font-medium text-slate-700">
            Socratic hint shown to student
            <span className="text-xs font-normal text-slate-400">{form.hint.length}/280</span>
          </span>
          <textarea value={form.hint} maxLength={280} onChange={(e) => set('hint', e.target.value)} rows={3} className={cn(field, 'h-auto py-2.5 leading-relaxed')} />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-700">
            Private note <span className="font-normal text-slate-400">(optional, not shown to student)</span>
          </span>
          <input value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="e.g. Discuss in office hours" className={field} />
        </label>

        {changed.length > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">
            You changed {changed.length} field{changed.length > 1 ? 's' : ''}. Use <b>Save corrections</b> to release it.
          </p>
        )}
      </div>

      <div className="grid gap-3 border-t border-slate-100 p-6 sm:grid-cols-2">
        <Button size="xl" variant="success" onClick={() => onResolve('approved')} disabled={changed.length > 0}>
          <Check /> Approve diagnosis
        </Button>
        <Button size="xl" variant={changed.length > 0 ? 'warning' : 'warning-outline'} onClick={() => onResolve('override')} disabled={changed.length === 0}>
          <PenLine /> Save corrections
        </Button>
      </div>
    </Card>
  )
}
