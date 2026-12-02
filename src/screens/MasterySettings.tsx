import { Check, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { api, type Course, type MasterySettings } from '../api'
import { InstructorShell, PageHeader } from '../components/InstructorShell'
import { Async, Button, Card } from '../components/ui'
import { cn } from '../lib/cn'
import { defaultSettings, levelDot } from '../lib/mastery'
import { useApi } from '../lib/useApi'
import { useWorkspace } from '../session'

export function MasterySettingsScreen({ courseId }: { courseId: string }) {
  const settings = useApi(() => api.getMasterySettings(courseId), [courseId])
  const course = useWorkspace().courses?.find((c) => c.id === courseId)
  return (
    <InstructorShell active="settings" courseId={courseId}>
      <Async state={settings}>{(s) => <SettingsForm courseId={courseId} course={course} initial={s} onSaved={settings.setData} />}</Async>
    </InstructorShell>
  )
}

function SettingsForm({ courseId, course, initial: settings, onSaved }: { courseId: string; course?: Course; initial: MasterySettings; onSaved: (s: MasterySettings) => void }) {
  const [form, setForm] = useState(settings)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<MasterySettings>) => {
    setForm((f) => ({ ...f, ...patch }))
    setSaved(false)
  }
  const dirty = JSON.stringify(form) !== JSON.stringify(settings)

  return (
    <>
      <PageHeader eyebrow={course ? `${course.code} · ${course.section}` : undefined} title="Mastery settings" subtitle="How MathDx decides when a Skill is mastered and when a CLO is attained. Changes update the dashboard and reports." />

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-[15px] font-semibold text-slate-900">Skill mastery thresholds</h2>
          <p className="mt-0.5 text-sm text-slate-500">Based on the share of a student’s recent steps on that Skill that were correct.</p>

          <div className="mt-6 space-y-6">
            <Slider label="Mastered at or above" value={form.mastered} min={60} max={95} onChange={(v) => set({ mastered: Math.max(v, form.developing + 5) })} />
            <Slider label="Developing at or above" value={form.developing} min={20} max={75} onChange={(v) => set({ developing: Math.min(v, form.mastered - 5) })} />
          </div>

          <div className="mt-6 flex h-3 overflow-hidden rounded-full">
            <div className={levelDot.Struggling} style={{ width: `${form.developing}%` }} />
            <div className={levelDot.Developing} style={{ width: `${form.mastered - form.developing}%` }} />
            <div className={levelDot.Mastered} style={{ width: `${100 - form.mastered}%` }} />
          </div>
          <div className="mt-2 grid grid-cols-3 text-xs text-slate-600">
            <span>Struggling &lt;{form.developing}%</span>
            <span className="text-center">
              Developing {form.developing}–{form.mastered - 1}%
            </span>
            <span className="text-right">Mastered ≥{form.mastered}%</span>
          </div>
          <p className="mt-4 text-xs text-slate-400">Default: ≥80% / 50–79% / &lt;50%</p>
        </Card>

        <Card className="p-6">
          <h2 className="text-[15px] font-semibold text-slate-900">CLO attainment rule</h2>
          <p className="mt-0.5 text-sm text-slate-500">When does a student count as having attained a CLO?</p>
          <div className="mt-5 space-y-3">
            {(
              [
                ['all', 'All Skills mastered', 'Every Skill under the CLO must be Mastered.'],
                ['most', 'Most Skills mastered', 'A set share of the CLO’s Skills must be Mastered.'],
              ] as const
            ).map(([id, title, desc]) => (
              <label key={id} className={cn('flex cursor-pointer items-start gap-3 rounded-xl border p-4', form.cloRule === id ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300')}>
                <input type="radio" name="rule" checked={form.cloRule === id} onChange={() => set({ cloRule: id })} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block font-medium text-slate-900">{title}</span>
                  <span className="text-sm text-slate-500">{desc}</span>
                </span>
              </label>
            ))}
          </div>
          {form.cloRule === 'most' && (
            <div className="mt-5">
              <Slider label="Share of Skills required" value={form.mostPct} min={50} max={95} step={5} onChange={(v) => set({ mostPct: v })} />
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6 flex items-center justify-end gap-3">
        {error && (
          <span role="alert" className="text-sm text-rose-700">
            {error}
          </span>
        )}
        {saved && !dirty && (
          <span role="status" className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
            <Check className="size-4" /> Saved. Dashboard and reports updated.
          </span>
        )}
        <Button variant="ghost" onClick={() => set(defaultSettings)}>
          <RotateCcw /> Reset to defaults
        </Button>
        <Button
          disabled={!dirty || saving}
          onClick={async () => {
            setSaving(true)
            setError(null)
            try {
              onSaved(await api.saveMasterySettings(courseId, form))
              setSaved(true)
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Could not save')
            } finally {
              setSaving(false)
            }
          }}
        >
          {saving ? 'Saving…' : 'Save settings'}
        </Button>
      </div>
    </>
  )
}

function Slider({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900 tabular-nums">{value}%</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-2 w-full accent-brand-600" />
    </label>
  )
}
