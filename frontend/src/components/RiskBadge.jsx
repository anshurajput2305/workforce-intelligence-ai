import React from 'react'
import { RISK_COLORS, getUtilizationBarColor } from '../utils/formatters'

export function RiskBadge({ level }) {
  const style = RISK_COLORS[level] || RISK_COLORS.Low
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${style.bg} ${style.text} ${style.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {level}
    </span>
  )
}

export function UtilizationBar({ value, showLabel = true }) {
  const pct = Math.min(100, Math.max(0, (value / 140) * 100))
  const barColor = getUtilizationBarColor(value)
  return (
    <div className="flex items-center gap-2.5 min-w-[115px]">
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span
          className={`text-xs font-semibold tabular-nums w-12 text-right ${
            value > 110
              ? 'text-rose-700'
              : value >= 90
              ? 'text-orange-700'
              : value >= 70
              ? 'text-slate-700'
              : 'text-emerald-700'
          }`}
        >
          {Number(value).toFixed(1)}%
        </span>
      )}
    </div>
  )
}
