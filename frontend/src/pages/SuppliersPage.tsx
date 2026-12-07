import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Edit3,
  Plus,
  Power,
  Search,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import type { Supplier, SupplierRequest } from '../types/audit';

const PAGE_SIZE = 15;

const EMPTY_FORM: SupplierRequest = {
  name: '',
  taxId: '',
  country: 'Maroc',
  bankAccount: '',
  status: 'ACTIVE',
};

export function SuppliersPage() {
  const {
    suppliers,
    transactions,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    notifyToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [confirmDeleteSupplier, setConfirmDeleteSupplier] = useState<Supplier | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState<SupplierRequest>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const countries = useMemo(
    () => Array.from(new Set(suppliers.map((s) => s.country))).sort(),
    [suppliers]
  );

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (countryFilter !== 'ALL' && s.country !== countryFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.taxId.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q)
      );
    });
  }, [suppliers, search, statusFilter, countryFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, countryFilter]);

  const paginatedSuppliers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredSuppliers.slice(start, start + PAGE_SIZE);
  }, [filteredSuppliers, page]);

  const openCreateModal = () => {
    setEditingSupplier(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (supplier: Supplier) => {
    setEditingSupplier(supplier);
    setForm({
      name: supplier.name,
      taxId: supplier.taxId,
      country: supplier.country,
      bankAccount: supplier.bankAccount,
      status: supplier.status,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim() || !form.taxId.trim() || !form.country.trim() || !form.bankAccount.trim()) {
      setFormError('Tous les champs obligatoires doivent être renseignés.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, form);
        notifyToast('success', `Fournisseur "${form.name}" mis à jour.`);
      } else {
        await createSupplier(form);
        notifyToast('success', `Fournisseur "${form.name}" créé.`);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (supplier: Supplier) => {
    const nextStatus = supplier.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await updateSupplier(supplier.id, {
        name: supplier.name,
        taxId: supplier.taxId,
        country: supplier.country,
        bankAccount: supplier.bankAccount,
        status: nextStatus,
      });
      notifyToast(
        'info',
        `Fournisseur "${supplier.name}" passé au statut ${nextStatus}.`
      );
    } catch (err) {
      notifyToast(
        'error',
        err instanceof Error ? err.message : 'Impossible de changer le statut'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteSupplier) return;
    setDeleting(true);
    try {
      await deleteSupplier(confirmDeleteSupplier.id);
      notifyToast('success', `Fournisseur "${confirmDeleteSupplier.name}" supprimé.`);
      setConfirmDeleteSupplier(null);
    } catch (err) {
      notifyToast(
        'error',
        err instanceof Error ? err.message : 'Erreur lors de la suppression'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Référentiel Fournisseurs
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Gestion des tiers, unicité fiscale (taxId) et contrôle de statut actif (BF-FOU-01..04).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Nouveau fournisseur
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
            placeholder="Rechercher par raison sociale, identifiant fiscal, pays..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <select
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">Tous les pays</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">Tous les statuts</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="BLOCKED">BLOCKED</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Fournisseur</th>
                <th className="px-5 py-3.5">Identifiant fiscal</th>
                <th className="px-5 py-3.5">Pays</th>
                <th className="px-5 py-3.5">IBAN / Compte</th>
                <th className="px-5 py-3.5">Statut</th>
                <th className="px-5 py-3.5">Opérations</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredSuppliers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    <Building2 className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    Aucun fournisseur ne correspond aux filtres.
                  </td>
                </tr>
              ) : (
                paginatedSuppliers.map((sup) => {
                  const txCount = transactions.filter(
                    (t) => t.supplierId === sup.id
                  ).length;
                  return (
                    <tr
                      key={sup.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">
                          {sup.name}
                        </div>
                        <div className="text-xs text-slate-400 font-mono">
                          ID #{sup.id}
                        </div>
                      </td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-700">
                        {sup.taxId}
                      </td>
                      <td className="px-5 py-4 text-slate-700">{sup.country}</td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-500 max-w-[200px] truncate">
                        {sup.bankAccount}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge status={sup.status} />
                      </td>
                      <td className="px-5 py-4">
                        <Link
                          to={`/transactions?supplierId=${sup.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {txCount} transaction{txCount > 1 ? 's' : ''}
                          <ArrowUpRight className="h-3 w-3" />
                        </Link>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(sup)}
                            title={
                              sup.status === 'ACTIVE' ? 'Désactiver' : 'Activer'
                            }
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(sup)}
                            title="Modifier"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSupplier(sup)}
                            title="Supprimer"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={filteredSuppliers.length}
          pageSize={PAGE_SIZE}
          currentPage={page}
          onPageChange={setPage}
        />
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={confirmDeleteSupplier !== null}
        onClose={() => !deleting && setConfirmDeleteSupplier(null)}
        title="Confirmer la suppression"
        subtitle="Cette action est irréversible."
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Voulez-vous vraiment supprimer le fournisseur{' '}
            <strong className="text-slate-900">{confirmDeleteSupplier?.name}</strong> (
            <span className="font-mono text-xs">{confirmDeleteSupplier?.taxId}</span>) ?
          </p>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmDeleteSupplier(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {deleting ? 'Suppression...' : 'Supprimer'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSupplier ? 'Modifier le fournisseur' : 'Créer un fournisseur'}
        subtitle="Conforme au contrat SupplierRequestDTO (supplier-service)"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Raison sociale *
            </label>
            <input
              type="text"
              maxLength={150}
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex: Atlas Logistique SARL"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Identifiant fiscal (taxId) *
              </label>
              <input
                type="text"
                maxLength={50}
                required
                value={form.taxId}
                onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                placeholder="Ex: MA-ICE-001849201"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pays *
              </label>
              <input
                type="text"
                maxLength={100}
                required
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder="Ex: Maroc"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Coordonnées bancaires (IBAN) *
            </label>
            <input
              type="text"
              maxLength={100}
              required
              value={form.bankAccount}
              onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
              placeholder="Ex: MA64 011 780 00001234567890 12"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Statut
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
              <option value="BLOCKED">BLOCKED</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting
                ? 'Enregistrement...'
                : editingSupplier
                ? 'Mettre à jour'
                : 'Créer le fournisseur'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
