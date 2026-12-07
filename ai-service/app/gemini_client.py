import json
import logging
import re
import time
import uuid
from datetime import datetime, timezone
from typing import Any
import httpx

from app.config import settings
from app.rag_engine import DocumentChunk, rag_engine
from app.schemas import AiAnalysisResult, AiAnalyzeRequest, AiSource

logger = logging.getLogger("ai-service.llm")


def _extract_json_block(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    fence_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fence_match:
        cleaned = fence_match.group(1)
    return json.loads(cleaned)


def _build_rag_query(req: AiAnalyzeRequest) -> str:
    if req.useCase == "RAG_DOCS" and req.customQuestion:
        return req.customQuestion
    parts = [req.useCase]
    if req.finding:
        parts.append(str(req.finding.get("controlCode", "")))
        parts.append(str(req.finding.get("severity", "")))
        parts.append(str(req.finding.get("description", "")))
    if req.supplier:
        parts.append(str(req.supplier.get("status", "")))
    if req.customQuestion:
        parts.append(req.customQuestion)
    return " ".join(p for p in parts if p)


def _format_rag_sources(chunks: list[tuple[DocumentChunk, float]]) -> list[AiSource]:
    return [
        AiSource(
            title=chunk.title,
            section=chunk.section,
            relevance=f"{int(round(score * 100))}%",
        )
        for chunk, score in chunks
    ]


def _build_prompt(req: AiAnalyzeRequest, rag_hits: list[tuple[DocumentChunk, float]]) -> str:
    finding = req.finding or {}
    tx = req.transaction or {}
    sup = req.supplier or {}
    meta = req.meta or {}

    rag_context = "\n".join(
        f"- [{chunk.title} | {chunk.section}] {chunk.content}"
        for chunk, _ in rag_hits
    )

    instructions = (
        "Tu es l'Assistant IA Responsable d'une plateforme académique et d'entreprise de Contrôle Continu et d'Audit Interne (RG-07).\n"
        "RÈGLES STRICTES :\n"
        "1. Réponds UNIQUEMENT en français sous forme d'un objet JSON valide respectant exactement ce schéma :\n"
        '   {"facts": [string], "hypotheses": [string], "limitations": [string], "recommendation": string, "draftReport": string | null}\n'
        "2. Tu opères en LECTURE SEULE. Tu ne qualifies jamais une alerte de fraude avérée (RG-03) et tu rappelles dans limitations qu'une validation humaine est obligatoire (RG-07).\n"
        "3. `facts` ne doit contenir que des faits observables dans les données JSON fournies ou les documents RAG ci-dessous.\n"
        "4. `hypotheses` doit proposer 2 à 3 pistes d'investigation concrètes pour l'auditeur.\n"
        "5. Si useCase == 'DRAFT_REPORT', rédige dans `draftReport` une note de synthèse professionnelle structurée (OBJET, 1. CONTEXTE FACTUEL, 2. TRAVAUX D'INVESTIGATION, 3. CONCLUSION PROVISOIRE SOUMISE À VALIDATION HUMAINE). Sinon, mets `draftReport` à null.\n"
        "6. Si useCase == 'RAG_DOCS', réponds précisément à la question posée en t'appuyant sur les extraits documentaires autorisés."
    )

    context_payload = {
        "useCase": req.useCase,
        "customQuestion": req.customQuestion,
        "finding": finding,
        "transaction": tx,
        "supplier": sup,
        "workflowMeta": {
            "assignedTo": meta.get("assignedTo"),
            "evidencesCount": len(meta.get("evidences", []) or []),
            "commentsCount": len(meta.get("comments", []) or []),
        },
    }

    return (
        f"{instructions}\n\n"
        f"DOCUMENTS INTERNES AUTORISÉS (RAG) :\n{rag_context}\n\n"
        f"CONTEXTE DU DOSSIER :\n{json.dumps(context_payload, ensure_ascii=False, default=str)}"
    )


def _deterministic_fallback(
    req: AiAnalyzeRequest,
    rag_hits: list[tuple[DocumentChunk, float]],
    rag_sources: list[AiSource],
) -> tuple[list[str], list[str], list[str], str, str | None]:
    finding = req.finding or {}
    tx = req.transaction or {}
    sup = req.supplier or {}
    meta = req.meta or {}

    fid = req.findingId or finding.get("id") or "?"
    control_code = finding.get("controlCode", "CTL-AUDIT")
    severity = finding.get("severity", "HIGH")
    status = finding.get("status", "OPEN")
    tx_ref = tx.get("reference") or f"Transaction #{req.transactionId or finding.get('transactionId', '?')}"
    amount = tx.get("amount")
    currency = tx.get("currency", "EUR")
    sup_name = sup.get("name", "Fournisseur non résolu")
    sup_status = sup.get("status", "UNKNOWN")

    if req.useCase == "RAG_DOCS":
        question = req.customQuestion or f"Procédure applicable au contrôle {control_code}"
        top_excerpt = rag_hits[0][0].content[:240] if rag_hits else "Conformité RG-01..RG-10 requise."
        facts = [
            f'Question analysée : "{question}".',
            f"Extrait référentiel applicable : {top_excerpt}",
            f"Le constat #{fid} ({control_code}) relève du niveau de gravité {severity} (RG-06 / RG-08).",
        ]
        hypotheses = [
            "Si une dérogation écrite ou un bon de commande validé est joint au dossier, le constat peut être soumis au Responsable d'Audit pour clôture.",
        ]
        limitations = [
            "Recherche restreinte au corpus documentaire interne autorisé (Charte Audit v2.0, Politique Achats v3.1).",
            "Mode secours déterministe actif : validation humaine requise avant toute décision (RG-07).",
        ]
        recommendation = "Rattacher la pièce justificative conforme (DOCUMENT ou ERP_EXTRACT) puis soumettre pour validation finale."
        return facts, hypotheses, limitations, recommendation, None

    if req.useCase == "DRAFT_REPORT":
        evidences_cnt = len(meta.get("evidences", []) or [])
        comments_cnt = len(meta.get("comments", []) or [])
        amt_str = f"{float(amount):,.2f} {currency}" if amount is not None else "Montant non renseigné"
        draft = "\n".join([
            f"OBJET : Note de synthèse d'investigation — Constat #{fid} ({control_code})",
            f"GRAVITÉ : {severity} | STATUT ACTUEL : {status}",
            "",
            "1. CONTEXTE FACTUEL",
            f"- Opération auditée : {tx_ref} ({amt_str}).",
            f"- Tiers associé : {sup_name} (Statut : {sup_status}).",
            f"- Anomalie relevée : {finding.get('description', 'Écart détecté par le moteur de contrôle continu.')}",
            "",
            "2. TRAVAUX D'INVESTIGATION",
            f"- Auditeur affecté : {meta.get('assignedTo') or 'À affecter'}.",
            f"- Dossier actuel : {evidences_cnt} pièce(s) justificative(s) et {comments_cnt} note(s) d'investigation.",
            "",
            "3. CONCLUSION PROVISOIRE (SOUMISE À VALIDATION HUMAINE — RG-07)",
            "Ce brouillon assisté requiert la revue et la validation explicite d'un auditeur et du Responsable d'Audit avant clôture.",
        ])
        facts = [
            f"Constat #{fid} rattaché à l'opération {tx_ref}.",
            f"Dossier contenant {evidences_cnt} preuve(s) et {comments_cnt} commentaire(s).",
        ]
        hypotheses = [
            "Le brouillon suppose l'exactitude des données issues de supplier-service et transaction-service.",
        ]
        limitations = [
            "Brouillon généré automatiquement : ne constitue pas un avis d'audit définitif (RG-07).",
        ]
        recommendation = "Relire le mémo, vérifier la complétude des preuves puis cliquer sur Accepter ou Corriger."
        return facts, hypotheses, limitations, recommendation, draft

    # INVESTIGATION / TREND_ANALYSIS
    amt_str = f"{float(amount):,.2f} {currency}" if amount is not None else "montant non précisé"
    facts = [
        f"Constat #{fid} ({control_code}, gravité {severity}) sur l'opération {tx_ref} ({amt_str}).",
        f"Fournisseur impliqué : {sup_name} (statut : {sup_status}, pays : {sup.get('country', '—')}).",
        f"Description consignée : {finding.get('description', 'Anomalie détectée')}.",
    ]
    hypotheses = [
        f"Le statut {sup_status} du fournisseur requiert une vérification immédiate de conformité RG-01."
        if sup_status in ("INACTIVE", "BLOCKED")
        else "Possibilité de pièce justificative manquante ou de contournement de seuil à confirmer auprès du service Achats.",
        "Contrôler les opérations rapprochées sur le même fournisseur dans une fenêtre de 7 jours (détection de doublons/fractionnement RG-05).",
    ]
    limitations = [
        "Une alerte déclenchée par règle ou scoring ML ne constitue pas à elle seule une preuve de fraude (RG-03).",
        "L'assistant opère en lecture seule et ne peut ni modifier les données ni clôturer le constat (RG-07).",
    ]
    recommendation = (
        "1) Collecter la facture signée et le bon de commande ; "
        "2) Vérifier le statut KYV du fournisseur dans supplier-service ; "
        "3) Documenter la preuve avant soumission à validation."
    )
    return facts, hypotheses, limitations, recommendation, None


async def generate_ai_analysis(req: AiAnalyzeRequest) -> AiAnalysisResult:
    started = time.perf_counter()
    rag_query = _build_rag_query(req)
    rag_hits = rag_engine.retrieve(rag_query, top_k=3)
    rag_sources = _format_rag_sources(rag_hits)

    used_real_llm = False
    model_used = f"Fallback-Deterministe (RG-07)"
    facts: list[str] = []
    hypotheses: list[str] = []
    limitations: list[str] = []
    recommendation = ""
    draft_report: str | None = None

    api_key = settings.GEMINI_API_KEY.strip()
    if api_key and not api_key.startswith("your_"):
        prompt = _build_prompt(req, rag_hits)
        candidate_models = [settings.GEMINI_MODEL] + [
            m for m in settings.GEMINI_FALLBACK_MODELS if m != settings.GEMINI_MODEL
        ]
        async with httpx.AsyncClient(timeout=25.0) as client:
            for model_name in candidate_models:
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
                try:
                    resp = await client.post(
                        url,
                        headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                        json={
                            "contents": [{"parts": [{"text": prompt}]}],
                            "generationConfig": {
                                "temperature": 0.2,
                                "responseMimeType": "application/json",
                            },
                        },
                    )
                    if resp.status_code == 200:
                        raw_data = resp.json()
                        text_out = (
                            raw_data.get("candidates", [{}])[0]
                            .get("content", {})
                            .get("parts", [{}])[0]
                            .get("text", "")
                        )
                        parsed = _extract_json_block(text_out)
                        facts = [str(x) for x in parsed.get("facts", []) if x]
                        hypotheses = [str(x) for x in parsed.get("hypotheses", []) if x]
                        limitations = [str(x) for x in parsed.get("limitations", []) if x]
                        recommendation = str(parsed.get("recommendation", "")).strip()
                        draft_report = parsed.get("draftReport")
                        if facts and recommendation:
                            used_real_llm = True
                            model_used = f"Gemini ({model_name}) + RAG TF-IDF"
                            break
                    else:
                        logger.warning("[Gemini] Model %s returned %s: %s", model_name, resp.status_code, resp.text[:200])
                except Exception as exc:
                    logger.warning("[Gemini] Error calling %s: %s", model_name, exc)

    if not used_real_llm:
        facts, hypotheses, limitations, recommendation, draft_report = _deterministic_fallback(
            req, rag_hits, rag_sources
        )

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    finding_id = req.findingId or (req.finding.get("id") if req.finding else None)
    tx_id = req.transactionId or (req.finding.get("transactionId") if req.finding else None) or (
        req.transaction.get("id") if req.transaction else None
    )

    return AiAnalysisResult(
        id=f"ai-{uuid.uuid4().hex[:12]}",
        findingId=finding_id,
        transactionId=tx_id,
        useCase=req.useCase,
        modelVersion=model_used,
        createdAt=datetime.now(timezone.utc).isoformat(),
        facts=facts,
        hypotheses=hypotheses,
        limitations=limitations,
        sources=rag_sources,
        recommendation=recommendation,
        draftReport=draft_report,
        humanDecision="PENDING",
        latencyMs=elapsed_ms,
        usedRealLlm=used_real_llm,
    )
