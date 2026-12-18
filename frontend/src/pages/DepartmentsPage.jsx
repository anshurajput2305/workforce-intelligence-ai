import React, { useEffect, useState } from 'react'
import { Building2, Users, AlertTriangle, Scale, Clock } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { workforceApi } from '../api/client'
import { RiskBadge, UtilizationBar } from '../components/RiskBadge'
import { getDeptStatusBadge } from '../utils/formatters'

export default function DepartmentsPage({ refreshKey, onSelectEmployee }) {
  const [departments, setDepartments] = useState([])
  const [selectedDept, setSelectedDept] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    workforceApi
      .getDepartments()
      .then((data) => {
        if (!active) return
        const list = data.departments || []
        setDepartments(list)
        setSelectedDept((prev) =>
          prev && list.some((d) => d.department === prev)
            ? prev
            : list[0]?.department || null
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  if (loading && departments.length === 0) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-44 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    )
  }

  const currentDept = departments.find((d) => d.department === selectedDept) || departments[0]

  return (
    <div className="space-y-6">
      {/* Department Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {departments.map((d) => {
          const isSelected = currentDept?.department === d.department
          return (
            <button
              key={d.department}
              onClick={() => setSelectedDept(d.department)}
              className={`text-left bg-white rounded-xl border p-5 transition-all shadow-sm ${
                isSelected
                  ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                  : 'border-slate-200/80 hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-semibold text-slate-900">{d.department}</span>
                </div>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getDeptStatusBadge(
                    d.status
                  )}`}
                >
                  {d.status}
                </span>
              </div>

              <div className="flex items-baseline justify-between mb-2">
                <span className="text-2xl font-bold text-slate-900 tabular-nums">
                  {d.avg_utilization}%
                </span>
                <span className="text-xs text-slate-500 tabular-nums">
                  {d.total_assigned_hours}h / {d.total_capacity_hours}h
                </span>
              </div>

              <UtilizationBar value={d.avg_utilization} showLabel={false} />

              <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-slate-100 text-[11px]">
                <div>
                  <div className="text-slate-400">Staff</div>
                  <div className="font-semibold text-slate-800 tabular-nums">
                    {d.employee_count} ({d.available_employees} avail)
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">At Risk</div>
                  <div className="font-semibold text-rose-600 tabular-nums">
                    {d.high_risk_count}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Spread</div>
                  <div className="font-semibold text-slate-800 tabular-nums">
                    {d.utilization_spread}%
                  </div>
                </div>
              </div>
            </button>
          )
        })}
      </div>

      {/* Capacity vs Assigned Hours Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Assigned Workload vs Available Capacity (Hours)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Departments where assigned hours exceed capacity require immediate offloading or hiring
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={departments}
                margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 12, fill: '#475569' }} tickLine={false} />
                <YAxis unit="h" tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total_capacity_hours" name="Total Capacity (h)" fill="#CBD5E1" radius={[5, 5, 0, 0]} maxBarSize={38} />
                <Bar dataKey="total_assigned_hours" name="Active Assigned (h)" fill="#4F46E5" radius={[5, 5, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Department Imbalance & Risk Profile
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Utilization range (min–max), standard deviation, and staffing recommendations
          </p>
          <div className="space-y-3">
            {departments.map((d) => (
              <div
                key={d.department}
                className="rounded-lg border border-slate-200/80 p-3.5 bg-slate-50/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{d.department}</span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 tabular-nums">
                      Std Dev: <strong className="text-slate-800">{d.std_utilization}%</strong>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        d.imbalance_level === 'High'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : d.imbalance_level === 'Moderate'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {d.imbalance_level} Imbalance
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
                  <span>
                    Range: <strong>{d.min_utilization}%</strong> – <strong>{d.max_utilization}%</strong>
                  </span>
                  <span>
                    Overdue: <strong className="text-rose-600">{d.overdue_tasks}</strong> ({d.overdue_hours}h)
                  </span>
                  <span>
                    {d.recommended_hires > 0 ? (
                      <strong className="text-indigo-700">+{d.recommended_hires} FTE recommended</strong>
                    ) : (
                      <span className="text-emerald-700">Headcount aligned</span>
                    )}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Department Roster */}
      {currentDept && (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {currentDept.department} Roster & Individual Capacity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any employee to inspect tasks and rebalance workload within {currentDept.department}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                {currentDept.employee_count} members
              </span>
              <span className="inline-flex items-center gap-1">
                <Scale className="w-3.5 h-3.5 text-slate-400" />
                Spread {currentDept.utilization_spread}%
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-rose-500" />
                {currentDept.overdue_tasks} overdue
              </span>
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-500" />
                {currentDept.high_risk_count} high risk
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-5">Employee</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-center">Pending</th>
                  <th className="py-3 px-4 text-center">Overdue</th>
                  <th className="py-3 px-4">Active / Capacity</th>
                  <th className="py-3 px-4">Utilization</th>
                  <th className="py-3 px-4">Risk Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {(currentDept.employees || []).map((emp) => (
                  <tr
                    key={emp.id}
                    onClick={() => onSelectEmployee(emp.id)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-5 font-medium text-slate-900">{emp.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{emp.role}</td>
                    <td className="py-3 px-4 text-center text-xs font-medium text-indigo-700 tabular-nums">
                      {emp.pending_tasks}
                    </td>
                    <td className="py-3 px-4 text-center text-xs font-semibold text-rose-600 tabular-nums">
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
      )}
    </div>
  )
}
