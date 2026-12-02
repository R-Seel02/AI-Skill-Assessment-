import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react'
import { useState } from 'react'
import { SCREENS, type Screen } from '../data'
import { cn } from '../lib/cn'

/** Floating switcher for jumping between the prototype screens. */
export function PrototypeNav({ current, onChange }: { current: Screen; onChange: (s: Screen) => void }) {
  const [open, setOpen] = useState(false)
  const index = SCREENS.findIndex((s) => s.id === current)
  const go = (delta: number) => onChange(SCREENS[(index + delta + SCREENS.length) % SCREENS.length].id)

  return (
    <div className="theme-fixed fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
      {open && (
        <div className="absolute bottom-full left-1/2 mb-2 w-[300px] -translate-x-1/2 animate-fade-up rounded-2xl border border-slate-700 bg-slate-900 p-2 text-sm text-slate-200 shadow-float">
          {(['Instructor', 'Student'] as const).map((persona) => (
            <div key={persona} className="py-1">
              <p className="px-3 pt-1 pb-1.5 text-[11px] font-medium tracking-wide text-slate-500 uppercase">{persona === 'Instructor' ? 'Instructor / Faculty (Part A)' : 'Student (Part B)'}</p>
              {SCREENS.filter((s) => s.persona === persona).map((s) => {
                const n = SCREENS.indexOf(s) + 1
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onChange(s.id)
                      setOpen(false)
                    }}
                    className={cn('flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left', s.id === current ? 'bg-white/10 text-white' : 'hover:bg-white/5')}
                  >
                    <span className={cn('grid size-5 place-items-center rounded-md text-[11px] font-semibold', s.id === current ? 'bg-brand-500 text-white' : 'bg-slate-800 text-slate-400')}>{n}</span>
                    {s.label}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900/95 p-1 text-white shadow-float backdrop-blur">
        <button type="button" onClick={() => go(-1)} aria-label="Previous screen" className="grid size-8 cursor-pointer place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white">
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium hover:bg-white/10">
          <LayoutGrid className="size-3.5 text-brand-300" />
          <span className="text-slate-400 tabular-nums">
            {index + 1}/{SCREENS.length}
          </span>
          <span className="whitespace-nowrap">{SCREENS[index].label}</span>
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Next screen" className="grid size-8 cursor-pointer place-items-center rounded-full text-slate-300 hover:bg-white/10 hover:text-white">
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  )
}
