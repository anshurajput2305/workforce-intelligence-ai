import React, { useCallback, useEffect, useState } from 'react'
import {
  X,
  Mail,
  Briefcase,
  Clock,
  ClipboardPlus,
  Pencil,
  Trash2,
  ArrowRightLeft,
  Loader2,
  AlertTriangle,
} from 'lucide-react'
import { workforceApi } from '../api/client'
import { RiskBadge, UtilizationBar } from './RiskBadge'
import { TASK_STATUSES } from '../utils/formatters'

export default function EmployeeDetailDrawer({
  employeeId,
  refreshKey,
  onClose,
  onEditEmployee,
  onAssignTask,
  onMutated,
}) {
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(false)
  const [busyTaskId, setBusyTaskId] = useState(null)

  const loadDetail = useCallback(async () => {
    if (!employeeId) return
    setLoading(true)
    try {
      const data = await workforceApi.getEmployee(employeeId)
      setDetail(data)
    } catch {
      onClose()
    } finally {
      setLoading(false)
    }
  }, [employeeId, onClose])

  useEffect(() => {
    loadDetail()
  }, [loadDetail, refreshKey])

  if (!employeeId) return null

  const handleStatusChange = async (taskId, newStatus) => {
    setBusyTaskId(taskId)
    try {
      const res = await workforceApi.updateTask(taskId, { status: newStatus })
      await loadDetail()
      onMutated(
        `Task status updated to "${newStatus.replace('_', ' ')}". New utilization: ${
          res.employee?.workload_utilization ?? ''
        }%`
      )
    } finally {
      setBusyTaskId(null)
    }
  }

  const handleReassign = async (task, newEmployeeId) => {
    if (!newEmployeeId || Number(newEmployeeId) === task.employee_id) return
    setBusyTaskId(task.id)
    try {
      const target = detail?.teammates?.find((t) => t.id === Number(newEmployeeId))
      await workforceApi.updateTask(task.id, { employee_id: Number(newEmployeeId) })
      await loadDetail()
      onMutated(
        `Reassigned "${task.title}" to ${target ? target.name : 'teammate'}. Workload recalculated.`
      )
    } finally {
      setBusyTaskId(null)
    }
  }

  const handleDeleteTask = async (task) => {
    setBusyTaskId(task.id)
    try {
      await workforceApi.deleteTask(task.id)
      await loadDetail()
      onMutated(`Removed task "${task.title}" and recalculated workload.`)
    } finally {
      setBusyTaskId(null)
    }
  }

  const emp = detail?.employee
  const tasks = detail?.tasks || []
  const teammates = detail?.teammates || []

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40 backdrop-blur-[1px]">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 truncate">
              {emp ? emp.name : 'Loading Employee...'}
            </h2>
            {emp && (
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-0.5">
                <span className="inline-flex items-center gap-1">
                  <Briefcase className="w-3.5 h-3.5" />
                  {emp.role} · {emp.department}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {emp.email}
                </span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {emp && (
              <button
                onClick={() => onEditEmployee(emp)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading && !emp ? (
            <div className="flex items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : emp ? (
            <>
              {/* Capacity Summary Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Current Workload Utilization
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-2xl font-bold text-slate-900 tabular-nums">
                        {emp.workload_utilization}%
                      </span>
                      <RiskBadge level={emp.risk_level} />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">Active / Capacity</div>
                    <div className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                      {emp.assigned_workload}h / {emp.estimated_capacity}h
                    </div>
                    <div
                      className={`text-xs font-medium tabular-nums ${
                        emp.capacity_delta < 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {emp.capacity_delta < 0
                        ? `${Math.abs(emp.capacity_delta)}h over capacity`
                        : `${emp.capacity_delta}h spare capacity`}
                    </div>
                  </div>
                </div>

                <UtilizationBar value={emp.workload_utilization} showLabel={false} />

                <div className="grid grid-cols-4 gap-2 pt-1">
                  <div className="bg-white rounded-lg border border-slate-200/80 p-2.5 text-center">
                    <div className="text-[11px] text-slate-500">Assigned</div>
                    <div className="text-base font-semibold text-slate-900 tabular-nums">
                      {emp.assigned_tasks}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200/80 p-2.5 text-center">
                    <div className="text-[11px] text-slate-500">Completed</div>
                    <div className="text-base font-semibold text-emerald-600 tabular-nums">
                      {emp.completed_tasks}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200/80 p-2.5 text-center">
                    <div className="text-[11px] text-slate-500">Pending</div>
                    <div className="text-base font-semibold text-indigo-600 tabular-nums">
                      {emp.pending_tasks}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg border border-slate-200/80 p-2.5 text-center">
                    <div className="text-[11px] text-slate-500">Overdue</div>
                    <div className="text-base font-semibold text-rose-600 tabular-nums">
                      {emp.overdue_tasks}
                    </div>
                  </div>
                </div>
              </div>

              {emp.exceeds_capacity && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Capacity Threshold Exceeded:</span>{' '}
                    {emp.name} is assigned {emp.assigned_workload}h of active work against{' '}
                    {emp.estimated_capacity}h weekly capacity. Mark finished tasks complete or
                    reassign pending items to an available teammate below.
                  </div>
                </div>
              )}

              {/* Assigned Tasks List */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Assigned Tasks ({tasks.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Updating status or reassigning a task recalculates capacity immediately.
                    </p>
                  </div>
                  <button
                    onClick={() => onAssignTask(emp.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm"
                  >
                    <ClipboardPlus className="w-3.5 h-3.5" />
                    Add Task
                  </button>
                </div>

                {tasks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                    No tasks assigned yet. Click "Add Task" to assign work.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {tasks.map((task) => {
                      const isBusy = busyTaskId === task.id
                      return (
                        <div
                          key={task.id}
                          className={`rounded-xl border p-3.5 transition-colors ${
                            task.status === 'overdue'
                              ? 'border-rose-200 bg-rose-50/30'
                              : task.status === 'completed'
                              ? 'border-slate-200 bg-slate-50/50 opacity-80'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`text-sm font-medium ${
                                    task.status === 'completed'
                                      ? 'line-through text-slate-500'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {task.title}
                                </span>
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase ${
                                    task.priority === 'Critical'
                                      ? 'bg-rose-100 text-rose-700'
                                      : task.priority === 'High'
                                      ? 'bg-orange-100 text-orange-700'
                                      : task.priority === 'Medium'
                                      ? 'bg-indigo-50 text-indigo-700'
                                      : 'bg-slate-100 text-slate-600'
                                  }`}
                                >
                                  {task.priority}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-xs text-slate-500 mt-1 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {task.estimated_hours}h est.
                                </span>
                                <span>Due {task.due_date}</span>
                              </div>
                            </div>

                            <button
                              disabled={isBusy}
                              onClick={() => handleDeleteTask(task)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                              title="Delete task"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center gap-2.5 justify-between">
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] font-medium text-slate-500">
                                Status:
                              </label>
                              <select
                                disabled={isBusy}
                                value={task.status}
                                onChange={(e) => handleStatusChange(task.id, e.target.value)}
                                className="px-2 py-1 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                              >
                                {TASK_STATUSES.map((s) => (
                                  <option key={s.value} value={s.value}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {teammates.length > 0 && task.status !== 'completed' && (
                              <div className="flex items-center gap-1.5">
                                <ArrowRightLeft className="w-3.5 h-3.5 text-slate-400" />
                                <select
                                  disabled={isBusy}
                                  defaultValue=""
                                  onChange={(e) => handleReassign(task, e.target.value)}
                                  className="px-2 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                                >
                                  <option value="" disabled>
                                    Reassign in {emp.department}...
                                  </option>
                                  {teammates.map((tm) => (
                                    <option key={tm.id} value={tm.id}>
                                      {tm.name} ({tm.workload_utilization}% util)
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
