import React, { useEffect, useState } from 'react'
import {
  Sparkles,
  Loader2,
  Cpu,
  AlertTriangle,
  ArrowRightLeft,
  UserPlus,
  CheckCircle2,
  History,
  ArrowRight,
  Target,
} from 'lucide-react'
import { workforceApi } from '../api/client'
import { DEPARTMENTS, formatTimestamp, getDeptStatusBadge } from '../utils/formatters'
import { RiskBadge } from '../components/RiskBadge'

export default function AIInsightsPage({ refreshKey, onSelectEmployee, onMutated }) {
  const [insightsData, setInsightsData] = useState(null)
  const [selectedReportId, setSelectedReportId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [departmentScope, setDepartmentScope] = useState('All')
  const [focusPrompt, setFocusPrompt] = useState('')
  const [executingTaskId, setExecutingTaskId] = useState(null)

  const loadInsights = async () => {
    setLoading(true)
    try {
      const data = await workforceApi.getInsights()
      setInsightsData(data)
      setSelectedReportId(data?.latest?.id || null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadInsights()
  }, [refreshKey])

  const handleGenerate = async (e) => {
    e.preventDefault()
    setGenerating(true)
    try {
      const data = await workforceApi.generateInsights({
        department: departmentScope === 'All' ? null : departmentScope,
        focus: focusPrompt.trim() || null,
      })
      setInsightsData(data)
      setSelectedReportId(data?.latest?.id || null)
      onMutated(
        `Generated fresh AI Workforce Report (${
          data.latest.source === 'gemini_api' ? 'Gemini API' : 'Deterministic Engine'
        }).`
      )
    } finally {
      setGenerating(false)
    }
  }

  const handleExecuteTransfer = async (rec) => {
    setExecutingTaskId(rec.task_id)
    try {
      await workforceApi.updateTask(rec.task_id, { employee_id: rec.to_employee_id })
      // Regenerate fresh report right after transfer so insights reflect updated metrics
      const updated = await workforceApi.generateInsights({
        department: departmentScope === 'All' ? null : departmentScope,
        focus: focusPrompt.trim() || null,
      })
      setInsightsData(updated)
      setSelectedReportId(updated?.latest?.id || null)
      onMutated(
        `Transferred "${rec.task_title}" to ${rec.to_employee_name} and refreshed AI insights.`
      )
    } finally {
      setExecutingTaskId(null)
    }
  }

  const history = insightsData?.history || []
  const activeEntry =
    history.find((h) => h.id === selectedReportId) || insightsData?.latest || null
  const report = activeEntry?.report || null
  const provider = insightsData?.provider

  return (
    <div className="space-y-6">
      {/* Control & Generator Panel */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                AI Workforce Intelligence Brief
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Analyzes live Pandas capacity metrics to explain overload causes, recommend task transfers, and prioritize HR actions.
              </p>
            </div>
          </div>

          {provider && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium bg-slate-50 border-slate-200 text-slate-700">
              <Cpu className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {provider.gemini_configured
                  ? `Gemini API Active (${provider.model})`
                  : 'Deterministic Intelligence Engine (No API Key Needed)'}
              </span>
            </div>
          )}
        </div>

        <form
          onSubmit={handleGenerate}
          className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-4 border-t border-slate-100"
        >
          <div className="md:col-span-3">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Department Scope
            </label>
            <select
              value={departmentScope}
              onChange={(e) => setDepartmentScope(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="All">All Departments (Org-Wide)</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-6">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
              Optional HR Focus Question
            </label>
            <input
              type="text"
              value={focusPrompt}
              onChange={(e) => setFocusPrompt(e.target.value)}
              placeholder="e.g., How can we reduce Engineering burnout before Q4 close?"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm transition-colors disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing Metrics...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate AI Report
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {loading && !report ? (
        <div className="h-64 rounded-xl bg-white border border-slate-200 animate-pulse" />
      ) : report ? (
        <>
          {/* Executive Summary Card */}
          <div className="bg-navy-900 text-white rounded-xl shadow-sm p-6 border border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
                  Scope: {activeEntry.department_scope || 'All Departments'}
                </span>
                <span className="text-xs text-slate-400">
                  Generated {formatTimestamp(activeEntry.generated_at)} · {activeEntry.model}
                </span>
              </div>
              <div className="flex items-center gap-2 bg-navy-800 px-3 py-1 rounded-lg border border-slate-700">
                <span className="text-xs text-slate-400">Workforce Health Index</span>
                <span className="text-sm font-bold text-white tabular-nums">
                  {report.health_score}/100
                </span>
              </div>
            </div>
            <h3 className="text-sm font-semibold text-indigo-300 uppercase tracking-wider mb-2">
              Executive Risk Summary
            </h3>
            <p className="text-sm text-slate-100 leading-relaxed">{report.executive_summary}</p>
            {report.focus_response && (
              <div className="mt-4 p-3.5 rounded-lg bg-navy-800/90 border border-indigo-500/30 text-xs text-indigo-100 leading-relaxed">
                <span className="font-semibold text-indigo-300">Targeted HR Response: </span>
                {report.focus_response}
              </div>
            )}
          </div>

          {/* Priority Actions for HR Managers */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Priority Actions for HR Managers
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(report.priority_actions || []).map((action, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200 p-4 bg-slate-50/40 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          action.priority?.startsWith('P1')
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {action.priority}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {action.department}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900">{action.title}</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{action.detail}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 text-[11px] text-emerald-700 font-medium">
                    Expected Impact: {action.expected_impact}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Department-Level Risk Summaries + Overload Causes */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Department-Level Risk Summaries
              </h3>
              <div className="space-y-3">
                {(report.department_summaries || []).map((d) => (
                  <div
                    key={d.department}
                    className="rounded-lg border border-slate-200/80 p-3.5 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-sm font-semibold text-slate-900">
                        {d.department}{' '}
                        <span className="text-indigo-700 tabular-nums">
                          ({d.avg_utilization}%)
                        </span>
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getDeptStatusBadge(
                          d.status
                        )}`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{d.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-orange-500" />
                Root Causes Behind Workload Overload
              </h3>
              <div className="space-y-3">
                {(report.overload_causes || []).length === 0 ? (
                  <p className="text-xs text-emerald-700 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    No systemic overload causes detected in this scope.
                  </p>
                ) : (
                  (report.overload_causes || []).map((c, idx) => (
                    <div key={idx} className="rounded-lg border border-slate-200/80 p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-sm font-semibold text-slate-900">{c.cause}</span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            c.severity === 'Critical'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : c.severity === 'High'
                              ? 'bg-orange-50 text-orange-700 border border-orange-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {c.severity}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{c.evidence}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Suggested Task Redistribution (Actionable) */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ArrowRightLeft className="w-4 h-4 text-indigo-600" />
                  AI Suggested Task Redistribution
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Apply recommended transfers directly to relieve overloaded employees
                </p>
              </div>
            </div>
            {(report.redistribution_recommendations || []).length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                No intra-department transfers available for the selected scope.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {(report.redistribution_recommendations || []).map((rec) => (
                  <div
                    key={rec.task_id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {rec.department}
                        </span>
                        <span className="text-sm font-semibold text-slate-900">
                          {rec.task_title}
                        </span>
                        <span className="text-xs font-medium text-indigo-700 tabular-nums">
                          ({rec.estimated_hours}h)
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 flex items-center gap-1.5 flex-wrap">
                        <span>{rec.from_employee_name}</span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span className="font-medium text-emerald-700">
                          {rec.to_employee_name}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span>{rec.impact_summary}</span>
                      </p>
                    </div>
                    <button
                      disabled={executingTaskId === rec.task_id}
                      onClick={() => handleExecuteTransfer(rec)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm shrink-0 disabled:opacity-60"
                    >
                      {executingTaskId === rec.task_id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                      )}
                      Execute Transfer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Overloaded Employees Spotlight + Staffing Recommendations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-sm font-semibold text-slate-900">
                  Employees with Excessive Workloads
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click an employee to inspect or edit their workload directly
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {(report.overloaded_employees || []).map((emp) => (
                  <div
                    key={emp.employee_id}
                    onClick={() => onSelectEmployee(emp.employee_id)}
                    className="p-4 hover:bg-slate-50 cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold text-slate-900">{emp.name}</span>
                        <span className="text-xs text-slate-500 ml-2">
                          {emp.role} · {emp.department}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-rose-700 tabular-nums">
                          {emp.workload_utilization}%
                        </span>
                        <RiskBadge level={emp.risk_level} />
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">{emp.recommended_action}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                Staffing & Headcount Recommendations
              </h3>
              <div className="space-y-3">
                {(report.staffing_recommendations || []).map((s) => (
                  <div
                    key={s.department}
                    className="rounded-lg border border-slate-200/80 p-3.5 bg-slate-50/40"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-semibold text-slate-900">{s.department}</span>
                      <div className="flex items-center gap-2">
                        {s.recommended_fte > 0 && (
                          <span className="text-xs font-bold text-indigo-700 tabular-nums">
                            +{s.recommended_fte} FTE
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            s.urgency === 'Immediate'
                              ? 'bg-rose-100 text-rose-800'
                              : s.urgency === 'Near-Term'
                              ? 'bg-orange-100 text-orange-800'
                              : s.urgency === 'Optimize First'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {s.urgency}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{s.rationale}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Report History Switcher */}
          {history.length > 1 && (
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-3">
                <History className="w-4 h-4 text-slate-400" />
                Saved AI Report History
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setSelectedReportId(item.id)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      item.id === activeEntry.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    #{item.id} · {item.department_scope || 'All'} ·{' '}
                    {formatTimestamp(item.generated_at)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  )
}
