"""
Magma AGW Telemetry Simulator — Python pipeline
Mimics a real Access Gateway pushing metrics to the Orchestrator REST API.
Uses asyncio + aiohttp for high-throughput async metric publishing.
"""

import asyncio
import aiohttp
import random
import time
import json
import logging
from dataclasses import dataclass, field, asdict
from typing import List, Dict
import signal

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
)
log = logging.getLogger("agw-simulator")

ORCHESTRATOR_URL = "http://orchestrator:8080"
NETWORK_ID = "net-001"
PUSH_INTERVAL_SEC = 2.0
GATEWAY_IDS = ["agw-001", "agw-002", "agw-003", "agw-004", "agw-005"]


@dataclass
class AGWState:
    gateway_id: str
    cpu: float = field(default_factory=lambda: random.uniform(10, 40))
    memory: float = field(default_factory=lambda: random.uniform(20, 50))
    connected_ues: int = field(default_factory=lambda: random.randint(5, 30))
    uplink_mbps: float = field(default_factory=lambda: random.uniform(5, 50))
    downlink_mbps: float = field(default_factory=lambda: random.uniform(10, 100))
    tier: str = "default"

    def tick(self):
        """Simulate realistic metric drift each interval."""
        self.cpu = _clamp(self.cpu + random.gauss(0, 3), 1, 100)
        self.memory = _clamp(self.memory + random.gauss(0, 2), 10, 100)
        self.connected_ues = max(0, self.connected_ues + random.randint(-3, 3))
        self.uplink_mbps = _clamp(self.uplink_mbps + random.gauss(0, 2), 0, 100)
        self.downlink_mbps = _clamp(self.downlink_mbps + random.gauss(0, 4), 0, 200)

    def to_metrics(self) -> List[Dict]:
        now_ms = int(time.time() * 1000)
        labels = {"tier": self.tier, "source": "agw-simulator"}
        return [
            _metric(self.gateway_id, "cpu_utilization", self.cpu, now_ms, labels),
            _metric(self.gateway_id, "memory_utilization", self.memory, now_ms, labels),
            _metric(self.gateway_id, "connected_ues", float(self.connected_ues), now_ms, labels),
            _metric(self.gateway_id, "uplink_throughput", self.uplink_mbps, now_ms, labels),
            _metric(self.gateway_id, "downlink_throughput", self.downlink_mbps, now_ms, labels),
        ]


def _metric(gw_id, name, value, ts, labels):
    return {
        "gateway_id": gw_id,
        "metric_name": name,
        "value": round(value, 4),
        "timestamp": ts,
        "labels": labels,
    }


def _clamp(v, lo, hi):
    return max(lo, min(hi, v))


class MetricsPipeline:
    """Batches and pushes metrics from all simulated AGWs."""

    def __init__(self):
        tiers = ["default", "5g-tier", "satellite", "dewi", "5g-tier"]
        self.gateways = [
            AGWState(gateway_id=gid, tier=tiers[i])
            for i, gid in enumerate(GATEWAY_IDS)
        ]
        self._running = False
        self._stats = {"pushed": 0, "errors": 0, "batches": 0}

    async def push_batch(self, session: aiohttp.ClientSession, metrics: List[Dict]):
        url = f"{ORCHESTRATOR_URL}/api/v1/networks/{NETWORK_ID}/metrics"
        payload = {"metrics": metrics}
        try:
            async with session.post(url, json=payload, timeout=aiohttp.ClientTimeout(total=5)) as resp:
                if resp.status == 200:
                    self._stats["pushed"] += len(metrics)
                    self._stats["batches"] += 1
                else:
                    body = await resp.text()
                    log.warning("Push failed [%d]: %s", resp.status, body)
                    self._stats["errors"] += 1
        except Exception as exc:
            log.error("Push error: %s", exc)
            self._stats["errors"] += 1

    async def run(self):
        self._running = True
        log.info("AGW Simulator starting — %d gateways → %s", len(self.gateways), ORCHESTRATOR_URL)

        connector = aiohttp.TCPConnector(limit=20)
        async with aiohttp.ClientSession(connector=connector) as session:
            while self._running:
                start = time.monotonic()

                # Tick all gateways and collect metrics
                all_metrics = []
                for gw in self.gateways:
                    gw.tick()
                    all_metrics.extend(gw.to_metrics())

                await self.push_batch(session, all_metrics)

                # Log stats every 10 batches
                if self._stats["batches"] % 10 == 0 and self._stats["batches"] > 0:
                    log.info(
                        "Stats | pushed=%d  errors=%d  batches=%d",
                        self._stats["pushed"],
                        self._stats["errors"],
                        self._stats["batches"],
                    )

                elapsed = time.monotonic() - start
                await asyncio.sleep(max(0, PUSH_INTERVAL_SEC - elapsed))

    def stop(self):
        self._running = False
        log.info("Simulator stopped. Final stats: %s", json.dumps(self._stats))


async def main():
    pipeline = MetricsPipeline()

    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, pipeline.stop)

    await pipeline.run()


if __name__ == "__main__":
    asyncio.run(main())
