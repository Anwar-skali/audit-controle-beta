import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { Pagination } from '../components/Pagination';
import type { TransactionRequest } from '../types/audit';

const PAGE_SIZE = 15;

interface ParsedCsvRow {
  rowNum: number;
  reference: string;
  supplierId: number;
  amount: number;
  currency: string;
  type: string;
  createdBy: string;
  valid: boolean;
  errors: string[];
}

export function TransactionsPage() {
  const [searchParams] = useSearchParams();
  const initialSupplierId = searchParams.get('supplierId') || 'ALL';

  const {
    transactions,
    suppliers,
    findings,
    createTransaction,
    currentUserName,
    notifyToast,
  } = useApp();

  const supplierMap = useMemo(
    () => new Map(suppliers.map((s) => [s.id, s])),
    [suppliers]
  );

  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState(initialSupplierId);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const [form, setForm] = useState<TransactionRequest>({
    reference: '',
    supplierId: suppliers[0]?.id || 1,
    amount: 0,
    currency: 'EUR',
    type: 'INVOICE',
    createdBy: currentUserName.split(' (')[0],
    status: 'PENDING',
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // CSV Import State (BF-TRA-03)
  const [csvRows, setCsvRows] = useState<ParsedCsvRow[]>([]);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (supplierFilter !== 'ALL' && String(t.supplierId) !== supplierFilter)
        return false;
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && t.type !== typeFilter) return false;
      if (!q) return true;
      const supName = supplierMap.get(t.supplierId)?.name.toLowerCase() || '';
      return (
        t.reference.toLowerCase().includes(q) ||
        supName.includes(q) ||
        t.createdBy.toLowerCase().includes(q)
      );
    });
  }, [transactions, supplierFilter, statusFilter, typeFilter, search, supplierMap]);

  useEffect(() => {
    setPage(1);
  }, [search, supplierFilter, statusFilter, typeFilter]);

  const paginatedTransactions = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.reference.trim()) {
      setFormError('La référence est obligatoire.');
      return;
    }
    if (Number(form.amount) <= 0) {
      setFormError('Le montant doit être supérieur à 0.');
      return;
    }
    if (form.currency.trim().length !== 3) {
      setFormError('La devise doit être un code ISO de 3 lettres (EUR, USD, MAD).');
      return;
    }
    setSubmitting(true);
    try {
      await createTransaction({
        ...form,
        currency: form.currency.toUpperCase(),
      });
      notifyToast('success', `Transaction ${form.reference} enregistrée.`);
      setCreateOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur création');
    } finally {
      setSubmitting(false);
    }
  };

  const parseCsvContent = (text: string, name: string) => {
    setCsvFileName(name);
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      setCsvRows([]);
      notifyToast('error', 'Le fichier CSV doit contenir un en-tête et au moins une ligne.');
      return;
    }

    const existingRefs = new Set(transactions.map((t) => t.reference.toLowerCase()));
    const seenInFile = new Set<string>();
    const separator = lines[0].includes(';') ? ';' : ',';

    const parsed: ParsedCsvRow[] = lines.slice(1).map((line, idx) => {
      const cols = line.split(separator).map((c) => c.trim());
      const [reference = '', supIdRaw = '', amountRaw = '', currency = '', type = '', createdBy = 'import.csv'] = cols;
      const supplierId = Number(supIdRaw);
      const amount = Number(amountRaw);
      const errors: string[] = [];

      if (!reference) errors.push('Référence manquante');
      if (existingRefs.has(reference.toLowerCase())) errors.push('Référence déjà existante');
      if (seenInFile.has(reference.toLowerCase())) errors.push('Doublon dans le fichier');
      if (reference) seenInFile.add(reference.toLowerCase());

      const sup = supplierMap.get(supplierId);
      if (!sup) {
        errors.push(`Fournisseur #${supIdRaw || '?'} inexistant`);
      } else if (sup.status !== 'ACTIVE') {
        errors.push(`Fournisseur ${sup.status} (RG-01)`);
      }

      if (Number.isNaN(amount) || amount <= 0) errors.push('Montant invalide (<= 0)');
      if (currency.length !== 3) errors.push('Devise ISO 3 lettres requise');
      if (!type) errors.push('Type requis');

      return {
        rowNum: idx + 2,
        reference,
        supplierId,
        amount: Number.isNaN(amount) ? 0 : amount,
        currency: currency.toUpperCase(),
        type: type.toUpperCase(),
        createdBy: createdBy || 'import.csv',
        valid: errors.length === 0,
        errors,
      };
    });

    setCsvRows(parsed);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      parseCsvContent(String(reader.result || ''), file.name);
    };
    reader.readAsText(file);
  };

  const loadSampleCsv = () => {
    const sample = [
      'reference,supplierId,amount,currency,type,createdBy',
      'FAC-2026-0991,1,15400.00,EUR,INVOICE,import.erp',
      'FAC-2026-0992,2,72500.00,EUR,PAYMENT,import.erp',
      'FAC-2026-0993,4,12000.00,USD,INVOICE,import.erp',
      'FAC-2026-0994,999,-50,EU,INVOICE,import.erp',
    ].join('\n');
    parseCsvContent(sample, 'exemple_transactions_2026.csv');
  };

  const handleConfirmImport = async () => {
    const validRows = csvRows.filter((r) => r.valid);
    if (validRows.length === 0) return;
    setImporting(true);
    let importedCount = 0;
    for (const row of validRows) {
      try {
        await createTransaction(
          {
            reference: row.reference,
            supplierId: row.supplierId,
            amount: row.amount,
            currency: row.currency,
            type: row.type,
            createdBy: row.createdBy,
            status: 'PENDING',
          },
          `csv-${row.reference}`
        );
        importedCount++;
      } catch {
        // skip failed rows
      }
    }
    setImporting(false);
    setImportOpen(false);
    setCsvRows([]);
    setCsvFileName(null);
    notifyToast(
      'success',
      `Import terminé : ${importedCount} ligne(s) intégrée(s), ${
        csvRows.length - validRows.length
      } ligne(s) rejetée(s).`
    );
  };

  const handleExportCsv = () => {
    const headers = [
      'id',
      'reference',
      'supplierId',
      'supplierName',
      'amount',
      'currency',
      'type',
      'transactionDate',
      'createdBy',
      'status',
    ];
    const rows = filtered.map((t) => [
      t.id,
      t.reference,
      t.supplierId,
      `"${supplierMap.get(t.supplierId)?.name || ''}"`,
      t.amount,
      t.currency,
      t.type,
      t.transactionDate,
      t.createdBy,
      t.status,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transactions_audit_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notifyToast('info', `${filtered.length} transactions exportées en CSV.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Transactions Financières
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Suivi des flux, import CSV avec contrôle qualité (BF-TRA-03) et accès aux détails enrichis V4.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Exporter CSV
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <Upload className="h-4 w-4" />
            Importer CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setForm({
                reference: '',
                supplierId: suppliers[0]?.id || 1,
                amount: 0,
                currency: 'EUR',
                type: 'INVOICE',
                createdBy: currentUserName.split(' (')[0],
                status: 'PENDING',
              });
              setFormError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Nouvelle transaction
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white p-4 border border-slate-200/80 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Référence, fournisseur..."
            className="w-full rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={supplierFilter}
          onChange={(e) => setSupplierFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">Tous les fournisseurs</option>
          {suppliers.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">Tous les types</option>
          <option value="INVOICE">INVOICE (Facture)</option>
          <option value="PAYMENT">PAYMENT (Paiement)</option>
          <option value="TRANSFER">TRANSFER (Virement)</option>
          <option value="CREDIT_NOTE">CREDIT_NOTE (Avoir)</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
        >
          <option value="ALL">Tous les statuts</option>
          <option value="PENDING">PENDING</option>
          <option value="APPROVED">APPROVED</option>
          <option value="FLAGGED">FLAGGED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Référence</th>
                <th className="px-5 py-3.5">Fournisseur</th>
                <th className="px-5 py-3.5">Type</th>
                <th className="px-5 py-3.5">Montant</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Statut</th>
                <th className="px-5 py-3.5">Constats</th>
                <th className="px-5 py-3.5 text-right">Détail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginatedTransactions.map((tx) => {
                const sup = supplierMap.get(tx.supplierId);
                const txFindings = findings.filter((f) => f.transactionId === tx.id);
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4">
                      <Link
                        to={`/transactions/${tx.id}`}
                        className="font-mono text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        {tx.reference}
                      </Link>
                      <div className="text-[11px] text-slate-400">
                        par {tx.createdBy}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-900">
                        {sup?.name || `Fournisseur #${tx.supplierId}`}
                      </div>
                      {sup && sup.status !== 'ACTIVE' && (
                        <span className="text-[11px] font-medium text-rose-600">
                          Tiers {sup.status}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-600">
                      {tx.type}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900 whitespace-nowrap">
                      {Number(tx.amount).toLocaleString('fr-FR', {
                        minimumFractionDigits: 2,
                      })}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        {tx.currency}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500 whitespace-nowrap">
                      {tx.transactionDate.slice(0, 10)}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="px-5 py-4">
                      {txFindings.length > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                          {txFindings.length} alerte{txFindings.length > 1 ? 's' : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">RAS</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/transactions/${tx.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Examiner
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Pagination
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          currentPage={page}
          onPageChange={setPage}
        />
      </div>

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Nouvelle transaction"
        subtitle="Validation fournisseur distante (V4) & contrôle d'idempotence (V6)"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Référence unique *
              </label>
              <input
                type="text"
                required
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                placeholder="Ex: FAC-2026-0950"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fournisseur *
              </label>
              <select
                value={form.supplierId}
                onChange={(e) =>
                  setForm({ ...form, supplierId: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    #{s.id} — {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Montant *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.amount || ''}
                onChange={(e) =>
                  setForm({ ...form, amount: Number(e.target.value) })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Devise (ISO 3) *
              </label>
              <input
                type="text"
                maxLength={3}
                minLength={3}
                required
                value={form.currency}
                onChange={(e) =>
                  setForm({ ...form, currency: e.target.value.toUpperCase() })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Type *
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm bg-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="INVOICE">INVOICE</option>
                <option value="PAYMENT">PAYMENT</option>
                <option value="TRANSFER">TRANSFER</option>
                <option value="CREDIT_NOTE">CREDIT_NOTE</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Saisi par *
            </label>
            <input
              type="text"
              required
              value={form.createdBy}
              onChange={(e) => setForm({ ...form, createdBy: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {submitting ? 'Enregistrement...' : 'Créer la transaction'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Wizard Modal (BF-TRA-03) */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import CSV avec contrôle qualité (BF-TRA-03)"
        subtitle="Colonnes attendues : reference, supplierId, amount, currency, type, createdBy"
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-100 p-2.5 text-indigo-600">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {csvFileName || 'Sélectionner un fichier CSV'}
                </p>
                <p className="text-xs text-slate-500">
                  Prévisualisation, validation RG-01/RG-02 et rapport d’erreurs avant intégration.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadSampleCsv}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Charger exemple
              </button>
              <label className="cursor-pointer rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700">
                Choisir fichier
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {csvRows.length > 0 && (
            <>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {csvRows.filter((r) => r.valid).length} ligne(s) conforme(s)
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4" />
                  {csvRows.filter((r) => !r.valid).length} ligne(s) rejetée(s)
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0">
                    <tr>
                      <th className="px-3 py-2">Ligne</th>
                      <th className="px-3 py-2">Référence</th>
                      <th className="px-3 py-2">Tiers</th>
                      <th className="px-3 py-2">Montant</th>
                      <th className="px-3 py-2">Validation qualité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {csvRows.map((row) => (
                      <tr
                        key={row.rowNum}
                        className={row.valid ? 'bg-white' : 'bg-rose-50/50'}
                      >
                        <td className="px-3 py-2 font-mono">L{row.rowNum}</td>
                        <td className="px-3 py-2 font-mono font-medium">
                          {row.reference || '—'}
                        </td>
                        <td className="px-3 py-2">#{row.supplierId || '?'}</td>
                        <td className="px-3 py-2">
                          {row.amount} {row.currency}
                        </td>
                        <td className="px-3 py-2">
                          {row.valid ? (
                            <span className="text-emerald-700 font-medium">
                              Acceptée
                            </span>
                          ) : (
                            <span className="text-rose-700">
                              {row.errors.join(' · ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Fermer
                </button>
                <button
                  type="button"
                  disabled={
                    importing || csvRows.filter((r) => r.valid).length === 0
                  }
                  onClick={handleConfirmImport}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {importing
                    ? 'Intégration...'
                    : `Importer ${csvRows.filter((r) => r.valid).length} ligne(s) valide(s)`}
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
