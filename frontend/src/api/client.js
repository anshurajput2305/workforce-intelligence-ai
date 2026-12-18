import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'

const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 35000,
})

export const workforceApi = {
  // Dashboard
  getDashboard: () => api.get('/dashboard').then((r) => r.data),

  // Employees
  getEmployees: (params = {}) => api.get('/employees', { params }).then((r) => r.data),
  getEmployee: (id) => api.get(`/employees/${id}`).then((r) => r.data),
  createEmployee: (data) => api.post('/employees', data).then((r) => r.data),
  updateEmployee: (id, data) => api.put(`/employees/${id}`, data).then((r) => r.data),
  deleteEmployee: (id) => api.delete(`/employees/${id}`).then((r) => r.data),

  // Tasks
  getTasks: (params = {}) => api.get('/tasks', { params }).then((r) => r.data),
  createTask: (data) => api.post('/tasks', data).then((r) => r.data),
  updateTask: (id, data) => api.put(`/tasks/${id}`, data).then((r) => r.data),
  deleteTask: (id) => api.delete(`/tasks/${id}`).then((r) => r.data),

  // Departments
  getDepartments: () => api.get('/departments').then((r) => r.data),

  // Workload Risk Analysis
  getWorkloadAnalysis: () => api.get('/workload/analysis').then((r) => r.data),

  // AI Root Cause Analysis
  runRootCauseAnalysis: (payload) =>
    api.post('/analysis/root-cause', payload).then((r) => r.data),
  getRootCauseHistory: (params = {}) =>
    api.get('/analysis/root-cause/history', { params }).then((r) => r.data),

  // AI Insights
  getInsights: () => api.get('/insights').then((r) => r.data),
  generateInsights: (payload = {}) => api.post('/insights/generate', payload).then((r) => r.data),

  // Reports
  exportReportCsv: async (params = {}) => {
    const response = await api.get('/reports/export', {
      params,
      responseType: 'blob',
    })
    const disposition = response.headers['content-disposition'] || ''
    const match = disposition.match(/filename="?([^"]+)"?/)
    const filename = match ? match[1] : 'workforce_intelligence_report.csv'
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', filename)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
    return filename
  },

  // Settings
  getSettings: () => api.get('/settings').then((r) => r.data),
  updateSettings: (data) => api.put('/settings', data).then((r) => r.data),
  resetDemoData: () => api.post('/settings/reset-demo').then((r) => r.data),
}

export default api
