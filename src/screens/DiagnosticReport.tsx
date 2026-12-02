import { AlertTriangle, ArrowRight, BookOpen, Check, ChevronDown, ExternalLink, Lightbulb, PlayCircle, RotateCcw, Target, ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import { HandwrittenWork, type LineMark } from '../components/HandwrittenWork'
import { Crumb, StudentShell } from '../components/StudentShell'
import { Badge, Button, Card, Tex } from '../components/ui'
import { cloById, lectureById, mayaProblem, skillById, type Screen } from '../data'
import { cn } from '../lib/cn'

const steps = [
  { tex: '3(x-4)+2=2x+5', label: 'Original equation', note: 'Copied correctly from the problem.' },
  { tex: '3x-4+2=2x+5', label: 'Distribute 3 across (x − 4)', note: '' },
  { tex: '3x-2=2x+5', label: 'Combine constants on the left', note: 'Correct: −4 + 2 = −2 follows from Step 2.' },
  { tex: '3x-2x=5+2', label: 'Collect x-terms and constants', note: 'Correct: subtracting 2x and adding 2 to both sides.' },
  { tex: 'x=7', label: 'Final answer', note: 'Arithmetic is right, but the result carries the Step 2 error.' },
]

const hints = [
  'When you multiply 3 by (x − 4), every term inside the parentheses gets multiplied. What is 3 · x? And what is 3 · (−4)?',
  'Try checking with a number: if x = 5, what does 3(x − 4) equal? Does 3x − 4 give the same value?',
  'Rewrite the step as 3 · x + 3 · (−4), then simplify both products before moving on.',
]

const materials = [
  { id: 'L2', where: 'Slides 14–19 · “Distributing over subtraction”', icon: BookOpen },
  { id: 'H2', where: 'Examples 1–3', icon: BookOpen },
  { id: 'L3', where: 'Recording 12:40–18:05', icon: PlayCircle },
]

export function DiagnosticReport({ onNavigate }: { onNavigate: (s: Screen) => void }) {
  const [annotate, setAnnotate] = useState(true)
  const [hintLevel, setHintLevel] = useState(0)
  const [explain, setExplain] = useState(false)
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null)
  const errorIndex = mayaProblem.errorIndex
  const marks: LineMark[] = steps.map((_, i) => (i === errorIndex ? 'error' : i === steps.length - 1 ? 'carry' : 'check'))
  const skill = skillById[mayaProblem.skill]
  const clo = cloById[skill.cloId]

  return (
    <StudentShell active="assignments" onNavigate={onNavigate} breadcrumb={<Crumb items={['Assignments', 'Problem Set 4', 'Problem 4', 'Feedback']} />}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-sm text-slate-500">Submitted Nov 4, 3:42 PM · Checked automatically</span>
          <h1 className="mt-2 text-[28px] font-semibold tracking-tight text-slate-900">Your feedback</h1>
          <p className="mt-1 text-slate-500">
            Problem 4 · Solve <Tex>{mayaProblem.prompt}</Tex>
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => onNavigate('student-dashboard')}>
            Back to dashboard
          </Button>
          <Button onClick={() => onNavigate('upload')}>
            <RotateCcw /> Submit a revision
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Summary tone="success" value="4 of 5" label="steps use correct reasoning" />
        <Summary tone="warning" value="Step 2" label="where your work first went off track" />
        <div className="rounded-2xl border border-violet-200 bg-violet-50/60 px-5 py-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-violet-800">
            <Target className="size-4" /> {clo.code}
          </p>
          <p className="mt-0.5 text-sm text-slate-600">{skill.name}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Card className="overflow-hidden lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <span className="text-sm font-medium text-slate-800">Your original work</span>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
              <span>Annotations</span>
              <button type="button" role="switch" aria-checked={annotate} onClick={() => setAnnotate((a) => !a)} className={cn('relative h-5 w-9 cursor-pointer rounded-full transition-colors', annotate ? 'bg-brand-600' : 'bg-slate-300')}>
                <span className={cn('absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform', annotate && 'translate-x-4')} />
              </button>
            </label>
          </div>
          <div className="p-4">
            <HandwrittenWork prompt="3(x − 4) + 2 = 2x + 5" lines={mayaProblem.handwriting} highlight={annotate ? errorIndex : undefined} marks={annotate ? marks : undefined} />
          </div>
        </Card>

        <div>
          <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-400 uppercase">Step-by-step</h2>
          <ol className="space-y-3">
            {steps.map((s, i) => {
              if (i === errorIndex) {
                return (
                  <li key={i} className="overflow-hidden rounded-2xl border-2 border-amber-300 bg-white shadow-raised">
                    <div className="flex items-start gap-4 bg-amber-50 px-5 py-4">
                      <StepIcon kind="error" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-amber-900">
                            Step {i + 1} · {s.label}
                          </p>
                          <Badge tone="warning">Flagged step</Badge>
                        </div>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <div className="rounded-xl bg-white px-4 py-3 ring-1 ring-amber-200">
                            <p className="text-xs font-medium text-amber-700">You wrote</p>
                            <Tex className="mt-1 block text-lg text-slate-900">{'3x\\,\\colorbox{#fde68a}{$-\\,4$}+2=2x+5'}</Tex>
                          </div>
                          <div className="rounded-xl bg-white px-4 py-3 ring-1 ring-slate-200">
                            <p className="text-xs font-medium text-slate-500">Check this term</p>
                            <Tex className="mt-1 block text-lg text-slate-900">{'3 \\cdot (-4) = \\;?'}</Tex>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-amber-200 p-5">
                      <div className="rounded-xl border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white">
                              <Lightbulb className="size-4" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-slate-900">Socratic hint</p>
                              <p className="text-xs text-slate-500">
                                Hint {hintLevel + 1} of {hints.length}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <Badge tone="violet">Skill · {skill.name}</Badge>
                            <Badge tone="brand">{clo.code}</Badge>
                          </div>
                        </div>

                        <div className="mt-4 space-y-2">
                          {hints.slice(0, hintLevel + 1).map((h, hi) => (
                            <p key={hi} className={cn('animate-fade-up text-[15px] leading-relaxed', hi === hintLevel ? 'text-slate-800' : 'text-slate-500')}>
                              {h}
                            </p>
                          ))}
                        </div>

                        <button type="button" onClick={() => setExplain((e) => !e)} aria-expanded={explain} className="mt-4 flex cursor-pointer items-center gap-1.5 text-sm font-medium text-brand-700 hover:text-brand-800">
                          <ChevronDown className={cn('size-4 transition-transform', explain && 'rotate-180')} /> What’s the misconception?
                        </button>
                        {explain && (
                          <div className="mt-3 animate-fade-up rounded-lg bg-white p-4 text-sm leading-relaxed text-slate-600 ring-1 ring-slate-200">
                            <p>
                              <span className="font-medium text-slate-800">Partial distribution.</span> The 3 was multiplied by <Tex>x</Tex> but not by <Tex>-4</Tex>. Multiplication distributes over <em>every</em> term inside the parentheses, including subtracted ones:
                            </p>
                            <div className="mt-3 text-center text-slate-900">
                              <Tex display>{'a(b - c) = ab - ac'}</Tex>
                            </div>
                          </div>
                        )}

                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-brand-100 pt-4">
                          <div className="flex items-center gap-1 text-sm text-slate-500">
                            <span className="mr-1">Was this helpful?</span>
                            {(['up', 'down'] as const).map((v) => {
                              const Icon = v === 'up' ? ThumbsUp : ThumbsDown
                              return (
                                <button
                                  key={v}
                                  type="button"
                                  aria-label={v === 'up' ? 'Helpful' : 'Not helpful'}
                                  aria-pressed={feedback === v}
                                  onClick={() => setFeedback(v)}
                                  className={cn('grid size-8 cursor-pointer place-items-center rounded-lg', feedback === v ? 'bg-brand-600 text-white' : 'text-slate-400 hover:bg-white hover:text-slate-700')}
                                >
                                  <Icon className="size-4" />
                                </button>
                              )
                            })}
                          </div>
                          <Button variant="secondary" size="sm" disabled={hintLevel >= hints.length - 1} onClick={() => setHintLevel((h) => h + 1)}>
                            {hintLevel >= hints.length - 1 ? 'All hints shown' : 'I need another hint'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </li>
                )
              }
              const final = i === steps.length - 1
              return (
                <li key={i} className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-card">
                  <StepIcon kind={final ? 'carry' : 'check'} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-500">
                      Step {i + 1} · {s.label}
                    </p>
                    <Tex className="mt-1 block text-lg text-slate-900">{s.tex}</Tex>
                  </div>
                  <p className={cn('hidden max-w-[220px] text-right text-xs sm:block', final ? 'text-slate-500' : 'text-emerald-700')}>{s.note}</p>
                </li>
              )
            })}
          </ol>

          <Card className="mt-6">
            <div className="px-6 pt-5">
              <h2 className="text-[15px] font-semibold text-slate-900">Review these course materials</h2>
              <p className="mt-0.5 text-sm text-slate-500">
                From {lectureById['L2'].title.split(' · ')[0]}, where your instructor teaches “{skill.name}”.
              </p>
            </div>
            <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
              {materials.map((m) => {
                const Icon = m.icon
                return (
                  <li key={m.id}>
                    <a href="#" onClick={(e) => e.preventDefault()} className="flex items-center gap-4 px-6 py-3.5 hover:bg-slate-50">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                        <Icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800">{lectureById[m.id].title}</p>
                        <p className="text-xs text-slate-500">{m.where}</p>
                      </div>
                      <ExternalLink className="size-4 text-slate-400" />
                    </a>
                  </li>
                )
              })}
            </ul>
            <div className="flex flex-col gap-3 border-t border-slate-100 p-5 sm:flex-row sm:items-center">
              <p className="flex-1 text-sm text-slate-500">Then try a revision to show you’ve got it.</p>
              <Button variant="secondary" onClick={() => onNavigate('upload')}>
                Submit a revision <ArrowRight />
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </StudentShell>
  )
}

function StepIcon({ kind }: { kind: 'check' | 'error' | 'carry' }) {
  if (kind === 'error')
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-500 text-white">
        <AlertTriangle className="size-4" />
      </span>
    )
  if (kind === 'carry')
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-slate-300 bg-white text-slate-400">
        <ArrowRight className="size-4" />
      </span>
    )
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
      <Check className="size-4" strokeWidth={2.75} />
    </span>
  )
}

function Summary({ tone, value, label }: { tone: 'success' | 'warning'; value: React.ReactNode; label: React.ReactNode }) {
  const styles = { success: 'border-emerald-200 bg-emerald-50/70 text-emerald-800', warning: 'border-amber-200 bg-amber-50/70 text-amber-800' }
  return (
    <div className={cn('rounded-2xl border px-5 py-4', styles[tone])}>
      <p className="text-xl font-semibold tracking-tight">{value}</p>
      <p className="mt-0.5 text-sm text-slate-600">{label}</p>
    </div>
  )
}
