import { Bell, ClipboardList, HelpCircle, LayoutDashboard, Search, Target } from 'lucide-react'
import type { ReactNode } from 'react'
import { student, type Screen } from '../data'
import { cn } from '../lib/cn'
import { Avatar, Logo, ThemeToggle } from './ui'

type NavId = 'dashboard' | 'assignments' | 'mastery'

const nav: { id: NavId; label: string; icon: typeof LayoutDashboard; target: Screen; badge?: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, target: 'student-dashboard' },
  { id: 'assignments', label: 'Upload Work', icon: ClipboardList, target: 'upload', badge: '2' },
  { id: 'mastery', label: 'My Progress', icon: Target, target: 'student-dashboard' },
]

export function StudentShell({ active, onNavigate, breadcrumb, children }: { active: NavId; onNavigate: (s: Screen, anchor?: string) => void; breadcrumb: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white lg:flex">
        <div className="flex h-16 items-center px-6">
          <Logo />
        </div>
        <div className="px-4 pt-2 pb-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
            <p className="text-[11px] font-medium tracking-wide text-slate-400 uppercase">Course</p>
            <p className="mt-0.5 text-sm font-medium text-slate-800">{student.course}</p>
            <p className="text-xs text-slate-500">
              {student.section} · {student.instructor}
            </p>
          </div>
        </div>
        <nav aria-label="Student" className="flex-1 px-3">
          <p className="px-3 pt-3 pb-2 text-[11px] font-medium tracking-wide text-slate-400 uppercase">Menu</p>
          <ul className="space-y-0.5">
            {nav.map((item) => {
              const isActive = item.id === active
              const Icon = item.icon
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => onNavigate(item.target, item.id === 'mastery' ? 'mastery' : undefined)}
                    className={cn('group flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors', isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900')}
                  >
                    <Icon className={cn('size-[18px]', isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600')} />
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.badge && <span className={cn('rounded-full px-1.5 text-[11px] leading-5 font-semibold tabular-nums', isActive ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500')}>{item.badge}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="space-y-3 border-t border-slate-100 p-4">
          <button type="button" className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-800">
            <HelpCircle className="size-[18px] text-slate-400" /> Help & tips
          </button>
          <div className="flex items-center gap-3 rounded-xl px-2 py-1.5">
            <Avatar initials={student.initials} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900">{student.name}</p>
              <p className="text-xs text-slate-500">Student</p>
            </div>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-slate-200/70 bg-white/85 px-5 backdrop-blur-md sm:px-8">
        <Logo className="lg:hidden" />
        <div className="hidden min-w-0 flex-1 items-center gap-2 text-sm text-slate-500 lg:flex">{breadcrumb}</div>
        <div className="ml-auto flex items-center gap-2">
          <label className="relative hidden md:block">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input placeholder="Search problems, lectures…" className="h-9 w-64 rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-700 placeholder:text-slate-400 focus:border-brand-300 focus:bg-white focus:outline-none" />
          </label>
          <ThemeToggle />
          <button type="button" aria-label="Notifications" className="relative grid size-9 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            <Bell className="size-[18px]" />
            <span className="absolute top-2 right-2 size-2 rounded-full bg-amber-500 ring-2 ring-white" />
          </button>
          <Avatar initials={student.initials} className="size-8 text-xs lg:hidden" />
        </div>
      </header>

      <nav aria-label="Student mobile" className="flex gap-1 overflow-x-auto border-b border-slate-200/70 bg-white px-4 py-2 lg:hidden">
        {nav.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.target, item.id === 'mastery' ? 'mastery' : undefined)}
            className={cn('cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap', item.id === active ? 'bg-brand-50 text-brand-700' : 'text-slate-600')}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main className="mx-auto w-full max-w-[1320px] px-5 pt-7 pb-28 sm:px-8">{children}</main>
    </div>
  )
}

export function Crumb({ items }: { items: string[] }) {
  return (
    <>
      {items.map((item, i) => (
        <span key={item} className="flex items-center gap-2 truncate">
          {i > 0 && <span className="text-slate-300">/</span>}
          <span className={i === items.length - 1 ? 'font-medium text-slate-800' : ''}>{item}</span>
        </span>
      ))}
    </>
  )
}
