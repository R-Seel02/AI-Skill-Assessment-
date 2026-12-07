import katex from 'katex'
import { AlertTriangle, Loader2, LogOut, Moon, Sun } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react'
import { cn } from '../lib/cn'
import { navigate } from '../router'
import { useSession } from '../session'

export function Card({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-2xl border border-slate-200/80 bg-white shadow-card', className)} {...rest}>
      {children}
    </div>
  )
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
  className,
}: {
  title: ReactNode
  subtitle?: ReactNode
  action?: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-4 px-6 pt-5', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && <div className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">{icon}</div>}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="max-w-full shrink-0">{action}</div>}
    </div>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'success' | 'warning' | 'warning-outline'
type ButtonSize = 'sm' | 'md' | 'lg' | 'xl'

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-600 text-white shadow-sm shadow-brand-900/10 hover:bg-brand-700 active:bg-brand-800 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none',
  secondary:
    'border border-slate-200 bg-white text-slate-700 shadow-sm shadow-slate-900/[0.03] hover:border-slate-300 hover:bg-slate-50 disabled:text-slate-400',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:text-slate-300',
  success:
    'bg-teal-600 text-white shadow-sm shadow-teal-900/10 hover:bg-teal-700 active:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-400',
  warning:
    'bg-amber-500 text-white shadow-sm shadow-amber-900/10 hover:bg-amber-600 active:bg-amber-700 disabled:bg-slate-200 disabled:text-slate-400',
  'warning-outline':
    'border-2 border-amber-300 bg-amber-50 text-amber-800 hover:border-amber-400 hover:bg-amber-100 disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-[13px]',
  md: 'h-10 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-5 text-[15px]',
  xl: 'h-14 gap-2.5 rounded-2xl px-6 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap transition-colors disabled:cursor-not-allowed [&_svg]:size-[1.1em] [&_svg]:shrink-0',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export type Tone = 'brand' | 'slate' | 'success' | 'warning' | 'danger' | 'violet'
const badgeTones: Record<Tone, string> = {
  brand: 'bg-brand-50 text-brand-700 ring-brand-200/70',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
  success: 'bg-teal-50 text-teal-700 ring-teal-200/80',
  warning: 'bg-amber-50 text-amber-800 ring-amber-200',
  danger: 'bg-rose-50 text-rose-700 ring-rose-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
}

export function Badge({ tone = 'slate', className, children, icon }: { tone?: Tone; className?: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium max-w-full sm:whitespace-nowrap ring-1 ring-inset [&_svg]:size-3.5', badgeTones[tone], className)}>
      {icon}
      {children}
    </span>
  )
}

/** Renders a LaTeX string with KaTeX. Invalid input degrades to red source text instead of throwing. */
export function Tex({ children, display = false, className }: { children: string; display?: boolean; className?: string }) {
  const html = useMemo(() => katex.renderToString(children, { displayMode: display, throwOnError: false, strict: 'ignore' }), [children, display])
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
}

export function ProgressBar({ value, tone = 'brand', className }: { value: number; tone?: 'brand' | 'success' | 'warning'; className?: string }) {
  const fill = tone === 'success' ? 'bg-teal-500' : tone === 'warning' ? 'bg-amber-400' : 'bg-brand-600'
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-300', fill)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function CircularProgress({ value, size = 120, stroke = 10, label, sublabel }: { value: number; size?: number; stroke?: number; label?: ReactNode; sublabel?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-slate-100)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--color-brand-600)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{label ?? `${value}%`}</span>
        {sublabel && <span className="text-[11px] font-medium text-slate-500">{sublabel}</span>}
      </div>
    </div>
  )
}

export function Logo({ className }: { className?: string }) {
  // Unique per instance: a shell can render the logo twice, and a gradient defined inside a hidden copy would not paint.
  const gradientId = useId()
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 64 64" className="size-8 shrink-0 drop-shadow-sm" aria-hidden>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2fb57a" />
            <stop offset="1" stopColor="#137049" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="19" fill={`url(#${gradientId})`} />
        <path d="M31 50.5C30.7 42.5 31.4 36.5 34.6 30.2" fill="none" stroke="white" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M33.2 31.5C33.6 22 40 16 49.5 15C49.8 25.5 43 31.6 33.2 31.5Z" fill="white" />
        <path d="M31.2 41.5C30.4 34.6 25.2 30 16.5 30C16.4 37.4 22.4 41.8 31.2 41.5Z" fill="#bdeccf" />
        <circle cx="18.5" cy="17.5" r="2.6" fill="#b9f2d3" />
        <path d="M44 46.5h7.5M47.75 42.75v7.5" stroke="#b9f2d3" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
      <span className="text-[17px] font-semibold tracking-tight text-slate-900">
        Ever<span className="text-brand-600">grow</span>
      </span>
    </div>
  )
}

export function Avatar({ initials, className, tone = 'brand' }: { initials: string; className?: string; tone?: 'brand' | 'slate' | 'violet' }) {
  const tones = { brand: 'bg-brand-100 text-brand-700', slate: 'bg-slate-200 text-slate-600', violet: 'bg-violet-100 text-violet-700' }
  return <span className={cn('grid size-9 shrink-0 place-items-center rounded-full text-[13px] font-semibold', tones[tone], className)}>{initials}</span>
}

/** Segmented control used for view toggles (e.g. CLOs | Skills). */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex rounded-xl bg-slate-100 p-1">
      {options.map(([id, text]) => (
        <button
          key={id}
          role="tab"
          type="button"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={cn('cursor-pointer rounded-lg px-3 py-1 text-[13px] font-medium whitespace-nowrap', value === id ? 'bg-white text-slate-900 shadow-card' : 'text-slate-500 hover:text-slate-800')}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** A centered modal dialog. Escape closes it; focus moves into it and back to where it was. */
export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const first = ref.current?.querySelector<HTMLElement>('button, [href], input, select, textarea')
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab' && ref.current) {
        const items = Array.from(ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input, select, textarea'))
        if (items.length === 0) return
        const [head, tail] = [items[0], items[items.length - 1]]
        if (e.shiftKey && document.activeElement === head) {
          e.preventDefault()
          tail.focus()
        } else if (!e.shiftKey && document.activeElement === tail) {
          e.preventDefault()
          head.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus()
    }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="modal-title" className="w-full max-w-md animate-fade-up rounded-2xl bg-white p-6 shadow-float" onClick={(e) => e.stopPropagation()}>
        <h2 id="modal-title" className="text-lg font-semibold text-slate-900">
          {title}
        </h2>
        {children}
      </div>
    </div>
  )
}

/* ---------------- Loading, errors, session ---------------- */

/** Placeholder shown while a page's data loads. */
export function Loading({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" className={cn('flex items-center justify-center gap-2 py-24 text-sm text-slate-500', className)}>
      <Loader2 className="size-4 animate-spin text-brand-600" aria-hidden /> {label}
    </div>
  )
}

/** Shown when an API call fails, with a way to try again. */
export function ErrorPanel({ error, onRetry, className }: { error: Error; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn('mx-auto mt-10 max-w-lg rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900', className)}>
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle className="size-4" aria-hidden /> Something went wrong
      </p>
      <p className="mt-1 text-rose-800">{error.message}. Check your connection and try again.</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

/** Renders loading and error states, then `children` with the loaded data. */
export function Async<T>({ state, children, label }: { state: { data: T | undefined; error: Error | undefined; reload: () => void }; children: (data: T) => ReactNode; label?: string }) {
  if (state.error) return <ErrorPanel error={state.error} onRetry={state.reload} />
  if (state.data === undefined) return <Loading label={label} />
  return <>{children(state.data)}</>
}

export function SignOutButton({ className }: { className?: string }) {
  const { signOut } = useSession()
  return (
    <button
      type="button"
      aria-label="Sign out"
      title="Sign out"
      onClick={async () => {
        await signOut()
        navigate({ name: 'sign-in' })
      }}
      className={cn('grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800', className)}
    >
      <LogOut className="size-[18px]" />
    </button>
  )
}

/** First focusable element on every page: jumps keyboard users past the navigation. */
export function SkipLink() {
  return (
    <a href="#main" onClick={(e) => {
        e.preventDefault()
        document.getElementById('main')?.focus()
      }} className="sr-only z-[70] rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
      Skip to main content
    </a>
  )
}

/* ---------------- Theme ---------------- */

type Theme = 'light' | 'dark'

function applyTheme(t: Theme) {
  document.documentElement.classList.toggle('dark', t === 'dark')
}

// The mockup always opens in light mode.
if (typeof document !== 'undefined') applyTheme('light')

/** Light/dark switch shown in the app headers. */
export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'))
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  return (
    <button
      type="button"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => {
        applyTheme(next)
        setTheme(next)
      }}
      className={cn('grid size-9 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800', className)}
    >
      {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  )
}
