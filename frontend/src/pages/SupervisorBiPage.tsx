import { Link } from 'react-router-dom';
import {
  Check,
  Database,
  Layers,
  Play,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { KPI_DICTIONARY } from '../services/mockData';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import type { Severity } from '../types/audit';

export function SupervisorBiPage() {
  const {
    findings,
    workflowMeta,
    etlRuns,
    runEtlPipeline,
    updateFinding,
    notifyToast,
  } = useApp();

  const pendingValidations = findings.filter(
    (f) => f.status === 'PENDING_VALIDATION'
  );

  // Auditor Workload
  const workloadMap = new Map<
    string,
    { open: number; inProgress: number; closed: number }
  >();
  for (const f of findings) {
    const assignee = workflowMeta[f.id]?.assignedTo || 'Non affecté';
    const cur = workloadMap.get(assignee) || {
      open: 0,
      inProgress: 0,
      closed: 0,
    };
    if (f.status === 'CLOSED') cur.closed++;
    else if (f.status === 'OPEN') cur.open++;
    else cur.inProgress++;
    workloadMap.set(assignee, cur);
  }

  const handleDecision = async (
    findingId: number,
    nextStatus: 'CLOSED' | 'IN_PROGRESS'
  ) => {
    const target = findings.find((f) => f.id === findingId);
    if (!target) return;
    await updateFinding(findingId, {
      transactionId: target.transactionId,
      controlCode: target.controlCode,
      severity: target.severity as Severity,
      description: target.description,
      status: nextStatus,
    });
    notifyToast(
      nextStatus === 'CLOSED' ? 'success' : 'info',
      nextStatus === 'CLOSED'
        ? `Constat #${findingId} validé et clôturé.`
        : `Constat #${findingId} renvoyé à l'auditeur.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Espace Responsable & Gouvernance BI
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Supervision de la charge, validation des clôtures (BF-CON-06), pipeline ETL et modèle analytique Power BI (Section 9).
          </p>
        </div>

        <button
          type="button"
          onClick={runEtlPipeline}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Play className="h-4 w-4" />
          Exécuter le pipeline ETL
        </button>
      </div>

      {/* Workload & Validation Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Validations */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Dossiers en attente de validation ({pendingValidations.length})
              </h2>
              <p className="text-xs text-slate-500">
                Approbation finale du Responsable d’Audit (RG-06)
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {pendingValidations.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">
                Aucun dossier en attente de validation.
              </p>
            ) : (
              pendingValidations.map((f) => (
                <div key={f.id} className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/findings/${f.id}`}
                      className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                    >
                      Constat #{f.id} · {f.controlCode}
                    </Link>
                    <div className="flex items-center gap-2">
                      <SeverityBadge severity={f.severity} />
                      <StatusBadge status={f.status} />
                    </div>
                  </div>
                  <p className="text-sm text-slate-700">{f.description}</p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-slate-500">
                      Auditeur : {workflowMeta[f.id]?.assignedTo || '—'}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleDecision(f.id, 'IN_PROGRESS')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <X className="h-3.5 w-3.5" />
                        Rejeter
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecision(f.id, 'CLOSED')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Clôturer
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Auditor Workload */}
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Charge par auditeur
              </h2>
              <p className="text-xs text-slate-500">
                Répartition des constats ouverts, en cours et clôturés
              </p>
            </div>
            <Users className="h-4 w-4 text-slate-400" />
          </div>

          <div className="divide-y divide-slate-100">
            {Array.from(workloadMap.entries()).map(([auditor, counts]) => (
              <div
                key={auditor}
                className="flex items-center justify-between px-6 py-4 text-sm"
              >
                <span className="font-semibold text-slate-800">{auditor}</span>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-md bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                    {counts.open} ouvert(s)
                  </span>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                    {counts.inProgress} en cours
                  </span>
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                    {counts.closed} clôturé(s)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ETL & Star Schema Pipeline (Section 9.1) */}
      <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="h-4 w-4 text-indigo-600" />
              Architecture ETL & Modèle Analytique en Étoile (Power BI)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              RG-09 : Power BI interroge exclusivement la couche analytique séparée, jamais les bases transactionnelles.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
          {[
            { title: '1. Sources métier', sub: 'supplier_db, tx_db, finding_db' },
            { title: '2. Zone Staging', sub: 'Extraction horodatée' },
            { title: '3. Qualité & Normalisation', sub: 'Déduplication & formats' },
            { title: '4. Schéma en Étoile', sub: 'FactFinding, FactTxControl, Dim*' },
            { title: '5. Rapports Power BI', sub: 'KPI gouvernés & RLS' },
          ].map((step) => (
            <div
              key={step.title}
              className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3"
            >
              <div className="font-semibold text-indigo-900">{step.title}</div>
              <div className="mt-1 text-[11px] text-slate-600">{step.sub}</div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Exécution</th>
                <th className="px-4 py-2.5">Lues</th>
                <th className="px-4 py-2.5">Transformées</th>
                <th className="px-4 py-2.5">Rejetées</th>
                <th className="px-4 py-2.5">Durée</th>
                <th className="px-4 py-2.5">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {etlRuns.map((run) => (
                <tr key={run.id}>
                  <td className="px-4 py-2.5 font-mono">
                    {run.startedAt.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="px-4 py-2.5">{run.rowsRead}</td>
                  <td className="px-4 py-2.5 font-semibold text-emerald-700">
                    {run.rowsTransformed}
                  </td>
                  <td className="px-4 py-2.5 text-rose-600">{run.rowsRejected}</td>
                  <td className="px-4 py-2.5 font-mono">{run.durationMs} ms</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-md px-2 py-0.5 font-semibold ${
                        run.status === 'SUCCESS'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {run.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* KPI Governance Dictionary (Section 9.3) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Database className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Dictionnaire de Gouvernance des KPI (Section 9.3)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">ID</th>
                <th className="px-5 py-3">Indicateur</th>
                <th className="px-5 py-3">Formule</th>
                <th className="px-5 py-3">Source analytique</th>
                <th className="px-5 py-3">Fréquence</th>
                <th className="px-5 py-3">Propriétaire</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {KPI_DICTIONARY.map((kpi) => (
                <tr key={kpi.id}>
                  <td className="px-5 py-3 font-mono font-semibold text-indigo-700">
                    {kpi.id}
                  </td>
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {kpi.name} ({kpi.unit})
                  </td>
                  <td className="px-5 py-3 font-mono text-[11px] text-slate-600">
                    {kpi.formula}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{kpi.source}</td>
                  <td className="px-5 py-3 text-slate-600">{kpi.refreshRate}</td>
                  <td className="px-5 py-3 font-medium text-slate-700">
                    {kpi.owner}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
