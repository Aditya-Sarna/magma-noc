export interface GatewayStats {
  connected_ues: number
  uplink_throughput_mbps: number
  downlink_throughput_mbps: number
  cpu_utilization_pct: number
  memory_utilization_pct: number
  active_bearers: number
}

export interface Gateway {
  id: string
  name: string
  status: 'HEALTHY' | 'DEGRADED' | 'OFFLINE'
  tier: string
  last_seen: number
  stats: GatewayStats
}

export interface NetworkMetric {
  gateway_id: string
  metric_name: string
  value: number
  timestamp: number
  labels: Record<string, string>
}

export interface Alert {
  id: string
  rule: AlertRule
  gateway_id: string
  triggered_value: number
  triggered_at: number
  resolved: boolean
}

export interface AlertRule {
  id: string
  name: string
  metric_name: string
  condition: 'gt' | 'lt' | 'eq'
  threshold: number
  severity: 'warning' | 'critical'
}

export interface Subscriber {
  imsi: string
  name: string
  apn: string
  auth_key: string
  auth_opc: string
  data_plan: string
  state: 'ACTIVE' | 'INACTIVE'
  gateway_id: string
  added_at: number
}

export interface NetworkSummary {
  gateways: {
    healthy: number
    degraded: number
    offline: number
    total: number
  }
  ues: number
  active_bearers: number
  uplink_mbps: string
  downlink_mbps: string
  active_alerts: number
}
