import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Building2,
  CheckCircle2,
  Clock,
  FileWarning,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SeverityBadge, StatusBadge } from '../components/Badge';

export function DashboardPage() {
  const {
    role,
    suppliers,
    transactions,
    findings,
    workflowMeta,
    notifications,
    mode,
  } = useApp();

  const totalTx = transactions.length;
  const flaggedTxIds = new Set(findings.map((f) => f.transactionId));
  const anomalyRate =
    totalTx > 0 ? Math.round((flaggedTxIds.size / totalTx) * 100) : 0;

  const openCritical = findings.filter(
    (f) => f.severity === 'CRITICAL' && f.status !== 'CLOSED'
  ).length;

  const closedFindings = findings.filter((f) => f.status === 'CLOSED').length;
  const closureRate =
    findings.length > 0 ? Math.round((closedFindings / findings.length) * 100) : 0;

  // AI Acceptance KPI
  const allAi = Object.values(workflowMeta).flatMap((m) => m.aiAnalyses);
  const evaluatedAi = allAi.filter((a) => a.humanDecision !== 'PENDING');
  const acceptedAi = evaluatedAi.filter((a) => a.humanDecision === 'ACCEPTED');
  const aiAcceptanceRate =
    evaluatedAi.length > 0
      ? Math.round((acceptedAi.length / evaluatedAi.length) * 100)
      : 100;

  const severityCounts = {
    CRITICAL: findings.filter((f) => f.severity === 'CRITICAL').length,
    HIGH: findings.filter((f) => f.severity === 'HIGH').length,
    MEDIUM: findings.filter((f) => f.severity === 'MEDIUM').length,
    LOW: findings.filter((f) => f.severity === 'LOW').length,
  };

  const statusCounts = {
    OPEN: findings.filter((f) => f.status === 'OPEN').length,
    IN_PROGRESS: findings.filter((f) => f.status === 'IN_PROGRESS').length,
    PENDING_VALIDATION: findings.filter((f) => f.status === 'PENDING_VALIDATION').length,
    CLOSED: findings.filter((f) => f.status === 'CLOSED').length,
  };

  // Top risky suppliers
  const supplierRisk = suppliers
    .map((sup) => {
      const supTxIds = new Set(
        transactions.filter((t) => t.supplierId === sup.id).map((t) => t.id)
      );
      const supFindings = findings.filter((f) => supTxIds.has(f.transactionId));
      const totalAmount = transactions
        .filter((t) => t.supplierId === sup.id)
        .reduce((acc, t) => acc + Number(t.amount), 0);
      return {
        supplier: sup,
        txCount: supTxIds.size,
        findingCount: supFindings.length,
        totalAmount,
      };
    })
    .sort((a, b) => b.findingCount - a.findingCount || b.totalAmount - a.totalAmount)
    .slice(0, 5);

  const priorityFindings = findings
    .filter((f) => f.status !== 'CLOSED')
    .sort((a, b) => {
      const order: Record<string, number> = {
        CRITICAL: 0,
        HIGH: 1,
        MEDIUM: 2,
        LOW: 3,
      };
      return (order[a.severity] ?? 9) - (order[b.severity] ?? 9);
    })
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Tableau de bord exécutif
            </h1>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
              {mode === 'DEMO' ? 'Données synthétiques' : 'Backend Live'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Vue consolidée du contrôle continu, des constats d’audit et de l’assistance IA ({role}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/controls"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <Activity className="h-4 w-4" />
            Lancer les contrôles
          </Link>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Importer CSV
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid (Section 9.2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Transactions analysées
            </span>
            <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{totalTx}</span>
            <span className="text-xs font-medium text-emerald-600">
              100% couvertes
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Réparties sur {suppliers.length} fournisseurs référencés
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Taux d’anomalies
            </span>
            <div className="rounded-lg bg-amber-50 p-2 text-amber-600">
              <FileWarning className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{anomalyRate}%</span>
            <span className="text-xs font-medium text-slate-500">
              ({flaggedTxIds.size} opérations)
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Règles déterministes actives en continu
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Constats critiques ouverts
            </span>
            <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-rose-600">{openCritical}</span>
            <span className="text-xs font-medium text-slate-500">
              / {findings.length} constats totaux
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {notifications.length} alertes transmises via RabbitMQ
          </p>
        </div>

        <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Clôture & Acceptation IA
            </span>
            <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
              <Bot className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900">{closureRate}%</span>
            <span className="text-xs font-semibold text-indigo-600">
              · IA {aiAcceptanceRate}% acceptée
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Contrôle humain systématique (RG-07)
          </p>
        </div>
      </div>

      {/* Distribution & Workflow Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Breakdown */}
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Répartition des constats par gravité
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Grille de qualification métier (RG-04)
          </p>

          <div className="mt-5 space-y-3.5">
            {(
              [
                { key: 'CRITICAL', label: 'Critique', color: 'bg-rose-500' },
                { key: 'HIGH', label: 'Élevée', color: 'bg-orange-500' },
                { key: 'MEDIUM', label: 'Moyenne', color: 'bg-amber-400' },
                { key: 'LOW', label: 'Faible', color: 'bg-sky-500' },
              ] as const
            ).map((item) => {
              const count = severityCounts[item.key];
              const pct =
                findings.length > 0 ? Math.round((count / findings.length) * 100) : 0;
              return (
                <div key={item.key}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700">{item.label}</span>
                    <span className="font-mono text-slate-600">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.color} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Workflow Status */}
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Avancement du workflow d’investigation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Cycle de vie complet (BF-CON-03 · RG-05 · RG-06)
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-rose-100 bg-rose-50/50 p-4">
              <span className="text-xs font-medium text-rose-700">Ouverts</span>
              <p className="mt-1 text-2xl font-bold text-rose-900">
                {statusCounts.OPEN}
              </p>
              <span className="text-[11px] text-rose-600">À prendre en charge</span>
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
              <span className="text-xs font-medium text-indigo-700">En cours</span>
              <p className="mt-1 text-2xl font-bold text-indigo-900">
                {statusCounts.IN_PROGRESS}
              </p>
              <span className="text-[11px] text-indigo-600">Investigation active</span>
            </div>

            <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
              <span className="text-xs font-medium text-amber-700">
                En attente validation
              </span>
              <p className="mt-1 text-2xl font-bold text-amber-900">
                {statusCounts.PENDING_VALIDATION}
              </p>
              <span className="text-[11px] text-amber-600">Décision responsable</span>
            </div>

            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
              <span className="text-xs font-medium text-emerald-700">Clôturés</span>
              <p className="mt-1 text-2xl font-bold text-emerald-900">
                {statusCounts.CLOSED}
              </p>
              <span className="text-[11px] text-emerald-600">Dossiers archivés</span>
            </div>
          </div>
        </div>
      </div>

      {/* Priority Findings & Risky Suppliers */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Priority Findings */}
        <div className="xl:col-span-2 rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Alertes prioritaires à traiter
              </h2>
              <p className="text-xs text-slate-500">
                Dossiers ouverts classés par niveau de gravité
              </p>
            </div>
            <Link
              to="/findings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Tout voir
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {priorityFindings.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
                Aucun constat ouvert actuellement.
              </div>
            ) : (
              priorityFindings.map((f) => {
                const meta = workflowMeta[f.id];
                return (
                  <Link
                    key={f.id}
                    to={`/findings/${f.id}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-semibold text-slate-800">
                          #{f.id} · {f.controlCode}
                        </span>
                        <SeverityBadge severity={f.severity} />
                        <StatusBadge status={f.status} />
                      </div>
                      <p className="text-sm text-slate-600 line-clamp-1">
                        {f.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {meta?.assignedTo || 'Non affecté'}
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Suppliers Risk Ranking */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Exposition fournisseurs
              </h2>
              <p className="text-xs text-slate-500">
                Anomalies récurrentes par tiers
              </p>
            </div>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100">
            {supplierRisk.map(({ supplier, txCount, findingCount, totalAmount }) => (
              <div
                key={supplier.id}
                className="flex items-center justify-between px-6 py-3.5"
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-900 truncate">
                      {supplier.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {txCount} op. · {totalAmount.toLocaleString('fr-FR')} ·{' '}
                    <span className="font-mono">{supplier.country}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <StatusBadge status={supplier.status} />
                  <span
                    className={`text-[11px] font-semibold ${
                      findingCount > 0 ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    {findingCount} constat{findingCount > 1 ? 's' : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
