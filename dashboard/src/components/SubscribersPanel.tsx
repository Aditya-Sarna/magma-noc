import React from 'react'
import { Subscriber } from '../types'
import { Trash2, Wifi } from 'lucide-react'

interface Props {
  subscribers: Subscriber[]
  onAdd: () => void
  onDelete: (imsi: string) => void
  adding: boolean
  exhausted: boolean
}

const stateStyle = {
  ACTIVE: 'bg-green-900/40 text-green-400',
  INACTIVE: 'bg-gray-800 text-gray-500',
}

const planStyle: Record<string, string> = {
  'default': 'bg-sky-900/30 text-sky-400',
  '5g-premium': 'bg-purple-900/30 text-purple-400',
  'satellite': 'bg-indigo-900/30 text-indigo-400',
  'dewi': 'bg-amber-900/30 text-amber-400',
}

export default function SubscribersPanel({ subscribers, onAdd, onDelete, adding, exhausted }: Props) {
  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {subscribers.length} subscriber{subscribers.length !== 1 ? 's' : ''}
        </p>
        <button
          onClick={onAdd}
          disabled={adding || exhausted}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
            ${exhausted
              ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
              : adding
                ? 'bg-sky-800 text-sky-300 cursor-wait'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
        >
          <Wifi className="w-4 h-4" />
          {exhausted ? 'All subscribers added' : adding ? 'Adding…' : '+ Add Subscriber'}
        </button>
      </div>

      {/* Table */}
      {subscribers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-gray-600">
          <Wifi className="w-10 h-10" />
          <p className="text-base font-medium">No subscribers yet</p>
          <p className="text-sm">Click "+ Add Subscriber" to add one</p>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-900 border-b border-gray-800">
              <tr>
                {['Name', 'IMSI', 'APN', 'Data Plan', 'Gateway', 'State', 'Added', ''].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/60">
              {subscribers.map((sub) => (
                <tr key={sub.imsi} className="bg-gray-950 hover:bg-gray-900 transition-colors">
                  <td className="px-4 py-3 font-medium text-white">{sub.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-400">{sub.imsi}</td>
                  <td className="px-4 py-3 text-gray-400">{sub.apn}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${planStyle[sub.data_plan] ?? 'bg-gray-800 text-gray-400'}`}>
                      {sub.data_plan}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-500">{sub.gateway_id}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${stateStyle[sub.state]}`}>
                      {sub.state}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">
                    {new Date(sub.added_at * 1000).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onDelete(sub.imsi)}
                      className="text-gray-600 hover:text-red-400 transition-colors"
                      title="Remove subscriber"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
