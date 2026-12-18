import React from 'react'
import {
  Users,
  UserCheck,
  Gauge,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Clock,
  ShieldAlert,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'
import { RiskBadge, UtilizationBar } from '../components/RiskBadge'
import { RISK_COLORS, getUtilizationHex, getDeptStatusBadge } from '../utils/formatters'

function KpiCard({ title, value, subtitle, icon: Icon, accent = 'indigo', badge }) {
  const accentMap = {
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
  }
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 hover:border-slate-300 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{title}</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">{value}</span>
            {badge && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 tabular-nums">
                {badge}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">{subtitle}</p>
        </div>
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${accentMap[accent]}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  )
}

export default function OverviewPage({ dashboard, onNavigate, onSelectEmployee }) {
  if (!dashboard) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-32 rounded-xl bg-white border border-slate-200 animate-pulse" />
        ))}
      </div>
    )
  }

  const {
    kpis,
    department_comparison,
    risk_overview,
    workload_distribution,
    utilization_by_employee,
    overdue_visualization,
    top_overloaded_employees,
    alerts,
  } = dashboard

  const top12Utilization = (utilization_by_employee || []).slice(0, 12)

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="Total Employees"
          value={kpis.total_employees}
          subtitle={`Across ${department_comparison.length} departments (${kpis.total_capacity_hours}h weekly cap)`}
          icon={Users}
          accent="indigo"
        />
        <KpiCard
          title="Available Employees"
          value={kpis.available_employees}
          badge={`${Math.round((kpis.available_employees / (kpis.total_employees || 1)) * 100)}% of staff`}
          subtitle="Operating below 70% utilization with spare capacity"
          icon={UserCheck}
          accent="emerald"
        />
        <KpiCard
          title="Avg Workload Utilization"
          value={`${kpis.avg_workload_utilization}%`}
          badge={`Health ${kpis.workforce_health_score}/100`}
          subtitle={`${kpis.total_assigned_hours}h active workload assigned`}
          icon={Gauge}
          accent={kpis.avg_workload_utilization >= 90 ? 'rose' : 'amber'}
        />
        <KpiCard
          title="Employees at High Risk"
          value={kpis.high_risk_employees}
          badge={`${kpis.critical_risk_employees} Critical`}
          subtitle={`At or above 90% utilization · ${kpis.total_overdue_tasks} overdue tasks`}
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      {/* Executive Risk Alerts Strip */}
      {alerts && alerts.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <h2 className="text-sm font-semibold text-slate-900">Active Workforce Risk Alerts</h2>
            </div>
            <button
              onClick={() => onNavigate('insights')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open AI Risk Explanation
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {alerts.slice(0, 3).map((alert, idx) => (
              <div
                key={idx}
                className={`rounded-lg border p-3 text-xs ${
                  alert.severity === 'critical'
                    ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                    : alert.severity === 'high'
                    ? 'bg-orange-50/70 border-orange-200 text-orange-900'
                    : 'bg-amber-50/70 border-amber-200 text-amber-900'
                }`}
              >
                <div className="font-semibold">{alert.title}</div>
                <p className="mt-1 opacity-90 leading-relaxed">{alert.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Row 1 Charts: Department Comparison + Workforce Risk Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Department-Wise Workload Comparison
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Average utilization % by department relative to 100% capacity threshold
              </p>
            </div>
            <button
              onClick={() => onNavigate('departments')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              Details →
            </button>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={department_comparison}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="department"
                  tick={{ fontSize: 12, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  unit="%"
                  domain={[0, 130]}
                  tick={{ fontSize: 12, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Avg Utilization']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={100}
                  stroke="#E11D48"
                  strokeDasharray="4 4"
                  label={{
                    value: '100% Cap',
                    position: 'insideTopRight',
                    fill: '#E11D48',
                    fontSize: 11,
                  }}
                />
                <Bar dataKey="avg_utilization" radius={[6, 6, 0, 0]} maxBarSize={56}>
                  {department_comparison.map((entry) => (
                    <Cell
                      key={entry.department}
                      fill={getUtilizationHex(entry.avg_utilization)}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5 flex flex-col">
          <div className="mb-2">
            <h2 className="text-sm font-semibold text-slate-900">Workforce Risk Overview</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution of employees by calculated risk tier
            </p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={risk_overview}
                  dataKey="count"
                  nameKey="risk_level"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                >
                  {risk_overview.map((entry) => (
                    <Cell
                      key={entry.risk_level}
                      fill={RISK_COLORS[entry.risk_level]?.hex || '#6366F1'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val, name) => [`${val} employees`, `${name} Risk`]}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-auto pt-2 border-t border-slate-100">
            {risk_overview.map((r) => (
              <div key={r.risk_level} className="flex items-center justify-between text-xs px-2 py-1">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: RISK_COLORS[r.risk_level]?.hex }}
                  />
                  {r.risk_level}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {r.count} ({r.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Workforce Utilization Chart (Top 12) + Workload Distribution & Overdue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Workforce Utilization Chart (Highest Load)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Top 12 employees by active workload utilization %
              </p>
            </div>
            <button
              onClick={() => onNavigate('employees')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              View All →
            </button>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top12Utilization}
                margin={{ top: 10, right: 12, left: -16, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="short_name"
                  angle={-32}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  unit="%"
                  domain={[0, 145]}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Utilization']}
                  labelFormatter={(label, payload) => {
                    const p = payload?.[0]?.payload
                    return p ? `${p.name} (${p.department})` : label
                  }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine y={100} stroke="#E11D48" strokeDasharray="4 4" />
                <Bar dataKey="utilization" radius={[5, 5, 0, 0]} maxBarSize={32}>
                  {top12Utilization.map((entry) => (
                    <Cell key={entry.id} fill={getUtilizationHex(entry.utilization)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5">
          {/* Employee Workload Distribution */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
            <div className="mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Employee Workload Distribution
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Headcount grouped by utilization band
              </p>
            </div>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={workload_distribution}
                  margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val} employees`, 'Headcount']}
                    contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Bar dataKey="employees" fill="#4F46E5" radius={[5, 5, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Overdue Tasks Visualization */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Overdue Tasks by Department</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {overdue_visualization.total_overdue_tasks} overdue tasks totaling{' '}
                  {overdue_visualization.total_overdue_hours}h
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                <Clock className="w-3 h-3" />
                {overdue_visualization.total_overdue_hours}h Backlog
              </span>
            </div>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={overdue_visualization.by_department}
                  margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="overdue_tasks" name="Overdue Tasks" fill="#E11D48" radius={[4, 4, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="pending_tasks" name="Pending Tasks" fill="#6366F1" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Table: Priority Watchlist (Top Overloaded Employees) */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              High-Risk Capacity Watchlist
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any employee to inspect tasks, update status, or reassign workload
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('workload')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Redistribution Planner
            </button>
            <button
              onClick={() => onNavigate('employees')}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-medium"
            >
              All Employees →
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-5">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Active / Capacity</th>
                <th className="py-3 px-4">Overdue</th>
                <th className="py-3 px-4">Utilization</th>
                <th className="py-3 px-4">Risk Level</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {top_overloaded_employees.map((emp) => (
                <tr
                  key={emp.id}
                  onClick={() => onSelectEmployee(emp.id)}
                  className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                >
                  <td className="py-3 px-5 font-medium text-slate-900">{emp.name}</td>
                  <td className="py-3 px-4 text-xs text-slate-600">{emp.department}</td>
                  <td className="py-3 px-4 text-xs text-slate-700 tabular-nums font-medium">
                    {emp.assigned_workload}h / {emp.estimated_capacity}h
                  </td>
                  <td className="py-3 px-4 text-xs tabular-nums">
                    <span
                      className={`font-semibold ${
                        emp.overdue_tasks > 0 ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    >
                      {emp.overdue_tasks}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <UtilizationBar value={emp.utilization} />
                  </td>
                  <td className="py-3 px-4">
                    <RiskBadge level={emp.risk_level} />
                  </td>
                  <td className="py-3 px-5 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectEmployee(emp.id)
                      }}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      Inspect →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Department Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {department_comparison.map((d) => (
          <div
            key={d.department}
            onClick={() => onNavigate('departments')}
            className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 hover:border-indigo-300 cursor-pointer transition-all"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-sm font-semibold text-slate-900">{d.department}</span>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${getDeptStatusBadge(
                  d.status
                )}`}
              >
                {d.status}
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs text-slate-500 tabular-nums">
              <span>{d.employee_count} employees</span>
              <span className="text-base font-bold text-slate-900">{d.avg_utilization}%</span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between tabular-nums">
              <span>{d.high_risk_count} high risk</span>
              <span>{d.overdue_tasks} overdue</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
