import {
  CheckCircle2,
  KeyRound,
  RotateCcw,
  Server,
  Shield,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { parseJwtPayload } from '../services/auth';

const RBAC_MATRIX = [
  {
    role: 'Auditeur',
    permissions: 'Consulter fournisseurs/transactions, investiguer constats, joindre preuves, accepter/rejeter propositions IA.',
  },
  {
    role: 'Responsable Audit',
    permissions: 'Superviser la charge, affecter les dossiers, valider/rejeter les clôtures, consulter les KPI BI.',
  },
  {
    role: 'Direction',
    permissions: 'Consulter les tableaux de bord exécutifs, tendances et expositions fournisseurs (lecture seule).',
  },
  {
    role: 'Administrateur',
    permissions: 'Gérer les rôles, règles de contrôle, santé microservices et journaux d’audit techniques.',
  },
];

export function AdminPage() {
  const {
    session,
    health,
    refreshHealth,
    auditLogs,
    mode,
    setMode,
    resetDemoData,
  } = useApp();

  const jwtClaims = session?.token ? parseJwtPayload(session.token) : null;

  const services = [
    { name: 'API Gateway', port: 8085, ok: health.gateway },
    { name: 'Supplier Service', port: 8081, ok: health.suppliers },
    { name: 'Transaction Service', port: 8082, ok: health.transactions },
    { name: 'Finding Service', port: 8083, ok: health.findings },
    { name: 'Notification Service', port: 8084, ok: health.notifications },
  ];

  const infraEndpoints = [
    { name: 'Eureka Discovery', port: 8761, href: 'http://localhost:8761' },
    { name: 'Config Server', port: 8888, href: 'http://localhost:8888/actuator/health' },
    { name: 'Kafka UI (KRaft)', port: 8090, href: 'http://localhost:8090' },
    { name: 'Mailpit UI', port: 8025, href: 'http://localhost:8025' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Administration & Observabilité
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Santé des microservices Spring Cloud, matrice RBAC (BF-ADM-02) et journal d’audit (RG-10).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Réinitialiser démo
          </button>
          <button
            type="button"
            onClick={refreshHealth}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Tester les endpoints
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-slate-500 font-medium">Infrastructure :</span>
          {infraEndpoints.map((infra) => (
            <a
              key={infra.name}
              href={infra.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <span>{infra.name}</span>
              <span className="font-mono text-[11px] text-slate-500">:{infra.port}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Microservices Health */}
      <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">
              État de l’architecture microservices
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Mode actif :{' '}
            <strong className="text-slate-800">{mode}</strong>{' '}
            <button
              type="button"
              onClick={() => setMode(mode === 'DEMO' ? 'LIVE' : 'DEMO')}
              className="ml-2 text-indigo-600 underline"
            >
              Basculer vers {mode === 'DEMO' ? 'LIVE' : 'DEMO'}
            </button>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {services.map((svc) => (
            <div
              key={svc.name}
              className={`rounded-xl border p-3.5 ${
                svc.ok
                  ? 'border-emerald-200 bg-emerald-50/40'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-slate-500">
                  :{svc.port}
                </span>
                {svc.ok ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-slate-400" />
                )}
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-900">
                {svc.name}
              </p>
              <p className="text-[11px] text-slate-500">
                {svc.ok ? 'En ligne' : 'Hors ligne'}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-slate-500 font-medium">Infrastructure :</span>
          {infraEndpoints.map((infra) => (
            <a
              key={infra.name}
              href={infra.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <span>{infra.name}</span>
              <span className="font-mono text-[11px] text-slate-500">:{infra.port}</span>
            </a>
          ))}
        </div>
      </div>

      {/* RBAC Matrix */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
          <Shield className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">
            Matrice des Rôles & Habilitations (Moindre privilège — BF-ADM-02)
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {RBAC_MATRIX.map((r) => (
            <div
              key={r.role}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-6 py-3.5 text-sm"
            >
              <span className="font-semibold text-slate-900 w-48 shrink-0">
                {r.role}
              </span>
              <span className="text-xs text-slate-600 flex-1">
                {r.permissions}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-slate-500 font-medium">Infrastructure :</span>
          {infraEndpoints.map((infra) => (
            <a
              key={infra.name}
              href={infra.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <span>{infra.name}</span>
              <span className="font-mono text-[11px] text-slate-500">:{infra.port}</span>
            </a>
          ))}
        </div>
      </div>

      {/* Active JWT Session Inspector */}
      {session && (
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Jeton JWT Actif (Authorization: Bearer)
              </h2>
            </div>
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700">
              {session.source}
            </span>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-[11px] text-emerald-300">
            {JSON.stringify(
              {
                tokenPreview: `${session.token.slice(0, 48)}...`,
                claims: jwtClaims,
              },
              null,
              2
            )}
          </pre>
        </div>
      )}

      {/* Audit Journal (RG-10 / BF-ADM-03) */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-slate-900">
            Journal des Événements d’Audit (RG-10 · RNF-14)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3">Horodatage</th>
                <th className="px-5 py-3">Acteur</th>
                <th className="px-5 py-3">Action</th>
                <th className="px-5 py-3">Ressource</th>
                <th className="px-5 py-3">Corrélation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="px-5 py-3 font-mono text-slate-500">
                    {log.timestamp.replace('T', ' ').slice(0, 19)}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-800">
                    {log.actor}
                  </td>
                  <td className="px-5 py-3 font-mono font-semibold text-indigo-700">
                    {log.action}
                  </td>
                  <td className="px-5 py-3 text-slate-700">{log.resource}</td>
                  <td className="px-5 py-3 font-mono text-slate-400">
                    {log.correlationId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-slate-500 font-medium">Infrastructure :</span>
          {infraEndpoints.map((infra) => (
            <a
              key={infra.name}
              href={infra.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <span>{infra.name}</span>
              <span className="font-mono text-[11px] text-slate-500">:{infra.port}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
