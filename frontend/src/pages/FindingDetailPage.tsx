import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bot,
  Check,
  FileText,
  MessageSquare,
  Paperclip,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { backendApi } from '../services/api';
import { generateResponsibleAiAnalysis } from '../services/aiAssistant';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import type {
  AiAnalysisResult,
  FindingDetail,
  FindingEvidence,
  Severity,
} from '../types/audit';

const AUDITORS = ['Anwar Dahbi Skali', 'Mehdi El Bidaoui', 'Salma Bennani'];

export function FindingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const findingId = Number(id);

  const {
    mode,
    role,
    findings,
    transactions,
    suppliers,
    workflowMeta,
    updateFinding,
    assignFinding,
    addFindingComment,
    addFindingEvidence,
    saveAiAnalysis,
    setFindingAiAnalyses,
    decideAiAnalysis,
    notifyToast,
  } = useApp();

  const [detail, setDetail] = useState<FindingDetail | null>(null);
  const [commentText, setCommentText] = useState('');
  const [evidenceType, setEvidenceType] =
    useState<FindingEvidence['type']>('DOCUMENT');
  const [evidenceRef, setEvidenceRef] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');

  const [ragQuestion, setRagQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const localFinding = findings.find((f) => f.id === findingId);
  const localTx = localFinding
    ? transactions.find((t) => t.id === localFinding.transactionId)
    : undefined;
  const localSup = localTx
    ? suppliers.find((s) => s.id === localTx.supplierId)
    : undefined;

  useEffect(() => {
    if (mode === 'LIVE') {
      backendApi
        .getFindingDetails(findingId)
        .then(setDetail)
        .catch(() => {
          if (localFinding) {
            setDetail({
              ...localFinding,
              transaction: localTx
                ? { ...localTx, supplier: localSup || null }
                : null,
            });
          }
        });
      backendApi
        .getAiAnalyses(findingId)
        .then((list) => {
          if (Array.isArray(list) && list.length > 0) {
            setFindingAiAnalyses(findingId, list);
          }
        })
        .catch(() => {
          // ai-service optional
        });
    } else if (localFinding) {
      setDetail({
        ...localFinding,
        transaction: localTx ? { ...localTx, supplier: localSup || null } : null,
      });
    }
  }, [findingId, mode, localFinding, localTx, localSup]);

  if (!detail) {
    return (
      <div className="rounded-2xl bg-white p-10 text-center border border-slate-200">
        <p className="text-sm text-slate-500">Constat #{id} introuvable.</p>
        <Link
          to="/findings"
          className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Retour aux constats
        </Link>
      </div>
    );
  }

  const meta = workflowMeta[detail.id] || {
    findingId: detail.id,
    assignedTo: 'Non affecté',
    dueDate: '2026-12-10',
    comments: [],
    evidences: [],
    aiAnalyses: [],
  };

  const handleStatusChange = async (nextStatus: string) => {
    try {
      await updateFinding(detail.id, {
        transactionId: detail.transactionId,
        controlCode: detail.controlCode,
        severity: detail.severity as Severity,
        description: detail.description,
        status: nextStatus,
      });
      notifyToast('success', `Statut du constat #${detail.id} passé à ${nextStatus}.`);
    } catch (err) {
      notifyToast(
        'error',
        err instanceof Error ? err.message : 'Erreur changement statut'
      );
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addFindingComment(detail.id, commentText.trim());
    setCommentText('');
    notifyToast('info', 'Commentaire enregistré au dossier.');
  };

  const handleAddEvidence = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceRef.trim() || !evidenceNote.trim()) return;
    addFindingEvidence(detail.id, {
      type: evidenceType,
      reference: evidenceRef.trim(),
      note: evidenceNote.trim(),
    });
    setEvidenceRef('');
    setEvidenceNote('');
    notifyToast('success', 'Preuve documentaire rattachée au dossier.');
  };

  const handleRunAi = async (useCase: AiAnalysisResult['useCase']) => {
    setAiLoading(true);
    try {
      if (mode === 'LIVE') {
        const remoteResult = await backendApi.aiAnalyze({
          useCase,
          findingId: detail.id,
          transactionId: detail.transactionId,
          finding: detail,
          transaction: detail.transaction || undefined,
          supplier: detail.transaction?.supplier || undefined,
          meta,
          customQuestion: ragQuestion.trim() || undefined,
        });
        saveAiAnalysis(detail.id, remoteResult);
        notifyToast(
          'success',
          remoteResult.usedRealLlm
            ? `Analyse générée par ${remoteResult.modelVersion} (validation humaine requise).`
            : 'Analyse IA FastAPI générée (soumise à validation humaine).'
        );
        return;
      }
    } catch {
      // Fallback transparently to local simulator if ai-service is offline
    } finally {
      setAiLoading(false);
    }

    const result = generateResponsibleAiAnalysis({
      useCase,
      finding: detail,
      transaction: detail.transaction || undefined,
      supplier: detail.transaction?.supplier || undefined,
      meta,
      customQuestion: ragQuestion.trim() || undefined,
    });
    saveAiAnalysis(detail.id, result);
    notifyToast('info', 'Analyse IA générée (soumise à validation humaine).');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            to="/findings"
            className="mt-0.5 rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900">
                Dossier Constat #{detail.id}
              </h1>
              <span className="font-mono text-xs font-semibold bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded">
                {detail.controlCode}
              </span>
              <SeverityBadge severity={detail.severity} />
              <StatusBadge status={detail.status} />
            </div>
            <p className="mt-1 text-sm text-slate-600">{detail.description}</p>
          </div>
        </div>

        {/* Workflow Actions (BF-CON-03 / BF-CON-06) */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {detail.status === 'OPEN' && (
            <button
              type="button"
              onClick={() => handleStatusChange('IN_PROGRESS')}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Prendre en charge
            </button>
          )}
          {(detail.status === 'OPEN' || detail.status === 'IN_PROGRESS') && (
            <button
              type="button"
              onClick={() => handleStatusChange('PENDING_VALIDATION')}
              className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Soumettre à validation
            </button>
          )}
          {detail.status !== 'CLOSED' && (role === 'SUPERVISOR' || role === 'ADMIN') && (
            <button
              type="button"
              onClick={() => handleStatusChange('CLOSED')}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Check className="h-3.5 w-3.5" />
              Valider & Clôturer
            </button>
          )}
          {detail.status === 'PENDING_VALIDATION' &&
            (role === 'SUPERVISOR' || role === 'ADMIN') && (
              <button
                type="button"
                onClick={() => handleStatusChange('IN_PROGRESS')}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <X className="h-3.5 w-3.5" />
                Renvoyer à l’auditeur
              </button>
            )}
        </div>
      </div>

      {/* Main 2-column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 cols: Context + Evidence + Comments */}
        <div className="xl:col-span-2 space-y-6">
          {/* Enriched Context V4 */}
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                Contexte Enrichi (Finding + Transaction + Fournisseur)
              </h2>

              <div className="flex items-center gap-2 text-xs">
                <UserCheck className="h-4 w-4 text-indigo-600" />
                <span className="text-slate-500">Auditeur :</span>
                <select
                  value={meta.assignedTo}
                  onChange={(e) => {
                    assignFinding(detail.id, e.target.value);
                    notifyToast('info', `Dossier affecté à ${e.target.value}.`);
                  }}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-800 bg-slate-50"
                >
                  <option value="Non affecté">Non affecté</option>
                  {AUDITORS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {detail.transaction ? (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-xs text-slate-400">Transaction</span>
                  <p className="font-mono font-semibold text-indigo-600">
                    <Link to={`/transactions/${detail.transaction.id}`}>
                      {detail.transaction.reference}
                    </Link>
                  </p>
                  <p className="text-xs text-slate-500">
                    {detail.transaction.type} ·{' '}
                    {detail.transaction.transactionDate.slice(0, 10)}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Montant</span>
                  <p className="font-bold text-slate-900">
                    {Number(detail.transaction.amount).toLocaleString('fr-FR', {
                      minimumFractionDigits: 2,
                    })}{' '}
                    {detail.transaction.currency}
                  </p>
                  <p className="text-xs text-slate-500">
                    Saisi par {detail.transaction.createdBy}
                  </p>
                </div>
                <div>
                  <span className="text-xs text-slate-400">Fournisseur</span>
                  <p className="font-semibold text-slate-900">
                    {detail.transaction.supplier?.name ||
                      `Tiers #${detail.transaction.supplierId}`}
                  </p>
                  <p className="text-xs text-slate-500 font-mono">
                    {detail.transaction.supplier?.taxId || '—'} ·{' '}
                    {detail.transaction.supplier?.status}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                Transaction #{detail.transactionId} (détails distants indisponibles).
              </p>
            )}
          </div>

          {/* Preuves Documentaires (BF-CON-04) */}
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Preuves & Pièces justificatives ({meta.evidences.length})
                </h2>
              </div>
            </div>

            {meta.evidences.length > 0 && (
              <div className="space-y-2">
                {meta.evidences.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 font-semibold text-indigo-800">
                          {ev.type}
                        </span>
                        <span className="font-mono font-bold text-slate-800">
                          {ev.reference}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600">{ev.note}</p>
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {ev.addedBy.split(' (')[0]}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleAddEvidence}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100"
            >
              <select
                value={evidenceType}
                onChange={(e) =>
                  setEvidenceType(e.target.value as FindingEvidence['type'])
                }
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs bg-white"
              >
                <option value="DOCUMENT">DOCUMENT</option>
                <option value="ERP_EXTRACT">ERP_EXTRACT</option>
                <option value="EMAIL">EMAIL</option>
                <option value="SCREENSHOT">SCREENSHOT</option>
              </select>
              <input
                type="text"
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
                placeholder="Réf. pièce (ex: BC-2026-44)"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-mono"
              />
              <input
                type="text"
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
                placeholder="Note explicative..."
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                + Joindre preuve
              </button>
            </form>
          </div>

          {/* Commentaires d'investigation */}
          <div className="rounded-2xl bg-white p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Journal d’investigation & Commentaires ({meta.comments.length})
              </h2>
            </div>

            <div className="space-y-3">
              {meta.comments.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Aucun commentaire d’investigation enregistré pour le moment.
                </p>
              ) : (
                meta.comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-800">
                        {c.author}
                      </span>
                      <span className="font-mono text-slate-400">
                        {c.createdAt.replace('T', ' ').slice(0, 16)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700">{c.content}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Ajouter une note d’investigation traçable..."
                className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Send className="h-3.5 w-3.5" />
                Publier
              </button>
            </form>
          </div>
        </div>

        {/* Right Col: Responsible AI Assistant (Section 10) */}
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-5 shadow-md space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-indigo-500/20 p-2 ring-1 ring-indigo-400/30">
                  <Bot className="h-5 w-5 text-indigo-300" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">Assistant IA Responsable</h2>
                  <p className="text-[11px] text-indigo-200">
                    Lecture seule · Validation humaine requise (RG-07)
                  </p>
                </div>
              </div>
              <Sparkles className="h-4 w-4 text-indigo-300" />
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => handleRunAi('INVESTIGATION')}
                className="w-full rounded-xl bg-white/10 hover:bg-white/15 px-3.5 py-2 text-left text-xs font-semibold transition-colors flex items-center justify-between"
              >
                <span>1. Assistant d’investigation (Faits & pistes)</span>
                <span>→</span>
              </button>

              <button
                type="button"
                disabled={aiLoading}
                onClick={() => handleRunAi('DRAFT_REPORT')}
                className="w-full rounded-xl bg-white/10 hover:bg-white/15 px-3.5 py-2 text-left text-xs font-semibold transition-colors flex items-center justify-between"
              >
                <span>2. Rédiger un brouillon de rapport</span>
                <FileText className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <label className="block text-[11px] font-medium text-indigo-200">
                3. Recherche RAG documentaire (procédures internes)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={ragQuestion}
                  onChange={(e) => setRagQuestion(e.target.value)}
                  placeholder="Ex: Quelle règle pour un fournisseur inactif ?"
                  className="flex-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-indigo-200/60 focus:outline-none ring-1 ring-white/15"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => handleRunAi('RAG_DOCS')}
                  className="rounded-lg bg-indigo-500 hover:bg-indigo-400 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  RAG
                </button>
              </div>
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-400/20 p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
              <span>
                Garde-fou : L’IA distingue faits sourcés, hypothèses et limites. Elle ne clôture jamais un constat.
              </span>
            </div>
          </div>

          {/* AI Results Feed with Human-in-the-loop */}
          <div className="space-y-4">
            {meta.aiAnalyses.map((ai) => (
              <div
                key={ai.id}
                className="rounded-2xl bg-white p-5 border border-slate-200/90 shadow-xs space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-indigo-700">
                      {ai.useCase}
                    </span>
                    <span className="ml-2 text-[10px] font-mono text-slate-400">
                      {ai.modelVersion}
                    </span>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      ai.humanDecision === 'ACCEPTED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : ai.humanDecision === 'REJECTED'
                        ? 'bg-rose-50 text-rose-700'
                        : ai.humanDecision === 'CORRECTED'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {ai.humanDecision === 'PENDING'
                      ? 'À décider'
                      : ai.humanDecision}
                  </span>
                </div>

                <div>
                  <h4 className="font-semibold text-slate-800 mb-1">
                    Faits sourcés
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {ai.facts.map((fact, idx) => (
                      <li key={idx}>{fact}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-slate-800 mb-1">
                    Hypothèses à vérifier
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-600">
                    {ai.hypotheses.map((h, idx) => (
                      <li key={idx}>{h}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-slate-800 mb-1">
                    Limites & garde-fous
                  </h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-500">
                    {ai.limitations.map((l, idx) => (
                      <li key={idx}>{l}</li>
                    ))}
                  </ul>
                </div>

                {ai.draftReport && (
                  <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 font-mono text-[11px] text-slate-700 border border-slate-200">
                    {ai.draftReport}
                  </pre>
                )}

                <div className="rounded-xl bg-indigo-50/70 p-2.5 text-slate-700">
                  <strong className="text-indigo-900">Recommandation : </strong>
                  {ai.recommendation}
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Sources citées :
                  </span>
                  {ai.sources.map((s, idx) => (
                    <div
                      key={idx}
                      className="text-[11px] text-slate-600 flex justify-between"
                    >
                      <span>
                        {s.title} — {s.section}
                      </span>
                      <span className="font-mono text-indigo-600">
                        {s.relevance}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Human-in-the-loop Decision Buttons (BF-IA-06) */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      decideAiAnalysis(detail.id, ai.id, 'ACCEPTED');
                      notifyToast('success', 'Proposition IA acceptée.');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 py-1.5 font-semibold text-emerald-700"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    Accepter
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      decideAiAnalysis(detail.id, ai.id, 'CORRECTED');
                      notifyToast('info', 'Proposition IA marquée corrigée.');
                    }}
                    className="flex-1 rounded-lg bg-amber-50 hover:bg-amber-100 py-1.5 font-semibold text-amber-700"
                  >
                    Corriger
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      decideAiAnalysis(detail.id, ai.id, 'REJECTED');
                      notifyToast('info', 'Proposition IA rejetée.');
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 py-1.5 font-semibold text-rose-700"
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                    Rejeter
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
