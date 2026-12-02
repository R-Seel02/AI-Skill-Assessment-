import { AlertOctagon, ArrowRight, Check, CheckCircle2, Hourglass, Loader2, Pencil, ScanText, ShieldCheck, Sparkles, Upload, ZoomIn } from 'lucide-react'
import { useEffect, useState } from 'react'
import { HandwrittenWork } from '../components/HandwrittenWork'
import { Crumb, StudentShell } from '../components/StudentShell'
import { Badge, Button, Card, ProgressBar, Tex } from '../components/ui'
import { mayaProblem, mismatchProblem, reviewQueue, student, type Scenario, type Screen } from '../data'
import { cn } from '../lib/cn'

const stages = [
  { title: 'Uploading & removing your identity', icon: Upload, detail: 'Name, email and ID replaced with an anonymous token', done: 'Uploaded securely · anonymized' },
  { title: 'Reading your math', icon: ScanText, detail: 'Reading handwriting line by line and matching it to this course', done: 'Lines read · matches this course' },
  { title: 'Checking each step', icon: ShieldCheck, detail: 'Checking each step follows from the last', done: 'Every step checked' },
  { title: 'Writing your feedback', icon: Sparkles, detail: 'Finding the misconception, the Skill, and a hint', done: 'Feedback ready' },
]
const speed = [9, 4.5, 5, 4]

const pendingItem = reviewQueue[0]

export function Analyzing({ onNavigate, scenario }: { onNavigate: (s: Screen) => void; scenario: Scenario }) {
  const [{ stage, progress }, setRun] = useState({ stage: 0, progress: 0 })
  const [confirmed, setConfirmed] = useState(false)
  const [editing, setEditing] = useState(false)
  const baseLatex = scenario === 'pending' ? pendingItem.latex : mayaProblem.latex
  const [ocr, setOcr] = useState(baseLatex)

  const mismatch = scenario === 'mismatch' && stage >= 2
  const awaitingConfirm = stage === 2 && !confirmed && !mismatch
  const complete = stage >= stages.length
  const halted = mismatch

  useEffect(() => {
    if (complete || awaitingConfirm || halted) return
    const t = setInterval(() => {
      setRun((r) => {
        const next = r.progress + speed[r.stage]
        return next >= 100 ? { stage: r.stage + 1, progress: 0 } : { stage: r.stage, progress: next }
      })
    }, 100)
    return () => clearInterval(t)
  }, [stage, complete, awaitingConfirm, halted])

  const overall = complete ? 100 : Math.round(((stage + (awaitingConfirm || halted ? 0 : progress / 100)) / stages.length) * 100)
  const showOcr = stage >= 2 && !mismatch
  const handwriting = scenario === 'mismatch' ? mismatchProblem.handwriting : scenario === 'pending' ? pendingItem.handwriting : mayaProblem.handwriting
  const prompt = scenario === 'mismatch' ? mismatchProblem.prompt : scenario === 'pending' ? pendingItem.handwriting[0] : '3(x − 4) + 2 = 2x + 5'
  const fileName = scenario === 'mismatch' ? 'IMG_1988_calc_hw.jpg' : scenario === 'pending' ? 'IMG_2056_quiz_prep.jpg' : 'IMG_2041_problem4.jpg'

  const status = complete ? (scenario === 'pending' ? 'Waiting for instructor review' : 'Feedback ready') : halted ? 'Stopped' : awaitingConfirm ? 'Waiting for you' : 'Processing'

  return (
    <StudentShell active="assignments" onNavigate={onNavigate} breadcrumb={<Crumb items={['Assignments', scenario === 'pending' ? 'Quiz 2 Prep' : 'Problem Set 4', 'Checking']} />}>
      <div>
        <Badge
          tone={halted ? 'danger' : complete ? (scenario === 'pending' ? 'violet' : 'success') : 'brand'}
          icon={halted ? <AlertOctagon /> : complete ? scenario === 'pending' ? <Hourglass /> : <CheckCircle2 /> : <Loader2 className="animate-spin" />}
        >
          {status}
        </Badge>
        <h1 className="mt-3 text-[28px] font-semibold tracking-tight text-slate-900">{halted ? 'This doesn’t look like work for this course' : complete ? (scenario === 'pending' ? 'Your instructor is checking this one' : 'Your feedback is ready') : 'Checking your work'}</h1>
        {!halted && <p className="mt-1 text-slate-500">You can leave this page. We’ll notify you when it’s done.</p>}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="overflow-hidden lg:sticky lg:top-24 lg:self-start">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium text-slate-800">{fileName}</span>
              <span className="text-slate-400">· 2.4 MB</span>
            </div>
            <button type="button" aria-label="Zoom" className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
              <ZoomIn className="size-4" />
            </button>
          </div>
          <div className="p-4">
            <HandwrittenWork prompt={prompt} lines={handwriting} scanning={stage === 1} label={scenario === 'mismatch' ? '7)' : '4)'} />
          </div>
        </Card>

        <div className="space-y-6">
          {halted && (
            <Card className="animate-fade-up overflow-hidden border-rose-200">
              <div className="flex items-start gap-3 bg-rose-50 px-6 py-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-100 text-rose-700">
                  <AlertOctagon className="size-5" />
                </span>
                <div>
                  <h2 className="font-semibold text-slate-900">Processing stopped</h2>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    We read integrals and derivatives in this photo, but this assignment is for <span className="font-medium">{student.course}</span> (linear equations). Nothing was checked or saved to your progress.
                  </p>
                </div>
              </div>
              <div className="space-y-3 px-6 py-5 text-sm text-slate-600">
                <p className="font-medium text-slate-800">Please upload the correct image:</p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>Make sure the photo is of Problem Set 4, Problem 4.</li>
                  <li>If you meant to submit work for another class, upload it there instead.</li>
                </ul>
              </div>
              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
                <Button variant="ghost" onClick={() => onNavigate('student-dashboard')}>
                  Back to dashboard
                </Button>
                <Button onClick={() => onNavigate('upload')}>
                  <Upload /> Upload correct image
                </Button>
              </div>
            </Card>
          )}

          <Card className="p-6">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-800">Overall progress</span>
              <span className="font-semibold text-slate-900 tabular-nums" aria-live="polite">
                {overall}%
              </span>
            </div>
            <ProgressBar value={overall} tone={complete ? 'success' : halted ? 'warning' : 'brand'} className="mt-2 h-2" />
            <ol className="mt-6">
              {stages.map((s, i) => {
                const state = i < stage ? 'done' : i === stage ? (halted ? 'halted' : awaitingConfirm ? 'waiting' : 'active') : 'pending'
                const Icon = s.icon
                const isHaltStage = halted && i === 1
                return (
                  <li key={s.title} className="relative flex gap-4 pb-6 last:pb-0">
                    {i < stages.length - 1 && <span className={cn('absolute top-10 bottom-1 left-[19px] w-0.5 rounded-full', i < stage && !isHaltStage ? 'bg-emerald-400' : 'bg-slate-200')} aria-hidden />}
                    <span
                      className={cn(
                        'relative grid size-10 shrink-0 place-items-center rounded-full ring-4 ring-white',
                        state === 'done' && !isHaltStage && 'bg-emerald-500 text-white',
                        isHaltStage && 'bg-rose-500 text-white',
                        state === 'active' && 'bg-brand-600 text-white',
                        state === 'waiting' && 'bg-amber-100 text-amber-700',
                        (state === 'pending' || state === 'halted') && 'border-2 border-slate-200 bg-white text-slate-400',
                      )}
                    >
                      {isHaltStage ? <AlertOctagon className="size-5" /> : state === 'done' ? <Check className="size-5" strokeWidth={2.5} /> : state === 'active' ? <Loader2 className="size-5 animate-spin" /> : <Icon className="size-[18px]" />}
                    </span>
                    <div className="min-w-0 flex-1 pt-1">
                      <p className={cn('font-medium', state === 'pending' || state === 'halted' ? 'text-slate-400' : 'text-slate-900')}>
                        <span className="mr-1.5 text-slate-400 tabular-nums">{i + 1}.</span>
                        {s.title}
                      </p>
                      <p className="mt-0.5 text-sm text-slate-500">{isHaltStage ? 'Doesn’t match this course’s Course Map' : state === 'done' ? (scenario === 'pending' && i === 3 ? 'Low confidence · held for instructor review' : s.done) : state === 'waiting' ? 'Confirm the text we read to continue' : state === 'halted' ? 'Not started' : s.detail}</p>
                      {state === 'active' && <ProgressBar value={progress} className="mt-3" />}
                    </div>
                  </li>
                )
              })}
            </ol>
          </Card>

          {showOcr && (
            <Card className={cn('animate-fade-up overflow-hidden', awaitingConfirm && 'ring-2 ring-amber-300')}>
              <div className={cn('flex items-start gap-3 px-6 py-4', awaitingConfirm ? 'bg-amber-50' : 'bg-emerald-50/60')}>
                <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', awaitingConfirm ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700')}>{awaitingConfirm ? <ScanText className="size-[18px]" /> : <CheckCircle2 className="size-[18px]" />}</span>
                <div>
                  <h2 className="font-semibold text-slate-900">{awaitingConfirm ? 'Does this match your work?' : 'Transcription confirmed'}</h2>
                  <p className="text-sm text-slate-600">{awaitingConfirm ? 'Check each line. A misread symbol can change the feedback.' : 'Thanks! We’re using this text to check your steps.'}</p>
                </div>
              </div>
              <ol className="divide-y divide-slate-100">
                {ocr.map((line, i) => {
                  const conf = scenario === 'pending' ? [97, 68, 94][i] ?? 95 : mayaProblem.ocrConfidence[i]
                  const unsure = conf < 95
                  return (
                    <li key={i} className={cn('flex items-center gap-4 px-6 py-3', unsure && awaitingConfirm && 'bg-amber-50/40')}>
                      <span className="w-12 shrink-0 text-xs font-medium text-slate-400">Line {i + 1}</span>
                      {editing ? (
                        <input aria-label={`Line ${i + 1} LaTeX`} value={line} onChange={(e) => setOcr((o) => o.map((v, j) => (j === i ? e.target.value : v)))} className="h-9 flex-1 rounded-lg border border-slate-200 px-3 font-mono text-sm focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none" />
                      ) : (
                        <Tex className="flex-1 text-[17px] text-slate-900">{line}</Tex>
                      )}
                      <span className={cn('shrink-0 text-xs tabular-nums', unsure ? 'font-medium text-amber-700' : 'text-slate-400')}>{conf}%</span>
                    </li>
                  )
                })}
              </ol>
              {awaitingConfirm && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
                  <Button variant="secondary" onClick={() => setEditing((e) => !e)}>
                    <Pencil /> {editing ? 'Done editing' : 'Edit text'}
                  </Button>
                  <Button
                    variant="success"
                    onClick={() => {
                      setEditing(false)
                      setConfirmed(true)
                    }}
                  >
                    <Check /> Yes, this matches
                  </Button>
                </div>
              )}
            </Card>
          )}

          {complete && scenario !== 'pending' && (
            <Card className="flex animate-fade-up flex-col items-start gap-4 border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 sm:flex-row sm:items-center">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500 text-white">
                <CheckCircle2 className="size-6" />
              </span>
              <div className="flex-1">
                <p className="font-semibold text-slate-900">4 of 5 steps correct</p>
                <p className="text-sm text-slate-600">We found where your reasoning first went off track, and which lecture can help.</p>
              </div>
              <Button size="lg" onClick={() => onNavigate('report')}>
                See feedback <ArrowRight />
              </Button>
            </Card>
          )}

          {complete && scenario === 'pending' && (
            <Card className="animate-fade-up overflow-hidden border-violet-200">
              <div className="flex items-start gap-4 bg-gradient-to-br from-violet-50 to-white p-6">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
                  <Hourglass className="size-6" />
                </span>
                <div className="flex-1">
                  <p className="font-semibold text-slate-900">Waiting for instructor review</p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Part of your photo was hard to read, so the AI wasn’t confident about its feedback. {student.instructor} will check it before you see it. This submission won’t count toward your progress until it’s reviewed.
                  </p>
                  <p className="mt-3 text-xs text-slate-500">Usually reviewed within one business day. We’ll notify you.</p>
                </div>
              </div>
              <div className="flex justify-end border-t border-slate-100 bg-slate-50/60 px-6 py-4">
                <Button variant="secondary" onClick={() => onNavigate('student-dashboard')}>
                  Back to dashboard
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </StudentShell>
  )
}
