import type {
  AiAnalysisResult,
  AiDecisionStatus,
  Finding,
  FindingDetail,
  FindingRequest,
  LoginCredentials,
  LoginResponse,
  MlAnomalyDetectionResponse,
  NotificationItem,
  Supplier,
  SupplierRequest,
  Transaction,
  TransactionDetail,
  TransactionRequest,
} from '../types/audit';
import { getStoredSession } from './auth';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function setUnauthorizedListener(listener: UnauthorizedListener | null) {
  unauthorizedListener = listener;
}

async function requestJson<T>(
  url: string,
  options?: RequestInit,
  skipAuth = false
): Promise<T> {
  const session = skipAuth ? null : getStoredSession();
  const authHeader: Record<string, string> =
    session?.token ? { Authorization: `Bearer ${session.token}` } : {};

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...(options?.headers || {}),
    },
  });

  if (!response.ok) {
    if (response.status === 401 && !skipAuth) {
      unauthorizedListener?.();
    }
    let message =
      response.status === 401
        ? 'Session expirée ou non authentifiée (401).'
        : response.status === 403
        ? 'Accès refusé : droits insuffisants (403).'
        : `Erreur HTTP ${response.status}`;
    let details: unknown = null;
    try {
      const body = await response.json();
      details = body;
      message = body.message || body.error || message;
    } catch {
      // keep default status message
    }
    throw new ApiError(message, response.status, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const backendApi = {
  // Authentication (Spring Security / JWT Gateway endpoint)
  login: (credentials: LoginCredentials) =>
    requestJson<LoginResponse>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(credentials),
      },
      true
    ),

  // Check if backend Gateway is up
  async checkHealth(): Promise<{
    gateway: boolean;
    suppliers: boolean;
    transactions: boolean;
    findings: boolean;
    notifications: boolean;
  }> {
    const session = getStoredSession();
    const headers: Record<string, string> = session?.token
      ? { Authorization: `Bearer ${session.token}` }
      : {};

    const probe = async (url: string) => {
      try {
        const res = await fetch(url, {
          headers,
          signal: AbortSignal.timeout(2000),
        });
        // 200 or 401/403 means the service itself is reachable
        return res.ok || res.status === 401 || res.status === 403;
      } catch {
        return false;
      }
    };

    const [suppliers, transactions, findings, notifications] = await Promise.all([
      probe('/api/suppliers'),
      probe('/api/transactions'),
      probe('/api/findings'),
      probe('/api/notifications'),
    ]);

    return {
      gateway: suppliers || transactions || findings,
      suppliers,
      transactions,
      findings,
      notifications,
    };
  },

  // Suppliers
  getSuppliers: () => requestJson<Supplier[]>('/api/suppliers'),
  getSupplierById: (id: number) => requestJson<Supplier>(`/api/suppliers/${id}`),
  createSupplier: (payload: SupplierRequest) =>
    requestJson<Supplier>('/api/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSupplier: (id: number, payload: SupplierRequest) =>
    requestJson<Supplier>(`/api/suppliers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteSupplier: (id: number) =>
    requestJson<void>(`/api/suppliers/${id}`, { method: 'DELETE' }),

  // Transactions
  getTransactions: (supplierId?: number) =>
    requestJson<Transaction[]>(
      supplierId ? `/api/transactions?supplierId=${supplierId}` : '/api/transactions'
    ),
  getTransactionDetails: (id: number) =>
    requestJson<TransactionDetail>(`/api/transactions/${id}/details`),
  createTransaction: (payload: TransactionRequest) =>
    requestJson<Transaction>('/api/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTransaction: (id: number, payload: TransactionRequest) =>
    requestJson<Transaction>(`/api/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTransaction: (id: number) =>
    requestJson<void>(`/api/transactions/${id}`, { method: 'DELETE' }),

  // Findings
  getFindings: (params?: { transactionId?: number; severity?: string }) => {
    const search = new URLSearchParams();
    if (params?.transactionId) search.set('transactionId', String(params.transactionId));
    if (params?.severity) search.set('severity', params.severity);
    const qs = search.toString();
    return requestJson<Finding[]>(qs ? `/api/findings?${qs}` : '/api/findings');
  },
  getFindingDetails: (id: number) =>
    requestJson<FindingDetail>(`/api/findings/${id}/details`),
  createFinding: (payload: FindingRequest) =>
    requestJson<Finding>('/api/findings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateFinding: (id: number, payload: FindingRequest) =>
    requestJson<Finding>(`/api/findings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteFinding: (id: number) =>
    requestJson<void>(`/api/findings/${id}`, { method: 'DELETE' }),

  // Notifications
  getNotifications: (findingId?: number) =>
    requestJson<NotificationItem[]>(
      findingId ? `/api/notifications?findingId=${findingId}` : '/api/notifications'
    ),

  // AI & ML FastAPI Service (Phase 2)
  aiAnalyze: (payload: {
    useCase: AiAnalysisResult['useCase'];
    findingId?: number;
    transactionId?: number;
    finding?: unknown;
    transaction?: unknown;
    supplier?: unknown;
    meta?: unknown;
    customQuestion?: string;
  }) =>
    requestJson<AiAnalysisResult>('/api/ai/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAiAnalyses: (findingId?: number) =>
    requestJson<AiAnalysisResult[]>(
      findingId ? `/api/ai/analyses?findingId=${findingId}` : '/api/ai/analyses'
    ),

  decideAiAnalysis: (analysisId: string, decision: AiDecisionStatus, note?: string) =>
    requestJson<AiAnalysisResult>(`/api/ai/analyses/${analysisId}/decision`, {
      method: 'PATCH',
      body: JSON.stringify({ decision, note }),
    }),

  runMlAnomalyDetection: (payload?: {
    transactions?: unknown[];
    suppliers?: unknown[];
    findings?: unknown[];
  }) =>
    requestJson<MlAnomalyDetectionResponse>('/api/ai/anomaly-detection', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
};
