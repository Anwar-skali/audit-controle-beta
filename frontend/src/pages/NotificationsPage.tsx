import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ExternalLink, Mail, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SeverityBadge, StatusBadge } from '../components/Badge';

export function NotificationsPage() {
  const { notifications } = useApp();
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notifications;
    return notifications.filter(
      (n) =>
        (n.subject ?? '').toLowerCase().includes(q) ||
        (n.recipientEmail ?? '').toLowerCase().includes(q) ||
        (n.controlCode ?? '').toLowerCase().includes(q)
    );
  }, [notifications, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Historique des Notifications
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Alertes asynchrones Apache Kafka (NotificationEmailRequestedEvent) consommées par notification-service (BF-NOT-01..04).
          </p>
        </div>

        <a
          href="http://localhost:8025"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Mail className="h-4 w-4 text-indigo-600" />
          Ouvrir Mailpit UI (:8025)
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer par destinataire, code contrôle ou objet..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-10 text-center border border-slate-200 text-sm text-slate-500">
            <Bell className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            Aucune notification enregistrée.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <SeverityBadge severity={n.severity} />
                  <StatusBadge status={n.status} />
                  <span className="font-mono text-xs text-slate-500">
                    {n.controlCode ?? '—'}
                  </span>
                  <span className="text-xs text-slate-400">
                    → {n.recipientEmail ?? '—'}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">
                  {n.subject ?? 'Notification sans objet'}
                </h3>
                <p className="text-xs text-slate-600">{n.message ?? ''}</p>
              </div>

              <div className="flex flex-col sm:items-end gap-2 shrink-0 text-xs">
                <span className="font-mono text-slate-400">
                  {n.sentAt ? n.sentAt.replace('T', ' ').slice(0, 19) : '—'}
                </span>
                {n.findingId != null && (
                  <Link
                    to={`/findings/${n.findingId}`}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Voir Constat #{n.findingId} →
                  </Link>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
