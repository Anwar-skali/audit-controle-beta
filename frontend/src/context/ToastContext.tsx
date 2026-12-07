import React, { createContext, useCallback, useContext, useState } from 'react';

export interface ToastMessage {
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastContextValue {
  toast: ToastMessage | null;
  notifyToast: (type: ToastMessage['type'], message: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notifyToast = useCallback(
    (type: ToastMessage['type'], message: string) => {
      setToast({ type, message });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 4200);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toast, notifyToast }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside ToastProvider');
  }
  return ctx;
}
