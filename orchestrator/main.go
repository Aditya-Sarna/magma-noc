package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
	"github.com/google/uuid"
)

// ─── Domain Models ────────────────────────────────────────────────────────────

type GatewayStats struct {
	ConnectedUEs       int     `json:"connected_ues"`
	UplinkThroughput   float64 `json:"uplink_throughput_mbps"`
	DownlinkThroughput float64 `json:"downlink_throughput_mbps"`
	CPUUtilization     float64 `json:"cpu_utilization_pct"`
	MemoryUtilization  float64 `json:"memory_utilization_pct"`
	ActiveBearers      int     `json:"active_bearers"`
}

type Gateway struct {
	ID       string       `json:"id"`
	Name     string       `json:"name"`
	Status   string       `json:"status"` // HEALTHY | DEGRADED | OFFLINE
	Tier     string       `json:"tier"`
	LastSeen int64        `json:"last_seen"`
	Stats    GatewayStats `json:"stats"`
}

type NetworkMetric struct {
	GatewayID  string            `json:"gateway_id"`
	MetricName string            `json:"metric_name"`
	Value      float64           `json:"value"`
	Timestamp  int64             `json:"timestamp"`
	Labels     map[string]string `json:"labels"`
}

type AlertRule struct {
	ID         string  `json:"id"`
	Name       string  `json:"name"`
	MetricName string  `json:"metric_name"`
	Condition  string  `json:"condition"` // gt | lt | eq
	Threshold  float64 `json:"threshold"`
	Severity   string  `json:"severity"` // warning | critical
}

type Alert struct {
	ID             string    `json:"id"`
	Rule           AlertRule `json:"rule"`
	GatewayID      string    `json:"gateway_id"`
	TriggeredValue float64   `json:"triggered_value"`
	TriggeredAt    int64     `json:"triggered_at"`
	Resolved       bool      `json:"resolved"`
}

type Subscriber struct {
	IMSI      string `json:"imsi"`
	Name      string `json:"name"`
	APN       string `json:"apn"`
	AuthKey   string `json:"auth_key"`
	AuthOPC   string `json:"auth_opc"`
	DataPlan  string `json:"data_plan"`
	State     string `json:"state"` // ACTIVE | INACTIVE
	GatewayID string `json:"gateway_id"`
	AddedAt   int64  `json:"added_at"`
}

// Pre-filled subscriber templates — user just clicks to add one
var subscriberTemplates = []Subscriber{
	{IMSI: "001010000000001", Name: "Alice Johnson", APN: "internet", AuthKey: "8baf473f2f8fd09487cccbd7097c6862", AuthOPC: "8e27b6af0e692e750f32667a3b14605d", DataPlan: "default", State: "ACTIVE", GatewayID: "agw-001"},
	{IMSI: "001010000000002", Name: "Bob Smith", APN: "internet", AuthKey: "c80ad7b201b33efb1c6cdf9f3efb3be8", AuthOPC: "981d464c7c52eb6e5036234984ad0bcf", DataPlan: "5g-premium", State: "ACTIVE", GatewayID: "agw-002"},
	{IMSI: "001010000000003", Name: "Carol White", APN: "ims", AuthKey: "38ad9e10bc1de905e7c643e73e9853ef", AuthOPC: "aaa03625b21ef3df3e4f1a4a5e259f50", DataPlan: "satellite", State: "ACTIVE", GatewayID: "agw-003"},
	{IMSI: "001010000000004", Name: "David Lee", APN: "internet", AuthKey: "4a62eb5c30d8cbba08aaab9168dde15d", AuthOPC: "5c17dd5f97d63bb6f8ff53c2afb17d09", DataPlan: "default", State: "INACTIVE", GatewayID: "agw-001"},
	{IMSI: "001010000000005", Name: "Eva Martinez", APN: "ims", AuthKey: "6cd9ea5c1e90a3ab94d5e8a5a34278cf", AuthOPC: "2f6ee0f5ab4d2ab46e027a76bc11c7f6", DataPlan: "5g-premium", State: "ACTIVE", GatewayID: "agw-002"},
	{IMSI: "001010000000006", Name: "Frank Chen", APN: "internet", AuthKey: "8af5c1b0d24e3f9a67b2e8c3d5f91a2e", AuthOPC: "1b4c3d8e2f7a9b5c6d0e1f2a3b4c5d6e", DataPlan: "dewi", State: "ACTIVE", GatewayID: "agw-004"},
	{IMSI: "001010000000007", Name: "Grace Kim", APN: "internet", AuthKey: "3d9e1a2b4c5f6a7b8c9d0e1f2a3b4c5d", AuthOPC: "7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f", DataPlan: "default", State: "ACTIVE", GatewayID: "agw-005"},
	{IMSI: "001010000000008", Name: "Henry Osei", APN: "ims", AuthKey: "a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6", AuthOPC: "f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6", DataPlan: "satellite", State: "INACTIVE", GatewayID: "agw-003"},
	{IMSI: "001010000000009", Name: "Iris Patel", APN: "internet", AuthKey: "b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7", AuthOPC: "e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6b7", DataPlan: "5g-premium", State: "ACTIVE", GatewayID: "agw-002"},
	{IMSI: "001010000000010", Name: "James Nguyen", APN: "internet", AuthKey: "c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8", AuthOPC: "d3c4b5a6f7e8d9c0b1a2f3e4d5c6b7a8", DataPlan: "dewi", State: "ACTIVE", GatewayID: "agw-004"},
	{IMSI: "001010000000011", Name: "Keiko Tanaka", APN: "ims", AuthKey: "d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9", AuthOPC: "c4b5a6f7e8d9c0b1a2f3e4d5c6b7a8f9", DataPlan: "default", State: "ACTIVE", GatewayID: "agw-001"},
	{IMSI: "001010000000012", Name: "Liam O'Brien", APN: "internet", AuthKey: "e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0", AuthOPC: "b5a6f7e8d9c0b1a2f3e4d5c6b7a8f9e0", DataPlan: "5g-premium", State: "INACTIVE", GatewayID: "agw-005"},
}

// Pre-filled gateway templates
var gatewayTemplates = []struct {
	name string
	tier string
}{
	{"Gateway Zeta", "5g-tier"},
	{"Gateway Eta", "satellite"},
	{"Gateway Theta", "dewi"},
	{"Gateway Iota", "default"},
	{"Gateway Kappa", "5g-tier"},
	{"Gateway Lambda", "satellite"},
	{"Gateway Mu", "default"},
	{"Gateway Nu", "dewi"},
}

// ─── In-Memory Store ──────────────────────────────────────────────────────────

type Store struct {
	mu              sync.RWMutex
	gateways        map[string]*Gateway
	subscribers     map[string]*Subscriber
	metrics         []NetworkMetric
	alertRules      []AlertRule
	alerts          []Alert
	gwTemplateIdx   int
	subTemplateIdx  int
}

func NewStore() *Store {
	s := &Store{
		gateways:    make(map[string]*Gateway),
		subscribers: make(map[string]*Subscriber),
		alertRules: []AlertRule{
			{ID: "ar-1", Name: "High CPU", MetricName: "cpu_utilization", Condition: "gt", Threshold: 80, Severity: "critical"},
			{ID: "ar-2", Name: "Low UEs", MetricName: "connected_ues", Condition: "lt", Threshold: 2, Severity: "warning"},
			{ID: "ar-3", Name: "High Memory", MetricName: "memory_utilization", Condition: "gt", Threshold: 85, Severity: "warning"},
		},
	}
	// Seed gateways
	seeds := []struct{ id, name, tier string }{
		{"agw-001", "Gateway Alpha", "default"},
		{"agw-002", "Gateway Beta", "5g-tier"},
		{"agw-003", "Gateway Gamma", "satellite"},
		{"agw-004", "Gateway Delta", "dewi"},
		{"agw-005", "Gateway Epsilon", "5g-tier"},
	}
	for _, g := range seeds {
		s.gateways[g.id] = &Gateway{
			ID: g.id, Name: g.name, Tier: g.tier,
			Status: "HEALTHY", LastSeen: time.Now().Unix(),
		}
	}
	// Seed first 5 subscribers
	for i := 0; i < 5 && i < len(subscriberTemplates); i++ {
		tmpl := subscriberTemplates[i]
		sub := tmpl
		sub.AddedAt = time.Now().Unix()
		s.subscribers[sub.IMSI] = &sub
		s.subTemplateIdx = i + 1
	}
	return s
}

// ─── Telemetry Simulator ──────────────────────────────────────────────────────

func (s *Store) simulateTelemetry(ctx context.Context, hub *WSHub) {
	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			s.mu.Lock()
			var batch []NetworkMetric
			for id, gw := range s.gateways {
				// Drift stats randomly
				gw.Stats.CPUUtilization = clamp(gw.Stats.CPUUtilization+rand.Float64()*10-5, 5, 100)
				gw.Stats.MemoryUtilization = clamp(gw.Stats.MemoryUtilization+rand.Float64()*6-3, 20, 100)
				gw.Stats.ConnectedUEs = max(0, gw.Stats.ConnectedUEs+rand.Intn(5)-2)
				gw.Stats.UplinkThroughput = clamp(gw.Stats.UplinkThroughput+rand.Float64()*4-2, 0, 100)
				gw.Stats.DownlinkThroughput = clamp(gw.Stats.DownlinkThroughput+rand.Float64()*8-4, 0, 200)
				gw.Stats.ActiveBearers = max(0, gw.Stats.ConnectedUEs*2+rand.Intn(4)-2)
				gw.LastSeen = time.Now().Unix()

				// Derive status
				switch {
				case gw.Stats.CPUUtilization > 90 || gw.Stats.MemoryUtilization > 90:
					gw.Status = "DEGRADED"
				case rand.Float64() < 0.02:
					gw.Status = "OFFLINE"
				default:
					gw.Status = "HEALTHY"
				}

				now := time.Now().UnixMilli()
				metricPairs := []struct {
					name string
					val  float64
				}{
					{"cpu_utilization", gw.Stats.CPUUtilization},
					{"memory_utilization", gw.Stats.MemoryUtilization},
					{"connected_ues", float64(gw.Stats.ConnectedUEs)},
					{"uplink_throughput", gw.Stats.UplinkThroughput},
					{"downlink_throughput", gw.Stats.DownlinkThroughput},
				}
				for _, mp := range metricPairs {
					m := NetworkMetric{
						GatewayID: id, MetricName: mp.name,
						Value: mp.val, Timestamp: now,
						Labels: map[string]string{"tier": gw.Tier},
					}
					batch = append(batch, m)
					s.metrics = append(s.metrics, m)
				}

				// Check alert rules
				for _, rule := range s.alertRules {
					for _, mp := range metricPairs {
						if mp.name != rule.MetricName {
							continue
						}
						triggered := false
						switch rule.Condition {
						case "gt":
							triggered = mp.val > rule.Threshold
						case "lt":
							triggered = mp.val < rule.Threshold
						case "eq":
							triggered = mp.val == rule.Threshold
						}
						if triggered {
							s.alerts = append(s.alerts, Alert{
								ID: uuid.New().String(), Rule: rule,
								GatewayID: id, TriggeredValue: mp.val,
								TriggeredAt: now, Resolved: false,
							})
						}
					}
				}
				// Cap metrics + alerts to last 5000
				if len(s.metrics) > 5000 {
					s.metrics = s.metrics[len(s.metrics)-5000:]
				}
				if len(s.alerts) > 500 {
					s.alerts = s.alerts[len(s.alerts)-500:]
				}
			}
			s.mu.Unlock()

			// Broadcast to WebSocket clients
			if data, err := json.Marshal(batch); err == nil {
				hub.broadcast <- data
			}
		}
	}
}

// ─── WebSocket Hub ────────────────────────────────────────────────────────────

type WSHub struct {
	clients   map[*websocket.Conn]bool
	broadcast chan []byte
	mu        sync.Mutex
}

func NewWSHub() *WSHub {
	return &WSHub{
		clients:   make(map[*websocket.Conn]bool),
		broadcast: make(chan []byte, 256),
	}
}

func (h *WSHub) Run() {
	for msg := range h.broadcast {
		h.mu.Lock()
		for conn := range h.clients {
			if err := conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				conn.Close()
				delete(h.clients, conn)
			}
		}
		h.mu.Unlock()
	}
}

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

// ─── HTTP Handlers ────────────────────────────────────────────────────────────

func setupRouter(s *Store, hub *WSHub) *gin.Engine {
	r := gin.Default()

	// CORS
	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

	api := r.Group("/api/v1")
	{
		// Gateways
		api.GET("/networks/:network_id/gateways", func(c *gin.Context) {
			s.mu.RLock()
			defer s.mu.RUnlock()
			gws := make([]*Gateway, 0, len(s.gateways))
			for _, g := range s.gateways {
				gws = append(gws, g)
			}
			c.JSON(200, gin.H{"gateways": gws, "total": len(gws)})
		})

		api.GET("/networks/:network_id/gateways/:gateway_id", func(c *gin.Context) {
			s.mu.RLock()
			defer s.mu.RUnlock()
			gw, ok := s.gateways[c.Param("gateway_id")]
			if !ok {
				c.JSON(404, gin.H{"error": "gateway not found"})
				return
			}
			c.JSON(200, gw)
		})

		// Create gateway from next pre-filled template — no body required
		api.POST("/networks/:network_id/gateways", func(c *gin.Context) {
			s.mu.Lock()
			defer s.mu.Unlock()
			if s.gwTemplateIdx >= len(gatewayTemplates) {
				c.JSON(409, gin.H{"error": "all gateway templates already added"})
				return
			}
			tmpl := gatewayTemplates[s.gwTemplateIdx]
			s.gwTemplateIdx++
			id := fmt.Sprintf("agw-%03d", len(s.gateways)+1)
			gw := &Gateway{
				ID: id, Name: tmpl.name, Tier: tmpl.tier,
				Status: "HEALTHY", LastSeen: time.Now().Unix(),
			}
			s.gateways[id] = gw
			c.JSON(201, gw)
		})

		// Delete gateway
		api.DELETE("/networks/:network_id/gateways/:gateway_id", func(c *gin.Context) {
			gwID := c.Param("gateway_id")
			s.mu.Lock()
			defer s.mu.Unlock()
			if _, ok := s.gateways[gwID]; !ok {
				c.JSON(404, gin.H{"error": "gateway not found"})
				return
			}
			delete(s.gateways, gwID)
			c.JSON(200, gin.H{"success": true})
		})

		// Subscribers
		api.GET("/networks/:network_id/subscribers", func(c *gin.Context) {
			s.mu.RLock()
			defer s.mu.RUnlock()
			subs := make([]*Subscriber, 0, len(s.subscribers))
			for _, sub := range s.subscribers {
				subs = append(subs, sub)
			}
			c.JSON(200, gin.H{"subscribers": subs, "total": len(subs)})
		})

		// Create subscriber from next pre-filled template — no body required
		api.POST("/networks/:network_id/subscribers", func(c *gin.Context) {
			s.mu.Lock()
			defer s.mu.Unlock()
			if s.subTemplateIdx >= len(subscriberTemplates) {
				c.JSON(409, gin.H{"error": "all subscriber templates already added"})
				return
			}
			tmpl := subscriberTemplates[s.subTemplateIdx]
			s.subTemplateIdx++
			// Skip if IMSI already exists
			if _, exists := s.subscribers[tmpl.IMSI]; exists {
				c.JSON(409, gin.H{"error": "subscriber already exists"})
				return
			}
			sub := tmpl
			sub.AddedAt = time.Now().Unix()
			s.subscribers[sub.IMSI] = &sub
			c.JSON(201, sub)
		})

		// Delete subscriber
		api.DELETE("/networks/:network_id/subscribers/:imsi", func(c *gin.Context) {
			imsi := c.Param("imsi")
			s.mu.Lock()
			defer s.mu.Unlock()
			if _, ok := s.subscribers[imsi]; !ok {
				c.JSON(404, gin.H{"error": "subscriber not found"})
				return
			}
			delete(s.subscribers, imsi)
			c.JSON(200, gin.H{"success": true})
		})

		// Metrics
		api.GET("/networks/:network_id/metrics", func(c *gin.Context) {
			s.mu.RLock()
			defer s.mu.RUnlock()
			gwID := c.Query("gateway_id")
			metricName := c.Query("metric_name")
			var filtered []NetworkMetric
			for _, m := range s.metrics {
				if gwID != "" && m.GatewayID != gwID {
					continue
				}
				if metricName != "" && m.MetricName != metricName {
					continue
				}
				filtered = append(filtered, m)
			}
			// Return last 200
			if len(filtered) > 200 {
				filtered = filtered[len(filtered)-200:]
			}
			c.JSON(200, gin.H{"metrics": filtered, "count": len(filtered)})
		})

		api.POST("/networks/:network_id/metrics", func(c *gin.Context) {
			var req struct {
				Metrics []NetworkMetric `json:"metrics"`
			}
			if err := c.ShouldBindJSON(&req); err != nil {
				c.JSON(400, gin.H{"error": err.Error()})
				return
			}
			s.mu.Lock()
			s.metrics = append(s.metrics, req.Metrics...)
			s.mu.Unlock()
			c.JSON(200, gin.H{"success": true, "ingested": len(req.Metrics)})
		})

		// Alerts
		api.GET("/networks/:network_id/alerts", func(c *gin.Context) {
			s.mu.RLock()
			defer s.mu.RUnlock()
			activeOnly := c.Query("active_only") == "true"
			var out []Alert
			for _, a := range s.alerts {
				if activeOnly && a.Resolved {
					continue
				}
				out = append(out, a)
			}
			if len(out) > 100 {
				out = out[len(out)-100:]
			}
			c.JSON(200, gin.H{"alerts": out, "total": len(out)})
		})

		api.PUT("/networks/:network_id/alerts/:alert_id/resolve", func(c *gin.Context) {
			alertID := c.Param("alert_id")
			s.mu.Lock()
			defer s.mu.Unlock()
			for i := range s.alerts {
				if s.alerts[i].ID == alertID {
					s.alerts[i].Resolved = true
					c.JSON(200, gin.H{"success": true})
					return
				}
			}
			c.JSON(404, gin.H{"error": "alert not found"})
		})

		// Alert rules
		api.GET("/networks/:network_id/alert_rules", func(c *gin.Context) {
			s.mu.RLock()
			defer s.mu.RUnlock()
			c.JSON(200, gin.H{"rules": s.alertRules})
		})

		// Network summary
		api.GET("/networks/:network_id/summary", func(c *gin.Context) {
			s.mu.RLock()
			defer s.mu.RUnlock()
			healthy, degraded, offline := 0, 0, 0
			totalUEs, totalBearers := 0, 0
			var totalUp, totalDown float64
			for _, gw := range s.gateways {
				switch gw.Status {
				case "HEALTHY":
					healthy++
				case "DEGRADED":
					degraded++
				case "OFFLINE":
					offline++
				}
				totalUEs += gw.Stats.ConnectedUEs
				totalBearers += gw.Stats.ActiveBearers
				totalUp += gw.Stats.UplinkThroughput
				totalDown += gw.Stats.DownlinkThroughput
			}
			activeAlerts := 0
			for _, a := range s.alerts {
				if !a.Resolved {
					activeAlerts++
				}
			}
			c.JSON(200, gin.H{
				"gateways": gin.H{
					"healthy": healthy, "degraded": degraded, "offline": offline,
					"total": len(s.gateways),
				},
				"ues":              totalUEs,
				"active_bearers":   totalBearers,
				"uplink_mbps":      fmt.Sprintf("%.2f", totalUp),
				"downlink_mbps":    fmt.Sprintf("%.2f", totalDown),
				"active_alerts":    activeAlerts,
			})
		})
	}

	// WebSocket endpoint for live telemetry
	r.GET("/ws/metrics", func(c *gin.Context) {
		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil {
			return
		}
		hub.mu.Lock()
		hub.clients[conn] = true
		hub.mu.Unlock()
		// Keep alive until client disconnects
		for {
			if _, _, err := conn.ReadMessage(); err != nil {
				hub.mu.Lock()
				delete(hub.clients, conn)
				hub.mu.Unlock()
				break
			}
		}
	})

	return r
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

func clamp(v, lo, hi float64) float64 {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}

// ─── Main ─────────────────────────────────────────────────────────────────────

func main() {
	store := NewStore()
	hub := NewWSHub()

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	go hub.Run()
	go store.simulateTelemetry(ctx, hub)

	router := setupRouter(store, hub)

	log.Println("🚀 Magma Orchestrator API running on :8080")
	log.Println("   REST  → http://localhost:8080/api/v1/networks/net-001/summary")
	log.Println("   WS    → ws://localhost:8080/ws/metrics")

	if err := router.Run(":8080"); err != nil {
		log.Fatal(err)
	}
}
