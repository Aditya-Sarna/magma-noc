import React from 'react'

interface Props {
  label: string
  value: number | string
  icon: React.ReactNode
  color: 'green' | 'yellow' | 'red' | 'sky' | 'purple' | 'indigo'
}

const colorMap = {
  green: 'text-green-400 bg-green-900/30',
  yellow: 'text-yellow-400 bg-yellow-900/30',
  red: 'text-red-400 bg-red-900/30',
  sky: 'text-sky-400 bg-sky-900/30',
  purple: 'text-purple-400 bg-purple-900/30',
  indigo: 'text-indigo-400 bg-indigo-900/30',
}

export default function StatCard({ label, value, icon, color }: Props) {
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 flex flex-col gap-3">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${colorMap[color]}`}>
        <span className="w-4 h-4">{icon}</span>
      </div>
      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-xs text-gray-500 mt-0.5">{label}</p>
      </div>
    </div>
  )
}
