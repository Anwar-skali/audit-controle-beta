import os
os.environ["USE_IN_MEMORY_DB"] = "true"

from fastapi.testclient import TestClient
from app.main import app
from app.rag_engine import rag_engine
from app.anomaly_detector import run_ml_anomaly_detection


def test_rag_engine_indexes_knowledge_base():
    assert len(rag_engine.chunks) >= 6
    hits = rag_engine.retrieve("fournisseur inactif RG-01", top_k=3)
    assert len(hits) == 3
    assert any("RG-01" in chunk.content or "INACTIVE" in chunk.content for chunk, _ in hits)


def test_ml_anomaly_detection_isolation_forest_and_benford():
    suppliers = [
        {"id": 1, "name": "Normal Supplier", "status": "ACTIVE"},
        {"id": 2, "name": "Blocked Supplier", "status": "BLOCKED"},
    ]
    transactions = [
        {"id": 1, "reference": "TX-1", "supplierId": 1, "amount": 1200.0, "currency": "EUR", "transactionDate": "2026-11-18T10:00:00"},
        {"id": 2, "reference": "TX-2", "supplierId": 1, "amount": 2400.0, "currency": "EUR", "transactionDate": "2026-11-19T11:00:00"},
        {"id": 3, "reference": "TX-3", "supplierId": 1, "amount": 3100.0, "currency": "EUR", "transactionDate": "2026-11-20T14:00:00"},
        {"id": 4, "reference": "TX-4", "supplierId": 1, "amount": 49500.0, "currency": "EUR", "transactionDate": "2026-11-21T16:00:00"},
        {"id": 5, "reference": "TX-5", "supplierId": 2, "amount": 150000.0, "currency": "EUR", "transactionDate": "2026-11-22T23:30:00"},
    ]
    findings = [{"id": 1, "transactionId": 5, "controlCode": "CTL-FOURN-BLOQUE"}]

    result = run_ml_anomaly_detection(transactions, suppliers, findings)
    assert result.analyzedTransactions == 5
    assert len(result.benfordDigits) == 9
    assert result.mlOutlierCount >= 1
    assert result.transactionScores[0].transactionId == 5
    assert result.supplierRiskScores[0].supplierId == 2
    assert result.supplierRiskScores[0].riskLevel == "CRITICAL"


def test_fastapi_endpoints_workflow_and_decision():
    client = TestClient(app)

    health = client.get("/api/ai/health")
    assert health.status_code == 200
    assert health.json()["status"] == "UP"
    assert health.json()["ragChunksIndexed"] >= 6

    analyze_res = client.post(
        "/api/ai/analyze",
        json={
            "useCase": "INVESTIGATION",
            "findingId": 99,
            "transactionId": 5,
            "finding": {
                "id": 99,
                "transactionId": 5,
                "controlCode": "CTL-FOURN-BLOQUE",
                "severity": "CRITICAL",
                "description": "Tentative de paiement vers fournisseur bloqué",
                "status": "OPEN",
            },
            "transaction": {
                "id": 5,
                "reference": "TRF-2026-0199",
                "amount": 87900.0,
                "currency": "EUR",
                "type": "TRANSFER",
                "status": "REJECTED",
            },
            "supplier": {
                "id": 6,
                "name": "Iberia Supply Chain SL",
                "taxId": "ES-NIF-B90128374",
                "country": "Espagne",
                "status": "BLOCKED",
            },
        },
    )
    assert analyze_res.status_code == 200
    data = analyze_res.json()
    assert data["findingId"] == 99
    assert data["humanDecision"] == "PENDING"
    assert len(data["facts"]) >= 1
    assert len(data["sources"]) >= 1

    analysis_id = data["id"]

    dec_res = client.patch(
        f"/api/ai/analyses/{analysis_id}/decision",
        json={"decision": "ACCEPTED", "note": "Validé par auditeur"},
    )
    assert dec_res.status_code == 200
    assert dec_res.json()["humanDecision"] == "ACCEPTED"

    list_res = client.get("/api/ai/analyses?findingId=99")
    assert list_res.status_code == 200
    assert any(item["id"] == analysis_id and item["humanDecision"] == "ACCEPTED" for item in list_res.json())

    metrics_res = client.get("/api/ai/metrics")
    assert metrics_res.status_code == 200
    assert metrics_res.json()["accepted"] >= 1
