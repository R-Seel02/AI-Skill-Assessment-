import { AlertTriangle, Bell, CalendarClock, CheckCheck, ClipboardCheck, FileBarChart, Hourglass, Map, MessageSquareWarning, Sparkles } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { api, type AppNotification, type NotificationKind } from '../api'
import { cn } from '../lib/cn'
import { useApi } from '../lib/useApi'
import { navigate } from '../router'

const kindIcon: Record<NotificationKind, { icon: typeof Bell; tone: string }> = {
  feedback: { icon: Sparkles, tone: 'bg-brand-50 text-brand-600' },
  due: { icon: CalendarClock, tone: 'bg-amber-50 text-amber-600' },
  review: { icon: Hourglass, tone: 'bg-violet-50 text-violet-600' },
  dispute: { icon: MessageSquareWarning, tone: 'bg-rose-50 text-rose-600' },
  setup: { icon: Map, tone: 'bg-brand-50 text-brand-600' },
  report: { icon: FileBarChart, tone: 'bg-emerald-50 text-emerald-600' },
  info: { icon: AlertTriangle, tone: 'bg-amber-50 text-amber-600' },
}

/**
 * Bell button and panel in the top bar, shared by both roles. The unread dot only
 * shows while something is unread. Opening an item marks it read and goes to it.
 */
export function Notifications() {
  const list = useApi(() => api.listNotifications(), [])
  const { setData, reload } = list
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const items = list.data ?? []
  const unread = items.filter((n) => !n.read).length

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const toggle = () => {
    if (!open) reload()
    setOpen((o) => !o)
  }

  const markRead = async (ids?: string[]) => {
    setError(null)
    try {
      setData(await api.markNotificationsRead(ids))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update notifications')
    }
  }

  const openItem = async (n: AppNotification) => {
    if (!n.read) await markRead([n.id])
    setOpen(false)
    navigate(n.target)
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
        aria-controls={panelId}
        className={cn('relative grid size-9 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800', open && 'bg-slate-100 text-slate-800')}
      >
        <Bell className="size-[18px]" />
        {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-amber-500 ring-2 ring-white" aria-hidden />}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-4 top-[4.25rem] z-50 animate-fade-up overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-float sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[380px]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">Notifications</p>
              <p className="text-xs text-slate-500">{unread ? `${unread} unread` : 'You’re all caught up'}</p>
            </div>
            {unread > 0 && (
              <button type="button" onClick={() => markRead()} className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50">
                <CheckCheck className="size-3.5" aria-hidden /> Mark all as read
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="border-b border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}

          {list.loading && !list.data ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">Loading…</p>
          ) : list.error && !list.data ? (
            <p role="alert" className="px-4 py-8 text-center text-sm text-rose-700">
              Could not load notifications.
            </p>
          ) : items.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <ClipboardCheck className="mx-auto size-6 text-slate-300" aria-hidden />
              <p className="mt-2 text-sm text-slate-500">No notifications yet.</p>
            </div>
          ) : (
            <ul className="max-h-[min(420px,70vh)] divide-y divide-slate-100 overflow-y-auto">
              {items.map((n) => {
                const { icon: Icon, tone } = kindIcon[n.kind]
                return (
                  <li key={n.id}>
                    <button type="button" onClick={() => openItem(n)} className={cn('flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-slate-50', !n.read && 'bg-brand-50/40')}>
                      <span className={cn('mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg', tone)}>
                        <Icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className={cn('text-sm text-slate-900', !n.read && 'font-semibold')}>{n.title}</span>
                          {!n.read && (
                            <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600">
                              <span className="sr-only">Unread</span>
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-snug text-slate-500">{n.body}</span>
                        <span className="mt-1 block text-xs text-slate-400">{n.when}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
