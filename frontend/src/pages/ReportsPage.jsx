import React, { useEffect, useState } from 'react'
import { Download, Printer, FileSpreadsheet, Filter, Loader2 } from 'lucide-react'
import { workforceApi } from '../api/client'
import { DEPARTMENTS, RISK_LEVELS } from '../utils/formatters'
import { RiskBadge } from '../components/RiskBadge'

export default function ReportsPage({ refreshKey, onToast }) {
  const [employees, setEmployees] = useState([])
  const [department, setDepartment] = useState('All')
  const [riskLevel, setRiskLevel] = useState('All')
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    workforceApi
      .getEmployees({
        department: department !== 'All' ? department : undefined,
        risk_level: riskLevel !== 'All' ? riskLevel : undefined,
      })
      .then((data) => {
        if (active) setEmployees(data.employees || [])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [department, riskLevel, refreshKey])

  const handleExportCsv = async () => {
    setExporting(true)
    try {
      const filename = await workforceApi.exportReportCsv({
        department: department !== 'All' ? department : undefined,
        risk_level: riskLevel !== 'All' ? riskLevel : undefined,
      })
      onToast(`Downloaded ${filename}`, 'success')
    } catch {
      onToast('Failed to export CSV report.', 'error')
    } finally {
      setExporting(false)
    }
  }

  const avgUtil =
    employees.length > 0
      ? (
          employees.reduce((sum, e) => sum + Number(e.workload_utilization), 0) /
          employees.length
        ).toFixed(1)
      : '0.0'
  const totalAssigned = employees
    .reduce((sum, e) => sum + Number(e.assigned_workload), 0)
    .toFixed(1)
  const totalCapacity = employees
    .reduce((sum, e) => sum + Number(e.estimated_capacity), 0)
    .toFixed(1)
  const totalOverdue = employees.reduce((sum, e) => sum + Number(e.overdue_tasks), 0)

  return (
    <div className="space-y-5">
      {/* Export Controls */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Workforce Capacity & Risk Report
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Filter the dataset below and export a clean executive CSV report for HR leadership.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Filter className="w-4 h-4 text-slate-400 hidden sm:block" />
            <select
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={riskLevel}
              onChange={(e) => setRiskLevel(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              <option value="All">All Risk Levels</option>
              {RISK_LEVELS.map((r) => (
                <option key={r} value={r}>
                  {r} Risk
                </option>
              ))}
            </select>

            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>

            <button
              onClick={handleExportCsv}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm disabled:opacity-60"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Export CSV Report
            </button>
          </div>
        </div>
      </div>

      {/* Report Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="text-xs text-slate-500">Employees in Report</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
            {employees.length}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="text-xs text-slate-500">Average Utilization</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">{avgUtil}%</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="text-xs text-slate-500">Active / Capacity Hours</div>
          <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
            {totalAssigned}h / {totalCapacity}h
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="text-xs text-slate-500">Total Overdue Tasks</div>
          <div className="text-xl font-bold text-rose-600 tabular-nums mt-1">{totalOverdue}</div>
        </div>
      </div>

      {/* Preview Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            CSV Export Preview ({department} · {riskLevel} Risk)
          </span>
          <span className="text-xs text-slate-400">
            Generated {new Date().toLocaleDateString()}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3 text-center">Assigned</th>
                <th className="py-3 px-3 text-center">Completed</th>
                <th className="py-3 px-3 text-center">Pending</th>
                <th className="py-3 px-3 text-center">Overdue</th>
                <th className="py-3 px-3 text-right">Active (h)</th>
                <th className="py-3 px-3 text-right">Capacity (h)</th>
                <th className="py-3 px-3 text-right">Utilization</th>
                <th className="py-3 px-4">Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Loading report preview...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    No records match the selected filters.
                  </td>
                </tr>
              ) : (
                employees.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {e.name}
                      <div className="text-[11px] text-slate-400 font-normal">{e.role}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{e.department}</td>
                    <td className="py-2.5 px-3 text-center tabular-nums">{e.assigned_tasks}</td>
                    <td className="py-2.5 px-3 text-center tabular-nums text-emerald-700">
                      {e.completed_tasks}
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums text-indigo-700">
                      {e.pending_tasks}
                    </td>
                    <td className="py-2.5 px-3 text-center tabular-nums text-rose-600 font-semibold">
                      {e.overdue_tasks}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{e.assigned_workload}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{e.estimated_capacity}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-slate-900">
                      {e.workload_utilization}%
                    </td>
                    <td className="py-2.5 px-4">
                      <RiskBadge level={e.risk_level} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
