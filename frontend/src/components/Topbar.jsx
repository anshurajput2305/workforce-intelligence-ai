import React from 'react'
import { Menu, UserPlus, ClipboardPlus, Download, RefreshCw } from 'lucide-react'

const PAGE_META = {
  overview: {
    title: 'Executive Overview',
    subtitle: 'Real-time workforce capacity, utilization distribution, and operational risk posture',
  },
  employees: {
    title: 'Employee Workload Analyzer',
    subtitle: 'Search, filter, inspect, and manage individual employee capacity and assignments',
  },
  departments: {
    title: 'Department Capacity',
    subtitle: 'Compare workload pressure, staffing gaps, and internal balance across departments',
  },
  workload: {
    title: 'Workload Risk Analysis',
    subtitle: 'Automated capacity overflow, imbalance diagnostics, and one-click task redistribution',
  },
  'root-cause': {
    title: 'AI Root Cause Analysis',
    subtitle: 'Investigate why departments are overloaded with data-backed evidence and corrective plans',
  },
  insights: {
    title: 'AI Workforce Insights',
    subtitle: 'Metric-backed risk explanations, redistribution plans, and HR priority actions',
  },
  reports: {
    title: 'Workforce Reports & Export',
    subtitle: 'Preview, filter, print, and export executive capacity reports in CSV format',
  },
  settings: {
    title: 'Platform Settings',
    subtitle: 'Configure risk classification thresholds, AI engine status, and baseline sample data',
  },
}

export default function Topbar({
  activePage,
  onOpenMobile,
  onAddEmployee,
  onAddTask,
  onExportCsv,
  onRefresh,
  refreshing,
}) {
  const meta = PAGE_META[activePage] || PAGE_META.overview

  return (
    <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onOpenMobile}
            className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-slate-900 tracking-tight truncate">
              {meta.title}
            </h1>
            <p className="text-xs text-slate-500 truncate hidden sm:block">{meta.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onRefresh}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            title="Refresh live metrics"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-indigo-600' : ''}`} />
          </button>

          <button
            onClick={onExportCsv}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>

          <button
            onClick={onAddTask}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-medium transition-colors"
          >
            <ClipboardPlus className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Assign Task</span>
          </button>

          <button
            onClick={onAddEmployee}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add Employee</span>
          </button>
        </div>
      </div>
    </header>
  )
}
