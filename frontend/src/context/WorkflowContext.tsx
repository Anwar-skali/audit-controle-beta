import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CONTROL_LOGS,
  INITIAL_CONTROL_RULES,
  INITIAL_ETL_RUNS,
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
  FindingComment,
  FindingEvidence,
  FindingWorkflowMeta,
  UserRole,
} from '../types/audit';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WORKFLOW_STORAGE_KEY = 'audit_platform_workflow_state_v1';
const LEGACY_STORAGE_KEY = 'audit_platform_frontend_state_v1';

function loadPersistedWorkflow() {
  try {
    const raw =
      localStorage.getItem(WORKFLOW_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

interface WorkflowContextValue {
  workflowMeta: Record<number, FindingWorkflowMeta>;
  controlRules: ControlRule[];
  controlLogs: ControlExecutionLog[];
  auditLogs: AuditLogEvent[];
  etlRuns: EtlRun[];

  appendAuditLog: (
    action: string,
    resource: string,
    result?: 'SUCCESS' | 'DENIED' | 'ERROR',
    overrideActor?: { name: string; role: UserRole }
  ) => void;
  initFindingWorkflowMeta: (findingId: number) => void;
  markFindingClosedMeta: (findingId: number) => void;

  assignFinding: (findingId: number, assignedTo: string, dueDate?: string) => void;
  addFindingComment: (findingId: number, content: string) => void;
  addFindingEvidence: (
    findingId: number,
    evidence: Omit<FindingEvidence, 'id' | 'addedBy' | 'createdAt'>
  ) => void;
  saveAiAnalysis: (findingId: number, analysis: AiAnalysisResult) => void;
  decideAiAnalysis: (
    findingId: number,
    analysisId: string,
    decision: AiDecisionStatus,
    note?: string
  ) => void;

  toggleControlRule: (ruleId: string) => void;
  updateRuleThreshold: (ruleId: string, threshold: number) => void;
  recordControlExecution: (log: Omit<ControlExecutionLog, 'id' | 'executedAt'>) => void;
  recordEtlRun: (totalRows: number, rejectedCount: number) => void;
  resetWorkflowData: () => void;
}

const WorkflowContext = createContext<WorkflowContextValue | undefined>(undefined);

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

export function WorkflowProvider({ children }: { children: React.ReactNode }) {
  const { session, role, currentUserName } = useAuth();
  const { notifyToast } = useToast();
  const persisted = loadPersistedWorkflow();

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

  // Track login / logout transitions for the audit log
  const prevSessionRef = useRef<AuthSession | null>(session);
  useEffect(() => {
    const prev = prevSessionRef.current;
    prevSessionRef.current = session;
    if (!prev && session) {
      if (session.source === 'BACKEND_JWT') {
        appendAuditLog(
          'USER_LOGIN_JWT',
          `Backend JWT (${session.user.username})`,
          'SUCCESS',
          { name: session.user.fullName, role: session.user.role }
        );
      } else {
        appendAuditLog(
          'USER_LOGIN_DEMO_JWT',
          `Session ${session.user.username} (${session.user.role})`,
          'SUCCESS',
          { name: session.user.fullName, role: session.user.role }
        );
      }
    } else if (prev && !session) {
      appendAuditLog(
        'USER_LOGOUT',
        `Session ${prev.user.username}`,
        'SUCCESS',
        { name: prev.user.fullName, role: prev.user.role }
      );
    }
  }, [session, appendAuditLog]);

  useEffect(() => {
    try {
      localStorage.setItem(
        WORKFLOW_STORAGE_KEY,
        JSON.stringify({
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
  }, [workflowMeta, controlRules, controlLogs, auditLogs, etlRuns]);

  const initFindingWorkflowMeta = useCallback((findingId: number) => {
    setWorkflowMeta((prev) => ({
      ...prev,
      [findingId]: prev[findingId] || {
        findingId,
        assignedTo: 'Anwar Dahbi Skali',
        dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        comments: [],
        evidences: [],
        aiAnalyses: [],
      },
    }));
  }, []);

  const markFindingClosedMeta = useCallback((findingId: number) => {
    setWorkflowMeta((prev) => ({
      ...prev,
      [findingId]: {
        ...(prev[findingId] || {
          findingId,
          assignedTo: 'Anwar Dahbi Skali',
          dueDate: new Date().toISOString().slice(0, 10),
          comments: [],
          evidences: [],
          aiAnalyses: [],
        }),
        closedAt: new Date().toISOString(),
      },
    }));
  }, []);

  const assignFinding = useCallback(
    (findingId: number, assignedTo: string, dueDate?: string) => {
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
    },
    [appendAuditLog]
  );

  const addFindingComment = useCallback(
    (findingId: number, content: string) => {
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
    },
    [currentUserName, role, appendAuditLog]
  );

  const addFindingEvidence = useCallback(
    (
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
    },
    [currentUserName, appendAuditLog]
  );

  const saveAiAnalysis = useCallback(
    (findingId: number, analysis: AiAnalysisResult) => {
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
    },
    [appendAuditLog]
  );

  const decideAiAnalysis = useCallback(
    (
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
              a.id === analysisId
                ? { ...a, humanDecision: decision, humanNote: note }
                : a
            ),
          },
        };
      });
      appendAuditLog('AI_HUMAN_DECISION', `Finding #${findingId} -> ${decision}`);
    },
    [appendAuditLog]
  );

  const toggleControlRule = useCallback(
    (ruleId: string) => {
      setControlRules((prev) =>
        prev.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r))
      );
      appendAuditLog('TOGGLE_CONTROL_RULE', `Rule ${ruleId}`);
    },
    [appendAuditLog]
  );

  const updateRuleThreshold = useCallback(
    (ruleId: string, threshold: number) => {
      setControlRules((prev) =>
        prev.map((r) => (r.id === ruleId ? { ...r, thresholdAmount: threshold } : r))
      );
      appendAuditLog('UPDATE_RULE_THRESHOLD', `Rule ${ruleId} -> ${threshold}`);
    },
    [appendAuditLog]
  );

  const recordControlExecution = useCallback(
    (log: Omit<ControlExecutionLog, 'id' | 'executedAt'>) => {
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
    },
    [appendAuditLog]
  );

  const recordEtlRun = useCallback(
    (totalRows: number, rejectedCount: number) => {
      const run: EtlRun = {
        id: `etl-${Date.now()}`,
        startedAt: new Date().toISOString(),
        durationMs: 980 + Math.floor(Math.random() * 650),
        rowsRead: totalRows,
        rowsTransformed: totalRows - rejectedCount,
        rowsRejected: rejectedCount,
        status: rejectedCount > 0 ? 'PARTIAL' : 'SUCCESS',
      };
      setEtlRuns((prev) => [run, ...prev]);
      appendAuditLog('RUN_ETL_PIPELINE', `Modèle étoile (${run.rowsTransformed} lignes)`);
      notifyToast(
        'success',
        `Pipeline ETL terminé : ${run.rowsTransformed}/${run.rowsRead} lignes chargées dans le modèle en étoile.`
      );
    },
    [appendAuditLog, notifyToast]
  );

  const resetWorkflowData = useCallback(() => {
    localStorage.removeItem(WORKFLOW_STORAGE_KEY);
    setWorkflowMeta(INITIAL_WORKFLOW_META);
    setControlRules(INITIAL_CONTROL_RULES);
    setControlLogs(INITIAL_CONTROL_LOGS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    setEtlRuns(INITIAL_ETL_RUNS);
  }, []);

  return (
    <WorkflowContext.Provider
      value={{
        workflowMeta,
        controlRules,
        controlLogs,
        auditLogs,
        etlRuns,
        appendAuditLog,
        initFindingWorkflowMeta,
        markFindingClosedMeta,
        assignFinding,
        addFindingComment,
        addFindingEvidence,
        saveAiAnalysis,
        decideAiAnalysis,
        toggleControlRule,
        updateRuleThreshold,
        recordControlExecution,
        recordEtlRun,
        resetWorkflowData,
      }}
    >
      {children}
    </WorkflowContext.Provider>
  );
}

export function useWorkflow() {
  const ctx = useContext(WorkflowContext);
  if (!ctx) {
    throw new Error('useWorkflow must be used inside WorkflowProvider');
  }
  return ctx;
}
