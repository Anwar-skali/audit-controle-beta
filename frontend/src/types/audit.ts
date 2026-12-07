export type UserRole = 'AUDITOR' | 'SUPERVISOR' | 'DIRECTION' | 'ADMIN';

export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface AuthSession {
  token: string;
  user: AuthUser;
  expiresAt: number; // epoch ms
  source: 'BACKEND_JWT' | 'DEMO_JWT';
}

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  accessToken?: string;
  expiresIn?: number;
  user?: Partial<AuthUser>;
}

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type FindingStatus =
  | 'OPEN'
  | 'IN_PROGRESS'
  | 'PENDING_VALIDATION'
  | 'CLOSED'
  | 'REJECTED';

export type SupplierStatus = 'ACTIVE' | 'INACTIVE' | 'BLOCKED';

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'FLAGGED' | 'REJECTED';

export interface Supplier {
  id: number;
  name: string;
  taxId: string;
  country: string;
  bankAccount: string;
  status: string;
  createdAt: string;
}

export interface SupplierRequest {
  name: string;
  taxId: string;
  country: string;
  bankAccount: string;
  status?: string;
}

export interface Transaction {
  id: number;
  reference: string;
  supplierId: number;
  amount: number;
  currency: string;
  type: string;
  transactionDate: string;
  createdBy: string;
  status: string;
}

export interface TransactionRequest {
  reference: string;
  supplierId: number;
  amount: number;
  currency: string;
  type: string;
  transactionDate?: string;
  createdBy: string;
  status?: string;
}

export interface TransactionDetail extends Transaction {
  supplier?: Supplier | null;
}

export interface Finding {
  id: number;
  transactionId: number;
  controlCode: string;
  severity: Severity;
  description: string;
  status: string;
  createdAt: string;
}

export interface FindingRequest {
  transactionId: number;
  controlCode: string;
  severity: Severity;
  description: string;
  status?: string;
}

export interface FindingDetail extends Finding {
  transaction?: TransactionDetail | null;
}

export interface NotificationItem {
  id: number;
  findingId: number;
  transactionId: number;
  controlCode: string;
  severity: string;
  recipientEmail: string;
  subject: string;
  message: string;
  status: string;
  sentAt: string;
}

// --- Workflow, Control Engine, IA Responsable, ETL & Governance Extensions ---

export interface FindingComment {
  id: string;
  author: string;
  role: UserRole;
  content: string;
  createdAt: string;
}

export interface FindingEvidence {
  id: string;
  type: 'DOCUMENT' | 'SCREENSHOT' | 'ERP_EXTRACT' | 'EMAIL';
  reference: string;
  note: string;
  addedBy: string;
  createdAt: string;
}

export type AiDecisionStatus = 'PENDING' | 'ACCEPTED' | 'CORRECTED' | 'REJECTED';

export interface AiAnalysisResult {
  id: string;
  findingId?: number;
  transactionId?: number;
  useCase: 'INVESTIGATION' | 'RAG_DOCS' | 'DRAFT_REPORT' | 'TREND_ANALYSIS';
  modelVersion: string;
  createdAt: string;
  facts: string[];
  hypotheses: string[];
  limitations: string[];
  sources: { title: string; section: string; relevance: string }[];
  recommendation: string;
  draftReport?: string;
  humanDecision: AiDecisionStatus;
  humanNote?: string;
  latencyMs?: number;
  usedRealLlm?: boolean;
}

export interface BenfordDigitStat {
  digit: number;
  observedPct: number;
  expectedPct: number;
  count: number;
  deviationPct: number;
}

export interface TransactionMlScore {
  transactionId: number;
  reference: string;
  supplierId: number;
  supplierName: string;
  amount: number;
  currency: string;
  mlRiskScore: number;
  isMlOutlier: boolean;
  reasons: string[];
}

export interface SupplierRiskScore {
  supplierId: number;
  supplierName: string;
  status: string;
  transactionCount: number;
  findingCount: number;
  totalExposure: number;
  riskScore: number;
  riskLevel: string;
}

export interface MlAnomalyDetectionResponse {
  analyzedTransactions: number;
  mlOutlierCount: number;
  benfordMad: number;
  benfordConformity: string;
  benfordDigits: BenfordDigitStat[];
  transactionScores: TransactionMlScore[];
  supplierRiskScores: SupplierRiskScore[];
  summary: string;
}

export interface FindingWorkflowMeta {
  findingId: number;
  assignedTo: string;
  dueDate: string;
  comments: FindingComment[];
  evidences: FindingEvidence[];
  aiAnalyses: AiAnalysisResult[];
  validationComment?: string;
  closedAt?: string;
}

export interface ControlRule {
  id: string;
  code: string;
  name: string;
  description: string;
  category: 'DUPLICATE' | 'THRESHOLD' | 'DATE_COHERENCE' | 'SUPPLIER_STATUS' | 'SPLIT_AMOUNT';
  severity: Severity;
  thresholdAmount?: number;
  enabled: boolean;
}

export interface DetectedAnomaly {
  id: string;
  ruleCode: string;
  ruleName: string;
  transactionId: number;
  transactionRef: string;
  supplierName: string;
  amount: number;
  currency: string;
  severity: Severity;
  explanation: string;
  alreadyHasFinding: boolean;
}

export interface ControlExecutionLog {
  id: string;
  executedAt: string;
  executedBy: string;
  rulesApplied: number;
  transactionsScanned: number;
  anomaliesDetected: number;
  status: 'SUCCESS' | 'WARNING';
}

export interface AuditLogEvent {
  id: string;
  actor: string;
  role: UserRole;
  action: string;
  resource: string;
  timestamp: string;
  result: 'SUCCESS' | 'DENIED' | 'ERROR';
  correlationId: string;
}

export interface EtlRun {
  id: string;
  startedAt: string;
  durationMs: number;
  rowsRead: number;
  rowsTransformed: number;
  rowsRejected: number;
  status: 'SUCCESS' | 'PARTIAL';
}

export interface KpiDefinition {
  id: string;
  name: string;
  formula: string;
  unit: string;
  source: string;
  refreshRate: string;
  owner: string;
}
