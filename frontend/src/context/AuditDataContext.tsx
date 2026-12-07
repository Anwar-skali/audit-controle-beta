import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { backendApi } from '../services/api';
import {
  INITIAL_FINDINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SUPPLIERS,
  INITIAL_TRANSACTIONS,
} from '../services/mockData';
import type {
  Finding,
  FindingRequest,
  NotificationItem,
  Supplier,
  SupplierRequest,
  Transaction,
  TransactionRequest,
} from '../types/audit';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { useWorkflow } from './WorkflowContext';

export interface ServiceHealth {
  gateway: boolean;
  suppliers: boolean;
  transactions: boolean;
  findings: boolean;
  notifications: boolean;
  lastChecked: string | null;
}

const DEMO_ENTITIES_STORAGE_KEY = 'audit_platform_demo_entities_v1';
const LEGACY_STORAGE_KEY = 'audit_platform_frontend_state_v1';

function loadPersistedDemoEntities() {
  try {
    const raw =
      localStorage.getItem(DEMO_ENTITIES_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

interface AuditDataContextValue {
  health: ServiceHealth;
  refreshHealth: () => Promise<void>;
  refreshData: () => Promise<void>;
  loading: boolean;

  suppliers: Supplier[];
  transactions: Transaction[];
  findings: Finding[];
  notifications: NotificationItem[];

  createSupplier: (payload: SupplierRequest, idempotencyKey?: string) => Promise<Supplier>;
  updateSupplier: (id: number, payload: SupplierRequest) => Promise<Supplier>;
  deleteSupplier: (id: number) => Promise<void>;

  createTransaction: (
    payload: TransactionRequest,
    idempotencyKey?: string
  ) => Promise<Transaction>;
  updateTransaction: (id: number, payload: TransactionRequest) => Promise<Transaction>;
  deleteTransaction: (id: number) => Promise<void>;

  createFinding: (payload: FindingRequest, idempotencyKey?: string) => Promise<Finding>;
  updateFinding: (id: number, payload: FindingRequest) => Promise<Finding>;
  deleteFinding: (id: number) => Promise<void>;

  runEtlPipeline: () => void;
  resetDemoData: () => void;
}

const AuditDataContext = createContext<AuditDataContextValue | undefined>(undefined);

export function AuditDataProvider({ children }: { children: React.ReactNode }) {
  const { mode, isAuthenticated } = useAuth();
  const { notifyToast } = useToast();
  const {
    appendAuditLog,
    initFindingWorkflowMeta,
    markFindingClosedMeta,
    recordEtlRun,
    resetWorkflowData,
  } = useWorkflow();

  const persisted = loadPersistedDemoEntities();

  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState<ServiceHealth>({
    gateway: false,
    suppliers: false,
    transactions: false,
    findings: false,
    notifications: false,
    lastChecked: null,
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(
    persisted?.suppliers || INITIAL_SUPPLIERS
  );
  const [transactions, setTransactions] = useState<Transaction[]>(
    persisted?.transactions || INITIAL_TRANSACTIONS
  );
  const [findings, setFindings] = useState<Finding[]>(
    persisted?.findings || INITIAL_FINDINGS
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    persisted?.notifications || INITIAL_NOTIFICATIONS
  );

  // Only persist demo entities when in DEMO mode so LIVE DB data never overwrites DEMO data
  useEffect(() => {
    if (mode !== 'DEMO') return;
    try {
      localStorage.setItem(
        DEMO_ENTITIES_STORAGE_KEY,
        JSON.stringify({
          suppliers,
          transactions,
          findings,
          notifications,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [mode, suppliers, transactions, findings, notifications]);

  // When switching back to DEMO mode, restore DEMO entities
  useEffect(() => {
    if (mode === 'DEMO') {
      const demo = loadPersistedDemoEntities();
      setSuppliers(demo?.suppliers || INITIAL_SUPPLIERS);
      setTransactions(demo?.transactions || INITIAL_TRANSACTIONS);
      setFindings(demo?.findings || INITIAL_FINDINGS);
      setNotifications(demo?.notifications || INITIAL_NOTIFICATIONS);
    }
  }, [mode]);

  const refreshHealth = useCallback(async () => {
    const res = await backendApi.checkHealth();
    setHealth({
      ...res,
      lastChecked: new Date().toISOString(),
    });
  }, []);

  const refreshData = useCallback(async () => {
    if (mode !== 'LIVE' || !isAuthenticated) return;
    setLoading(true);
    try {
      const [s, t, f] = await Promise.all([
        backendApi.getSuppliers(),
        backendApi.getTransactions(),
        backendApi.getFindings(),
      ]);
      setSuppliers(s);
      setTransactions(t);
      setFindings(f);
      try {
        const n = await backendApi.getNotifications();
        setNotifications(n);
      } catch {
        // notification-service optional
      }
      notifyToast('success', 'Données synchronisées avec les microservices Spring Boot.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Backend indisponible';
      notifyToast('error', `Impossible de joindre le backend : ${msg}`);
    } finally {
      setLoading(false);
    }
  }, [mode, isAuthenticated, notifyToast]);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    if (mode === 'LIVE' && isAuthenticated) {
      refreshData();
    }
  }, [mode, isAuthenticated, refreshData]);

  // --- CRUD Operations ---

  const createSupplier = useCallback(
    async (payload: SupplierRequest, idempotencyKey?: string): Promise<Supplier> => {
      if (mode === 'LIVE') {
        const created = await backendApi.createSupplier(payload, idempotencyKey);
        setSuppliers((prev) => [created, ...prev]);
        appendAuditLog('CREATE_SUPPLIER', `Supplier #${created.id} (${created.name})`);
        return created;
      }
      if (suppliers.some((s) => s.taxId.toLowerCase() === payload.taxId.toLowerCase())) {
        throw new Error(
          `Un fournisseur avec l'identifiant fiscal "${payload.taxId}" existe déjà.`
        );
      }
      const created: Supplier = {
        id: Math.max(0, ...suppliers.map((s) => s.id)) + 1,
        name: payload.name,
        taxId: payload.taxId,
        country: payload.country,
        bankAccount: payload.bankAccount,
        status: payload.status || 'ACTIVE',
        createdAt: new Date().toISOString(),
      };
      setSuppliers((prev) => [created, ...prev]);
      appendAuditLog('CREATE_SUPPLIER', `Supplier #${created.id} (${created.name})`);
      return created;
    },
    [mode, suppliers, appendAuditLog]
  );

  const updateSupplier = useCallback(
    async (id: number, payload: SupplierRequest): Promise<Supplier> => {
      if (mode === 'LIVE') {
        const updated = await backendApi.updateSupplier(id, payload);
        setSuppliers((prev) => prev.map((s) => (s.id === id ? updated : s)));
        appendAuditLog('UPDATE_SUPPLIER', `Supplier #${id}`);
        return updated;
      }
      if (
        suppliers.some(
          (s) => s.id !== id && s.taxId.toLowerCase() === payload.taxId.toLowerCase()
        )
      ) {
        throw new Error(`L'identifiant fiscal "${payload.taxId}" est déjà utilisé.`);
      }
      const existing = suppliers.find((s) => s.id === id);
      if (!existing) {
        throw new Error(`Fournisseur #${id} introuvable.`);
      }
      const updatedItem: Supplier = {
        ...existing,
        ...payload,
        status: payload.status || existing.status,
      };
      setSuppliers((prev) => prev.map((s) => (s.id === id ? updatedItem : s)));
      appendAuditLog('UPDATE_SUPPLIER', `Supplier #${id}`);
      return updatedItem;
    },
    [mode, suppliers, appendAuditLog]
  );

  const deleteSupplier = useCallback(
    async (id: number) => {
      if (mode === 'LIVE') {
        await backendApi.deleteSupplier(id);
      }
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      appendAuditLog('DELETE_SUPPLIER', `Supplier #${id}`);
    },
    [mode, appendAuditLog]
  );

  const createTransaction = useCallback(
    async (
      payload: TransactionRequest,
      idempotencyKey?: string
    ): Promise<Transaction> => {
      if (mode === 'LIVE') {
        const created = await backendApi.createTransaction(payload, idempotencyKey);
        setTransactions((prev) => [created, ...prev]);
        appendAuditLog(
          'CREATE_TRANSACTION',
          `Transaction #${created.id} (${created.reference})`
        );
        return created;
      }
      if (
        transactions.some(
          (t) => t.reference.toLowerCase() === payload.reference.toLowerCase()
        )
      ) {
        throw new Error(`La référence "${payload.reference}" existe déjà (idempotence V6).`);
      }
      const supplier = suppliers.find((s) => s.id === Number(payload.supplierId));
      if (!supplier) {
        throw new Error(
          `Fournisseur #${payload.supplierId} introuvable via validation distante.`
        );
      }
      const created: Transaction = {
        id: Math.max(100, ...transactions.map((t) => t.id)) + 1,
        reference: payload.reference,
        supplierId: Number(payload.supplierId),
        amount: Number(payload.amount),
        currency: payload.currency.toUpperCase(),
        type: payload.type,
        transactionDate: payload.transactionDate || new Date().toISOString(),
        createdBy: payload.createdBy,
        status: payload.status || (supplier.status !== 'ACTIVE' ? 'FLAGGED' : 'PENDING'),
      };
      setTransactions((prev) => [created, ...prev]);
      appendAuditLog(
        'CREATE_TRANSACTION',
        `Transaction #${created.id} (${created.reference})`
      );
      return created;
    },
    [mode, transactions, suppliers, appendAuditLog]
  );

  const updateTransaction = useCallback(
    async (id: number, payload: TransactionRequest): Promise<Transaction> => {
      if (mode === 'LIVE') {
        const updated = await backendApi.updateTransaction(id, payload);
        setTransactions((prev) => prev.map((t) => (t.id === id ? updated : t)));
        appendAuditLog('UPDATE_TRANSACTION', `Transaction #${id}`);
        return updated;
      }
      const existing = transactions.find((t) => t.id === id);
      if (!existing) {
        throw new Error(`Transaction #${id} introuvable.`);
      }
      const updatedItem: Transaction = {
        ...existing,
        ...payload,
        amount: Number(payload.amount),
        supplierId: Number(payload.supplierId),
        transactionDate: payload.transactionDate || existing.transactionDate,
        status: payload.status || existing.status,
      };
      setTransactions((prev) => prev.map((t) => (t.id === id ? updatedItem : t)));
      appendAuditLog('UPDATE_TRANSACTION', `Transaction #${id}`);
      return updatedItem;
    },
    [mode, transactions, appendAuditLog]
  );

  const deleteTransaction = useCallback(
    async (id: number) => {
      if (mode === 'LIVE') {
        await backendApi.deleteTransaction(id);
      }
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      appendAuditLog('DELETE_TRANSACTION', `Transaction #${id}`);
    },
    [mode, appendAuditLog]
  );

  const createFinding = useCallback(
    async (payload: FindingRequest, idempotencyKey?: string): Promise<Finding> => {
      let created: Finding;
      if (mode === 'LIVE') {
        created = await backendApi.createFinding(payload, idempotencyKey);
        setFindings((prev) => [created, ...prev]);
        // Kafka notification-service consumes FindingCreated asynchronously (~300-1500ms)
        setTimeout(() => {
          backendApi.getNotifications().then(setNotifications).catch(() => {});
        }, 1500);
      } else {
        const tx = transactions.find((t) => t.id === Number(payload.transactionId));
        if (!tx) {
          throw new Error(`Transaction #${payload.transactionId} introuvable.`);
        }
        created = {
          id: Math.max(0, ...findings.map((f) => f.id)) + 1,
          transactionId: Number(payload.transactionId),
          controlCode: payload.controlCode,
          severity: payload.severity,
          description: payload.description,
          status: payload.status || 'OPEN',
          createdAt: new Date().toISOString(),
        };
        setFindings((prev) => [created, ...prev]);

        const notif: NotificationItem = {
          id: Math.max(0, ...notifications.map((n) => n.id)) + 1,
          findingId: created.id,
          transactionId: created.transactionId,
          controlCode: created.controlCode,
          severity: created.severity,
          recipientEmail:
            created.severity === 'CRITICAL'
              ? 'responsable-audit@audit-platform.internal'
              : 'auditor@audit-platform.internal',
          subject: `[ALERTE ${created.severity}] Constat #${created.id} — ${created.controlCode}`,
          message: created.description,
          status: 'SENT',
          sentAt: new Date().toISOString(),
        };
        setNotifications((prev) => [notif, ...prev]);
      }

      initFindingWorkflowMeta(created.id);
      appendAuditLog('CREATE_FINDING', `Finding #${created.id} (${created.controlCode})`);
      return created;
    },
    [
      mode,
      transactions,
      findings,
      notifications,
      initFindingWorkflowMeta,
      appendAuditLog,
    ]
  );

  const updateFinding = useCallback(
    async (id: number, payload: FindingRequest): Promise<Finding> => {
      if (mode === 'LIVE') {
        const updated = await backendApi.updateFinding(id, payload);
        setFindings((prev) => prev.map((f) => (f.id === id ? updated : f)));
        appendAuditLog('UPDATE_FINDING_STATUS', `Finding #${id} -> ${payload.status}`);
        return updated;
      }
      const existing = findings.find((f) => f.id === id);
      if (!existing) {
        throw new Error(`Constat #${id} introuvable.`);
      }
      const updatedItem: Finding = {
        ...existing,
        ...payload,
        status: payload.status || existing.status,
      };
      setFindings((prev) => prev.map((f) => (f.id === id ? updatedItem : f)));
      if (payload.status === 'CLOSED') {
        markFindingClosedMeta(id);
      }
      appendAuditLog('UPDATE_FINDING_STATUS', `Finding #${id} -> ${payload.status}`);
      return updatedItem;
    },
    [mode, findings, markFindingClosedMeta, appendAuditLog]
  );

  const deleteFinding = useCallback(
    async (id: number) => {
      if (mode === 'LIVE') {
        await backendApi.deleteFinding(id);
      }
      setFindings((prev) => prev.filter((f) => f.id !== id));
      appendAuditLog('DELETE_FINDING', `Finding #${id}`);
    },
    [mode, appendAuditLog]
  );

  const runEtlPipeline = useCallback(() => {
    const totalRows = suppliers.length + transactions.length + findings.length;
    const rejected = transactions.filter((t) => t.status === 'REJECTED').length;
    recordEtlRun(totalRows, rejected);
  }, [suppliers.length, transactions, findings.length, recordEtlRun]);

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(DEMO_ENTITIES_STORAGE_KEY);
    localStorage.removeItem(LEGACY_STORAGE_KEY);
    setSuppliers(INITIAL_SUPPLIERS);
    setTransactions(INITIAL_TRANSACTIONS);
    setFindings(INITIAL_FINDINGS);
    setNotifications(INITIAL_NOTIFICATIONS);
    resetWorkflowData();
    notifyToast('info', 'Jeu de données de démonstration réinitialisé.');
  }, [resetWorkflowData, notifyToast]);

  return (
    <AuditDataContext.Provider
      value={{
        health,
        refreshHealth,
        refreshData,
        loading,
        suppliers,
        transactions,
        findings,
        notifications,
        createSupplier,
        updateSupplier,
        deleteSupplier,
        createTransaction,
        updateTransaction,
        deleteTransaction,
        createFinding,
        updateFinding,
        deleteFinding,
        runEtlPipeline,
        resetDemoData,
      }}
    >
      {children}
    </AuditDataContext.Provider>
  );
}

export function useAuditData() {
  const ctx = useContext(AuditDataContext);
  if (!ctx) {
    throw new Error('useAuditData must be used inside AuditDataProvider');
  }
  return ctx;
}
