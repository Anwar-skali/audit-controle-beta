import type {
  Finding,
  FindingDetail,
  FindingRequest,
  LoginCredentials,
  LoginResponse,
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

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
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

  // Check if backend Gateway & microservices are up without downloading full tables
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

    const probe = async (url: string, method: 'HEAD' | 'GET' = 'HEAD') => {
      try {
        const res = await fetch(url, {
          method,
          headers,
          signal: AbortSignal.timeout(2000),
        });
        // 2xx, 401, 403, or 405 means the service itself is reachable without transferring full payloads
        return (
          res.ok ||
          res.status === 401 ||
          res.status === 403 ||
          res.status === 405
        );
      } catch {
        return false;
      }
    };

    const [gatewayAuth, suppliers, transactions, findings, notifications] =
      await Promise.all([
        probe('/api/auth/me', 'GET'),
        probe('/api/suppliers', 'HEAD'),
        probe('/api/transactions', 'HEAD'),
        probe('/api/findings', 'HEAD'),
        probe('/api/notifications', 'HEAD'),
      ]);

    return {
      gateway: gatewayAuth || suppliers || transactions || findings,
      suppliers,
      transactions,
      findings,
      notifications,
    };
  },

  // Suppliers
  getSuppliers: () => requestJson<Supplier[]>('/api/suppliers'),
  getSupplierById: (id: number) => requestJson<Supplier>(`/api/suppliers/${id}`),
  createSupplier: (payload: SupplierRequest, idempotencyKey?: string) =>
    requestJson<Supplier>('/api/suppliers', {
      method: 'POST',
      headers: {
        idempotencyKey: idempotencyKey || generateIdempotencyKey(),
      },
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
  createTransaction: (payload: TransactionRequest, idempotencyKey?: string) =>
    requestJson<Transaction>('/api/transactions', {
      method: 'POST',
      headers: {
        idempotencyKey: idempotencyKey || generateIdempotencyKey(),
      },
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
  createFinding: (payload: FindingRequest, idempotencyKey?: string) =>
    requestJson<Finding>('/api/findings', {
      method: 'POST',
      headers: {
        idempotencyKey: idempotencyKey || generateIdempotencyKey(),
      },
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
};
