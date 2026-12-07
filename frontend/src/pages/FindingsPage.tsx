import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import type { FindingRequest, Severity } from '../types/audit';

const PAGE_SIZE = 15;

export function FindingsPage() {
  const {
    findings,
    transactions,
    suppliers,
    workflowMeta,
    createFinding,
    notifyToast,
  } = useApp();

  const txMap = useMemo(
    () => new Map(transactions.map((t) => [t.id, t])),
    [transactions]
  );
  const supMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers]
  );

  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FindingRequest>({
    transactionId: transactions[0]?.id || 101,
    controlCode: 'CTL-MANUEL-01',
    severity: 'HIGH',
    description: '',
    status: 'OPEN',
  });
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      if (severityFilter !== 'ALL' && f.severity !== severityFilter) return false;
      if (statusFilter !== 'ALL' && f.status !== statusFilter) return false;
      if (!q) return true;
      const tx = txMap.get(f.transactionId);
      const sup = tx ? supMap.get(tx.supplierId) : undefined;
      return (
        f.controlCode.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        (tx?.reference.toLowerCase().includes(q) ?? false) ||
        (sup?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [findings, severityFilter, statusFilter, search, txMap, supMap]);

  useEffect(() => {
    setPage(1);
  }, [search, severityFilter, statusFilter]);

  const paginatedFindings = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.description.trim()) {
      setFormError('La description est obligatoire.');
      return;
    }
    try {
      const created = await createFinding(form);
      notifyToast('success', `Constat #${created.id} créé et notifié.`);
      setModalOpen(false);
      setForm({
        ...form,
        description: '',
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur création constat');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Constats & Espace Auditeur
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Investigation des anomalies, preuves, commentaires et assistance IA responsable (BF-CON-01..06).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm({
              transactionId: transactions[0]?.id || 101,
              controlCode: 'CTL-MANUEL-01',
              severity: 'HIGH',
              description: '',
              status: 'OPEN',
            });
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Nouveau constat
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par code contrôle, référence transaction, fournisseur..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
        >
          <option value="ALL">Toutes gravités</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
        >
          <option value="ALL">Tous statuts</option>
          <option value="OPEN">OUVERT</option>
          <option value="IN_PROGRESS">EN COURS</option>
          <option value="PENDING_VALIDATION">À VALIDER</option>
          <option value="CLOSED">CLÔTURÉ</option>
          <option value="REJECTED">REJETÉ</option>
        </select>
      </div>

      {/* List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-12 text-center border border-slate-200 text-slate-500">
            <AlertTriangle className="h-8 w-8 text-slate-300 mx-auto mb-2" />
            Aucun constat ne correspond aux critères sélectionnés.
          </div>
        ) : (
          paginatedFindings.map((f) => {
            const tx = txMap.get(f.transactionId);
            const sup = tx ? supMap.get(tx.supplierId) : undefined;
            const meta = workflowMeta[f.id];
            return (
              <Link
                key={f.id}
                to={`/findings/${f.id}`}
                className="block rounded-2xl bg-white p-5 border border-slate-200/80 shadow-xs hover:border-indigo-300 hover:shadow-md transition-all"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-slate-800">
                        CONSTAT #{f.id}
                      </span>
                      <span className="font-mono text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                        {f.controlCode}
                      </span>
                      <SeverityBadge severity={f.severity} />
                      <StatusBadge status={f.status} />
                    </div>

                    <p className="text-sm text-slate-800 font-medium">
                      {f.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span>
                        Transaction :{' '}
                        <strong className="font-mono text-slate-700">
                          {tx?.reference || `#${f.transactionId}`}
                        </strong>
                      </span>
                      {sup && (
                        <span>
                          Tiers : <strong className="text-slate-700">{sup.name}</strong>
                        </span>
                      )}
                      {tx && (
                        <span>
                          Montant :{' '}
                          <strong className="text-slate-700">
                            {Number(tx.amount).toLocaleString('fr-FR')} {tx.currency}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between lg:flex-col lg:items-end gap-2 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-slate-100">
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3.5 w-3.5" />
                        {meta?.assignedTo || 'Non affecté'}
                      </span>
                      {meta?.dueDate && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Échéance {meta.dueDate}
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                      Investiguer le dossier
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })
        )}
      </div>

      {filtered.length > PAGE_SIZE && (
        <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
          <Pagination
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            currentPage={page}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create Finding Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Créer un constat d'audit"
        subtitle="Conforme à FindingRequestDTO (finding-service)"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 ring-1 ring-rose-200">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Transaction concernée *
            </label>
            <select
              value={form.transactionId}
              onChange={(e) =>
                setForm({ ...form, transactionId: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              {transactions.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.id} — {t.reference} ({Number(t.amount).toLocaleString('fr-FR')}{' '}
                  {t.currency})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Code contrôle *
              </label>
              <input
                type="text"
                required
                value={form.controlCode}
                onChange={(e) => setForm({ ...form, controlCode: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Gravité *
              </label>
              <select
                value={form.severity}
                onChange={(e) =>
                  setForm({ ...form, severity: e.target.value as Severity })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description *
            </label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Créer le constat
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
