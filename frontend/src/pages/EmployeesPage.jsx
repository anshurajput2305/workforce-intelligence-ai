import React, { useEffect, useState, useCallback } from 'react'
import {
  Search,
  Filter,
  Eye,
  Pencil,
  Trash2,
  UserPlus,
  ClipboardPlus,
  RotateCcw,
} from 'lucide-react'
import { workforceApi } from '../api/client'
import { DEPARTMENTS, RISK_LEVELS } from '../utils/formatters'
import { RiskBadge, UtilizationBar } from '../components/RiskBadge'

export default function EmployeesPage({
  refreshKey,
  onSelectEmployee,
  onAddEmployee,
  onEditEmployee,
  onAssignTask,
  onDeleted,
}) {
  const [employees, setEmployees] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('All')
  const [riskLevel, setRiskLevel] = useState('All')
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)

  const loadEmployees = useCallback(async () => {
    setLoading(true)
    try {
      const data = await workforceApi.getEmployees({
        search: search.trim() || undefined,
        department: department !== 'All' ? department : undefined,
        risk_level: riskLevel !== 'All' ? riskLevel : undefined,
      })
      setEmployees(data.employees || [])
    } finally {
      setLoading(false)
    }
  }, [search, department, riskLevel])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadEmployees()
    }, 150)
    return () => clearTimeout(timer)
  }, [loadEmployees, refreshKey])

  const handleDelete = async (emp) => {
    try {
      await workforceApi.deleteEmployee(emp.id)
      setConfirmDeleteId(null)
      onDeleted(`Deleted ${emp.name} and updated workforce capacity metrics.`)
    } catch {
      setConfirmDeleteId(null)
    }
  }

  const resetFilters = () => {
    setSearch('')
    setDepartment('All')
    setRiskLevel('All')
  }

  const hasFilters = search.trim() !== '' || department !== 'All' || riskLevel !== 'All'

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3 justify-between">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by employee name, role, or email..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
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
                className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="All">All Risk Levels</option>
                {RISK_LEVELS.map((r) => (
                  <option key={r} value={r}>
                    {r} Risk
                  </option>
                ))}
              </select>

              {hasFilters && (
                <button
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 tabular-nums mr-1">
              Showing <strong className="text-slate-800">{employees.length}</strong> employees
            </span>
            <button
              onClick={onAddEmployee}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Add Employee
            </button>
          </div>
        </div>
      </div>

      {/* Employee Workload Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5">Employee</th>
                <th className="py-3.5 px-3">Department</th>
                <th className="py-3.5 px-3 text-center">Assigned</th>
                <th className="py-3.5 px-3 text-center">Completed</th>
                <th className="py-3.5 px-3 text-center">Pending</th>
                <th className="py-3.5 px-3 text-center">Overdue</th>
                <th className="py-3.5 px-3 text-right">Weekly Hrs</th>
                <th className="py-3.5 px-3 text-right">Est. Capacity</th>
                <th className="py-3.5 px-4">Workload Utilization</th>
                <th className="py-3.5 px-3">Risk Level</th>
                <th className="py-3.5 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-sm text-slate-400">
                    Calculating employee workload metrics...
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-sm text-slate-500">
                    No employees match the current search or filters.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-slate-50/90 transition-colors group"
                  >
                    <td
                      onClick={() => onSelectEmployee(emp.id)}
                      className="py-3.5 px-5 cursor-pointer"
                    >
                      <div className="font-medium text-slate-900 group-hover:text-indigo-700 transition-colors">
                        {emp.name}
                      </div>
                      <div className="text-xs text-slate-500">{emp.role}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium text-slate-700">
                      {emp.department}
                    </td>
                    <td className="py-3.5 px-3 text-center text-xs font-semibold text-slate-800 tabular-nums">
                      {emp.assigned_tasks}
                    </td>
                    <td className="py-3.5 px-3 text-center text-xs font-medium text-emerald-700 tabular-nums">
                      {emp.completed_tasks}
                    </td>
                    <td className="py-3.5 px-3 text-center text-xs font-medium text-indigo-700 tabular-nums">
                      {emp.pending_tasks}
                    </td>
                    <td className="py-3.5 px-3 text-center text-xs tabular-nums">
                      <span
                        className={`inline-flex items-center justify-center min-w-[22px] px-1.5 py-0.5 rounded-full font-semibold ${
                          emp.overdue_tasks > 0
                            ? 'bg-rose-50 text-rose-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {emp.overdue_tasks}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs text-slate-600 tabular-nums">
                      {emp.weekly_hours}h
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs text-slate-700 font-medium tabular-nums">
                      {emp.estimated_capacity}h
                      <div className="text-[10px] text-slate-400 font-normal">
                        {emp.assigned_workload}h active
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <UtilizationBar value={emp.workload_utilization} />
                    </td>
                    <td className="py-3.5 px-3">
                      <RiskBadge level={emp.risk_level} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {confirmDeleteId === emp.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => handleDelete(emp)}
                            className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-medium hover:bg-rose-700"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded border border-slate-200 text-slate-600 text-[11px] font-medium hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => onSelectEmployee(emp.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="View employee details & tasks"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onAssignTask(emp.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="Assign task"
                          >
                            <ClipboardPlus className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => onEditEmployee(emp)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                            title="Edit employee"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(emp.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete employee"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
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
