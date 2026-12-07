import React from 'react';
import { AuditDataProvider, useAuditData } from './AuditDataContext';
import { AuthProvider, type DataMode, useAuth } from './AuthContext';
import { ToastProvider, useToast } from './ToastContext';
import { useWorkflow, WorkflowProvider } from './WorkflowContext';

export type { DataMode };
export { useAuth, useToast, useWorkflow, useAuditData };

export function AppProvider({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <WorkflowProvider>
          <AuditDataProvider>{children}</AuditDataProvider>
        </WorkflowProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

/**
 * Unified hook combining Auth, Toast, AuditData, and Workflow contexts.
 * Prefer `useAuth`, `useToast`, `useAuditData`, or `useWorkflow` in new components
 * to avoid unnecessary re-renders.
 */
export function useApp() {
  const auth = useAuth();
  const toast = useToast();
  const data = useAuditData();
  const workflow = useWorkflow();

  return {
    ...auth,
    ...toast,
    ...data,
    ...workflow,
  };
}
