import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiError, backendApi, setUnauthorizedListener } from '../services/api';
import {
  authenticateDemoAccount,
  clearSession,
  getStoredSession,
  isSessionValid,
  normalizeRole,
  parseJwtPayload,
  saveSession,
} from '../services/auth';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CONTROL_LOGS,
  INITIAL_CONTROL_RULES,
  INITIAL_ETL_RUNS,
  INITIAL_FINDINGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_SUPPLIERS,
  INITIAL_TRANSACTIONS,
  INITIAL_WORKFLOW_META,
} from '../services/mockData';
import type {
  AiAnalysisResult,
  AiDecisionStatus,
  AuditLogEvent,
  AuthSession,
  ControlExecutionLog,
  ControlRule,
  EtlRun,
  Finding,
  FindingComment,
  FindingEvidence,
  FindingRequest,
  FindingWorkflowMeta,
  NotificationItem,
  Supplier,
  SupplierRequest,
  Transaction,
  TransactionRequest,
  UserRole,
} from '../types/audit';

export type DataMode = 'DEMO' | 'LIVE';

interface ServiceHealth {
  gateway: boolean;
  suppliers: boolean;
  transactions: boolean;
  findings: boolean;
  notifications: boolean;
  lastChecked: string | null;
}

interface AppContextValue {
  // Auth & JWT
  session: AuthSession | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: (reason?: string) => void;

  role: UserRole;
  currentUserName: string;
  mode: DataMode;
  setMode: (mode: DataMode) => void;
  health: ServiceHealth;
  refreshHealth: () => Promise<void>;
  refreshData: () => Promise<void>;
  loading: boolean;
  toast: { type: 'success' | 'error' | 'info'; message: string } | null;
  notifyToast: (type: 'success' | 'error' | 'info', message: string) => void;

  suppliers: Supplier[];
  transactions: Transaction[];
  findings: Finding[];
  notifications: NotificationItem[];
  workflowMeta: Record<number, FindingWorkflowMeta>;
  controlRules: ControlRule[];
  controlLogs: ControlExecutionLog[];
  auditLogs: AuditLogEvent[];
  etlRuns: EtlRun[];

  // Supplier CRUD
  createSupplier: (payload: SupplierRequest) => Promise<Supplier>;
  updateSupplier: (id: number, payload: SupplierRequest) => Promise<Supplier>;
  deleteSupplier: (id: number) => Promise<void>;

  // Transaction CRUD
  createTransaction: (payload: TransactionRequest) => Promise<Transaction>;
  updateTransaction: (id: number, payload: TransactionRequest) => Promise<Transaction>;
  deleteTransaction: (id: number) => Promise<void>;

  // Finding CRUD + Workflow
  createFinding: (payload: FindingRequest) => Promise<Finding>;
  updateFinding: (id: number, payload: FindingRequest) => Promise<Finding>;
  deleteFinding: (id: number) => Promise<void>;
  assignFinding: (findingId: number, assignedTo: string, dueDate?: string) => void;
  addFindingComment: (findingId: number, content: string) => void;
  addFindingEvidence: (
    findingId: number,
    evidence: Omit<FindingEvidence, 'id' | 'addedBy' | 'createdAt'>
  ) => void;
  saveAiAnalysis: (findingId: number, analysis: AiAnalysisResult) => void;
  setFindingAiAnalyses: (findingId: number, analyses: AiAnalysisResult[]) => void;
  decideAiAnalysis: (
    findingId: number,
    analysisId: string,
    decision: AiDecisionStatus,
    note?: string
  ) => void;

  // Control Rules & ETL
  toggleControlRule: (ruleId: string) => void;
  updateRuleThreshold: (ruleId: string, threshold: number) => void;
  recordControlExecution: (log: Omit<ControlExecutionLog, 'id' | 'executedAt'>) => void;
  runEtlPipeline: () => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'audit_platform_frontend_state_v1';

const AppContext = createContext<AppContextValue | undefined>(undefined);

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const persisted = loadPersistedState();

  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  const [mode, setMode] = useState<DataMode>(persisted?.mode || 'DEMO');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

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
  const [workflowMeta, setWorkflowMeta] = useState<Record<number, FindingWorkflowMeta>>(
    persisted?.workflowMeta || INITIAL_WORKFLOW_META
  );
  const [controlRules, setControlRules] = useState<ControlRule[]>(
    persisted?.controlRules || INITIAL_CONTROL_RULES
  );
  const [controlLogs, setControlLogs] = useState<ControlExecutionLog[]>(
    persisted?.controlLogs || INITIAL_CONTROL_LOGS
  );
  const [auditLogs, setAuditLogs] = useState<AuditLogEvent[]>(
    persisted?.auditLogs || INITIAL_AUDIT_LOGS
  );
  const [etlRuns, setEtlRuns] = useState<EtlRun[]>(
    persisted?.etlRuns || INITIAL_ETL_RUNS
  );

  const isAuthenticated = isSessionValid(session);
  const role: UserRole = session?.user.role || 'AUDITOR';
  const currentUserName = session?.user.fullName || 'Utilisateur non connecté';

  const notifyToast = useCallback(
    (type: 'success' | 'error' | 'info', message: string) => {
      setToast({ type, message });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 4200);
    },
    []
  );

  const appendAuditLog = useCallback(
    (
      action: string,
      resource: string,
      result: 'SUCCESS' | 'DENIED' | 'ERROR' = 'SUCCESS',
      overrideActor?: { name: string; role: UserRole }
    ) => {
      const actorName = overrideActor?.name || currentUserName;
      const actorRole = overrideActor?.role || role;
      const evt: AuditLogEvent = {
        id: `log-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        actor: actorName,
        role: actorRole,
        action,
        resource,
        timestamp: new Date().toISOString(),
        result,
        correlationId: `corr-${Math.random().toString(16).slice(2, 8)}`,
      };
      setAuditLogs((prev) => [evt, ...prev].slice(0, 100));
    },
    [currentUserName, role]
  );

  const logout = useCallback(
    (reason?: string) => {
      if (session) {
        appendAuditLog('USER_LOGOUT', `Session ${session.user.username}`);
      }
      clearSession();
      setSession(null);
      if (reason) {
        notifyToast('info', reason);
      }
    },
    [session, appendAuditLog, notifyToast]
  );

  const login = useCallback(
    async (username: string, password: string) => {
      if (mode === 'LIVE') {
        try {
          const res = await backendApi.login({ username, password });
          const rawToken = res.token || res.accessToken;
          if (!rawToken) {
            throw new Error('Réponse d’authentification invalide : token JWT absent.');
          }
          const claims = parseJwtPayload(rawToken);
          const expSec =
            typeof claims?.exp === 'number'
              ? claims.exp
              : Math.floor(Date.now() / 1000) + (res.expiresIn || 8 * 3600);
          const claimsRole = Array.isArray(claims?.roles)
            ? claims.roles[0]
            : claims?.role;
          const resolvedRole = normalizeRole(res.user?.role || claimsRole);
          const resolvedUser = {
            id: res.user?.id || String(claims?.uid || claims?.sub || username),
            username: res.user?.username || String(claims?.sub || username),
            fullName:
              res.user?.fullName ||
              String(claims?.name || claims?.sub || username),
            email:
              res.user?.email ||
              String(claims?.email || `${username}@audit-platform.internal`),
            role: resolvedRole,
          };
          const nextSession: AuthSession = {
            token: rawToken,
            user: resolvedUser,
            expiresAt: expSec * 1000,
            source: 'BACKEND_JWT',
          };
          saveSession(nextSession);
          setSession(nextSession);
          appendAuditLog('USER_LOGIN_JWT', `Backend JWT (${resolvedUser.username})`, 'SUCCESS', {
            name: resolvedUser.fullName,
            role: resolvedUser.role,
          });
          notifyToast('success', `Bienvenue ${resolvedUser.fullName} (JWT Backend).`);
          return;
        } catch (err) {
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            throw new Error('Identifiants refusés par le serveur d’authentification.');
          }
          if (err instanceof ApiError && err.status !== 404) {
            throw err;
          }
          // If 404 / Gateway doesn't expose /api/auth/login yet, explain clearly
          throw new Error(
            'Endpoint /api/auth/login non disponible sur la Gateway. Passez en Mode Démo ou activez Spring Security /auth/login.'
          );
        }
      }

      // Mode Démo: authenticate against demo accounts and issue local JWT
      const demoSession = authenticateDemoAccount(username, password);
      saveSession(demoSession);
      setSession(demoSession);
      appendAuditLog(
        'USER_LOGIN_DEMO_JWT',
        `Session ${demoSession.user.username} (${demoSession.user.role})`,
        'SUCCESS',
        { name: demoSession.user.fullName, role: demoSession.user.role }
      );
      notifyToast('success', `Connecté en tant que ${demoSession.user.fullName}.`);
    },
    [mode, appendAuditLog, notifyToast]
  );

  // Register global 401 handler on API client
  useEffect(() => {
    setUnauthorizedListener(() => {
      logout('Session JWT expirée ou non autorisée (401). Veuillez vous reconnecter.');
    });
    return () => setUnauthorizedListener(null);
  }, [logout]);

  // Periodically check token expiry
  useEffect(() => {
    if (!session) return;
    const msLeft = session.expiresAt - Date.now();
    if (msLeft <= 0) {
      logout('Votre session JWT a expiré.');
      return;
    }
    const timer = setTimeout(() => {
      logout('Votre session JWT a expiré.');
    }, Math.min(msLeft, 2147483647));
    return () => clearTimeout(timer);
  }, [session, logout]);

  // Persist demo & workflow state
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mode,
          suppliers,
          transactions,
          findings,
          notifications,
          workflowMeta,
          controlRules,
          controlLogs,
          auditLogs,
          etlRuns,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [
    mode,
    suppliers,
    transactions,
    findings,
    notifications,
    workflowMeta,
    controlRules,
    controlLogs,
    auditLogs,
    etlRuns,
  ]);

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

  const createSupplier = async (payload: SupplierRequest): Promise<Supplier> => {
    if (mode === 'LIVE') {
      const created = await backendApi.createSupplier(payload);
      setSuppliers((prev) => [created, ...prev]);
      appendAuditLog('CREATE_SUPPLIER', `Supplier #${created.id} (${created.name})`);
      return created;
    }
    if (suppliers.some((s) => s.taxId.toLowerCase() === payload.taxId.toLowerCase())) {
      throw new Error(`Un fournisseur avec l'identifiant fiscal "${payload.taxId}" existe déjà.`);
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
  };

  const updateSupplier = async (id: number, payload: SupplierRequest): Promise<Supplier> => {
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
    let updatedItem: Supplier | null = null;
    setSuppliers((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        updatedItem = {
          ...s,
          ...payload,
          status: payload.status || s.status,
        };
        return updatedItem;
      })
    );
    appendAuditLog('UPDATE_SUPPLIER', `Supplier #${id}`);
    return updatedItem!;
  };

  const deleteSupplier = async (id: number) => {
    if (mode === 'LIVE') {
      await backendApi.deleteSupplier(id);
    }
    setSuppliers((prev) => prev.filter((s) => s.id !== id));
    appendAuditLog('DELETE_SUPPLIER', `Supplier #${id}`);
  };

  const createTransaction = async (payload: TransactionRequest): Promise<Transaction> => {
    if (mode === 'LIVE') {
      const created = await backendApi.createTransaction(payload);
      setTransactions((prev) => [created, ...prev]);
      appendAuditLog('CREATE_TRANSACTION', `Transaction #${created.id} (${created.reference})`);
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
      throw new Error(`Fournisseur #${payload.supplierId} introuvable via validation distante.`);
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
    appendAuditLog('CREATE_TRANSACTION', `Transaction #${created.id} (${created.reference})`);
    return created;
  };

  const updateTransaction = async (
    id: number,
    payload: TransactionRequest
  ): Promise<Transaction> => {
    if (mode === 'LIVE') {
      const updated = await backendApi.updateTransaction(id, payload);
      setTransactions((prev) => prev.map((t) => (t.id === id ? updated : t)));
      appendAuditLog('UPDATE_TRANSACTION', `Transaction #${id}`);
      return updated;
    }
    let updatedItem: Transaction | null = null;
    setTransactions((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        updatedItem = {
          ...t,
          ...payload,
          amount: Number(payload.amount),
          supplierId: Number(payload.supplierId),
          transactionDate: payload.transactionDate || t.transactionDate,
          status: payload.status || t.status,
        };
        return updatedItem;
      })
    );
    appendAuditLog('UPDATE_TRANSACTION', `Transaction #${id}`);
    return updatedItem!;
  };

  const deleteTransaction = async (id: number) => {
    if (mode === 'LIVE') {
      await backendApi.deleteTransaction(id);
    }
    setTransactions((prev) => prev.filter((t) => t.id !== id));
    appendAuditLog('DELETE_TRANSACTION', `Transaction #${id}`);
  };

  const createFinding = async (payload: FindingRequest): Promise<Finding> => {
    let created: Finding;
    if (mode === 'LIVE') {
      created = await backendApi.createFinding(payload);
      setFindings((prev) => [created, ...prev]);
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

    setWorkflowMeta((prev) => ({
      ...prev,
      [created.id]: prev[created.id] || {
        findingId: created.id,
        assignedTo: 'Anwar Dahbi Skali',
        dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        comments: [],
        evidences: [],
        aiAnalyses: [],
      },
    }));

    appendAuditLog('CREATE_FINDING', `Finding #${created.id} (${created.controlCode})`);
    return created;
  };

  const updateFinding = async (id: number, payload: FindingRequest): Promise<Finding> => {
    if (mode === 'LIVE') {
      const updated = await backendApi.updateFinding(id, payload);
      setFindings((prev) => prev.map((f) => (f.id === id ? updated : f)));
      appendAuditLog('UPDATE_FINDING_STATUS', `Finding #${id} -> ${payload.status}`);
      return updated;
    }
    let updatedItem: Finding | null = null;
    setFindings((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        updatedItem = {
          ...f,
          ...payload,
          status: payload.status || f.status,
        };
        return updatedItem;
      })
    );
    if (payload.status === 'CLOSED') {
      setWorkflowMeta((prev) => ({
        ...prev,
        [id]: {
          ...(prev[id] || {
            findingId: id,
            assignedTo: 'Anwar Dahbi Skali',
            dueDate: new Date().toISOString().slice(0, 10),
            comments: [],
            evidences: [],
            aiAnalyses: [],
          }),
          closedAt: new Date().toISOString(),
        },
      }));
    }
    appendAuditLog('UPDATE_FINDING_STATUS', `Finding #${id} -> ${payload.status}`);
    return updatedItem!;
  };

  const deleteFinding = async (id: number) => {
    if (mode === 'LIVE') {
      await backendApi.deleteFinding(id);
    }
    setFindings((prev) => prev.filter((f) => f.id !== id));
    appendAuditLog('DELETE_FINDING', `Finding #${id}`);
  };

  // --- Workflow Extensions ---

  const ensureMeta = (
    prev: Record<number, FindingWorkflowMeta>,
    findingId: number
  ): FindingWorkflowMeta =>
    prev[findingId] || {
      findingId,
      assignedTo: 'Non affecté',
      dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
      comments: [],
      evidences: [],
      aiAnalyses: [],
    };

  const assignFinding = (findingId: number, assignedTo: string, dueDate?: string) => {
    setWorkflowMeta((prev) => {
      const cur = ensureMeta(prev, findingId);
      return {
        ...prev,
        [findingId]: {
          ...cur,
          assignedTo,
          dueDate: dueDate || cur.dueDate,
        },
      };
    });
    appendAuditLog('ASSIGN_FINDING', `Finding #${findingId} -> ${assignedTo}`);
  };

  const addFindingComment = (findingId: number, content: string) => {
    const comment: FindingComment = {
      id: `c-${Date.now()}`,
      author: currentUserName,
      role,
      content,
      createdAt: new Date().toISOString(),
    };
    setWorkflowMeta((prev) => {
      const cur = ensureMeta(prev, findingId);
      return {
        ...prev,
        [findingId]: {
          ...cur,
          comments: [...cur.comments, comment],
        },
      };
    });
    appendAuditLog('ADD_COMMENT', `Finding #${findingId}`);
  };

  const addFindingEvidence = (
    findingId: number,
    evidence: Omit<FindingEvidence, 'id' | 'addedBy' | 'createdAt'>
  ) => {
    const item: FindingEvidence = {
      ...evidence,
      id: `ev-${Date.now()}`,
      addedBy: currentUserName,
      createdAt: new Date().toISOString(),
    };
    setWorkflowMeta((prev) => {
      const cur = ensureMeta(prev, findingId);
      return {
        ...prev,
        [findingId]: {
          ...cur,
          evidences: [...cur.evidences, item],
        },
      };
    });
    appendAuditLog('ADD_EVIDENCE', `Finding #${findingId} (${evidence.reference})`);
  };

  const saveAiAnalysis = (findingId: number, analysis: AiAnalysisResult) => {
    setWorkflowMeta((prev) => {
      const cur = ensureMeta(prev, findingId);
      return {
        ...prev,
        [findingId]: {
          ...cur,
          aiAnalyses: [analysis, ...cur.aiAnalyses],
        },
      };
    });
    appendAuditLog('RUN_AI_ASSISTANT', `Finding #${findingId} (${analysis.useCase})`);
  };

  const setFindingAiAnalyses = (findingId: number, analyses: AiAnalysisResult[]) => {
    setWorkflowMeta((prev) => {
      const cur = ensureMeta(prev, findingId);
      return {
        ...prev,
        [findingId]: {
          ...cur,
          aiAnalyses: analyses,
        },
      };
    });
  };

  const decideAiAnalysis = (
    findingId: number,
    analysisId: string,
    decision: AiDecisionStatus,
    note?: string
  ) => {
    setWorkflowMeta((prev) => {
      const cur = ensureMeta(prev, findingId);
      return {
        ...prev,
        [findingId]: {
          ...cur,
          aiAnalyses: cur.aiAnalyses.map((a) =>
            a.id === analysisId ? { ...a, humanDecision: decision, humanNote: note } : a
          ),
        },
      };
    });
    if (mode === 'LIVE') {
      backendApi.decideAiAnalysis(analysisId, decision, note).catch(() => {
        // Keep local optimistic update if analysis was generated locally
      });
    }
    appendAuditLog('AI_HUMAN_DECISION', `Finding #${findingId} -> ${decision}`);
  };

  const toggleControlRule = (ruleId: string) => {
    setControlRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r))
    );
    appendAuditLog('TOGGLE_CONTROL_RULE', `Rule ${ruleId}`);
  };

  const updateRuleThreshold = (ruleId: string, threshold: number) => {
    setControlRules((prev) =>
      prev.map((r) => (r.id === ruleId ? { ...r, thresholdAmount: threshold } : r))
    );
    appendAuditLog('UPDATE_RULE_THRESHOLD', `Rule ${ruleId} -> ${threshold}`);
  };

  const recordControlExecution = (
    log: Omit<ControlExecutionLog, 'id' | 'executedAt'>
  ) => {
    const entry: ControlExecutionLog = {
      ...log,
      id: `exec-${Date.now()}`,
      executedAt: new Date().toISOString(),
    };
    setControlLogs((prev) => [entry, ...prev]);
    appendAuditLog(
      'EXECUTE_CONTROLS',
      `${log.transactionsScanned} tx / ${log.anomaliesDetected} anomalies`
    );
  };

  const runEtlPipeline = () => {
    const totalRows = suppliers.length + transactions.length + findings.length;
    const rejected = transactions.filter((t) => t.status === 'REJECTED').length;
    const run: EtlRun = {
      id: `etl-${Date.now()}`,
      startedAt: new Date().toISOString(),
      durationMs: 980 + Math.floor(Math.random() * 650),
      rowsRead: totalRows,
      rowsTransformed: totalRows - rejected,
      rowsRejected: rejected,
      status: rejected > 0 ? 'PARTIAL' : 'SUCCESS',
    };
    setEtlRuns((prev) => [run, ...prev]);
    appendAuditLog('RUN_ETL_PIPELINE', `Modèle étoile (${run.rowsTransformed} lignes)`);
    notifyToast(
      'success',
      `Pipeline ETL terminé : ${run.rowsTransformed}/${run.rowsRead} lignes chargées dans le modèle en étoile.`
    );
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSuppliers(INITIAL_SUPPLIERS);
    setTransactions(INITIAL_TRANSACTIONS);
    setFindings(INITIAL_FINDINGS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setWorkflowMeta(INITIAL_WORKFLOW_META);
    setControlRules(INITIAL_CONTROL_RULES);
    setControlLogs(INITIAL_CONTROL_LOGS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setEtlRuns(INITIAL_ETL_RUNS);
    notifyToast('info', 'Jeu de données de démonstration réinitialisé.');
  };

  return (
    <AppContext.Provider
      value={{
        session,
        isAuthenticated,
        login,
        logout,
        role,
        currentUserName,
        mode,
        setMode,
        health,
        refreshHealth,
        refreshData,
        loading,
        toast,
        notifyToast,
        suppliers,
        transactions,
        findings,
        notifications,
        workflowMeta,
        controlRules,
        controlLogs,
        auditLogs,
        etlRuns,
        createSupplier,
        updateSupplier,
        deleteSupplier,
        createTransaction,
        updateTransaction,
        deleteTransaction,
        createFinding,
        updateFinding,
        deleteFinding,
        assignFinding,
        addFindingComment,
        addFindingEvidence,
        saveAiAnalysis,
        setFindingAiAnalyses,
        decideAiAnalysis,
        toggleControlRule,
        updateRuleThreshold,
        recordControlExecution,
        runEtlPipeline,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
