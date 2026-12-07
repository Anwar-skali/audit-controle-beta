import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Play,
  Sliders,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/api';
import { runDeterministicControls } from '../services/controlEngine';
import { SeverityBadge } from '../components/Badge';
import type { DetectedAnomaly, MlAnomalyDetectionResponse } from '../types/audit';

export function ControlsPage() {
  const {
    transactions,
    suppliers,
    findings,
    controlRules,
    controlLogs,
    toggleControlRule,
    updateRuleThreshold,
    recordControlExecution,
    createFinding,
    currentUserName,
    notifyToast,
  } = useApp();

  const [lastAnomalies, setLastAnomalies] = useState<DetectedAnomaly[]>(() =>
    runDeterministicControls(transactions, suppliers, findings, controlRules)
  );
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [mlResult, setMlResult] = useState<MlAnomalyDetectionResponse | null>(null);
  const [mlLoading, setMlLoading] = useState(false);

  const handleRunMl = async () => {
    setMlLoading(true);
    try {
      const res = await backendApi.runMlAnomalyDetection({
        transactions,
        suppliers,
        findings,
      });
      setMlResult(res);
      notifyToast('success', res.summary);
    } catch (err) {
      notifyToast(
        'error',
        err instanceof Error
          ? `Service ML FastAPI (:8086) indisponible : ${err.message}`
          : 'Service ML indisponible'
      );
    } finally {
      setMlLoading(false);
    }
  };

  // Keep alreadyHasFinding fresh when findings change
  const enrichedAnomalies = useMemo(() => {
    const keys = new Set(findings.map((f) => `${f.transactionId}:${f.controlCode}`));
    return lastAnomalies.map((a) => ({
      ...a,
      alreadyHasFinding:
        keys.has(`${a.transactionId}:${a.ruleCode}`) || a.alreadyHasFinding,
    }));
  }, [lastAnomalies, findings]);

  const handleRunEngine = () => {
    const detected = runDeterministicControls(
      transactions,
      suppliers,
      findings,
      controlRules
    );
    setLastAnomalies(detected);
    recordControlExecution({
      executedBy: currentUserName,
      rulesApplied: controlRules.filter((r) => r.enabled).length,
      transactionsScanned: transactions.length,
      anomaliesDetected: detected.length,
      status: detected.length > 0 ? 'WARNING' : 'SUCCESS',
    });
    notifyToast(
      detected.length > 0 ? 'info' : 'success',
      `Contrôle continu exécuté : ${transactions.length} transactions analysées, ${detected.length} anomalie(s) détectée(s).`
    );
  };

  const handleCreateFindingFromAnomaly = async (anomaly: DetectedAnomaly) => {
    setCreatingId(anomaly.id);
    try {
      const created = await createFinding({
        transactionId: anomaly.transactionId,
        controlCode: anomaly.ruleCode,
        severity: anomaly.severity,
        description: `[${anomaly.ruleName}] ${anomaly.explanation} (Opération ${anomaly.transactionRef}, ${anomaly.supplierName})`,
      });
      setLastAnomalies((prev) =>
        prev.map((a) =>
          a.id === anomaly.id ? { ...a, alreadyHasFinding: true } : a
        )
      );
      notifyToast(
        'success',
        `Constat #${created.id} généré pour ${anomaly.transactionRef} et alerte publiée.`
      );
    } catch (err) {
      notifyToast(
        'error',
        err instanceof Error ? err.message : 'Impossible de créer le constat'
      );
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Moteur de Contrôle Continu
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Règles déterministes paramétrables : doublons, seuils, statuts tiers et cohérence des dates (BF-CTL-01..05).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={mlLoading}
            onClick={handleRunMl}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60 transition-colors"
          >
            <BrainCircuit className="h-4 w-4" />
            {mlLoading ? 'Scoring ML...' : 'Scoring ML & Loi de Benford'}
          </button>
          <button
            type="button"
            onClick={handleRunEngine}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <Play className="h-4 w-4" />
            Exécuter les contrôles ({transactions.length} op.)
          </button>
        </div>
      </div>

      {/* Rules Configuration */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Règles de contrôle configurées
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            {controlRules.filter((r) => r.enabled).length} / {controlRules.length}{' '}
            actives
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {controlRules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-6 py-4"
            >
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                    {rule.code}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">
                    {rule.name}
                  </span>
                  <SeverityBadge severity={rule.severity} />
                </div>
                <p className="text-xs text-slate-500">{rule.description}</p>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                {typeof rule.thresholdAmount === 'number' && (
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500">Seuil :</label>
                    <input
                      type="number"
                      min={1000}
                      step={1000}
                      value={rule.thresholdAmount}
                      onChange={(e) =>
                        updateRuleThreshold(rule.id, Number(e.target.value))
                      }
                      className="w-28 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-mono text-right focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => toggleControlRule(rule.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    rule.enabled
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {rule.enabled ? 'Activée' : 'Désactivée'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detected Anomalies */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Anomalies détectées ({enrichedAnomalies.length})
            </h2>
            <p className="text-xs text-slate-500">
              RG-03 : une anomalie déclenche une alerte ; elle ne prouve pas une fraude sans investigation.
            </p>
          </div>
          <AlertTriangle className="h-4 w-4 text-amber-500" />
        </div>

        <div className="divide-y divide-slate-100">
          {enrichedAnomalies.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto mb-2" />
              Aucune anomalie détectée avec les seuils actuels.
            </div>
          ) : (
            enrichedAnomalies.map((anomaly) => (
              <div
                key={anomaly.id}
                className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-6 py-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-indigo-700">
                      {anomaly.ruleCode}
                    </span>
                    <SeverityBadge severity={anomaly.severity} />
                    <span className="font-mono text-xs text-slate-700">
                      {anomaly.transactionRef}
                    </span>
                    <span className="text-xs text-slate-500">
                      · {anomaly.supplierName} (
                      {anomaly.amount.toLocaleString('fr-FR')} {anomaly.currency})
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{anomaly.explanation}</p>
                </div>

                <div className="shrink-0">
                  {anomaly.alreadyHasFinding ? (
                    <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Constat existant
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={creatingId === anomaly.id}
                      onClick={() => handleCreateFindingFromAnomaly(anomaly)}
                      className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                    >
                      {creatingId === anomaly.id
                        ? 'Création...'
                        : 'Transformer en constat'}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ML Anomaly Detection & Benford's Law Results */}
      {mlResult && (
        <div className="rounded-2xl bg-white border border-indigo-200/80 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-indigo-100 bg-indigo-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-indigo-600" />
                Détection Statistique & ML (Isolation Forest + Loi de Benford)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">{mlResult.summary}</p>
            </div>
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-mono font-semibold text-indigo-800">
              Benford MAD: {mlResult.benfordMad}% · {mlResult.benfordConformity}
            </span>
          </div>

          <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Top Transactions Scorées (Isolation Forest)
              </h3>
              <div className="space-y-2">
                {mlResult.transactionScores.slice(0, 5).map((tx) => (
                  <div
                    key={tx.transactionId}
                    className={`rounded-xl border p-3 text-xs ${
                      tx.isMlOutlier
                        ? 'border-rose-200 bg-rose-50/40'
                        : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span className="font-mono text-slate-900">
                        {tx.reference} · {tx.supplierName}
                      </span>
                      <span
                        className={`font-mono px-2 py-0.5 rounded-full ${
                          tx.mlRiskScore >= 70
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        Score {tx.mlRiskScore}/100
                      </span>
                    </div>
                    <p className="text-slate-600 mt-1">{tx.reasons.join(' · ')}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Scoring de Risque Fournisseurs
              </h3>
              <div className="space-y-2">
                {mlResult.supplierRiskScores.slice(0, 5).map((sup) => (
                  <div
                    key={sup.supplierId}
                    className="rounded-xl border border-slate-200 p-3 text-xs flex items-center justify-between"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{sup.supplierName}</p>
                      <p className="text-slate-500">
                        Statut: {sup.status} · {sup.transactionCount} op. · {sup.findingCount} constat(s)
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-slate-900 block">
                        {sup.riskScore}/100
                      </span>
                      <SeverityBadge severity={sup.riskLevel} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Execution History (BF-CTL-05) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Activity className="h-4 w-4 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-900">
            Historique des exécutions (BF-CTL-05)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Date / Heure</th>
                <th className="px-5 py-3">Déclencheur</th>
                <th className="px-5 py-3">Règles</th>
                <th className="px-5 py-3">Transactions</th>
                <th className="px-5 py-3">Anomalies</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {controlLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 font-mono text-slate-700">
                    {log.executedAt.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="px-5 py-3 text-slate-700">{log.executedBy}</td>
                  <td className="px-5 py-3">{log.rulesApplied}</td>
                  <td className="px-5 py-3">{log.transactionsScanned}</td>
                  <td className="px-5 py-3 font-semibold text-amber-700">
                    {log.anomaliesDetected}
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
