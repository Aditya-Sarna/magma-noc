# Magma NOC — Network Operations Center

A full-stack network analytics platform built on Magma's exact tech stack.

```
C++/Go backend  →  Python pipeline  →  TypeScript/React frontend
```

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  React Dashboard (TSX)               │
│        Live charts · Gateway cards · Alerts          │
│              WebSocket + REST polling                 │
└──────────────────┬──────────────────────────────────┘
                   │ HTTP / WS
┌──────────────────▼──────────────────────────────────┐
│         Go Orchestrator  (gin + gorilla/ws)          │
│    REST API · WebSocket hub · In-memory telemetry    │
│         Alert engine · Network summary               │
└──────────────────┬──────────────────────────────────┘
                   │ POST /metrics
┌──────────────────▼──────────────────────────────────┐
│       Python AGW Simulator  (asyncio + aiohttp)      │
│    5 virtual gateways · Realistic metric drift       │
│      Async batch publishing every 2 seconds          │
└─────────────────────────────────────────────────────┘
```

## Stack (mirrors Magma's)

| Layer | Technology |
|---|---|
| API | Go + Gin (REST) + gorilla/websocket |
| Telemetry pipeline | Python 3.12 + asyncio + aiohttp |
| Frontend | TypeScript + React 18 + Recharts + Tailwind CSS |
| Build | Vite 5 |
| Container | Docker + Docker Compose |
| Protocol schema | Protocol Buffers (`.proto`) |

## Features

- **Live WebSocket telemetry** — metrics streamed in real time, no page refresh
- **5 virtual AGW gateways** across tiers: `default`, `5g-tier`, `satellite`, `dewi`
- **Alert engine** — auto-fires alerts on CPU >80%, memory >85%, UE count <2
- **Network summary** — aggregate view across all gateways
- **Per-gateway charts** — CPU, downlink, uplink historical sparklines
- **One-click alert resolution**

## Quick Start

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Dashboard | http://localhost:3000 |
| API summary | http://localhost:8080/api/v1/networks/net-001/summary |
| Gateways | http://localhost:8080/api/v1/networks/net-001/gateways |
| Alerts | http://localhost:8080/api/v1/networks/net-001/alerts |
| Live WS | ws://localhost:8080/ws/metrics |

## Dev (without Docker)

```bash
# Terminal 1 — Go API
cd orchestrator && go run main.go

# Terminal 2 — Python simulator
cd agw-simulator && pip install -r requirements.txt && python simulator.py

# Terminal 3 — React dashboard
cd dashboard && npm install && npm run dev
```
