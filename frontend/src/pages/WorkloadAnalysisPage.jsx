import React, { useEffect, useState } from 'react'
import {
  AlertOctagon,
  Building2,
  Scale,
  Clock,
  ArrowRightLeft,
  CheckCircle2,
  Loader2,
  ArrowRight,
} from 'lucide-react'
import { workforceApi } from '../api/client'
import { RiskBadge, UtilizationBar } from '../components/RiskBadge'
import { getDeptStatusBadge } from '../utils/formatters'

export default function WorkloadAnalysisPage({ refreshKey, onSelectEmployee, onMutated }) {
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [executingTaskId, setExecutingTaskId] = useState(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    workforceApi
      .getWorkloadAnalysis()
      .then((data) => {
        if (active) setAnalysis(data)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  const handleExecuteTransfer = async (rec) => {
    setExecutingTaskId(rec.task_id)
    try {
      await workforceApi.updateTask(rec.task_id, { employee_id: rec.to_employee_id })
      onMutated(
        `Reassigned "${rec.task_title}" (${rec.estimated_hours}h) from ${rec.from_employee_name} to ${rec.to_employee_name}.`
      )
    } finally {
      setExecutingTaskId(null)
    }
  }

  if (loading && !analysis) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    )
  }

  if (!analysis) return null

  const {
    summary,
    employees_exceeding_capacity,
    understaffed_departments,
    uneven_distribution,
    overdue_analysis,
    redistribution_suggestions,
    thresholds,
  } = analysis

  return (
    <div className="space-y-6">
      {/* Engine Summary KPI Banner */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <AlertOctagon className="w-4 h-4 text-rose-600" />
            Exceeding 100% Capacity
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {summary.exceeding_capacity_count}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {summary.high_risk_count} total in High/Critical tier
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Building2 className="w-4 h-4 text-orange-500" />
            Capacity-Strained Depts
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {summary.understaffed_departments_count}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Insufficient available capacity
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Scale className="w-4 h-4 text-amber-500" />
            Uneven Distribution
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {summary.imbalanced_departments_count}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Depts with high workload spread
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Clock className="w-4 h-4 text-rose-600" />
            Overdue Backlog
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {summary.total_overdue_tasks}{' '}
            <span className="text-sm font-medium text-slate-500">
              ({summary.total_overdue_hours}h)
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Workforce Health Score: {summary.workforce_health_score}/100
          </div>
        </div>
      </div>

      {/* Formula transparency banner */}
      <div className="rounded-xl bg-navy-900 text-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs">
          <span className="font-semibold text-white">Risk Engine Formula: </span>
          <code className="px-2 py-0.5 rounded bg-navy-800 text-indigo-300 font-mono">
            Utilization = (Active Task Hours / Estimated Weekly Capacity) × 100
          </code>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
            Low &lt; {thresholds.low_max}%
          </span>
          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
            Moderate {thresholds.low_max}–{thresholds.moderate_max}%
          </span>
          <span className="px-2 py-0.5 rounded bg-orange-500/20 text-orange-300">
            High {thresholds.moderate_max}–{thresholds.high_max}%
          </span>
          <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
            Critical &gt; {thresholds.high_max}%
          </span>
        </div>
      </div>

      {/* Interactive Task Redistribution Planner */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-indigo-600" />
              Automated Task Redistribution Planner
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Executable intra-department transfers matched by spare capacity. Click "Reassign Now" to apply live.
            </p>
          </div>
          <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full">
            {redistribution_suggestions.length} Recommended Transfers
          </span>
        </div>

        {redistribution_suggestions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            No safe intra-department task transfers remain. Consider reviewing staffing capacity or completing active tasks.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {redistribution_suggestions.map((rec) => {
              const busy = executingTaskId === rec.task_id
              return (
                <div
                  key={rec.task_id}
                  className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {rec.department}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">
                        {rec.task_title}
                      </span>
                      <span className="text-xs font-medium text-indigo-700 tabular-nums">
                        {rec.estimated_hours}h
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 tabular-nums">
                      <span className="font-medium text-rose-700">
                        {rec.from_employee_name} ({rec.from_utilization_before}% → {rec.from_utilization_after}%)
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-medium text-emerald-700">
                        {rec.to_employee_name} ({rec.to_utilization_before}% → {rec.to_utilization_after}%)
                      </span>
                    </div>
                  </div>

                  <button
                    disabled={busy}
                    onClick={() => handleExecuteTransfer(rec)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm shrink-0 disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                    )}
                    Reassign Now
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* 2-Column Diagnostic Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Employees Exceeding Capacity */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              1. Employees Exceeding Capacity (&gt;100%)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Employees with active workload hours exceeding their estimated weekly capacity
            </p>
          </div>
          {employees_exceeding_capacity.length === 0 ? (
            <div className="p-6 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              All employees are currently within 100% weekly capacity.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {employees_exceeding_capacity.map((e) => (
                <div
                  key={e.id}
                  onClick={() => onSelectEmployee(e.id)}
                  className="px-5 py-3.5 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{e.name}</div>
                    <div className="text-xs text-slate-500">
                      {e.role} · {e.department} ·{' '}
                      <span className="text-rose-600 font-medium tabular-nums">
                        +{Math.abs(e.capacity_delta)}h over cap
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <UtilizationBar value={e.workload_utilization} />
                    <RiskBadge level={e.risk_level} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 2. Departments with Insufficient Capacity */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              2. Departments with Insufficient Capacity
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Departments operating near or above sustainable 85–90% utilization
            </p>
          </div>
          {understaffed_departments.length === 0 ? (
            <div className="p-6 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              No departments are currently operating in a capacity deficit.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {understaffed_departments.map((d) => (
                <div key={d.department} className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{d.department}</span>
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${getDeptStatusBadge(
                        d.status
                      )}`}
                    >
                      {d.status}
                    </span>
                  </div>
                  <UtilizationBar value={d.avg_utilization} />
                  <div className="grid grid-cols-3 gap-2 text-xs text-slate-600 tabular-nums pt-1">
                    <div>
                      Assigned: <strong>{d.total_assigned_hours}h</strong>
                    </div>
                    <div>
                      Capacity: <strong>{d.total_capacity_hours}h</strong>
                    </div>
                    <div>
                      Gap: <strong className="text-rose-600">{d.sustainable_gap_hours}h</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Uneven Workload Distribution */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              3. Uneven Workload Distribution Diagnostics
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Intra-department utilization variance and min-to-max spread
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {uneven_distribution.map((d) => (
              <div key={d.department} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-900">{d.department}</div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    Range: {d.min_utilization}% – {d.max_utilization}% (Spread {d.utilization_spread}%)
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-900 tabular-nums">
                    σ = {d.std_utilization}%
                  </div>
                  <span
                    className={`inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      d.imbalance_level === 'High'
                        ? 'bg-rose-50 text-rose-700'
                        : d.imbalance_level === 'Moderate'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {d.imbalance_level}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Overdue Task Risk Queue */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-900">
              4. High-Priority Overdue Task Queue ({overdue_analysis.total_overdue_tasks})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Overdue deliverables actively inflating utilization across departments
            </p>
          </div>
          {overdue_analysis.overdue_tasks.length === 0 ? (
            <div className="p-6 text-xs text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              Zero overdue tasks across the organization.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {overdue_analysis.overdue_tasks.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onSelectEmployee(t.employee_id)}
                  className="px-5 py-3 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{t.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {t.employee_name} · {t.employee_department} · Due {t.due_date}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-xs font-semibold text-rose-700">{t.estimated_hours}h</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                      {t.priority}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
