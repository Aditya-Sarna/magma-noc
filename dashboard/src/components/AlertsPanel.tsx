import React from 'react'
import { Alert } from '../types'
import { AlertTriangle, CheckCircle } from 'lucide-react'

interface Props {
  alerts: Alert[]
  onResolve: (id: string) => void
}

const severityStyle = {
  critical: 'border-red-800 bg-red-950/30 text-red-400',
  warning: 'border-yellow-800 bg-yellow-950/30 text-yellow-400',
}

export default function AlertsPanel({ alerts, onResolve }: Props) {
  if (!alerts || alerts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-gray-600">
        <CheckCircle className="w-12 h-12" />
        <p className="text-lg font-medium">No active alerts</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">{alerts.length} active alert{alerts.length !== 1 ? 's' : ''}</p>
      {[...alerts].reverse().map((alert) => (
        <div
          key={alert.id}
          className={`flex items-start gap-4 rounded-xl border p-4 ${severityStyle[alert.rule.severity as keyof typeof severityStyle] ?? 'border-gray-800 bg-gray-900'}`}
        >
          <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-sm text-white">{alert.rule.name}</span>
              <span className="text-xs uppercase tracking-wider font-medium opacity-70">{alert.rule.severity}</span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              Gateway <span className="font-mono text-gray-300">{alert.gateway_id}</span> — {alert.rule.metric_name}{' '}
              {alert.rule.condition === 'gt' ? '>' : alert.rule.condition === 'lt' ? '<' : '='}{' '}
              {alert.rule.threshold} (actual: <span className="font-semibold">{alert.triggered_value.toFixed(2)}</span>)
            </p>
            <p className="text-xs text-gray-600 mt-1">
              {new Date(alert.triggered_at).toLocaleString()}
            </p>
          </div>
          <button
            onClick={() => onResolve(alert.id)}
            className="shrink-0 text-xs px-3 py-1 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
          >
            Resolve
          </button>
        </div>
      ))}
    </div>
  )
}
