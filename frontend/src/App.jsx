import React, { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { workforceApi } from './api/client'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import EmployeeFormModal from './components/EmployeeFormModal'
import TaskFormModal from './components/TaskFormModal'
import EmployeeDetailDrawer from './components/EmployeeDetailDrawer'
import Toast from './components/Toast'

import OverviewPage from './pages/OverviewPage'
import EmployeesPage from './pages/EmployeesPage'
import DepartmentsPage from './pages/DepartmentsPage'
import WorkloadAnalysisPage from './pages/WorkloadAnalysisPage'
import RootCauseAnalysisPage from './pages/RootCauseAnalysisPage'
import AIInsightsPage from './pages/AIInsightsPage'
import ReportsPage from './pages/ReportsPage'
import SettingsPage from './pages/SettingsPage'

export default function App() {
  const [activePage, setActivePage] = useState('overview')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)

  const [dashboard, setDashboard] = useState(null)
  const [allEmployees, setAllEmployees] = useState([])
  const [apiError, setApiError] = useState('')

  // Modals & Drawers
  const [employeeModalOpen, setEmployeeModalOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [taskDefaultEmployeeId, setTaskDefaultEmployeeId] = useState(null)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null)

  const [toast, setToast] = useState(null)

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type })
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4200)
    return () => clearTimeout(timer)
  }, [toast])

  const loadGlobalData = useCallback(async () => {
    setRefreshing(true)
    setApiError('')
    try {
      const [dashData, empData] = await Promise.all([
        workforceApi.getDashboard(),
        workforceApi.getEmployees(),
      ])
      setDashboard(dashData)
      setAllEmployees(empData.employees || [])
    } catch {
      setApiError(
        'Unable to connect to the Workforce Intelligence AI backend API. Ensure FastAPI is running on port 8000.'
      )
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadGlobalData()
  }, [loadGlobalData, refreshKey])

  const triggerRefresh = useCallback(
    (message) => {
      setRefreshKey((k) => k + 1)
      if (message) showToast(message, 'success')
    },
    [showToast]
  )

  const handleOpenAddEmployee = () => {
    setEditingEmployee(null)
    setEmployeeModalOpen(true)
  }

  const handleOpenEditEmployee = (emp) => {
    setEditingEmployee(emp)
    setEmployeeModalOpen(true)
  }

  const handleOpenAssignTask = (employeeId = null) => {
    setTaskDefaultEmployeeId(employeeId)
    setTaskModalOpen(true)
  }

  const handleExportCsv = async () => {
    try {
      const filename = await workforceApi.exportReportCsv()
      showToast(`Exported ${filename}`, 'success')
    } catch {
      showToast('Failed to export CSV report.', 'error')
    }
  }

  const highRiskCount = dashboard?.kpis?.high_risk_employees || 0

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        highRiskCount={highRiskCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar
          activePage={activePage}
          onOpenMobile={() => setMobileMenuOpen(true)}
          onAddEmployee={handleOpenAddEmployee}
          onAddTask={() => handleOpenAssignTask(null)}
          onExportCsv={handleExportCsv}
          onRefresh={() => triggerRefresh('Live metrics refreshed.')}
          refreshing={refreshing}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto">
          {apiError && (
            <div className="mb-6 rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 text-sm text-rose-800">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                <span>{apiError}</span>
              </div>
              <button
                onClick={() => triggerRefresh()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          )}

          {activePage === 'overview' && (
            <OverviewPage
              dashboard={dashboard}
              onNavigate={setActivePage}
              onSelectEmployee={setSelectedEmployeeId}
            />
          )}

          {activePage === 'employees' && (
            <EmployeesPage
              refreshKey={refreshKey}
              onSelectEmployee={setSelectedEmployeeId}
              onAddEmployee={handleOpenAddEmployee}
              onEditEmployee={handleOpenEditEmployee}
              onAssignTask={handleOpenAssignTask}
              onDeleted={triggerRefresh}
            />
          )}

          {activePage === 'departments' && (
            <DepartmentsPage
              refreshKey={refreshKey}
              onSelectEmployee={setSelectedEmployeeId}
            />
          )}

          {activePage === 'workload' && (
            <WorkloadAnalysisPage
              refreshKey={refreshKey}
              onSelectEmployee={setSelectedEmployeeId}
              onMutated={triggerRefresh}
            />
          )}

          {activePage === 'root-cause' && (
            <RootCauseAnalysisPage
              refreshKey={refreshKey}
              onSelectEmployee={setSelectedEmployeeId}
              onToast={showToast}
            />
          )}

          {activePage === 'insights' && (
            <AIInsightsPage
              refreshKey={refreshKey}
              onSelectEmployee={setSelectedEmployeeId}
              onMutated={triggerRefresh}
            />
          )}

          {activePage === 'reports' && (
            <ReportsPage refreshKey={refreshKey} onToast={showToast} />
          )}

          {activePage === 'settings' && (
            <SettingsPage onMutated={triggerRefresh} onToast={showToast} />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <EmployeeFormModal
        open={employeeModalOpen}
        employee={editingEmployee}
        onClose={() => setEmployeeModalOpen(false)}
        onSaved={triggerRefresh}
      />

      <TaskFormModal
        open={taskModalOpen}
        employees={allEmployees}
        defaultEmployeeId={taskDefaultEmployeeId}
        onClose={() => setTaskModalOpen(false)}
        onSaved={triggerRefresh}
      />

      <EmployeeDetailDrawer
        employeeId={selectedEmployeeId}
        refreshKey={refreshKey}
        onClose={() => setSelectedEmployeeId(null)}
        onEditEmployee={handleOpenEditEmployee}
        onAssignTask={handleOpenAssignTask}
        onMutated={triggerRefresh}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}
