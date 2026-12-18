import React, { useEffect, useState } from 'react'
import { X, Loader2 } from 'lucide-react'
import { DEPARTMENTS } from '../utils/formatters'
import { workforceApi } from '../api/client'

export default function EmployeeFormModal({ open, employee, onClose, onSaved }) {
  const isEdit = Boolean(employee)
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: '',
    department: 'Engineering',
    weekly_hours: 40,
    estimated_capacity: 40,
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setError('')
      if (employee) {
        setForm({
          name: employee.name || '',
          email: employee.email || '',
          role: employee.role || '',
          department: employee.department || 'Engineering',
          weekly_hours: employee.weekly_hours ?? 40,
          estimated_capacity: employee.estimated_capacity ?? 40,
        })
      } else {
        setForm({
          name: '',
          email: '',
          role: '',
          department: 'Engineering',
          weekly_hours: 40,
          estimated_capacity: 40,
        })
      }
    }
  }, [open, employee])

  if (!open) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const payload = {
        ...form,
        weekly_hours: Number(form.weekly_hours),
        estimated_capacity: Number(form.estimated_capacity),
      }
      if (isEdit) {
        await workforceApi.updateEmployee(employee.id, payload)
        onSaved(`Updated ${form.name} and recalculated capacity.`)
      } else {
        await workforceApi.createEmployee(payload)
        onSaved(`Added ${form.name} to ${form.department}.`)
      }
      onClose()
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        (Array.isArray(err?.response?.data?.detail)
          ? err.response.data.detail[0]?.msg
          : 'Failed to save employee. Please check your inputs.')
      setError(typeof msg === 'string' ? msg : 'Validation error while saving employee.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {isEdit ? 'Edit Employee Profile' : 'Add New Employee'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Workload utilization is automatically recalculated from assigned tasks and capacity.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Jordan Taylor"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Work Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="jordan.taylor@workforceiq.io"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Role / Title</label>
              <input
                type="text"
                required
                minLength={2}
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                placeholder="e.g., Senior Backend Engineer"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Weekly Working Hours
              </label>
              <input
                type="number"
                required
                min={8}
                max={80}
                step={0.5}
                value={form.weekly_hours}
                onChange={(e) => setForm({ ...form, weekly_hours: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Estimated Capacity (hrs/wk)
              </label>
              <input
                type="number"
                required
                min={8}
                max={80}
                step={0.5}
                value={form.estimated_capacity}
                onChange={(e) => setForm({ ...form, estimated_capacity: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
