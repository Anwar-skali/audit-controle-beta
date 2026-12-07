import asyncio
import logging
import socket
import httpx

from app.config import settings

logger = logging.getLogger("ai-service.eureka")


class EurekaRegistrar:
    """Lightweight Netflix Eureka REST client so ai-service registers alongside Spring Cloud microservices."""

    def __init__(self):
        self.app_name = "AI-SERVICE"
        self.instance_id = f"ai-service:{settings.AI_SERVICE_PORT}"
        self.base_url = settings.EUREKA_SERVER_URL.rstrip("/")
        self._task: asyncio.Task | None = None
        self._running = False

    def _payload(self) -> dict:
        hostname = socket.gethostname()
        ip_addr = "127.0.0.1"
        return {
            "instance": {
                "instanceId": self.instance_id,
                "hostName": hostname,
                "app": self.app_name,
                "ipAddr": ip_addr,
                "status": "UP",
                "overriddenStatus": "UNKNOWN",
                "port": {"$": settings.AI_SERVICE_PORT, "@enabled": "true"},
                "securePort": {"$": 443, "@enabled": "false"},
                "countryId": 1,
                "dataCenterInfo": {
                    "@class": "com.netflix.appinfo.InstanceInfo$DefaultDataCenterInfo",
                    "name": "MyOwn",
                },
                "homePageUrl": f"http://{ip_addr}:{settings.AI_SERVICE_PORT}/",
                "statusPageUrl": f"http://{ip_addr}:{settings.AI_SERVICE_PORT}/api/ai/health",
                "healthCheckUrl": f"http://{ip_addr}:{settings.AI_SERVICE_PORT}/api/ai/health",
                "vipAddress": "ai-service",
                "secureVipAddress": "ai-service",
                "metadata": {"management.port": str(settings.AI_SERVICE_PORT)},
            }
        }

    async def register_and_heartbeat(self) -> None:
        self._running = True
        async with httpx.AsyncClient(timeout=5.0) as client:
            while self._running:
                try:
                    reg = await client.post(
                        f"{self.base_url}/apps/{self.app_name}",
                        json=self._payload(),
                        headers={"Content-Type": "application/json"},
                    )
                    if reg.status_code in (200, 204):
                        logger.info("[Eureka] Registered %s (%s)", self.instance_id, reg.status_code)
                        break
                except Exception as exc:
                    logger.debug("[Eureka] Waiting for Eureka server: %s", exc)
                await asyncio.sleep(5)

            while self._running:
                await asyncio.sleep(25)
                try:
                    await client.put(
                        f"{self.base_url}/apps/{self.app_name}/{self.instance_id}",
                        params={"status": "UP"},
                    )
                except Exception as exc:
                    logger.debug("[Eureka] Heartbeat warning: %s", exc)

    def start(self) -> None:
        self._task = asyncio.create_task(self.register_and_heartbeat())

    async def stop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                await client.delete(f"{self.base_url}/apps/{self.app_name}/{self.instance_id}")
        except Exception:
            pass


eureka_registrar = EurekaRegistrar()
