import { useState } from 'react'
import { Pie, PieChart, ResponsiveContainer, Sector, Tooltip, type PieSectorShapeProps } from 'recharts'
import { formatINR } from '../lib/format.ts'
import type { CategorySlice } from '../types/finance.ts'
import { chartOrder, colorOf } from './categories.tsx'
import { cn } from './ui.tsx'

const share = (pct: number) => (pct < 1 ? '<1%' : `${Math.round(pct)}%`)

function SliceTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: CategorySlice }[] }) {
  const slice = payload?.[0]?.payload
  if (!active || !slice) return null
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold">{slice.category}</p>
      <p className="text-muted">
        {formatINR(slice.amount)} · {share(slice.sharePct)}
      </p>
    </div>
  )
}

export default function CategoryChart({
  slices,
  total,
  onSelect,
}: {
  /** Largest first. */
  slices: CategorySlice[]
  total: number
  onSelect: (category: string) => void
}) {
  const [hovered, setHovered] = useState<string | null>(null)
  const data = [...slices].sort((a, b) => chartOrder(a.category) - chartOrder(b.category))

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative size-52 shrink-0" aria-hidden>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn('font-bold', total < 100_000 ? 'text-xl' : 'text-sm')}>{formatINR(total)}</span>
          <span className="text-xs text-muted">total spent</span>
        </div>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart accessibilityLayer={false}>
            <Pie
              data={data}
              dataKey="amount"
              nameKey="category"
              rootTabIndex={-1}
              innerRadius="68%"
              outerRadius="96%"
              paddingAngle={0}
              stroke={data.length > 1 ? '#fff' : 'none'}
              strokeWidth={3}
              isAnimationActive={false}
              onMouseEnter={(slice) => setHovered(String(slice.name))}
              onMouseLeave={() => setHovered(null)}
              shape={(props: PieSectorShapeProps) => {
                const name = String(props.name)
                return (
                  <Sector
                    {...props}
                    cornerRadius={3}
                    fill={colorOf(name)}
                    opacity={hovered && hovered !== name ? 0.35 : 1}
                  />
                )
              }}
            />
            <Tooltip content={<SliceTooltip />} wrapperStyle={{ zIndex: 10 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="w-full min-w-0 flex-1">
        {slices.map((slice) => (
          <li key={slice.category}>
            <button
              type="button"
              onClick={() => onSelect(slice.category)}
              onMouseEnter={() => setHovered(slice.category)}
              onMouseLeave={() => setHovered(null)}
              className={cn(
                'flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm',
                hovered === slice.category && 'bg-slate-100',
              )}
            >
              <span className="size-3 shrink-0 rounded" style={{ background: colorOf(slice.category) }} />
              <span className="min-w-0 flex-1 truncate font-medium">{slice.category}</span>
              <span className="text-muted">{share(slice.sharePct)}</span>
              <span className="min-w-20 shrink-0 text-right font-semibold">{formatINR(slice.amount)}</span>
              <span className="sr-only">Show entries</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
