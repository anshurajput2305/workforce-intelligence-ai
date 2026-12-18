import React, { useEffect, useState } from 'react'
import { Save, RotateCcw, Cpu, ShieldCheck, Loader2 } from 'lucide-react'
import { workforceApi } from '../api/client'

export default function SettingsPage({ onMutated, onToast }) {
  const [settings, setSettings] = useState({
    low_threshold: 70,
    moderate_threshold: 90,
    high_threshold: 110,
    default_weekly_capacity: 40,
    imbalance_std_threshold: 20,
  })
  const [provider, setProvider] = useState(null)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    workforceApi.getSettings().then((data) => {
      if (data.settings) setSettings(data.settings)
      if (data.ai_provider) setProvider(data.ai_provider)
    })
  }, [])

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    setSaving(true)
    try {
      const payload = {
        low_threshold: Number(settings.low_threshold),
        moderate_threshold: Number(settings.moderate_threshold),
        high_threshold: Number(settings.high_threshold),
        default_weekly_capacity: Number(settings.default_weekly_capacity),
        imbalance_std_threshold: Number(settings.imbalance_std_threshold),
      }
      await workforceApi.updateSettings(payload)
      onMutated('Updated risk thresholds and recalculated workforce risk tiers.')
    } catch (err) {
      setError(err?.response?.data?.detail || 'Invalid threshold configuration.')
    } finally {
      setSaving(false)
    }
  }

  const handleResetDemo = async () => {
    setResetting(true)
    try {
      await workforceApi.resetDemoData()
      onMutated('Restored 24-employee baseline sample dataset across all 4 departments.')
    } catch {
      onToast('Failed to reset sample dataset.', 'error')
    } finally {
      setResetting(false)
    }
  }

  return (
    <div className="max-w-4xl space-y-6">
      {/* Risk Classification Thresholds */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Workload Risk Classification Thresholds
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes apply immediately across the Python Pandas engine, dashboard KPIs, and AI insights.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Low Risk Max (%)
              </label>
              <input
                type="number"
                min={30}
                max={85}
                value={settings.low_threshold}
                onChange={(e) => setSettings({ ...settings, low_threshold: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: Below 70%</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Moderate Risk Max (%)
              </label>
              <input
                type="number"
                min={60}
                max={105}
                value={settings.moderate_threshold}
                onChange={(e) => setSettings({ ...settings, moderate_threshold: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: 70–90%</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                High Risk Max (%)
              </label>
              <input
                type="number"
                min={85}
                max={150}
                value={settings.high_threshold}
                onChange={(e) => setSettings({ ...settings, high_threshold: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: 90–110% (Critical &gt; 110%)</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Default Weekly Capacity (hours)
              </label>
              <input
                type="number"
                min={20}
                max={60}
                value={settings.default_weekly_capacity}
                onChange={(e) =>
                  setSettings({ ...settings, default_weekly_capacity: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department Imbalance Std-Dev Alert (%)
              </label>
              <input
                type="number"
                min={5}
                max={50}
                value={settings.imbalance_std_threshold}
                onChange={(e) =>
                  setSettings({ ...settings, imbalance_std_threshold: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-sm disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Thresholds
            </button>
          </div>
        </div>
      </form>

      {/* AI Provider Status */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-6">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <Cpu className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">AI Insights Engine Configuration</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Active Engine:{' '}
              <strong className="text-slate-900">
                {provider?.gemini_configured
                  ? `Google Gemini API (${provider.model})`
                  : 'WorkforceIQ Deterministic Intelligence Fallback Engine'}
              </strong>
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              To enable live Google Gemini generation, add <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800">GEMINI_API_KEY</code> to your{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800">.env</code> file (see <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800">.env.example</code>) and restart the backend. When no key is configured, the platform seamlessly runs its metric-driven deterministic engine with zero downtime.
            </p>
          </div>
        </div>
      </div>

      {/* Demo Data Reset */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Reset Demo Workforce Dataset</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Restores the 24 baseline employees and realistic tasks across Engineering, Sales, Marketing, and Human Resources.
          </p>
        </div>
        <button
          onClick={handleResetDemo}
          disabled={resetting}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold shrink-0 disabled:opacity-60"
        >
          {resetting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5" />
          )}
          Reset Sample Data
        </button>
      </div>
    </div>
  )
}
