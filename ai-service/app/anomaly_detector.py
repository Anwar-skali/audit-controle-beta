import math
from collections import Counter
from datetime import datetime
from typing import Any
import numpy as np
from sklearn.ensemble import IsolationForest

from app.schemas import (
    AnomalyDetectionResponse,
    BenfordDigitStat,
    SupplierRiskScore,
    TransactionMlScore,
)

# Theoretical Benford's Law first-digit probabilities P(d) = log10(1 + 1/d)
BENFORD_EXPECTED = {d: math.log10(1.0 + 1.0 / d) * 100.0 for d in range(1, 10)}


def _extract_leading_digit(amount: float) -> int | None:
    if amount <= 0:
        return None
    s = f"{amount:.6f}".lstrip("0").lstrip(".")
    for ch in s:
        if ch.isdigit() and ch != "0":
            return int(ch)
    return None


def _parse_hour(date_str: str | None) -> int:
    if not date_str:
        return 12
    try:
        return datetime.fromisoformat(date_str.replace("Z", "")).hour
    except Exception:
        return 12


def run_ml_anomaly_detection(
    transactions: list[dict[str, Any]],
    suppliers: list[dict[str, Any]],
    findings: list[dict[str, Any]],
) -> AnomalyDetectionResponse:
    supplier_map = {int(s["id"]): s for s in suppliers if s.get("id") is not None}
    tx_counts_by_supplier = Counter(int(t["supplierId"]) for t in transactions if t.get("supplierId") is not None)
    findings_by_tx = Counter(int(f["transactionId"]) for f in findings if f.get("transactionId") is not None)

    # 1. Benford's Law Analysis
    digit_counts: Counter[int] = Counter()
    valid_benford_total = 0
    for tx in transactions:
        amt = float(tx.get("amount") or 0)
        d = _extract_leading_digit(amt)
        if d is not None:
            digit_counts[d] += 1
            valid_benford_total += 1

    benford_stats: list[BenfordDigitStat] = []
    abs_devs: list[float] = []
    for d in range(1, 10):
        cnt = digit_counts.get(d, 0)
        obs_pct = (cnt / valid_benford_total * 100.0) if valid_benford_total > 0 else 0.0
        exp_pct = BENFORD_EXPECTED[d]
        dev = obs_pct - exp_pct
        abs_devs.append(abs(dev))
        benford_stats.append(
            BenfordDigitStat(
                digit=d,
                observedPct=round(obs_pct, 2),
                expectedPct=round(exp_pct, 2),
                count=cnt,
                deviationPct=round(dev, 2),
            )
        )

    benford_mad = round(sum(abs_devs) / 9.0, 2) if valid_benford_total > 0 else 0.0
    if valid_benford_total < 5:
        conformity = "ECHANTILLON_INSUFFISANT"
    elif benford_mad < 4.0:
        conformity = "CONFORME"
    elif benford_mad < 8.0:
        conformity = "DEVIATION_MODEREE"
    else:
        conformity = "NON_CONFORME"

    # 2. Isolation Forest ML Anomaly Scoring
    tx_scores: list[TransactionMlScore] = []
    if transactions:
        features = []
        for tx in transactions:
            amt = float(tx.get("amount") or 0)
            sup_id = int(tx.get("supplierId") or 0)
            sup = supplier_map.get(sup_id, {})
            sup_status = str(sup.get("status", "ACTIVE")).upper()
            non_active = 1.0 if sup_status != "ACTIVE" else 0.0
            hour = float(_parse_hour(tx.get("transactionDate")))
            off_hours = 1.0 if (hour < 7 or hour > 19) else 0.0
            features.append([
                amt,
                math.log1p(max(0.0, amt)),
                float(tx_counts_by_supplier.get(sup_id, 1)),
                non_active,
                off_hours,
            ])

        X = np.array(features, dtype=float)
        if len(transactions) >= 3:
            model = IsolationForest(contamination=0.25, random_state=42, n_estimators=100)
            preds = model.fit_predict(X)
            raw_scores = -model.decision_function(X)  # higher => more anomalous
            min_s, max_s = float(raw_scores.min()), float(raw_scores.max())
            span = max(max_s - min_s, 1e-6)
            norm_scores = ((raw_scores - min_s) / span) * 75.0 + 15.0
        else:
            preds = [1] * len(transactions)
            norm_scores = [25.0] * len(transactions)

        for idx, tx in enumerate(transactions):
            amt = float(tx.get("amount") or 0)
            sup_id = int(tx.get("supplierId") or 0)
            sup = supplier_map.get(sup_id, {})
            sup_name = str(sup.get("name") or f"Fournisseur #{sup_id}")
            sup_status = str(sup.get("status", "ACTIVE")).upper()

            score = float(norm_scores[idx])
            reasons: list[str] = []
            if preds[idx] == -1:
                reasons.append("Outlier statistique détecté par Isolation Forest")
            if amt > 50000:
                score = min(100.0, score + 15.0)
                reasons.append(f"Montant élevé ({amt:,.2f} > 50 000)")
            if sup_status in ("BLOCKED", "INACTIVE"):
                score = min(100.0, score + 20.0)
                reasons.append(f"Fournisseur au statut {sup_status} (RG-01)")
            if 48000 <= amt < 50000:
                score = min(100.0, score + 12.0)
                reasons.append("Montant juste sous le seuil de 50 000 (indice de fractionnement)")
            if findings_by_tx.get(int(tx["id"]), 0) > 0:
                reasons.append("Transaction déjà associée à un constat d'audit")

            if not reasons:
                reasons.append("Profil statistique dans la norme du portefeuille")

            is_outlier = bool(preds[idx] == -1 or score >= 70.0)
            tx_scores.append(
                TransactionMlScore(
                    transactionId=int(tx["id"]),
                    reference=str(tx.get("reference") or f"TX-{tx['id']}"),
                    supplierId=sup_id,
                    supplierName=sup_name,
                    amount=amt,
                    currency=str(tx.get("currency") or "EUR"),
                    mlRiskScore=round(min(100.0, max(5.0, score)), 1),
                    isMlOutlier=is_outlier,
                    reasons=reasons,
                )
            )

        tx_scores.sort(key=lambda item: item.mlRiskScore, reverse=True)

    # 3. Supplier Risk Scoring
    supplier_risk_scores: list[SupplierRiskScore] = []
    tx_by_supplier: dict[int, list[dict[str, Any]]] = {}
    for tx in transactions:
        sid = int(tx.get("supplierId") or 0)
        tx_by_supplier.setdefault(sid, []).append(tx)

    score_by_tx_id = {s.transactionId: s for s in tx_scores}

    for sup_id, sup in supplier_map.items():
        sup_txs = tx_by_supplier.get(sup_id, [])
        sup_finding_cnt = sum(findings_by_tx.get(int(t["id"]), 0) for t in sup_txs)
        exposure = sum(float(t.get("amount") or 0) for t in sup_txs)
        outlier_cnt = sum(1 for t in sup_txs if score_by_tx_id.get(int(t["id"])) and score_by_tx_id[int(t["id"])].isMlOutlier)
        status = str(sup.get("status", "ACTIVE")).upper()

        base = 10.0
        if status == "BLOCKED":
            base += 50.0
        elif status == "INACTIVE":
            base += 30.0
        base += min(25.0, sup_finding_cnt * 12.0)
        base += min(20.0, outlier_cnt * 10.0)
        if exposure > 100000:
            base += 10.0
        risk = round(min(100.0, base), 1)
        level = "CRITICAL" if risk >= 75 else "HIGH" if risk >= 50 else "MEDIUM" if risk >= 25 else "LOW"

        supplier_risk_scores.append(
            SupplierRiskScore(
                supplierId=sup_id,
                supplierName=str(sup.get("name") or f"Fournisseur #{sup_id}"),
                status=status,
                transactionCount=len(sup_txs),
                findingCount=sup_finding_cnt,
                totalExposure=round(exposure, 2),
                riskScore=risk,
                riskLevel=level,
            )
        )

    supplier_risk_scores.sort(key=lambda s: s.riskScore, reverse=True)
    ml_outliers = sum(1 for s in tx_scores if s.isMlOutlier)

    summary = (
        f"Analyse ML (Isolation Forest + Loi de Benford) sur {len(transactions)} transactions : "
        f"{ml_outliers} outlier(s) statistique(s) identifié(s), MAD Benford = {benford_mad}% ({conformity})."
    )

    return AnomalyDetectionResponse(
        analyzedTransactions=len(transactions),
        mlOutlierCount=ml_outliers,
        benfordMad=benford_mad,
        benfordConformity=conformity,
        benfordDigits=benford_stats,
        transactionScores=tx_scores,
        supplierRiskScores=supplier_risk_scores,
        summary=summary,
    )
