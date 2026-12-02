import { Camera, CheckCircle2, Eye, FileText, ImageIcon, Info, Keyboard, ShieldCheck, Sparkles, Trash2, UploadCloud, X } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { api, type DemoScenario, type Problem } from '../api'
import { HandwrittenWork } from '../components/HandwrittenWork'
import { Crumb, StudentShell } from '../components/StudentShell'
import { Async, Badge, Button, Card, ProgressBar, Tex } from '../components/ui'
import { cn } from '../lib/cn'
import { useApi } from '../lib/useApi'
import { navigate } from '../router'

type UploadFile = { id: string; name: string; size: string; kind: 'image' | 'pdf' | 'sample'; scenario?: DemoScenario; url?: string; file?: File; progress: number }

const MAX_BYTES = 20 * 1024 * 1024
const ACCEPTED = /^(image\/(jpeg|png|heic|heif)|application\/pdf)$/

const toolbar: { group: string; items: { label: string; insert: string; tex: string; caret?: number }[] }[] = [
  {
    group: 'Structure',
    items: [
      { label: 'Fraction', insert: '\\frac{}{}', tex: '\\tfrac{a}{b}', caret: 6 },
      { label: 'Square root', insert: '\\sqrt{}', tex: '\\sqrt{x}', caret: 6 },
      { label: 'Exponent', insert: '^{}', tex: 'x^{n}', caret: 2 },
      { label: 'Subscript', insert: '_{}', tex: 'x_{n}', caret: 2 },
      { label: 'Parentheses', insert: '()', tex: '(\\,)', caret: 1 },
    ],
  },
  {
    group: 'Operators',
    items: [
      { label: 'Times', insert: '\\times ', tex: '\\times' },
      { label: 'Divide', insert: '\\div ', tex: '\\div' },
      { label: 'Plus or minus', insert: '\\pm ', tex: '\\pm' },
    ],
  },
  {
    group: 'Relations',
    items: [
      { label: 'Not equal', insert: '\\neq ', tex: '\\neq' },
      { label: 'Less or equal', insert: '\\leq ', tex: '\\leq' },
      { label: 'Greater or equal', insert: '\\geq ', tex: '\\geq' },
    ],
  },
]

/** Demo photos that drive each path through the pipeline (mock data only). */
const samples: { scenario: DemoScenario; label: string; name: string; page: { prompt: string; lines: string[] } }[] = [
  { scenario: 'normal', label: 'Sample photo', name: 'IMG_2041_problem4.jpg', page: { prompt: '3(x − 4) + 2 = 2x + 5', lines: ['3(x − 4) + 2 = 2x + 5', '3x − 4 + 2 = 2x + 5', '3x − 2 = 2x + 5', '3x − 2x = 5 + 2', 'x = 7'] } },
  { scenario: 'pending', label: 'Sample: smudged photo', name: 'IMG_2056_quiz_prep.jpg', page: { prompt: 'x² − 5x + 6 = 0', lines: ['x² − 5x + 6 = 0', '(x − 2)(x + 3) = 0', 'x = 2,  x = −3'] } },
  { scenario: 'mismatch', label: 'Sample: wrong course', name: 'IMG_1988_calc_hw.jpg', page: { prompt: '∫ x² dx', lines: ['∫ x² dx = x³/3 + C', 'd/dx (sin x) = cos x'] } },
]

function formatSize(bytes: number) {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`
}

export function UploadWork({ assignmentId, problemId }: { assignmentId: string; problemId: string }) {
  const problem = useApi(() => api.getProblem(assignmentId, problemId), [assignmentId, problemId])
  return (
    <StudentShell active="assignments" breadcrumb={<Crumb items={['Assignments', problem.data?.assignmentTitle ?? '…', problem.data ? `Problem ${problem.data.number}` : '…']} />}>
      <Async state={problem}>{(p) => <UploadView problem={p} />}</Async>
    </StudentShell>
  )
}

function UploadView({ problem }: { problem: Problem }) {
  const [files, setFiles] = useState<UploadFile[]>([])
  const [dragging, setDragging] = useState(false)
  const [tab, setTab] = useState<'type' | 'preview'>('type')
  const [answer, setAnswer] = useState('')
  const [rejected, setRejected] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const textRef = useRef<HTMLTextAreaElement>(null)
  const timers = useRef<ReturnType<typeof setInterval>[]>([])
  useEffect(() => () => timers.current.forEach(clearInterval), [])

  /** Local preparation progress (reading the file in the browser before it is sent). */
  const simulateProgress = (id: string) => {
    let p = 0
    const t = setInterval(() => {
      p += 27
      setFiles((fs) => fs.map((f) => (f.id === id ? { ...f, progress: Math.min(100, p) } : f)))
      if (p >= 100) clearInterval(t)
    }, 160)
    timers.current.push(t)
  }

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const all = Array.from(list)
    const ok = all.filter((f) => (ACCEPTED.test(f.type) || /\.heic$/i.test(f.name)) && f.size <= MAX_BYTES)
    setRejected(all.filter((f) => !ok.includes(f)).map((f) => f.name))
    const next = ok.map<UploadFile>((f) => ({
      id: `${f.name}-${f.lastModified}-${f.size}`,
      name: f.name,
      size: formatSize(f.size),
      kind: f.type === 'application/pdf' ? 'pdf' : 'image',
      url: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined,
      file: f,
      progress: 0,
    }))
    setFiles((fs) => [...fs.filter((f) => f.kind !== 'sample'), ...next])
    next.forEach((f) => simulateProgress(f.id))
  }

  const addSample = (s: (typeof samples)[number]) => {
    const id = `sample-${s.scenario}`
    setFiles([{ id, name: s.name, size: '2.4 MB', kind: 'sample', scenario: s.scenario, progress: 0 }])
    simulateProgress(id)
  }

  const submit = async () => {
    setSubmitting(true)
    setSubmitError(null)
    try {
      const { submissionId } = await api.submitWork({
        assignmentId: problem.assignmentId,
        problemId: problem.problemId,
        files: files.flatMap((f) => (f.file ? [f.file] : [])),
        typedSteps: lines,
        demoScenario: files.find((f) => f.scenario)?.scenario,
      })
      navigate({ name: 'analyzing', submissionId })
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Upload failed')
      setSubmitting(false)
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    addFiles(e.dataTransfer.files)
  }

  const insert = (snippet: string, caret = snippet.length) => {
    const el = textRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    setAnswer(answer.slice(0, start) + snippet + answer.slice(end))
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + caret, start + caret)
    })
  }

  const lines = answer.split('\n').filter((l) => l.trim())
  const ready = files.some((f) => f.progress >= 100) || lines.length > 0

  return (
    <>
      <div>
        <div className="flex items-center gap-2">
          <Badge tone="brand">
            Problem {problem.number} of {problem.total}
          </Badge>
          <Badge tone={problem.dueSoon ? 'warning' : 'slate'}>{problem.due}</Badge>
        </div>
        <h1 className="mt-3 text-[28px] font-semibold tracking-tight text-slate-900">Submit your work</h1>
        <p className="mt-1 text-slate-500">Upload a photo of your handwritten or digital homework. Show every step; MathDx checks each line.</p>
      </div>

      <Card className="mt-6 flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-900 font-serif text-lg text-white italic" aria-hidden>
          x
        </div>
        <div className="flex-1">
          <p className="text-xs font-medium tracking-wide text-slate-400 uppercase">{problem.instruction}</p>
          <div className="mt-1 text-xl text-slate-900">
            <Tex>{problem.prompt}</Tex>
          </div>
        </div>
        <Badge tone="violet">{problem.cloLabel}</Badge>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="p-2">
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn('flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors', dragging ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-slate-50/60 hover:border-brand-300')}
            >
              <div className={cn('grid size-14 place-items-center rounded-2xl transition-colors', dragging ? 'bg-brand-600 text-white' : 'bg-white text-brand-600 shadow-card ring-1 ring-slate-200')}>
                <UploadCloud className="size-7" />
              </div>
              <h2 className="mt-5 text-lg font-semibold text-slate-900">{dragging ? 'Drop to upload' : 'Drag & drop a photo of your work'}</h2>
              <p className="mt-1 max-w-md text-sm text-slate-500">Handwritten on paper or written digitally. One problem per page works best.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button onClick={() => inputRef.current?.click()}>
                  <ImageIcon /> Browse files
                </Button>
                <Button variant="secondary" onClick={() => cameraRef.current?.click()}>
                  <Camera /> Use phone camera
                </Button>
              </div>
              <p className="mt-4 text-xs text-slate-400">JPG, PNG, HEIC or PDF · up to 20 MB each</p>
              {api.isMock && <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs">
                <span className="text-slate-500">Demo:</span>
                {samples.map((s) => (
                  <button key={s.scenario} type="button" onClick={() => addSample(s)} className="cursor-pointer font-medium text-brand-600 underline-offset-2 hover:underline">
                    {s.label}
                  </button>
                ))}
              </div>}
              <input ref={inputRef} type="file" multiple accept="image/jpeg,image/png,image/heic,.heic,application/pdf" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => addFiles(e.target.files)} />
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => addFiles(e.target.files)} />
            </div>

            {rejected.length > 0 && (
              <p role="alert" className="mx-2 mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">
                {rejected.join(', ')} {rejected.length > 1 ? 'were' : 'was'} not added. Use a JPG, PNG, HEIC or PDF file of 20 MB or less.
              </p>
            )}

            {files.length > 0 && (
              <ul className="space-y-2 px-2 pt-3 pb-2">
                {files.map((f) => (
                  <li key={f.id} className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 ring-1 ring-slate-200">
                      {f.kind === 'sample' ? (
                        <HandwrittenWork prompt={samples.find((s) => s.scenario === f.scenario)!.page.prompt} lines={samples.find((s) => s.scenario === f.scenario)!.page.lines} className="rounded-none p-1!" />
                      ) : f.url ? (
                        <img src={f.url} alt="" className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center text-rose-500">
                          <FileText className="size-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-slate-800">{f.name}</p>
                        {f.progress >= 100 ? (
                          <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="size-3.5" /> Ready
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500 tabular-nums">{Math.round(f.progress)}%</span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">{f.size}</p>
                      <ProgressBar value={f.progress} tone={f.progress >= 100 ? 'success' : 'brand'} className="mt-2" />
                    </div>
                    <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((fs) => fs.filter((x) => x.id !== f.id))} className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <div role="tablist" aria-label="Answer input" className="flex items-center gap-1 border-b border-slate-100 px-4 pt-3">
              {(
                [
                  ['type', 'Type your steps', Keyboard],
                  ['preview', 'Preview', Eye],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={cn('relative flex cursor-pointer items-center gap-2 px-3 pt-2 pb-3 text-sm font-medium', tab === id ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800')}
                >
                  <Icon className="size-4" /> {label}
                  {tab === id && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand-600" />}
                </button>
              ))}
              <span className="ml-auto pb-2 text-xs text-slate-400">Optional if you uploaded a photo</span>
            </div>
            {tab === 'type' ? (
              <div className="p-4">
                <div role="toolbar" aria-label="Math symbols" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                  {toolbar.map((g, gi) => (
                    <div key={g.group} className="flex items-center gap-1">
                      {gi > 0 && <span className="mr-2 h-6 w-px bg-slate-200" aria-hidden />}
                      {g.items.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          title={item.label}
                          aria-label={item.label}
                          onClick={() => insert(item.insert, item.caret)}
                          className="grid h-9 min-w-9 cursor-pointer place-items-center rounded-lg px-1.5 text-slate-700 hover:bg-white hover:shadow-card hover:ring-1 hover:ring-slate-200 [&_.katex]:text-[15px]"
                        >
                          <Tex>{item.tex}</Tex>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
                <textarea
                  aria-label="Type your steps"
                  ref={textRef}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  rows={5}
                  placeholder={'One step per line, e.g.\n3(x-4)+2 = 2x+5\n3x-12+2 = 2x+5'}
                  className="mt-3 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 font-mono text-[14px] leading-7 text-slate-800 placeholder:text-slate-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1.5">
                    <Info className="size-3.5" /> LaTeX supported. Press Enter for a new step.
                  </span>
                  <span className="tabular-nums">{lines.length} steps</span>
                </div>
              </div>
            ) : (
              <div className="min-h-[220px] p-6">
                {lines.length === 0 ? (
                  <p className="py-16 text-center text-sm text-slate-400">Nothing to preview yet. Type your steps first.</p>
                ) : (
                  <ol className="space-y-3">
                    {lines.map((l, i) => (
                      <li key={i} className="flex items-center gap-4">
                        <span className="grid size-6 place-items-center rounded-md bg-slate-100 text-xs font-semibold text-slate-500">{i + 1}</span>
                        <Tex className="text-lg text-slate-900">{l}</Tex>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </Card>

          <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <Button variant="ghost" onClick={() => navigate({ name: 'student-dashboard' })}>
              <X /> Cancel
            </Button>
            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <span className="text-center text-sm text-slate-500">{ready ? `${files.filter((f) => f.progress >= 100).length} file(s) · ${lines.length} typed step(s)` : 'Add a photo or type your steps to continue'}</span>
              <Button size="lg" disabled={!ready || submitting} onClick={submit}>
                <Sparkles /> {submitting ? 'Sending…' : 'Check my work'}
              </Button>
            </div>
          </div>
          {submitError && (
            <p role="alert" className="text-right text-sm text-rose-700">
              {submitError}. Please try again.
            </p>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
              <ShieldCheck className="size-4 text-brand-600" /> Your privacy
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">Before your photo goes anywhere, your name, email and student ID are removed and replaced with an anonymous token. The AI never sees who you are.</p>
          </Card>
          <Card className="overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-[15px] font-semibold text-slate-900">What happens next</h2>
            </div>
            <ol className="space-y-4 p-6 text-sm">
              {[
                'We read your math and check that it matches this course.',
                'Each step is checked to find exactly where things went wrong.',
                'You get a hint (not the answer), the Skill and course objective involved, and the lecture to review.',
                'If the AI isn’t sure, your instructor checks it first.',
              ].map((t, i) => (
                <li key={t} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{i + 1}</span>
                  <span className="text-slate-600">{t}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  )
}
