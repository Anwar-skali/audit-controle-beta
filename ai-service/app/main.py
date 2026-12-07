import logging
from contextlib import asynccontextmanager
from typing import Optional
import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.anomaly_detector import run_ml_anomaly_detection
from app.config import settings
from app.database import store
from app.eureka_client import eureka_registrar
from app.gemini_client import generate_ai_analysis
from app.rag_engine import rag_engine
from app.schemas import (
    AiAnalysisResult,
    AiAnalyzeRequest,
    AiDecisionRequest,
    AnomalyDetectionRequest,
    AnomalyDetectionResponse,
    RagSearchRequest,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)
logger = logging.getLogger("ai-service")


@asynccontextmanager
async def lifespan(_: FastAPI):
    store.init_db()
    rag_engine.reload()
    eureka_registrar.start()
    yield
    await eureka_registrar.stop()


app = FastAPI(
    title="AuditPulse AI & RAG Microservice (Phase 2)",
    description="Python FastAPI service for Gemini LLM Investigation, TF-IDF RAG, Human-in-the-loop Governance, and ML Anomaly Detection (Isolation Forest + Benford's Law).",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:8085"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def _fetch_json(url: str) -> Optional[dict | list]:
    try:
        async with httpx.AsyncClient(timeout=4.0) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                return resp.json()
    except Exception as exc:
        logger.debug("Upstream fetch failed for %s: %s", url, exc)
    return None


@app.get("/api/ai/health")
async def health():
    return {
        "status": "UP",
        "service": "ai-service",
        "port": settings.AI_SERVICE_PORT,
        "geminiConfigured": bool(settings.GEMINI_API_KEY and not settings.GEMINI_API_KEY.startswith("your_")),
        "geminiModel": settings.GEMINI_MODEL,
        "ragChunksIndexed": len(rag_engine.chunks),
        "postgresConnected": store.db_connected,
    }


@app.post("/api/ai/analyze", response_model=AiAnalysisResult)
async def analyze_finding(req: AiAnalyzeRequest):
    # Enrich missing context from finding-service V4 /details endpoint if findingId is provided
    if req.findingId and (not req.finding or not req.transaction):
        enriched = await _fetch_json(f"{settings.FINDING_SERVICE_URL}/api/findings/{req.findingId}/details")
        if isinstance(enriched, dict):
            if not req.finding:
                req.finding = {k: v for k, v in enriched.items() if k != "transaction"}
            if not req.transaction and isinstance(enriched.get("transaction"), dict):
                tx_data = enriched["transaction"]
                req.transaction = {k: v for k, v in tx_data.items() if k != "supplier"}
                if not req.supplier and isinstance(tx_data.get("supplier"), dict):
                    req.supplier = tx_data["supplier"]

    result = await generate_ai_analysis(req)
    store.save(result)
    return result


@app.get("/api/ai/analyses", response_model=list[AiAnalysisResult])
async def list_analyses(findingId: Optional[int] = Query(default=None)):
    return store.list_analyses(finding_id=findingId)


@app.patch("/api/ai/analyses/{analysis_id}/decision", response_model=AiAnalysisResult)
async def decide_analysis(analysis_id: str, body: AiDecisionRequest):
    updated = store.update_decision(analysis_id, body.decision, body.note)
    if updated is None:
        raise HTTPException(status_code=404, detail=f"AI Analysis '{analysis_id}' not found")
    return updated


@app.get("/api/ai/metrics")
async def get_metrics():
    return store.compute_metrics()


@app.post("/api/ai/rag/search")
async def search_rag(req: RagSearchRequest):
    hits = rag_engine.retrieve(req.query, top_k=req.topK)
    return {
        "query": req.query,
        "results": [
            {
                "title": chunk.title,
                "section": chunk.section,
                "sourceFile": chunk.source_file,
                "relevance": f"{int(round(score * 100))}%",
                "excerpt": chunk.content,
            }
            for chunk, score in hits
        ],
    }


@app.post("/api/ai/anomaly-detection", response_model=AnomalyDetectionResponse)
async def anomaly_detection(req: Optional[AnomalyDetectionRequest] = None):
    req = req or AnomalyDetectionRequest()
    transactions = req.transactions
    suppliers = req.suppliers
    findings = req.findings

    if transactions is None:
        fetched = await _fetch_json(f"{settings.TRANSACTION_SERVICE_URL}/api/transactions")
        transactions = fetched if isinstance(fetched, list) else []
    if suppliers is None:
        fetched = await _fetch_json(f"{settings.SUPPLIER_SERVICE_URL}/api/suppliers")
        suppliers = fetched if isinstance(fetched, list) else []
    if findings is None:
        fetched = await _fetch_json(f"{settings.FINDING_SERVICE_URL}/api/findings")
        findings = fetched if isinstance(fetched, list) else []

    return run_ml_anomaly_detection(transactions, suppliers, findings)
