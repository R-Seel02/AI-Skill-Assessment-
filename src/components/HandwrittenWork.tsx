import { cn } from '../lib/cn'

export type LineMark = 'check' | 'error' | 'carry' | 'none'

type Props = {
  prompt: string
  lines: string[]
  label?: string
  author?: string
  highlight?: number
  marks?: LineMark[]
  scanning?: boolean
  className?: string
}

const LINE_START = 168
const LINE_GAP = 68

/**
 * A rendered "photo" of handwritten work on lined paper. Used as the uploaded-image
 * preview throughout the prototype so highlights can be aligned to individual lines.
 */
export function HandwrittenWork({ prompt, lines, label = '4)', author = 'Maya R.', highlight, marks, scanning, className }: Props) {
  const height = LINE_START + lines.length * LINE_GAP + 40
  const rules = Math.floor(height / 34)

  return (
    <div className={cn('relative overflow-hidden rounded-xl bg-slate-200/70 p-4 sm:p-6', className)}>
      <div className="relative mx-auto max-w-[520px] rotate-[-0.6deg] rounded-[3px] bg-[#fffdf8] shadow-[0_10px_30px_-10px_rgb(15_23_42/0.35),0_2px_6px_rgb(15_23_42/0.08)]">
        <svg viewBox={`0 0 520 ${height}`} className="block h-auto w-full" role="img" aria-label={`Handwritten work: ${lines.join('; ')}`}>
          {Array.from({ length: rules }, (_, i) => (
            <line key={i} x1="0" x2="520" y1={40 + i * 34} y2={40 + i * 34} stroke="#d9e4f3" strokeWidth="1" />
          ))}
          <line x1="62" x2="62" y1="0" y2={height} stroke="#f1bcbc" strokeWidth="1.2" />
          {[90, height / 2, height - 90].map((y) => (
            <circle key={y} cx="22" cy={y} r="7" fill="#e7ebf1" />
          ))}

          <g fontFamily="Caveat, cursive" fill="#2c3343">
            <text x="330" y="66" fontSize="24" opacity="0.75">
              {author}
            </text>
            <text x="76" y="118" fontSize="30" fontWeight="600">
              {label} Solve:
            </text>
            <text x="178" y="118" fontSize="30">
              {prompt}
            </text>
            <path d="M 176 128 q 120 6 260 -2" stroke="#2c3343" strokeWidth="1.4" fill="none" opacity="0.6" />

            {lines.map((line, i) => {
              const y = LINE_START + i * LINE_GAP + 26
              const x = 92 + ((i * 7) % 13)
              const isLast = i === lines.length - 1
              const isHighlighted = highlight === i
              const w = line.length * 15.5 + 20
              return (
                <g key={i}>
                  {isHighlighted && (
                    <g>
                      <rect x={x - 14} y={y - 40} width={w + 8} height="56" rx="10" fill="#fbbf24" opacity="0.22" />
                      <rect x={x - 14} y={y - 40} width={w + 8} height="56" rx="10" fill="none" stroke="#e8890c" strokeWidth="2" strokeDasharray="6 5" />
                    </g>
                  )}
                  <text x={x} y={y} fontSize="36" transform={`rotate(${i % 2 ? -0.7 : 0.5} ${x} ${y})`}>
                    {line}
                  </text>
                  {isLast && <rect x={x - 10} y={y - 34} width={w - 4} height="48" rx="4" fill="none" stroke="#2c3343" strokeWidth="1.6" transform={`rotate(-1 ${x} ${y})`} />}
                  {marks?.[i] && marks[i] !== 'none' && <Mark kind={marks[i]} y={y - 12} />}
                  {isHighlighted && (
                    <g transform={`translate(${Math.min(x + w + 4, 452)} ${y - 26})`}>
                      <rect width="60" height="26" rx="13" fill="#e8890c" />
                      <text x="30" y="18" fontSize="14" textAnchor="middle" fill="white" fontFamily="Inter, sans-serif" fontWeight="600">
                        Step {i + 1}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
          </g>
        </svg>

        {scanning && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[3px]">
            <div className="absolute inset-0 bg-brand-500/[0.04]" />
            <div className="absolute inset-x-0 h-14 -translate-y-1/2 animate-scan bg-gradient-to-b from-transparent via-brand-400/25 to-transparent">
              <div className="absolute inset-x-0 top-1/2 h-px bg-brand-500/80 shadow-[0_0_12px_2px_rgb(60_108_241/0.6)]" />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Mark({ kind, y }: { kind: LineMark; y: number }) {
  if (kind === 'check') {
    return (
      <g transform={`translate(40 ${y})`}>
        <circle r="11" fill="#10b981" />
        <path d="M -5 0 l 3.5 3.5 l 6.5 -7" stroke="white" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    )
  }
  if (kind === 'error') {
    return (
      <g transform={`translate(40 ${y})`}>
        <circle r="11" fill="#e8890c" />
        <path d="M 0 -5.5 v 6" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
        <circle cy="5" r="1.4" fill="white" />
      </g>
    )
  }
  return (
    <g transform={`translate(40 ${y})`}>
      <circle r="10" fill="white" stroke="#94a3b8" strokeWidth="1.6" />
      <path d="M -4.5 0 h 9" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
    </g>
  )
}
