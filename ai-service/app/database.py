import json
import logging
from typing import Optional
import psycopg2
from psycopg2.extras import RealDictCursor

from app.config import settings
from app.schemas import AiAnalysisResult

logger = logging.getLogger("ai-service.db")


class AnalysisStore:
    """Stores AI analyses and human-in-the-loop decisions in PostgreSQL (ai_db) with in-memory fallback."""

    def __init__(self):
        self._memory: dict[str, AiAnalysisResult] = {}
        self.db_connected: bool = False

    def init_db(self) -> None:
        if settings.USE_IN_MEMORY_DB:
            self.db_connected = False
            logger.info("[DB] Running in in-memory mode (USE_IN_MEMORY_DB=true).")
            return
        try:
            with psycopg2.connect(settings.DATABASE_URL, connect_timeout=3) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        CREATE TABLE IF NOT EXISTS ai_analyses (
                            id VARCHAR(64) PRIMARY KEY,
                            finding_id BIGINT,
                            transaction_id BIGINT,
                            use_case VARCHAR(40) NOT NULL,
                            model_version VARCHAR(120) NOT NULL,
                            created_at VARCHAR(64) NOT NULL,
                            payload JSONB NOT NULL,
                            human_decision VARCHAR(30) NOT NULL DEFAULT 'PENDING',
                            human_note TEXT,
                            latency_ms INTEGER,
                            used_real_llm BOOLEAN NOT NULL DEFAULT FALSE
                        );
                        CREATE INDEX IF NOT EXISTS idx_ai_analyses_finding_id ON ai_analyses(finding_id);
                        """
                    )
                conn.commit()
            self.db_connected = True
            logger.info("[DB] Connected to PostgreSQL ai_db and verified ai_analyses table.")
        except Exception as exc:
            self.db_connected = False
            logger.warning("[DB] PostgreSQL ai_db unavailable (%s); falling back to memory store.", exc)

    def save(self, analysis: AiAnalysisResult) -> AiAnalysisResult:
        self._memory[analysis.id] = analysis
        if not self.db_connected:
            return analysis
        try:
            with psycopg2.connect(settings.DATABASE_URL, connect_timeout=3) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO ai_analyses
                        (id, finding_id, transaction_id, use_case, model_version, created_at, payload, human_decision, human_note, latency_ms, used_real_llm)
                        VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s)
                        ON CONFLICT (id) DO UPDATE SET
                            payload = EXCLUDED.payload,
                            human_decision = EXCLUDED.human_decision,
                            human_note = EXCLUDED.human_note
                        """,
                        (
                            analysis.id,
                            analysis.findingId,
                            analysis.transactionId,
                            analysis.useCase,
                            analysis.modelVersion,
                            analysis.createdAt,
                            analysis.model_dump_json(),
                            analysis.humanDecision,
                            analysis.humanNote,
                            analysis.latencyMs,
                            analysis.usedRealLlm,
                        ),
                    )
                conn.commit()
        except Exception as exc:
            logger.warning("[DB] Failed to persist analysis %s: %s", analysis.id, exc)
        return analysis

    def list_analyses(self, finding_id: Optional[int] = None) -> list[AiAnalysisResult]:
        if self.db_connected:
            try:
                with psycopg2.connect(settings.DATABASE_URL, connect_timeout=3) as conn:
                    with conn.cursor(cursor_factory=RealDictCursor) as cur:
                        if finding_id is not None:
                            cur.execute(
                                "SELECT payload, human_decision, human_note FROM ai_analyses WHERE finding_id = %s ORDER BY created_at DESC",
                                (finding_id,),
                            )
                        else:
                            cur.execute(
                                "SELECT payload, human_decision, human_note FROM ai_analyses ORDER BY created_at DESC"
                            )
                        rows = cur.fetchall()
                        results: list[AiAnalysisResult] = []
                        for row in rows:
                            data = row["payload"] if isinstance(row["payload"], dict) else json.loads(row["payload"])
                            data["humanDecision"] = row["human_decision"]
                            data["humanNote"] = row["human_note"]
                            results.append(AiAnalysisResult(**data))
                        return results
            except Exception as exc:
                logger.warning("[DB] Failed to query analyses: %s", exc)

        items = list(self._memory.values())
        if finding_id is not None:
            items = [item for item in items if item.findingId == finding_id]
        items.sort(key=lambda x: x.createdAt, reverse=True)
        return items

    def update_decision(self, analysis_id: str, decision: str, note: Optional[str]) -> Optional[AiAnalysisResult]:
        if self.db_connected:
            try:
                with psycopg2.connect(settings.DATABASE_URL, connect_timeout=3) as conn:
                    with conn.cursor(cursor_factory=RealDictCursor) as cur:
                        cur.execute(
                            "SELECT payload FROM ai_analyses WHERE id = %s",
                            (analysis_id,),
                        )
                        row = cur.fetchone()
                        if row:
                            data = row["payload"] if isinstance(row["payload"], dict) else json.loads(row["payload"])
                            data["humanDecision"] = decision
                            if note is not None:
                                data["humanNote"] = note
                            updated = AiAnalysisResult(**data)
                            cur.execute(
                                "UPDATE ai_analyses SET human_decision = %s, human_note = %s, payload = %s::jsonb WHERE id = %s",
                                (decision, note, updated.model_dump_json(), analysis_id),
                            )
                            conn.commit()
                            self._memory[analysis_id] = updated
                            return updated
            except Exception as exc:
                logger.warning("[DB] Failed to update decision %s: %s", analysis_id, exc)

        if analysis_id in self._memory:
            cur_item = self._memory[analysis_id]
            updated = cur_item.model_copy(
                update={
                    "humanDecision": decision,
                    "humanNote": note if note is not None else cur_item.humanNote,
                }
            )
            self._memory[analysis_id] = updated
            return updated
        return None

    def compute_metrics(self) -> dict:
        analyses = self.list_analyses()
        total = len(analyses)
        pending = sum(1 for a in analyses if a.humanDecision == "PENDING")
        accepted = sum(1 for a in analyses if a.humanDecision == "ACCEPTED")
        corrected = sum(1 for a in analyses if a.humanDecision == "CORRECTED")
        rejected = sum(1 for a in analyses if a.humanDecision == "REJECTED")
        evaluated = accepted + corrected + rejected
        acceptance_rate = round((accepted / evaluated) * 100, 1) if evaluated > 0 else 100.0
        latencies = [a.latencyMs for a in analyses if a.latencyMs is not None]
        avg_latency = round(sum(latencies) / len(latencies), 1) if latencies else 0.0
        real_llm_count = sum(1 for a in analyses if a.usedRealLlm)

        return {
            "totalAnalyses": total,
            "pending": pending,
            "accepted": accepted,
            "corrected": corrected,
            "rejected": rejected,
            "evaluated": evaluated,
            "acceptanceRate": acceptance_rate,
            "avgLatencyMs": avg_latency,
            "realLlmAnalyses": real_llm_count,
        }


store = AnalysisStore()
