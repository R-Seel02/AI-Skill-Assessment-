import { ArrowRight, GraduationCap, Presentation, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { api, type Role } from '../api'
import { Card, Logo, ThemeToggle } from '../components/ui'
import { homeFor, navigate } from '../router'
import { useSession } from '../session'

/**
 * Sign-in page (SRS 3.1). The real app has one "Sign in with university account" action
 * that redirects to SSO. While the app runs on mock data, two demo buttons pick a role instead.
 */
export function SignIn() {
  const { signIn } = useSession()
  const [busy, setBusy] = useState<Role | null>(null)

  const go = async (role: Role) => {
    setBusy(role)
    await signIn(role)
    navigate(homeFor(role))
  }

  return (
    <main id="main" className="grid min-h-screen place-items-center bg-canvas px-5 py-16">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <Logo />
        <h1 className="mt-8 text-[28px] font-semibold tracking-tight text-slate-900">Sign in to Evergrow</h1>
        <p className="mt-1 text-slate-500">Step-by-step feedback on your math work, and a clear picture of where your class needs help.</p>

        <Card className="mt-8 p-6">
          {api.isMock ? (
            <>
              <p className="text-sm font-medium text-slate-700">Demo: choose a role</p>
              <p className="mt-0.5 text-xs text-slate-500">This build runs on sample data. The live app signs you in with your university account.</p>
              <div className="mt-4 space-y-3">
                <RoleButton icon={<GraduationCap />} title="Continue as a student" detail="Maya R. · MATH 1101 Section 02" busy={busy === 'student'} onClick={() => go('student')} />
                <RoleButton icon={<Presentation />} title="Continue as an instructor" detail="Prof. Okafor · 4 course sections" busy={busy === 'instructor'} onClick={() => go('instructor')} />
              </div>
            </>
          ) : (
            <a href="/auth/sso" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 text-[15px] font-medium text-white hover:bg-brand-700">
              Sign in with university account <ArrowRight className="size-4" />
            </a>
          )}
        </Card>

        <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-slate-500">
          <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden />
          Evergrow never asks for your password. Your name, email and student ID are removed before any AI sees your work.
        </p>
      </div>
    </main>
  )
}

function RoleButton({ icon, title, detail, busy, onClick }: { icon: React.ReactNode; title: string; detail: string; busy: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className="flex w-full cursor-pointer items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-left hover:border-brand-300 hover:bg-brand-50/50 disabled:cursor-wait">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 [&_svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-slate-900">{title}</span>
        <span className="block text-sm text-slate-500">{detail}</span>
      </span>
      <ArrowRight className="size-4 text-slate-400" aria-hidden />
    </button>
  )
}
