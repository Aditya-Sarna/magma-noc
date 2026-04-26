import React, { useEffect, useState, useCallback } from 'react'
import { Radio, Activity, AlertTriangle, Server, Wifi, TrendingUp, Plus, Trash2 } from 'lucide-react'
import {
  fetchSummary, fetchGateways, fetchAlerts, resolveAlert,
  fetchSubscribers, createSubscriber, deleteSubscriber,
  createGateway, deleteGateway,
} from './api'
import { Gateway, NetworkSummary, Alert, Subscriber } from './types'
import { useRealtimeMetrics } from './useRealtimeMetrics'
import GatewayCard from './components/GatewayCard'
import MetricChart from './components/MetricChart'
import AlertsPanel from './components/AlertsPanel'
import StatCard from './components/StatCard'
import SubscribersPanel from './components/SubscribersPanel'

const NETWORK_ID = 'net-001'
const POLL_INTERVAL = 4000
const MAX_GATEWAY_TEMPLATES = 8
const MAX_SUBSCRIBER_TEMPLATES = 12

export default function App() {
  const [summary, setSummary] = useState<NetworkSummary | null>(null)
  const [gateways, setGateways] = useState<Gateway[]>([])
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [subscribers, setSubscribers] = useState<Subscriber[]>([])
  const [selectedGateway, setSelectedGateway] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'overview' | 'gateways' | 'subscribers' | 'alerts'>('overview')

  // One-click creation states
  const [addingGateway, setAddingGateway] = useState(false)
  const [addingSubscriber, setAddingSubscriber] = useState(false)
  const [gwExhausted, setGwExhausted] = useState(false)
  const [subExhausted, setSubExhausted] = useState(false)

  const { history, connected } = useRealtimeMetrics()

  const refresh = useCallback(async () => {
    try {
      const [s, gws, als, subs] = await Promise.all([
        fetchSummary(), fetchGateways(), fetchAlerts(true), fetchSubscribers(),
      ])
      setSummary(s)
      setGateways(gws)
      setAlerts(als)
      setSubscribers(subs)
    } catch (e) {
      console.error('Poll error:', e)
    }
  }, [])

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, POLL_INTERVAL)
    return () => clearInterval(id)
  }, [refresh])

  // ── One-click: Add Gateway ─────────────────────────────────────────────────
  const handleAddGateway = async () => {
    if (addingGateway || gwExhausted) return
    setAddingGateway(true)
    try {
      const gw = await createGateway()
      setGateways((prev) => [...prev, gw])
      if (gateways.length + 1 >= 5 + MAX_GATEWAY_TEMPLATES) setGwExhausted(true)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('already added')) setGwExhausted(true)
    } finally {
      setAddingGateway(false)
    }
  }

  const handleDeleteGateway = async (id: string) => {
    await deleteGateway(id)
    setGateways((prev) => prev.filter((g) => g.id !== id))
    setGwExhausted(false)
  }

  // ── One-click: Add Subscriber ──────────────────────────────────────────────
  const handleAddSubscriber = async () => {
    if (addingSubscriber || subExhausted) return
    setAddingSubscriber(true)
    try {
      const sub = await createSubscriber()
      setSubscribers((prev) => [...prev, sub])
      if (subscribers.length + 1 >= MAX_SUBSCRIBER_TEMPLATES) setSubExhausted(true)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      if (msg.includes('already added')) setSubExhausted(true)
    } finally {
      setAddingSubscriber(false)
    }
  }

  const handleDeleteSubscriber = async (imsi: string) => {
    await deleteSubscriber(imsi)
    setSubscribers((prev) => prev.filter((s) => s.imsi !== imsi))
    setSubExhausted(false)
  }

  const handleResolve = async (alertId: string) => {
    await resolveAlert(alertId)
    setAlerts((prev) => prev.filter((a) => a.id !== alertId))
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Radio className="text-sky-400 w-7 h-7" />
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Magma NOC</h1>
            <p className="text-xs text-gray-500">Network Operations Center — {NETWORK_ID}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-full ${connected ? 'bg-green-900/50 text-green-400' : 'bg-red-900/50 text-red-400'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
            {connected ? 'Live' : 'Reconnecting'}
          </span>
          {summary && (
            <span className={`text-xs px-2 py-1 rounded-full font-medium ${summary.active_alerts > 0 ? 'bg-red-900/50 text-red-300' : 'bg-gray-800 text-gray-400'}`}>
              {summary.active_alerts} alerts
            </span>
          )}
        </div>
      </header>

      {/* Tabs */}
      <nav className="bg-gray-900 border-b border-gray-800 px-6 flex gap-1">
        {(['overview', 'gateways', 'subscribers', 'alerts'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-3 text-sm font-medium capitalize border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-sky-500 text-sky-400'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab}
            {tab === 'alerts' && alerts.length > 0 && (
              <span className="ml-1.5 text-[10px] bg-red-900/60 text-red-400 px-1.5 py-0.5 rounded-full">
                {alerts.length}
              </span>
            )}
          </button>
        ))}
      </nav>

      <main className="flex-1 p-6 space-y-6">

        {/* ── Overview ───────────────────────────────────────────────────── */}
        {activeTab === 'overview' && summary && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <StatCard label="Healthy GWs" value={summary.gateways.healthy} icon={<Server />} color="green" />
              <StatCard label="Degraded GWs" value={summary.gateways.degraded} icon={<AlertTriangle />} color="yellow" />
              <StatCard label="Offline GWs" value={summary.gateways.offline} icon={<Wifi />} color="red" />
              <StatCard label="Connected UEs" value={summary.ues} icon={<Activity />} color="sky" />
              <StatCard label="Uplink Mbps" value={summary.uplink_mbps} icon={<TrendingUp />} color="purple" />
              <StatCard label="Downlink Mbps" value={summary.downlink_mbps} icon={<TrendingUp />} color="indigo" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {gateways.slice(0, 4).map((gw) => (
                <MetricChart key={gw.id} gateway={gw} history={history} metricName="cpu_utilization" label="CPU %" color="#0ea5e9" />
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {gateways.slice(0, 4).map((gw) => (
                <MetricChart key={gw.id} gateway={gw} history={history} metricName="downlink_throughput" label="Downlink Mbps" color="#a855f7" />
              ))}
            </div>
          </>
        )}

        {/* ── Gateways ───────────────────────────────────────────────────── */}
        {activeTab === 'gateways' && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">
                {gateways.length} gateway{gateways.length !== 1 ? 's' : ''}
              </p>
              <button
                onClick={handleAddGateway}
                disabled={addingGateway || gwExhausted}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all
                  ${gwExhausted
                    ? 'bg-gray-800 text-gray-600 cursor-not-allowed'
                    : addingGateway
                      ? 'bg-sky-800 text-sky-300 cursor-wait'
                      : 'bg-sky-600 hover:bg-sky-500 text-white'
                  }`}
              >
                <Plus className="w-4 h-4" />
                {gwExhausted ? 'All gateways added' : addingGateway ? 'Adding…' : 'Add Gateway'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {gateways.map((gw) => (
                <div key={gw.id} className="relative group">
                  <GatewayCard
                    gateway={gw}
                    history={history}
                    onClick={() => setSelectedGateway(gw.id === selectedGateway ? null : gw.id)}
                    selected={gw.id === selectedGateway}
                  />
                  {parseInt(gw.id.replace('agw-', ''), 10) > 5 && (
                    <button
                      onClick={() => handleDeleteGateway(gw.id)}
                      className="absolute top-3 right-3 text-gray-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                      title="Remove gateway"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ── Subscribers ────────────────────────────────────────────────── */}
        {activeTab === 'subscribers' && (
          <SubscribersPanel
            subscribers={subscribers}
            onAdd={handleAddSubscriber}
            onDelete={handleDeleteSubscriber}
            adding={addingSubscriber}
            exhausted={subExhausted}
          />
        )}

        {/* ── Alerts ─────────────────────────────────────────────────────── */}
        {activeTab === 'alerts' && (
          <AlertsPanel alerts={alerts} onResolve={handleResolve} />
        )}
      </main>
    </div>
  )
}
