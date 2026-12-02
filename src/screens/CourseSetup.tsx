import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  FileText,
  GitMerge,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Quote,
  ScanText,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { api, type Clo, type Course, type CourseDocument, type DocumentCategory, type DraftCourseMap, type Lecture, type ScanStatus, type Skill } from '../api'
import { InstructorShell, PageHeader } from '../components/InstructorShell'
import { Async, Badge, Button, Card, ErrorPanel, Loading, ProgressBar } from '../components/ui'
import { cn } from '../lib/cn'
import { useApi, useInterval } from '../lib/useApi'
import { navigate } from '../router'
import { useWorkspace } from '../session'

type Step = 'upload' | 'processing' | 'clos' | 'skills' | 'approve'
const steps: { id: Step; label: string }[] = [
  { id: 'upload', label: 'Upload documents' },
  { id: 'processing', label: 'Scan documents' },
  { id: 'clos', label: 'Confirm CLOs' },
  { id: 'skills', label: 'Review Skills' },
  { id: 'approve', label: 'Approve Course Map' },
]

const categories: { id: DocumentCategory; label: string; hint: string; required?: boolean }[] = [
  { id: 'syllabus', label: 'Syllabus', hint: 'Should list the course learning objectives (CLOs)', required: true },
  { id: 'lectures', label: 'Lecture slides & notes', hint: 'Used to find Skills and link them to lectures', required: true },
  { id: 'assignments', label: 'Assignments', hint: 'Problem sets, quizzes, exams' },
  { id: 'solutions', label: 'Reference solutions', hint: 'Worked answers used when checking student steps' },
  { id: 'other', label: 'Other course materials', hint: 'Handouts, formula sheets, readings' },
]
export function CourseSetup({ courseId }: { courseId: string }) {
  const { courses, coursesError, reloadCourses } = useWorkspace()
  const course = courses?.find((c) => c.id === courseId)
  return (
    <InstructorShell active="courses" showCourses={false}>
      <button type="button" onClick={() => navigate({ name: 'my-courses' })} className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> My Courses
      </button>
      {coursesError ? (
        <ErrorPanel error={coursesError} onRetry={reloadCourses} />
      ) : !courses ? (
        <Loading />
      ) : !course ? (
        <ErrorPanel error={new Error('This course was not found')} />
      ) : (
        <SetupWizard course={course} onApproved={reloadCourses} />
      )}
    </InstructorShell>
  )
}

function SetupWizard({ course: draft, onApproved }: { course: Course; onApproved: () => void }) {
  const [step, setStep] = useState<Step>('upload')
  const [docs, setDocs] = useState<CourseDocument[]>([])
  const [map, setMap] = useState<DraftCourseMap | null>(null)
  const [cloList, setCloList] = useState<Clo[]>([])
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({})
  const [skillList, setSkillList] = useState<Skill[]>([])
  const [approved, setApproved] = useState(draft.mapStatus === 'Approved')
  const [error, setError] = useState<string | null>(null)
  const stepIndex = steps.findIndex((s) => s.id === step)

  /** Load the AI's draft Course Map once scanning is done. */
  const loadDraft = async () => {
    const d = await api.getDraftCourseMap(draft.id)
    setMap(d)
    setCloList(d.clos)
    setSkillList(d.skills)
    setStep('clos')
  }

  const approve = async () => {
    setError(null)
    try {
      await api.approveCourseMap(draft.id, { clos: cloList, skills: skillList })
      setApproved(true)
      onApproved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not approve the Course Map')
    }
  }

  return (
    <>
      <div className="mt-2">
        <PageHeader
          title={`Course setup · ${draft.code} ${draft.section}`}
          subtitle={`${draft.name} · ${draft.students} students enrolled`}
          actions={approved ? <Badge tone="success" icon={<CheckCircle2 />}>Course Map: Approved</Badge> : <Badge tone="warning">Course Map: Draft</Badge>}
        />
      </div>

      {/* Stepper */}
      <ol className="mt-6 grid gap-2 sm:grid-cols-5">
        {steps.map((s, i) => {
          const state = i < stepIndex || approved ? 'done' : i === stepIndex ? 'active' : 'todo'
          return (
            <li key={s.id} className={cn('flex items-center gap-3 rounded-xl border px-3 py-2.5', state === 'active' ? 'border-brand-300 bg-brand-50' : state === 'done' ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white')}>
              <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold', state === 'done' ? 'bg-emerald-500 text-white' : state === 'active' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500')}>
                {state === 'done' ? <Check className="size-4" /> : i + 1}
              </span>
              <span className={cn('text-sm font-medium', state === 'todo' ? 'text-slate-500' : 'text-slate-900')}>{s.label}</span>
            </li>
          )
        })}
      </ol>

      <div className="mt-6">
        {error && (
          <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">
            {error}
          </p>
        )}
        {step === 'upload' && <UploadStep courseId={draft.id} docs={docs} setDocs={setDocs} onError={setError} onNext={() => setStep('processing')} />}
        {step === 'processing' && <ProcessingStep courseId={draft.id} onNext={() => loadDraft().catch((e: Error) => setError(e.message))} />}
        {step === 'clos' && map && <ClosStep syllabusName={map.syllabusName} clos={cloList} setClos={setCloList} confirmed={confirmed} setConfirmed={setConfirmed} onBack={() => setStep('upload')} onNext={() => setStep('skills')} />}
        {step === 'skills' && map && <SkillsStep clos={cloList} skills={skillList} lectures={map.lectures} unmappedTopics={map.unmappedTopics} setSkills={setSkillList} onBack={() => setStep('clos')} onNext={() => setStep('approve')} />}
        {step === 'approve' && <ApproveStep course={draft} clos={cloList} skills={skillList} approved={approved} onBack={() => setStep('skills')} onApprove={approve} onDashboard={() => navigate({ name: 'instructor-dashboard', courseId: draft.id })} />}
      </div>
    </>
  )
}

/* ---------------- Step 1: upload ---------------- */

function UploadStep({ courseId, docs, setDocs, onError, onNext }: { courseId: string; docs: CourseDocument[]; setDocs: (d: CourseDocument[]) => void; onError: (e: string | null) => void; onNext: () => void }) {
  const hasSyllabus = docs.some((d) => d.category === 'syllabus')
  const hasLectures = docs.some((d) => d.category === 'lectures')
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const upload = async (files: File[], sample = false) => {
    setBusy(true)
    onError(null)
    try {
      setDocs(await api.uploadCourseDocuments(courseId, files, sample))
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setBusy(false)
    }
  }
  const scan = async () => {
    setBusy(true)
    onError(null)
    try {
      await api.startScan(courseId)
      onNext()
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Could not start scanning')
      setBusy(false)
    }
  }
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            upload(Array.from(e.dataTransfer.files))
          }}
          className="m-2 flex flex-col items-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center"
        >
          <div className="grid size-14 place-items-center rounded-2xl bg-white text-brand-600 shadow-card ring-1 ring-slate-200">
            <UploadCloud className="size-7" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">Drag & drop your course documents</h2>
          <p className="mt-1 max-w-md text-sm text-slate-500">PDF, Word, PowerPoint, or scanned pages. Typed files are read directly; scanned pages go through OCR.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button disabled={busy} onClick={() => inputRef.current?.click()}>
              <FileText /> Browse files
            </Button>
            {api.isMock && (
              <Button variant="secondary" disabled={busy} onClick={() => upload([], true)}>
                Add sample course files
              </Button>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.ppt,.pptx,image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              upload(Array.from(e.target.files ?? []))
              e.target.value = ''
            }}
          />
        </div>
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {categories.map((cat) => {
            const items = docs.filter((d) => d.category === cat.id)
            return (
              <li key={cat.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-start">
                <div className="sm:w-64">
                  <p className="flex items-center gap-2 font-medium text-slate-900">
                    {cat.label} {cat.required && <span className="text-xs font-normal text-slate-400">required</span>}
                  </p>
                  <p className="text-xs text-slate-500">{cat.hint}</p>
                </div>
                <div className="flex flex-1 flex-wrap gap-2">
                  {items.length === 0 ? (
                    <span className="text-sm text-slate-400">No files yet</span>
                  ) : (
                    items.map((d) => (
                      <span key={d.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] text-slate-700">
                        <FileText className="size-3.5 text-slate-400" /> {d.name}
                        {d.scanned && <Badge tone="slate">Scanned</Badge>}
                      </span>
                    ))
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-6">
          <p className="text-sm text-slate-500">{docs.length ? `${docs.length} files · ${docs.reduce((a, d) => a + d.pages, 0)} pages` : 'Add at least a syllabus and your lectures to continue'}</p>
          <Button size="lg" disabled={busy || !hasSyllabus || !hasLectures} onClick={scan}>
            Scan documents <ArrowRight />
          </Button>
        </div>
      </Card>
      <Card className="h-fit p-6">
        <h2 className="text-[15px] font-semibold text-slate-900">What happens next</h2>
        <ol className="mt-4 space-y-4 text-sm">
          {[
            'MathDx reads every document and splits it by lecture and topic, remembering where each piece came from.',
            'Your CLOs are taken from the syllabus exactly as written, for you to confirm.',
            'Skills are found in each lecture and linked to a CLO. You review and edit them.',
            'Once you approve the Course Map, the course goes live on your dashboard.',
          ].map((t, i) => (
            <li key={t} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">{i + 1}</span>
              <span className="text-slate-600">{t}</span>
            </li>
          ))}
        </ol>
        <p className="mt-5 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">Course documents contain no student data, so they do not pass through the Privacy Gateway.</p>
      </Card>
    </div>
  )
}

/* ---------------- Step 2: processing ---------------- */

function ProcessingStep({ courseId, onNext }: { courseId: string; onNext: () => void }) {
  const status = useApi(() => api.getScanStatus(courseId), [courseId])
  useInterval(() => api.getScanStatus(courseId).then(status.setData, () => undefined), 150, !!status.data && !status.data.done)
  return <Async state={status}>{(s) => <ScanProgress status={s} onNext={onNext} />}</Async>
}

function ScanProgress({ status, onNext }: { status: ScanStatus; onNext: () => void }) {
  const docs = status.documents
  const { phase, done } = status
  const phases = ['Reading documents', 'Splitting text by lecture and topic', 'Pulling CLOs from the syllabus as written', 'Finding Skills in each lecture and linking them to CLOs']

  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <div className="flex items-center justify-between gap-3 px-6 pt-5">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">Scanning course documents</h2>
            <p className="text-sm text-slate-500">This runs in the background and can take a few minutes for a full set of lectures. You can leave this page.</p>
          </div>
          <Badge tone={done ? 'success' : 'brand'} icon={done ? <CheckCircle2 /> : <Loader2 className="animate-spin" />}>
            <span role="status">{done ? 'Done' : 'Processing'}</span>
          </Badge>
        </div>
        <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-4 px-6 py-3">
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', d.scanned ? 'bg-violet-50 text-violet-600' : 'bg-brand-50 text-brand-600')}>{d.scanned ? <ScanText className="size-4" /> : <FileText className="size-4" />}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-slate-800">{d.name}</p>
                  <span className="shrink-0 text-xs text-slate-500">{d.scanned ? 'Scanned · OCR' : 'Typed · read directly'}</span>
                </div>
                <ProgressBar value={d.progress} tone={d.progress >= 100 ? 'success' : 'brand'} className="mt-2" />
              </div>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="h-fit p-6">
        <ol className="space-y-4">
          {phases.map((p, i) => {
            const state = i < phase ? 'done' : i === phase ? 'active' : 'todo'
            return (
              <li key={p} className="flex items-start gap-3 text-sm">
                <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-full', state === 'done' ? 'bg-emerald-500 text-white' : state === 'active' ? 'bg-brand-600 text-white' : 'border-2 border-slate-200 bg-white')}>
                  {state === 'done' ? <Check className="size-3.5" /> : state === 'active' ? <Loader2 className="size-3.5 animate-spin" /> : null}
                </span>
                <span className={state === 'todo' ? 'text-slate-400' : 'text-slate-800'}>{p}</span>
              </li>
            )
          })}
        </ol>
        <Button size="lg" className="mt-6 w-full" disabled={!done} onClick={onNext}>
          Review CLOs <ArrowRight />
        </Button>
      </Card>
    </div>
  )
}

/* ---------------- Step 3: CLOs ---------------- */

function ClosStep({
  syllabusName,
  clos,
  setClos,
  confirmed,
  setConfirmed,
  onBack,
  onNext,
}: {
  syllabusName: string
  clos: Clo[]
  setClos: (c: Clo[]) => void
  confirmed: Record<string, boolean>
  setConfirmed: (c: Record<string, boolean>) => void
  onBack: () => void
  onNext: () => void
}) {
  const [noClos, setNoClos] = useState(false)
  const [draftText, setDraftText] = useState('')
  const list = noClos ? clos.filter((c) => c.source === 'Entered by you') : clos
  const allConfirmed = list.length > 0 && list.every((c) => confirmed[c.id])

  const addManual = () => {
    if (!draftText.trim()) return
    const id = `manual-${clos.length + 1}-${draftText.trim().length}`
    setClos([...clos, { id, code: `CLO ${clos.length + 1}`, text: draftText.trim(), source: 'Entered by you' }])
    setConfirmed({ ...confirmed, [id]: true })
    setDraftText('')
  }

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-5">
        <div>
          <h2 className="text-[15px] font-semibold text-slate-900">Confirm your Course Learning Objectives</h2>
          <p className="mt-0.5 max-w-2xl text-sm text-slate-500">These are shown exactly as written in your syllabus. MathDx does not generate or reword CLOs. Confirm each one, or add any that are missing.</p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={noClos} onChange={(e) => setNoClos(e.target.checked)} className="size-4 accent-brand-600" />
          Preview: syllabus with no CLOs
        </label>
      </div>

      <div className="mx-6 mt-4 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[13px] text-slate-600">
        <Lock className="size-3.5 text-slate-400" /> CLO text is locked to your syllabus wording. To change a CLO, update your syllabus or enter it yourself below.
      </div>

      {noClos && list.length === 0 && (
        <div className="mx-6 mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            <span className="font-medium">No CLOs found in {syllabusName}.</span> Enter your course learning objectives below. Skills will be linked to the CLOs you enter.
          </p>
        </div>
      )}

      <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
        {list.map((c) => (
          <li key={c.id} className="flex items-start gap-4 px-6 py-4">
            <input
              type="checkbox"
              aria-label={`Confirm ${c.code}`}
              checked={!!confirmed[c.id]}
              onChange={(e) => setConfirmed({ ...confirmed, [c.id]: e.target.checked })}
              className="mt-1 size-4 shrink-0 accent-emerald-600"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="violet">{c.code}</Badge>
                <span className="flex items-center gap-1 text-xs text-slate-500">
                  <Quote className="size-3" /> {c.source === 'Entered by you' ? 'Entered by you' : `As written · ${c.source}`}
                </span>
              </div>
              <p className="mt-1.5 text-[15px] text-slate-900">{c.text}</p>
            </div>
            {confirmed[c.id] && <span className="shrink-0 text-xs font-medium text-emerald-700">Confirmed</span>}
          </li>
        ))}
      </ul>

      <div className="border-t border-slate-100 px-6 py-4">
        <p className="mb-2 text-sm font-medium text-slate-700">Add a CLO manually</p>
        <div className="flex gap-2">
          <input
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addManual()}
            placeholder="Type the objective as you want students to see it"
            className="h-10 flex-1 rounded-xl border border-slate-200 px-3 text-sm focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none"
          />
          <Button variant="secondary" onClick={addManual}>
            <Plus /> Add CLO
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-6">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-sm text-slate-500">
            {list.filter((c) => confirmed[c.id]).length} of {list.length} confirmed
          </span>
          {!allConfirmed && list.length > 0 && (
            <Button variant="secondary" onClick={() => setConfirmed(Object.fromEntries(list.map((c) => [c.id, true])))}>
              Confirm all
            </Button>
          )}
          <Button size="lg" disabled={!allConfirmed} onClick={onNext}>
            Review Skills <ArrowRight />
          </Button>
        </div>
      </div>
    </Card>
  )
}

/* ---------------- Step 4: Skills ---------------- */

function SkillsStep({
  clos,
  skills,
  lectures,
  unmappedTopics,
  setSkills,
  onBack,
  onNext,
}: {
  clos: Clo[]
  skills: Skill[]
  lectures: Lecture[]
  unmappedTopics: DraftCourseMap['unmappedTopics']
  setSkills: (s: Skill[]) => void
  onBack: () => void
  onNext: () => void
}) {
  const lectureById = Object.fromEntries(lectures.map((l) => [l.id, l]))
  const [added, setAdded] = useState(0)
  const [editing, setEditing] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])
  const [dismissedTopic, setDismissedTopic] = useState(false)
  const emptyClos = clos.filter((c) => !skills.some((s) => s.cloId === c.id))

  const update = (id: string, patch: Partial<Skill>) => setSkills(skills.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const remove = (id: string) => {
    setSkills(skills.filter((s) => s.id !== id))
    setSelected((sel) => sel.filter((x) => x !== id))
  }
  const add = (cloId: string) => {
    const id = `new-${added + 1}`
    setAdded((n) => n + 1)
    setSkills([...skills, { id, cloId, name: 'New Skill', lectures: [] }])
    setEditing(id)
  }
  const merge = () => {
    const [first, ...rest] = selected.map((id) => skills.find((s) => s.id === id)!)
    const merged: Skill = { ...first, name: [first, ...rest].map((s) => s.name).join(' / '), lectures: Array.from(new Set([first, ...rest].flatMap((s) => s.lectures))) }
    setSkills(skills.filter((s) => !rest.some((r) => r.id === s.id)).map((s) => (s.id === first.id ? merged : s)))
    setSelected([])
    setEditing(first.id)
  }

  return (
    <div className="space-y-6">
      {/* Gap flags */}
      {(emptyClos.length > 0 || !dismissedTopic) && (
        <Card className="border-amber-200">
          <div className="flex items-center gap-2 px-6 pt-5 text-sm font-semibold text-amber-800">
            <AlertTriangle className="size-4" /> Gaps to check before approving
          </div>
          <ul className="mt-3 divide-y divide-amber-100 border-t border-amber-100">
            {emptyClos.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-6 py-3 text-sm">
                <Badge tone="warning">No Skills found</Badge>
                <span className="flex-1 text-slate-700">
                  <span className="font-medium">{c.code}</span> · {c.text} None of the uploaded lectures teach this yet.
                </span>
                <Button size="sm" variant="secondary" onClick={() => add(c.id)}>
                  <Plus /> Add a Skill
                </Button>
              </li>
            ))}
            {!dismissedTopic &&
              unmappedTopics.map((t) => (
                <li key={t.topic} className="flex flex-wrap items-center gap-3 px-6 py-3 text-sm">
                  <Badge tone="warning">Not mapped to any CLO</Badge>
                  <span className="flex-1 text-slate-700">
                    <span className="font-medium">{t.topic}</span> is covered heavily ({t.lectures.map((l) => (lectureById[l]?.title ?? l).split(' · ')[0]).join(', ')}, {t.pages} pages) but doesn’t match any CLO.
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => setDismissedTopic(true)}>
                    Leave unmapped
                  </Button>
                </li>
              ))}
          </ul>
        </Card>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {skills.length} Skills across {clos.length} CLOs. Each Skill links to the lectures and materials that teach it.
        </p>
        <div className="flex items-center gap-2">
          {selected.length > 0 && <span className="text-sm text-slate-500">{selected.length} selected</span>}
          <Button variant="secondary" size="sm" disabled={selected.length < 2} onClick={merge}>
            <GitMerge /> Merge selected
          </Button>
        </div>
      </div>

      {clos.map((c) => {
        const group = skills.filter((s) => s.cloId === c.id)
        return (
          <Card key={c.id}>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <div className="min-w-0">
                <Badge tone="violet">{c.code}</Badge>
                <p className="mt-1.5 font-medium text-slate-900">{c.text}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => add(c.id)}>
                <Plus /> Add Skill
              </Button>
            </div>
            {group.length === 0 ? (
              <p className="px-6 py-5 text-sm text-amber-700">No Skills linked to this CLO yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {group.map((s) => (
                  <li key={s.id} className="flex flex-col gap-3 px-6 py-3.5 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${s.name}`}
                        checked={selected.includes(s.id)}
                        onChange={(e) => setSelected((sel) => (e.target.checked ? [...sel, s.id] : sel.filter((x) => x !== s.id)))}
                        className="mt-1 size-4 shrink-0 accent-brand-600"
                      />
                      <div className="min-w-0 flex-1">
                        {editing === s.id ? (
                          <input
                            autoFocus
                            value={s.name}
                            onChange={(e) => update(s.id, { name: e.target.value })}
                            onBlur={() => setEditing(null)}
                            onKeyDown={(e) => e.key === 'Enter' && setEditing(null)}
                            className="h-9 w-full rounded-lg border border-brand-300 px-3 text-sm focus:ring-4 focus:ring-brand-100 focus:outline-none"
                          />
                        ) : (
                          <p className="text-sm font-medium text-slate-800">{s.name}</p>
                        )}
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {s.lectures.length === 0 ? (
                            <span className="text-xs text-slate-400">No linked materials</span>
                          ) : (
                            s.lectures.map((l) => (
                              <span key={l} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                                <BookOpen className="size-3" aria-hidden /> {lectureById[l]?.title ?? l}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 pl-7 lg:pl-0">
                      <label className="sr-only" htmlFor={`move-${s.id}`}>
                        Move to CLO
                      </label>
                      <select id={`move-${s.id}`} value={s.cloId} onChange={(e) => update(s.id, { cloId: e.target.value })} className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-[13px] text-slate-600">
                        {clos.map((o) => (
                          <option key={o.id} value={o.id}>
                            Move to {o.code}
                          </option>
                        ))}
                      </select>
                      <button type="button" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s.id)} className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                        <Pencil className="size-4" />
                      </button>
                      <button type="button" aria-label={`Remove ${s.name}`} onClick={() => remove(s.id)} className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )
      })}

      <div className="flex items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft /> Back
        </Button>
        <Button size="lg" onClick={onNext}>
          Review & approve <ArrowRight />
        </Button>
      </div>
      <p className="text-xs text-slate-400">Lectures found: {lectures.length}. Skills are suggested from your lectures; nothing is used until you approve the Course Map.</p>
    </div>
  )
}

/* ---------------- Step 5: approve ---------------- */

function ApproveStep({ course, clos, skills, approved, onBack, onApprove, onDashboard }: { course: Course; clos: Clo[]; skills: Skill[]; approved: boolean; onBack: () => void; onApprove: () => void; onDashboard: () => void }) {
  const emptyClos = useMemo(() => clos.filter((c) => !skills.some((s) => s.cloId === c.id)), [clos, skills])
  const linked = skills.filter((s) => s.lectures.length > 0).length
  return (
    <div className="grid gap-6 xl:grid-cols-3">
      <Card className="xl:col-span-2">
        <div className="px-6 pt-5">
          <h2 className="text-[15px] font-semibold text-slate-900">Course Map summary</h2>
          <p className="text-sm text-slate-500">Only the approved Course Map is used when diagnosing student work.</p>
        </div>
        <div className="mx-6 mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
          {[
            [clos.length, 'CLOs confirmed'],
            [skills.length, 'Skills'],
            [`${linked}/${skills.length}`, 'Skills linked to materials'],
          ].map(([v, l]) => (
            <div key={String(l)} className="bg-white p-4">
              <p className="text-2xl font-semibold text-slate-900 tabular-nums">{v}</p>
              <p className="text-xs text-slate-500">{l}</p>
            </div>
          ))}
        </div>
        <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
          {clos.map((c) => {
            const n = skills.filter((s) => s.cloId === c.id).length
            return (
              <li key={c.id} className="flex items-center gap-3 px-6 py-3 text-sm">
                <Badge tone="violet">{c.code}</Badge>
                <span className="min-w-0 flex-1 truncate text-slate-700">{c.text}</span>
                <span className={cn('shrink-0 tabular-nums', n === 0 ? 'font-medium text-amber-700' : 'text-slate-500')}>{n} Skills</span>
              </li>
            )
          })}
        </ul>
        {!approved && (
          <div className="border-t border-slate-100 p-6">
            <Button variant="ghost" onClick={onBack}>
              <ArrowLeft /> Back to Skills
            </Button>
          </div>
        )}
      </Card>

      <Card className={cn('h-fit p-6', approved && 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white')}>
        {approved ? (
          <>
            <span className="grid size-11 place-items-center rounded-xl bg-emerald-500 text-white">
              <CheckCircle2 className="size-6" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">Course Map approved</h2>
            <p className="mt-1 text-sm text-slate-600">Status changed from Draft to Approved. {course.code} {course.section} is now live on your dashboard, and student submissions will be checked against this map.</p>
            <Button size="lg" className="mt-5 w-full" onClick={onDashboard}>
              Go to dashboard <ArrowRight />
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">Status</span>
              <Badge tone="warning">Draft</Badge>
              <ArrowRight className="size-3.5 text-slate-400" />
              <Badge tone="success">Approved</Badge>
            </div>
            {emptyClos.length > 0 && (
              <p className="mt-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 ring-1 ring-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                {emptyClos.map((c) => c.code).join(', ')} {emptyClos.length > 1 ? 'have' : 'has'} no Skills. Students can’t be assessed on {emptyClos.length > 1 ? 'them' : 'it'} until Skills are added. You can approve now and add Skills later.
              </p>
            )}
            <Button size="lg" variant="success" className="mt-5 w-full" onClick={onApprove}>
              <Check /> Approve Course Map
            </Button>
            <p className="mt-3 text-xs text-slate-500">You can edit the Course Map later. Changes apply to new submissions.</p>
          </>
        )}
      </Card>
    </div>
  )
}
