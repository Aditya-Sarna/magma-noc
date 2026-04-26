import React from 'react'
import { Gateway } from '../types'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'

interface Props {
  gateway: Gateway
  history: Map<string, { timestamp: number; value: number }[]>
  metricName: string
  label: string
  color: string
}

export default function MetricChart({ gateway, history, metricName, label, color }: Props) {
  const key = `${gateway.id}::${metricName}`
  const data = (history.get(key) ?? []).map((p) => ({
    t: new Date(p.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    v: parseFloat(p.value.toFixed(2)),
  }))

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <p className="text-sm font-semibold text-white">{gateway.name}</p>
          <p className="text-xs text-gray-500">{label}</p>
        </div>
        {data.length > 0 && (
          <span className="text-lg font-bold" style={{ color }}>
            {data[data.length - 1].v}
          </span>
        )}
      </div>
      <ResponsiveContainer width="100%" height={120}>
        <LineChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
          <XAxis dataKey="t" tick={{ fontSize: 9, fill: '#6b7280' }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} />
          <Tooltip
            contentStyle={{ background: '#111827', border: '1px solid #374151', borderRadius: 8, fontSize: 11 }}
            labelStyle={{ color: '#9ca3af' }}
            itemStyle={{ color }}
          />
          <Line
            type="monotone"
            dataKey="v"
            stroke={color}
            dot={false}
            strokeWidth={2}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
