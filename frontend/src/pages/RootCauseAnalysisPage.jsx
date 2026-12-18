import React, { useCallback, useEffect, useState } from 'react'
import {
  SearchCheck,
  Sparkles,
  Loader2,
  Cpu,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Users,
  Clock,
  Layers,
  Target,
  FileText,
  History,
  Printer,
  ChevronRight,
  BarChart3,
} from 'lucide-react'
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts'
import { workforceApi } from '../api/client'
import { RiskBadge, UtilizationBar } from '../components/RiskBadge'
import { formatTimestamp, getDeptStatusBadge } from '../utils/formatters'

function impactBadgeClasses(level) {
  switch (level) {
    case 'Critical':
      return 'bg-rose-50 text-rose-700 border-rose-200'
    case 'High':
      return 'bg-orange-50 text-orange-700 border-orange-200'
    case 'Moderate':
    case 'Medium':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  }
}

function impactBarColor(level) {
  switch (level) {
    case 'Critical':
      return 'bg-rose-600'
    case 'High':
      return 'bg-orange-500'
    case 'Moderate':
    case 'Medium':
      return 'bg-amber-500'
    default:
      return 'bg-emerald-500'
  }
}

function postureBadgeClasses(posture) {
  switch (posture) {
    case 'Critical':
      return 'bg-rose-500/20 text-rose-200 border-rose-400/40'
    case 'High':
      return 'bg-orange-500/20 text-orange-200 border-orange-400/40'
    case 'Moderate':
      return 'bg-amber-500/20 text-amber-200 border-amber-400/40'
    default:
      return 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
  }
}

export default function RootCauseAnalysisPage({ refreshKey, onSelectEmployee, onToast }) {
  const [departments, setDepartments] = useState([])
  const [selectedDeptId, setSelectedDeptId] = useState('')
  const [provider, setProvider] = useState(null)
  const [history, setHistory] = useState([])
  const [analysis, setAnalysis] = useState(null)

  const [initializing, setInitializing] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')

  const loadMetadata = useCallback(async () => {
    setInitializing(true)
    setError('')
    try {
      const [deptRes, histRes] = await Promise.all([
        workforceApi.getDepartments(),
        workforceApi.getRootCauseHistory({ limit: 8 }),
      ])
      const deptList = deptRes.departments || []
      setDepartments(deptList)
      setProvider(histRes.provider || null)
      setHistory(histRes.history || [])

      setSelectedDeptId((prev) => {
        if (prev && deptList.some((d) => String(d.id) === String(prev))) {
          return prev
        }
        return deptList[0]?.id ? String(deptList[0].id) : ''
      })
    } catch {
      setError('Failed to load department metadata. Ensure the FastAPI backend is running.')
    } finally {
      setInitializing(false)
    }
  }, [])

  useEffect(() => {
    loadMetadata()
  }, [loadMetadata, refreshKey])

  const handleGenerateAnalysis = async (overrideDeptId = null) => {
    const targetId = overrideDeptId ?? selectedDeptId
    if (!targetId) {
      setError('Please select a department to investigate.')
      return
    }
    setError('')
    setGenerating(true)
    try {
      const numericId = Number(targetId)
      const res = await workforceApi.runRootCauseAnalysis({
        department_id: Number.isNaN(numericId) ? targetId : numericId,
      })
      setAnalysis(res.analysis)
      setProvider(res.provider || provider)
      // Refresh history silently
      const histRes = await workforceApi.getRootCauseHistory({ limit: 8 })
      setHistory(histRes.history || [])
      onToast(
        `Root Cause Investigation completed for ${res.analysis.department} (${
          res.analysis.source === 'gemini_api' ? 'Gemini API' : 'Deterministic Engine'
        }).`,
        'success'
      )
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        'Unable to generate root cause analysis. Please verify backend connectivity.'
      setError(typeof msg === 'string' ? msg : 'Root cause analysis failed.')
      onToast('Root cause analysis failed.', 'error')
    } finally {
      setGenerating(false)
    }
  }

  const selectedDeptObj = departments.find((d) => String(d.id) === String(selectedDeptId))
  const metrics = analysis?.department_metrics
  const rootCauses = analysis?.root_causes || []
  const interventions = analysis?.recommended_interventions || []
  const businessImpact = analysis?.business_impact || []
  const report = analysis?.investigation_report

  return (
    <div className="space-y-6">
      {/* Investigation Control Header */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <SearchCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                AI Root Cause Investigation Engine
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
                Select a department to investigate <strong>why</strong> workload strain is occurring across capacity vs. demand, recruitment pressure, task completion velocity, overdue backlogs, and team allocation balance.
              </p>
            </div>
          </div>

          {provider && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium bg-slate-50 border-slate-200 text-slate-700">
              <Cpu className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                {provider.gemini_configured
                  ? `Gemini API Active (${provider.model})`
                  : 'Deterministic Root Cause Engine (Fallback Ready)'}
              </span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-end gap-3">
          <div className="flex-1 max-w-md">
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
              Target Department
            </label>
            <select
              disabled={initializing || generating}
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              {departments.length === 0 && <option value="">Loading departments...</option>}
              {departments.map((d) => (
                <option key={d.id ?? d.department} value={d.id ?? d.department}>
                  {d.department} — {d.avg_utilization}% avg util ({d.status})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={initializing || generating || !selectedDeptId}
            onClick={() => handleGenerateAnalysis()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm transition-colors disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Investigating Root Causes...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Analysis
              </>
            )}
          </button>

          {analysis && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report
            </button>
          )}
        </div>

        {/* Quick Department Preview Strip */}
        {departments.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400 mr-1">Quick select:</span>
            {departments.map((d) => {
              const active = String(d.id) === String(selectedDeptId)
              return (
                <button
                  key={d.department}
                  type="button"
                  disabled={generating}
                  onClick={() => {
                    setSelectedDeptId(String(d.id))
                    handleGenerateAnalysis(String(d.id))
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                    active
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{d.department}</span>
                  <span className="tabular-nums font-semibold">{d.avg_utilization}%</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-3 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading Skeleton while running */}
      {generating && (
        <div className="bg-white rounded-xl border border-indigo-200 shadow-sm p-10 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
          <div className="text-sm font-semibold text-slate-900">
            Running Python Root Cause Engine & AI Investigation for{' '}
            {selectedDeptObj?.department || 'Selected Department'}...
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Analyzing capacity vs. demand, 6-week incoming request trends, recruitment openings, completion time overruns, overdue backlogs, and team workload variance.
          </p>
        </div>
      )}

      {/* Empty State before first run */}
      {!generating && !analysis && !error && (
        <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <SearchCheck className="w-6 h-6" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h3 className="text-base font-semibold text-slate-900">
              Ready to Investigate Department Overload
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Choose a department above and click <strong>Generate Analysis</strong> to run an end-to-end diagnostic across live employee tasks, capacity gaps, recruitment demand, and multi-week workload trends.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              disabled={!selectedDeptId}
              onClick={() => handleGenerateAnalysis()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Investigate {selectedDeptObj?.department || 'Top Department'} Now
            </button>
          </div>

          {history.length > 0 && (
            <div className="pt-5 border-t border-slate-100 max-w-2xl mx-auto">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
                Or open a recent saved investigation
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {history.slice(0, 4).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setAnalysis(h)
                      if (h.department_id) setSelectedDeptId(String(h.department_id))
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700"
                  >
                    #{h.id} · {h.department} ({h.department_metrics?.avg_utilization}%) ·{' '}
                    {formatTimestamp(h.generated_at)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Full Investigation Results */}
      {!generating && analysis && metrics && (
        <div className="space-y-6">
          {/* 1. AI Executive Investigation Report Banner */}
          <div className="bg-navy-900 text-white rounded-xl shadow-sm p-6 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold">
                  <FileText className="w-3.5 h-3.5" />
                  Investigation Report #{analysis.id}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${postureBadgeClasses(
                    report?.risk_posture
                  )}`}
                >
                  {report?.risk_posture} Risk Posture
                </span>
                <span className="text-xs text-slate-400">
                  {formatTimestamp(analysis.generated_at)} · {analysis.model}
                </span>
              </div>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${getDeptStatusBadge(
                  metrics.status
                )}`}
              >
                {metrics.department}: {metrics.avg_utilization}% Utilization
              </span>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-white tracking-tight">
                {report?.headline}
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed mt-2">
                {analysis.ai_explanation}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
              {businessImpact.map((imp, idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-navy-800/90 border border-slate-700/80 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-slate-100">
                      {imp.dimension}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${impactBadgeClasses(
                        imp.level
                      )}`}
                    >
                      {imp.level} Impact
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{imp.detail}</p>
                </div>
              ))}
            </div>

            {report?.verdict && (
              <div className="rounded-lg bg-indigo-500/15 border border-indigo-400/30 px-4 py-3 text-xs text-indigo-100">
                <span className="font-semibold text-indigo-300">Executive Verdict: </span>
                {report.verdict}
              </div>
            )}
          </div>

          {/* 2. Department Workload Overview KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                Avg Utilization
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                {metrics.avg_utilization}%
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                6w trend: {metrics.trend_delta_pct >= 0 ? '+' : ''}
                {metrics.trend_delta_pct} pts
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Layers className="w-3.5 h-3.5 text-rose-600" />
                Demand vs Cap
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                {metrics.actual_demand_hours}h{' '}
                <span className="text-xs font-normal text-slate-400">
                  / {metrics.total_capacity_hours}h
                </span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                Gap: {metrics.sustainable_gap_hours}h above 85%
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Users className="w-3.5 h-3.5 text-emerald-600" />
                Available Staff
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                {metrics.available_employees}{' '}
                <span className="text-xs font-normal text-slate-400">
                  / {metrics.total_employees}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                {metrics.overloaded_employees_count} exceed 100% cap
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
                Tasks Completed
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                {metrics.completed_tasks}{' '}
                <span className="text-xs font-normal text-slate-400">
                  / {metrics.assigned_tasks}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                {metrics.completion_rate_pct}% completion rate
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Clock className="w-3.5 h-3.5 text-rose-600" />
                Overdue Backlog
              </div>
              <div className="text-xl font-bold text-rose-600 tabular-nums mt-1.5">
                {metrics.overdue_tasks}{' '}
                <span className="text-xs font-normal text-slate-400">
                  ({metrics.overdue_hours}h)
                </span>
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                {metrics.pending_tasks} pending ({metrics.pending_hours}h)
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <TrendingUp className="w-3.5 h-3.5 text-amber-600" />
                Demand & Avg Time
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-1.5">
                {metrics.avg_completion_time_hours}h
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                Reqs: {metrics.demand_growth_pct >= 0 ? '+' : ''}
                {metrics.demand_growth_pct}% · {metrics.recruitment_openings} openings
              </div>
            </div>
          </div>

          {/* 3. Trend Chart + Supporting Evidence Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    6-Week {metrics.department} Workload & Demand Trajectory
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Incoming requests (bars) vs. average department utilization % (line) ending with live metrics
                  </p>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={metrics.workload_trend || []}
                    margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} />
                    <YAxis
                      yAxisId="left"
                      unit="%"
                      domain={[0, 130]}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <ReferenceLine
                      yAxisId="left"
                      y={100}
                      stroke="#E11D48"
                      strokeDasharray="4 4"
                    />
                    <Bar
                      yAxisId="right"
                      dataKey="incoming_requests"
                      name="Incoming Requests"
                      fill="#C7D2FE"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={36}
                    />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="utilization"
                      name="Avg Utilization (%)"
                      stroke="#4F46E5"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#4F46E5' }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                Verified Supporting Evidence
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Key data points computed directly from SQLite workforce records
              </p>
              <ul className="space-y-2.5">
                {(analysis.supporting_evidence || []).map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-slate-700 leading-relaxed bg-slate-50/80 border border-slate-200/70 rounded-lg p-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 4. Ranked Root Cause Findings */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-orange-500" />
                  Detected Root Cause Factors ({rootCauses.length} Dimensions Evaluated)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ranked by deterministic contribution score calculated from live department data
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5">
              {rootCauses.map((cause, idx) => (
                <div
                  key={cause.id}
                  className="rounded-xl border border-slate-200/90 p-4 hover:border-slate-300 transition-colors flex flex-col justify-between gap-3 bg-white"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          #{idx + 1} · {cause.category}
                        </span>
                        <h4 className="text-sm font-semibold text-slate-900 mt-0.5">
                          {cause.factor}
                        </h4>
                      </div>
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${impactBadgeClasses(
                          cause.impact_level
                        )}`}
                      >
                        {cause.impact_level}
                      </span>
                    </div>

                    {/* Deterministic contribution meter */}
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${impactBarColor(cause.impact_level)}`}
                          style={{ width: `${Math.min(100, cause.contribution_score)}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                        Score {cause.contribution_score}/100
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{cause.summary}</p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-1">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Evidence
                    </div>
                    {(cause.evidence || []).map((ev, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-1.5 text-[11px] text-slate-600 leading-snug"
                      >
                        <ChevronRight className="w-3 h-3 text-indigo-500 shrink-0 mt-0.5" />
                        <span>{ev}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Recommended Corrective Actions */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
            <div className="flex items-center gap-2 mb-1">
              <Target className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-semibold text-slate-900">
                Recommended Corrective Interventions
              </h3>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Prioritized operational actions grounded in the detected root causes for {metrics.department}
            </p>
            <div className="space-y-3">
              {interventions.map((rec, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-slate-200/90 p-4 bg-slate-50/40 flex flex-col lg:flex-row lg:items-start justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${impactBadgeClasses(
                          rec.priority
                        )}`}
                      >
                        {rec.priority} Priority
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {rec.timeframe} · Owner: {rec.owner}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900">{rec.action}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{rec.rationale}</p>
                  </div>
                  <div className="lg:w-72 shrink-0 rounded-lg bg-emerald-50/70 border border-emerald-200/70 p-3 text-xs text-emerald-900">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 mb-0.5">
                      Expected Impact
                    </div>
                    {rec.expected_impact}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 6. Department Employee Workload Evidence Table */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900">
                {metrics.department} Employee Load Breakdown ({metrics.total_employees} Staff)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any employee to open their task drawer and apply workload adjustments directly
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-5">Employee</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-3 text-center">Completed</th>
                    <th className="py-3 px-3 text-center">Pending</th>
                    <th className="py-3 px-3 text-center">Overdue</th>
                    <th className="py-3 px-4">Active / Cap</th>
                    <th className="py-3 px-4">Utilization</th>
                    <th className="py-3 px-4">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {(metrics.employees || []).map((emp) => (
                    <tr
                      key={emp.id}
                      onClick={() => onSelectEmployee(emp.id)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-5 font-medium text-slate-900">{emp.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{emp.role}</td>
                      <td className="py-3 px-3 text-center text-xs text-emerald-700 font-medium tabular-nums">
                        {emp.completed_tasks}
                      </td>
                      <td className="py-3 px-3 text-center text-xs text-indigo-700 font-medium tabular-nums">
                        {emp.pending_tasks}
                      </td>
                      <td className="py-3 px-3 text-center text-xs text-rose-600 font-semibold tabular-nums">
                        {emp.overdue_tasks}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 tabular-nums">
                        {emp.assigned_workload}h / {emp.estimated_capacity}h
                      </td>
                      <td className="py-3 px-4">
                        <UtilizationBar value={emp.workload_utilization} />
                      </td>
                      <td className="py-3 px-4">
                        <RiskBadge level={emp.risk_level} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 7. Saved Investigation History */}
          {history.length > 1 && (
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 no-print">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-3">
                <History className="w-4 h-4 text-slate-400" />
                Recent Root Cause Investigations
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAnalysis(item)
                      if (item.department_id) setSelectedDeptId(String(item.department_id))
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                      item.id === analysis.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    #{item.id} · {item.department} ({item.department_metrics?.avg_utilization}%) ·{' '}
                    {formatTimestamp(item.generated_at)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
