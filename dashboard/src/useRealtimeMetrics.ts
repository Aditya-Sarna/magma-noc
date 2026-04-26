import { useEffect, useRef, useState, useCallback } from 'react'
import { NetworkMetric } from './types'

const MAX_HISTORY = 60 // keep last 60 data points per gateway+metric

type MetricKey = string // `${gateway_id}::${metric_name}`
type MetricHistory = { timestamp: number; value: number }[]

export function useRealtimeMetrics() {
  const [history, setHistory] = useState<Map<MetricKey, MetricHistory>>(new Map())
  const [connected, setConnected] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)

  const connect = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const ws = new WebSocket(`${protocol}://${window.location.host}/ws/metrics`)
    wsRef.current = ws

    ws.onopen = () => setConnected(true)
    ws.onclose = () => {
      setConnected(false)
      // Reconnect after 3s
      setTimeout(connect, 3000)
    }
    ws.onerror = () => ws.close()

    ws.onmessage = (evt) => {
      try {
        const metrics: NetworkMetric[] = JSON.parse(evt.data)
        setHistory((prev) => {
          const next = new Map(prev)
          for (const m of metrics) {
            const key: MetricKey = `${m.gateway_id}::${m.metric_name}`
            const existing = next.get(key) ?? []
            const updated = [...existing, { timestamp: m.timestamp, value: m.value }]
            next.set(key, updated.slice(-MAX_HISTORY))
          }
          return next
        })
      } catch {
        // ignore malformed frames
      }
    }
  }, [])

  useEffect(() => {
    connect()
    return () => {
      wsRef.current?.close()
    }
  }, [connect])

  return { history, connected }
}
