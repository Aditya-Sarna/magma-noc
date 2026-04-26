import React from 'react'
import { Gateway } from '../types'
import { Cpu, MemoryStick, Users, Wifi } from 'lucide-react'

interface Props {
  gateway: Gateway
  history: Map<string, { timestamp: number; value: number }[]>
  onClick: () => void
  selected: boolean
}

const statusColor = {
  HEALTHY: 'bg-green-500',
  DEGRADED: 'bg-yellow-500',
  OFFLINE: 'bg-red-500',
}

const statusBorder = {
  HEALTHY: 'border-green-800',
  DEGRADED: 'border-yellow-800',
  OFFLINE: 'border-red-800',
}

function MiniBar({ value, max = 100, color }: { value: number; max?: number; color: string }) {
  const pct = Math.min(100, (value / max) * 100)
  return (
    <div className="w-full bg-gray-800 rounded-full h-1.5">
      <div className="h-1.5 rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  )
}

export default function GatewayCard({ gateway, onClick, selected }: Props) {
  const { stats, status } = gateway

  return (
    <button
      onClick={onClick}
      className={`text-left w-full bg-gray-900 rounded-xl border p-4 transition-all hover:border-sky-700 ${
        selected ? 'border-sky-500 ring-1 ring-sky-500/30' : statusBorder[status]
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <p className="font-semibold text-white text-sm">{gateway.name}</p>
          <p className="text-xs text-gray-500 mt-0.5">{gateway.id}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${statusColor[status]} ${status === 'HEALTHY' ? 'animate-pulse' : ''}`} />
          <span className="text-xs font-medium text-gray-400">{status}</span>
        </div>
      </div>

      {/* Tier badge */}
      <span className="text-[10px] font-medium bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full uppercase tracking-wider">
        {gateway.tier}
      </span>

      {/* Stats */}
      <div className="mt-4 space-y-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>CPU</span>
              <span>{stats.cpu_utilization_pct.toFixed(1)}%</span>
            </div>
            <MiniBar value={stats.cpu_utilization_pct} color={stats.cpu_utilization_pct > 80 ? '#ef4444' : '#0ea5e9'} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <MemoryStick className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="flex justify-between text-xs text-gray-400 mb-1">
              <span>Memory</span>
              <span>{stats.memory_utilization_pct.toFixed(1)}%</span>
            </div>
            <MiniBar value={stats.memory_utilization_pct} color={stats.memory_utilization_pct > 85 ? '#ef4444' : '#a855f7'} />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-gray-800">
          <div className="text-center">
            <p className="text-lg font-bold text-white">{stats.connected_ues}</p>
            <p className="text-[10px] text-gray-500">UEs</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold text-green-400">{stats.uplink_throughput_mbps.toFixed(1)}</p>
            <p className="text-[10px] text-gray-500">↑ Mbps</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-bold text-sky-400">{stats.downlink_throughput_mbps.toFixed(1)}</p>
            <p className="text-[10px] text-gray-500">↓ Mbps</p>
          </div>
        </div>
      </div>
    </button>
  )
}
