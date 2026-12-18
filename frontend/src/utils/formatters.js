export const DEPARTMENTS = ['Engineering', 'Human Resources', 'Sales', 'Marketing']
export const RISK_LEVELS = ['Low', 'Moderate', 'High', 'Critical']
export const TASK_STATUSES = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'overdue', label: 'Overdue' },
]
export const TASK_PRIORITIES = ['Low', 'Medium', 'High', 'Critical']

export const RISK_COLORS = {
  Low: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
    hex: '#10B981',
  },
  Moderate: {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
    hex: '#F59E0B',
  },
  High: {
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    dot: 'bg-orange-500',
    hex: '#F97316',
  },
  Critical: {
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    dot: 'bg-rose-600',
    hex: '#E11D48',
  },
}

export function getUtilizationBarColor(utilization) {
  if (utilization > 110) return 'bg-rose-600'
  if (utilization >= 90) return 'bg-orange-500'
  if (utilization >= 70) return 'bg-amber-500'
  return 'bg-emerald-500'
}

export function getUtilizationHex(utilization) {
  if (utilization > 110) return '#E11D48'
  if (utilization >= 90) return '#F97316'
  if (utilization >= 70) return '#6366F1'
  return '#10B981'
}

export function getDeptStatusBadge(status) {
  switch (status) {
    case 'Critical Overload':
      return 'bg-rose-50 text-rose-700 border-rose-200'
    case 'Understaffed / Strained':
      return 'bg-orange-50 text-orange-700 border-orange-200'
    case 'Imbalanced':
      return 'bg-amber-50 text-amber-700 border-amber-200'
    case 'Available Capacity':
      return 'bg-sky-50 text-sky-700 border-sky-200'
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  }
}

export function formatTimestamp(isoString) {
  if (!isoString) return '—'
  try {
    return new Date(isoString).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return isoString
  }
}
