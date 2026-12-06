import React from 'react';

type BadgeVariant =
  | 'critical'
  | 'high'
  | 'medium'
  | 'low'
  | 'success'
  | 'warning'
  | 'info'
  | 'neutral';

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  critical: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20',
  high: 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-600/20',
  medium: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
  low: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20',
  success: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20',
  warning: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20',
  info: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20',
  neutral: 'bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-500/20',
};

export function Badge({
  children,
  variant = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, BadgeVariant> = {
    CRITICAL: 'critical',
    HIGH: 'high',
    MEDIUM: 'medium',
    LOW: 'low',
  };
  return <Badge variant={map[severity] || 'neutral'}>{severity}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { variant: BadgeVariant; label: string }> = {
    ACTIVE: { variant: 'success', label: 'ACTIVE' },
    INACTIVE: { variant: 'warning', label: 'INACTIVE' },
    BLOCKED: { variant: 'critical', label: 'BLOCKED' },
    APPROVED: { variant: 'success', label: 'APPROVED' },
    PENDING: { variant: 'info', label: 'PENDING' },
    FLAGGED: { variant: 'warning', label: 'FLAGGED' },
    REJECTED: { variant: 'critical', label: 'REJECTED' },
    OPEN: { variant: 'critical', label: 'OUVERT' },
    IN_PROGRESS: { variant: 'info', label: 'EN COURS' },
    PENDING_VALIDATION: { variant: 'warning', label: 'À VALIDER' },
    CLOSED: { variant: 'success', label: 'CLÔTURÉ' },
    SENT: { variant: 'success', label: 'ENVOYÉ' },
    FAILED: { variant: 'critical', label: 'ÉCHEC' },
  };
  const cfg = map[status] || { variant: 'neutral', label: status };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
