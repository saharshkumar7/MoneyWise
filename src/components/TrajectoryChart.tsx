import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDate, formatShortDate } from '../lib/dates.ts'
import { formatINR } from '../lib/format.ts'
import type { TrajectoryPoint } from '../lib/simulator.ts'

const CURRENT = '#94a3b8'
const PLAN = '#4f46e5'
const INK = '#526077'

const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })
const axisRupees = (value: number) => (value < 10_000 ? formatINR(value) : `₹${compact.format(value)}`)

function Key({ color, label }: { color: string; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className="h-0.5 w-5 rounded-full" style={{ background: color }} />
      {label}
    </li>
  )
}

function PointTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: TrajectoryPoint }[] }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-lg">
      <p className="font-semibold">{formatDate(point.date)}</p>
      <p className="text-muted">Your plan: {formatINR(point.simulated)}</p>
      <p className="text-muted">Current pace: {formatINR(point.current)}</p>
    </div>
  )
}

export default function TrajectoryChart({ points, target }: { points: TrajectoryPoint[]; target: number }) {
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <Key color={CURRENT} label="Current pace" />
        <Key color={PLAN} label="Your plan" />
      </ul>
      <div className="h-64" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 24, right: 16, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tick={{ fill: INK, fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: '#cbd5e1' }}
              minTickGap={40}
              tickMargin={8}
            />
            <YAxis
              domain={[0, target]}
              tickCount={5}
              tickFormatter={axisRupees}
              tick={{ fill: INK, fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={58}
            />
            <Tooltip content={<PointTooltip />} cursor={{ stroke: '#cbd5e1' }} />
            <ReferenceLine
              y={target}
              stroke={INK}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              label={{
                value: `Goal ${formatINR(target)}`,
                position: 'insideTopLeft',
                dy: -22,
                fill: INK,
                fontSize: 12,
              }}
            />
            <Line dataKey="current" stroke={CURRENT} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line dataKey="simulated" stroke={PLAN} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
