import React from 'react'
import {
  LayoutDashboard,
  Users,
  Building2,
  Activity,
  SearchCheck,
  Sparkles,
  FileBarChart2,
  Settings,
  ShieldAlert,
  X,
} from 'lucide-react'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'employees', label: 'Employees', icon: Users },
  { id: 'departments', label: 'Departments', icon: Building2 },
  { id: 'workload', label: 'Workload Analysis', icon: Activity },
  { id: 'root-cause', label: 'Root Cause Analysis', icon: SearchCheck },
  { id: 'insights', label: 'AI Insights', icon: Sparkles },
  { id: 'reports', label: 'Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({ activePage, onNavigate, highRiskCount, mobileOpen, onCloseMobile }) {
  const sidebarContent = (
    <div className="flex flex-col h-full bg-navy-900 text-slate-300 w-64 shrink-0 border-r border-slate-800">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center shadow-sm">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-white tracking-tight">
              Workforce Intelligence
            </div>
            <div className="text-[11px] font-medium text-indigo-400 tracking-wide uppercase">
              AI Capacity Platform
            </div>
          </div>
        </div>
        {mobileOpen && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden text-slate-400 hover:text-white p-1"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Workforce Ops
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = activePage === item.id
          return (
            <button
              key={item.id}
              onClick={() => {
                onNavigate(item.id)
                onCloseMobile()
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-navy-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                {item.label}
              </span>
              {item.id === 'workload' && highRiskCount > 0 && (
                <span
                  className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                    active ? 'bg-indigo-500 text-white' : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {highRiskCount}
                </span>
              )}
              {(item.id === 'insights' || item.id === 'root-cause') && (
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide ${
                    active ? 'bg-indigo-500 text-white' : 'bg-indigo-500/20 text-indigo-300'
                  }`}
                >
                  AI
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Footer status */}
      <div className="p-4 border-t border-slate-800/80">
        <div className="rounded-lg bg-navy-800/90 border border-slate-700/60 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-white mb-1">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            Live Risk Monitor
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Real-time Pandas capacity scoring active across 4 enterprise departments.
          </p>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <aside className="hidden lg:flex h-screen sticky top-0">{sidebarContent}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  )
}
