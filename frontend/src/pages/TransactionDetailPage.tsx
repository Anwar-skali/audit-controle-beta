import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/api';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import type { Severity, TransactionDetail } from '../types/audit';

export function TransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const txId = Number(id);

  const {
    mode,
    transactions,
    suppliers,
    findings,
    createFinding,
    notifyToast,
  } = useApp();

  const [detail, setDetail] = useState<TransactionDetail | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [controlCode, setControlCode] = useState('CTL-MANUEL-01');
  const [severity, setSeverity] = useState<Severity>('HIGH');
  const [description, setDescription] = useState('');

  useEffect(() => {
    const localTx = transactions.find((t) => t.id === txId);
    if (mode === 'LIVE') {
      backendApi
        .getTransactionDetails(txId)
        .then(setDetail)
        .catch(() => {
          if (localTx) {
            setDetail({
              ...localTx,
              supplier: suppliers.find((s) => s.id === localTx.supplierId) || null,
            });
          }
        });
    } else if (localTx) {
      setDetail({
        ...localTx,
        supplier: suppliers.find((s) => s.id === localTx.supplierId) || null,
      });
    }
  }, [txId, mode, transactions, suppliers]);

  if (!detail) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center border border-slate-200">
        <p className="text-sm text-slate-500">Transaction #{id} introuvable.</p>
        <Link
          to="/transactions"
          className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Retour aux transactions
        </Link>
      </div>
    );
  }

  const linkedFindings = findings.filter((f) => f.transactionId === detail.id);

  const handleCreateFinding = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await createFinding({
        transactionId: detail.id,
        controlCode,
        severity,
        description,
      });
      notifyToast('success', `Constat #${created.id} créé et notifié.`);
      setModalOpen(false);
      navigate(`/findings/${created.id}`);
    } catch (err) {
      notifyToast(
        'error',
        err instanceof Error ? err.message : 'Erreur création constat'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/transactions"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900 font-mono">
                {detail.reference}
              </h1>
              <StatusBadge status={detail.status} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Détail enrichi V4 (Transaction + Référentiel Fournisseur)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
        >
          <Plus className="h-4 w-4" />
          Déclarer un constat
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Données Transaction (transaction-service)
          </h2>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Montant</dt>
              <dd className="font-bold text-lg text-slate-900">
                {Number(detail.amount).toLocaleString('fr-FR', {
                  minimumFractionDigits: 2,
                })}{' '}
                {detail.currency}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Type d’opération</dt>
              <dd className="font-mono font-medium text-slate-800">{detail.type}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Date opération</dt>
              <dd className="text-slate-700">{detail.transactionDate}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Saisi par</dt>
              <dd className="text-slate-700">{detail.createdBy}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Fournisseur Associé (OpenFeign → supplier-service)
            </h2>
            <Building2 className="h-4 w-4 text-slate-400" />
          </div>
          {detail.supplier ? (
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-slate-400">Raison sociale</dt>
                <dd className="font-semibold text-slate-900">
                  {detail.supplier.name}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Statut tiers</dt>
                <dd className="mt-0.5">
                  <StatusBadge status={detail.supplier.status} />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Identifiant fiscal</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {detail.supplier.taxId}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Pays</dt>
                <dd className="text-slate-700">{detail.supplier.country}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-400">IBAN / Compte bancaire</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {detail.supplier.bankAccount}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-rose-600">
              Fournisseur #{detail.supplierId} indisponible ou non résolu.
            </p>
          )}
        </div>
      </div>

      {/* Linked Findings */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Constats d’audit rattachés ({linkedFindings.length})
          </h2>
          <AlertTriangle className="h-4 w-4 text-slate-400" />
        </div>
        <div className="divide-y divide-slate-100">
          {linkedFindings.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">
              Aucun constat enregistré pour cette transaction.
            </p>
          ) : (
            linkedFindings.map((f) => (
              <Link
                key={f.id}
                to={`/findings/${f.id}`}
                className="flex items-center justify-between px-6 py-4 hover:bg-slate-50"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold">
                      Constat #{f.id} · {f.controlCode}
                    </span>
                    <SeverityBadge severity={f.severity} />
                    <StatusBadge status={f.status} />
                  </div>
                  <p className="text-sm text-slate-600">{f.description}</p>
                </div>
                <span className="text-xs font-semibold text-indigo-600">
                  Ouvrir dossier →
                </span>
              </Link>
            ))
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Créer un constat sur ${detail.reference}`}
        subtitle="Publie automatiquement un événement FindingCreated (Apache Kafka V7)"
      >
        <form onSubmit={handleCreateFinding} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Code contrôle *
              </label>
              <input
                type="text"
                required
                value={controlCode}
                onChange={(e) => setControlCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Gravité *
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity)}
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
              Description de l’anomalie *
            </label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Décrivez l'anomalie détectée et les éléments justificatifs attendus..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Créer le constat
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
