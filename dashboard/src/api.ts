import { Gateway, NetworkMetric, Alert, NetworkSummary, Subscriber } from './types'

const BASE = '/api/v1/networks/net-001'

export async function fetchSummary(): Promise<NetworkSummary> {
  const res = await fetch(`${BASE}/summary`)
  if (!res.ok) throw new Error('Failed to fetch summary')
  return res.json()
}

export async function fetchGateways(): Promise<Gateway[]> {
  const res = await fetch(`${BASE}/gateways`)
  if (!res.ok) throw new Error('Failed to fetch gateways')
  const data = await res.json()
  return data.gateways ?? []
}

export async function fetchGateway(id: string): Promise<Gateway> {
  const res = await fetch(`${BASE}/gateways/${id}`)
  if (!res.ok) throw new Error('Failed to fetch gateway')
  return res.json()
}

export async function fetchMetrics(gatewayId?: string, metricName?: string): Promise<NetworkMetric[]> {
  const params = new URLSearchParams()
  if (gatewayId) params.set('gateway_id', gatewayId)
  if (metricName) params.set('metric_name', metricName)
  const res = await fetch(`${BASE}/metrics?${params}`)
  if (!res.ok) throw new Error('Failed to fetch metrics')
  const data = await res.json()
  return data.metrics ?? []
}

export async function fetchAlerts(activeOnly = false): Promise<Alert[]> {
  const res = await fetch(`${BASE}/alerts?active_only=${activeOnly}`)
  if (!res.ok) throw new Error('Failed to fetch alerts')
  const data = await res.json()
  return data.alerts ?? []
}

export async function resolveAlert(alertId: string): Promise<void> {
  const res = await fetch(`${BASE}/alerts/${alertId}/resolve`, { method: 'PUT' })
  if (!res.ok) throw new Error('Failed to resolve alert')
}

// One-click create from pre-filled template on the server
export async function createGateway(): Promise<Gateway> {
  const res = await fetch(`${BASE}/gateways`, { method: 'POST' })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error ?? 'Failed to create gateway')
  }
  return res.json()
}

export async function deleteGateway(id: string): Promise<void> {
  const res = await fetch(`${BASE}/gateways/${id}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Failed to delete gateway')
}

export async function fetchSubscribers(): Promise<Subscriber[]> {
  const res = await fetch(`${BASE}/subscribers`)
  if (!res.ok) throw new Error('Failed to fetch subscribers')
  const data = await res.json()
  return data.subscribers ?? []
}

// One-click create subscriber from pre-filled template on the server
export async function createSubscriber(): Promise<Subscriber> {
  const res = await fetch(`${BASE}/subscribers`, { method: 'POST' })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error ?? 'Failed to create subscriber')
  }
  return res.json()
}

export async function deleteSubscriber(imsi: string): Promise<void> {
  const res = await fetch(`${BASE}/subscribers/${imsi}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Failed to delete subscriber')
}
