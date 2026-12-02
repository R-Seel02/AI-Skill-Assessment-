import { ArrowDownRight, ArrowUpRight, Download, FileSpreadsheet, FileText } from 'lucide-react'
import { api, type CloReport } from '../api'
import { InstructorShell, PageHeader } from '../components/InstructorShell'
import { Async, Button, Card, ProgressBar } from '../components/ui'
import { cn } from '../lib/cn'
import { ruleText as describeRule } from '../lib/mastery'
import { useApi } from '../lib/useApi'
import { navigate } from '../router'

export function Reports({ courseId }: { courseId: string }) {
  const report = useApi(() => api.getCloReport(courseId), [courseId])
  return (
    <InstructorShell active="reports" courseId={courseId}>
      <Async state={report}>{(r) => <ReportsView report={r} />}</Async>
    </InstructorShell>
  )
}

/** Quote a CSV field. */
const csv = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`

function ReportsView({ report }: { report: CloReport }) {
  const { course, settings, rows, studentsAssessed } = report
  const ruleText = describeRule(settings)

  const downloadCsv = () => {
    const header = ['CLO', 'Objective (as written in syllabus)', 'Skills', 'Students assessed', 'Students attained', '% attained']
    const lines = rows.map((r) => [r.clo.code, r.clo.text, r.skills, studentsAssessed, r.attained ?? 'n/a', r.pct ?? 'n/a'].map(csv).join(','))
    const meta = [`# ${course.code} ${course.name} ${course.section} · ${course.term}`, `# Attainment rule: ${ruleText} (Mastered = at least ${settings.mastered}% of recent steps correct)`]
    const blob = new Blob([[...meta, header.join(','), ...lines].join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `${course.code.replace(' ', '')}_${course.section.replace(' ', '')}_CLO_attainment.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 0)
  }

  return (
    <>
      <PageHeader
        eyebrow={`${course.code} · ${course.section} · ${course.term}`}
        title="Reports"
        subtitle="CLO attainment summary for program assessment. Student data is aggregated; no names are included."
        actions={
          <>
            <Button variant="secondary" onClick={downloadCsv}>
              <FileSpreadsheet /> Export CSV
            </Button>
            <Button onClick={() => window.print()}>
              <FileText /> Export PDF
            </Button>
          </>
        }
      />

      <Card className="mt-6">
        <div className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5">
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">CLO attainment summary</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              A student attains a CLO with {ruleText}. Mastered means at least {settings.mastered}% of recent steps correct.{' '}
              <button type="button" onClick={() => navigate({ name: 'settings', courseId: course.id })} className="cursor-pointer font-medium text-brand-700 hover:underline">
                Change
              </button>
            </p>
          </div>
          <span className="text-sm text-slate-500">{studentsAssessed} students assessed</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-y border-slate-100 bg-slate-50/70 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
                <th className="px-6 py-3">CLO</th>
                <th className="px-3 py-3 text-center">Skills</th>
                <th className="px-3 py-3 text-center">Attained</th>
                <th className="w-64 px-3 py-3">% of class</th>
                <th className="px-6 py-3 text-right">Since mid-term</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.clo.id}>
                  <td className="px-6 py-3.5">
                    <p className="font-medium text-slate-900">{r.clo.code}</p>
                    <p className="text-slate-500">{r.clo.text}</p>
                  </td>
                  <td className="px-3 py-3.5 text-center tabular-nums">{r.skills}</td>
                  <td className="px-3 py-3.5 text-center tabular-nums">{r.attained === null ? '—' : `${r.attained}/${studentsAssessed}`}</td>
                  <td className="px-3 py-3.5">
                    {r.pct === null ? (
                      <span className="text-xs text-amber-700">Not assessable: no Skills in Course Map</span>
                    ) : (
                      <div className="flex items-center gap-3">
                        <ProgressBar value={r.pct} tone={r.pct >= 70 ? 'brand' : 'warning'} className="h-2" />
                        <span className="w-10 text-right font-semibold text-slate-900 tabular-nums">{r.pct}%</span>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    {r.pct !== null && (
                      <span className={cn('inline-flex items-center gap-0.5 text-xs font-medium', r.change > 0 ? 'text-emerald-700' : r.change < 0 ? 'text-amber-700' : 'text-slate-400')}>
                        {r.change > 0 ? <ArrowUpRight className="size-3.5" /> : r.change < 0 ? <ArrowDownRight className="size-3.5" /> : null}
                        {r.change > 0 ? '+' : ''}
                        {r.change}%
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-2 border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
          <Download className="size-3.5" /> Exports include the CLO wording from your syllabus, the attainment rule, and aggregate counts only.
        </div>
      </Card>
    </>
  )
}
