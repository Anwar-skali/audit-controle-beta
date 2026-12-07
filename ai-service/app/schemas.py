from typing import Any, Literal, Optional
from pydantic import BaseModel, Field

UseCaseType = Literal["INVESTIGATION", "RAG_DOCS", "DRAFT_REPORT", "TREND_ANALYSIS"]
DecisionType = Literal["PENDING", "ACCEPTED", "CORRECTED", "REJECTED"]


class AiSource(BaseModel):
    title: str
    section: str
    relevance: str


class AiAnalyzeRequest(BaseModel):
    useCase: UseCaseType = "INVESTIGATION"
    findingId: Optional[int] = None
    transactionId: Optional[int] = None
    finding: Optional[dict[str, Any]] = None
    transaction: Optional[dict[str, Any]] = None
    supplier: Optional[dict[str, Any]] = None
    meta: Optional[dict[str, Any]] = None
    customQuestion: Optional[str] = None


class AiAnalysisResult(BaseModel):
    id: str
    findingId: Optional[int] = None
    transactionId: Optional[int] = None
    useCase: UseCaseType
    modelVersion: str
    createdAt: str
    facts: list[str]
    hypotheses: list[str]
    limitations: list[str]
    sources: list[AiSource]
    recommendation: str
    draftReport: Optional[str] = None
    humanDecision: DecisionType = "PENDING"
    humanNote: Optional[str] = None
    latencyMs: Optional[int] = None
    usedRealLlm: bool = False


class AiDecisionRequest(BaseModel):
    decision: DecisionType
    note: Optional[str] = None


class RagSearchRequest(BaseModel):
    query: str = Field(..., min_length=2)
    topK: int = Field(default=3, ge=1, le=10)


class AnomalyDetectionRequest(BaseModel):
    transactions: Optional[list[dict[str, Any]]] = None
    suppliers: Optional[list[dict[str, Any]]] = None
    findings: Optional[list[dict[str, Any]]] = None


class BenfordDigitStat(BaseModel):
    digit: int
    observedPct: float
    expectedPct: float
    count: int
    deviationPct: float


class TransactionMlScore(BaseModel):
    transactionId: int
    reference: str
    supplierId: int
    supplierName: str
    amount: float
    currency: str
    mlRiskScore: float
    isMlOutlier: bool
    reasons: list[str]


class SupplierRiskScore(BaseModel):
    supplierId: int
    supplierName: str
    status: str
    transactionCount: int
    findingCount: int
    totalExposure: float
    riskScore: float
    riskLevel: str


class AnomalyDetectionResponse(BaseModel):
    analyzedTransactions: int
    mlOutlierCount: int
    benfordMad: float
    benfordConformity: str
    benfordDigits: list[BenfordDigitStat]
    transactionScores: list[TransactionMlScore]
    supplierRiskScores: list[SupplierRiskScore]
    summary: str
