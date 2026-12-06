import type {
  AiAnalysisResult,
  Finding,
  FindingWorkflowMeta,
  Supplier,
  Transaction,
} from '../types/audit';

export function generateResponsibleAiAnalysis(params: {
  useCase: AiAnalysisResult['useCase'];
  finding: Finding;
  transaction?: Transaction;
  supplier?: Supplier;
  meta?: FindingWorkflowMeta;
  customQuestion?: string;
}): AiAnalysisResult {
  const { useCase, finding, transaction, supplier, meta, customQuestion } = params;
  const now = new Date().toISOString();
  const id = `ai-${Date.now()}`;

  const txDesc = transaction
    ? `${transaction.reference} (${Number(transaction.amount).toLocaleString('fr-FR')} ${transaction.currency}, type ${transaction.type}, statut ${transaction.status})`
    : `Transaction #${finding.transactionId}`;

  const suppDesc = supplier
    ? `${supplier.name} (ICE/TVA: ${supplier.taxId}, Pays: ${supplier.country}, Statut: ${supplier.status})`
    : 'Fournisseur non résolu';

  if (useCase === 'RAG_DOCS') {
    return {
      id,
      findingId: finding.id,
      transactionId: finding.transactionId,
      useCase: 'RAG_DOCS',
      modelVersion: 'Audit-RAG-FastAPI v1.2 (Corpus interne autorisé)',
      createdAt: now,
      facts: [
        `Question analysée : "${customQuestion || `Procédure applicable au contrôle ${finding.controlCode}`}".`,
        `La règle ${finding.controlCode} est rattachée au niveau de gravité ${finding.severity}.`,
        `Selon le référentiel de contrôle interne (Section 4.2), toute anomalie ${finding.severity} exige une trace documentaire avant clôture (RG-06).`,
      ],
      hypotheses: [
        'Si une dérogation écrite existe au niveau de la Direction Financière, le dossier peut être requalifié en régularisé.',
      ],
      limitations: [
        'Recherche limitée aux documents indexés dans le corpus autorisé du prototype (Politique Achats v3.1, Charte Audit v2.0).',
        'Aucune source juridique externe non validée n’a été interrogée.',
      ],
      sources: [
        {
          title: 'Charte de Contrôle Continu & Audit Interne v2.0',
          section: 'Chapitre 3 — Qualification des constats et délais SLA',
          relevance: '97%',
        },
        {
          title: 'Manuel des Règles Métier (RG-01 à RG-10)',
          section: `Règle ${finding.controlCode} & RG-06`,
          relevance: '94%',
        },
      ],
      recommendation:
        'Appliquer la grille de validation standard : joindre la pièce justificative probante et soumettre au Responsable d’Audit pour clôture formelle.',
      humanDecision: 'PENDING',
    };
  }

  if (useCase === 'DRAFT_REPORT') {
    const commentsCount = meta?.comments.length || 0;
    const evidenceCount = meta?.evidences.length || 0;
    const draft = [
      `OBJET : Note de synthèse d'investigation — Constat #${finding.id} (${finding.controlCode})`,
      `GRAVITÉ : ${finding.severity} | STATUT ACTUEL : ${finding.status}`,
      ``,
      `1. CONTEXTE FACTUEL`,
      `- Opération concernée : ${txDesc}.`,
      `- Tiers impliqué : ${suppDesc}.`,
      `- Fait déclencheur : ${finding.description}`,
      ``,
      `2. TRAVAUX D'INVESTIGATION RÉALISÉS`,
      `- Auditeur en charge : ${meta?.assignedTo || 'À affecter'}.`,
      `- Éléments au dossier : ${commentsCount} commentaire(s) et ${evidenceCount} preuve(s) documentaire(s).`,
      ``,
      `3. CONCLUSION PROVISOIRE (SOUMISE À VALIDATION HUMAINE)`,
      `Conformément à la règle RG-07, ce brouillon doit être relu, complété par les pièces manquantes et validé par l'auditeur et le responsable avant clôture.`,
    ].join('\n');

    return {
      id,
      findingId: finding.id,
      transactionId: finding.transactionId,
      useCase: 'DRAFT_REPORT',
      modelVersion: 'Audit-LLM-Writer v1.2 (Human-in-the-loop)',
      createdAt: now,
      facts: [
        `Constat #${finding.id} rattaché à ${txDesc}.`,
        `Dossier contenant ${evidenceCount} pièce(s) et ${commentsCount} note(s) d'investigation.`,
      ],
      hypotheses: [
        'Le brouillon suppose l’exactitude des statuts enregistrés dans supplier-service et transaction-service.',
      ],
      limitations: [
        'Ce texte est un brouillon assisté : il ne constitue pas un avis d’audit définitif (RG-07).',
      ],
      sources: [
        {
          title: `Dossier Finding #${finding.id}`,
          section: 'Données agrégées (Finding + Transaction + Supplier)',
          relevance: '100%',
        },
      ],
      recommendation:
        'Relire le brouillon ci-dessous, ajuster la conclusion métier puis cliquer sur Accepter ou Corriger.',
      draftReport: draft,
      humanDecision: 'PENDING',
    };
  }

  // Default: INVESTIGATION or TREND_ANALYSIS
  return {
    id,
    findingId: finding.id,
    transactionId: finding.transactionId,
    useCase,
    modelVersion: 'Audit-LLM-RAG v1.2',
    createdAt: now,
    facts: [
      `Le constat #${finding.id} (${finding.controlCode}) concerne l'opération ${txDesc}.`,
      `Tiers associé : ${suppDesc}.`,
      `Anomalie consignée le ${finding.createdAt.slice(0, 10)} avec gravité ${finding.severity}.`,
    ],
    hypotheses: [
      supplier && supplier.status !== 'ACTIVE'
        ? `Le statut ${supplier.status} du fournisseur indique une non-conformité de référentiel ou une opération non autorisée (RG-01).`
        : 'Possibilité d’un défaut de rattachement documentaire ou d’un fractionnement opérationnel à confirmer avec le métier.',
      'Vérifier s’il existe d’autres transactions rapprochées sur le même fournisseur dans la fenêtre de 7 jours.',
    ],
    limitations: [
      'Une alerte déclenchée par une règle déterministe ne prouve pas à elle seule une fraude (RG-03).',
      'L’IA n’a accès qu’aux métadonnées autorisées et ne modifie aucune base métier.',
    ],
    sources: [
      {
        title: 'Référentiel des Règles de Gestion (RG-01..RG-10)',
        section: 'RG-01 / RG-03 / RG-07',
        relevance: '95%',
      },
      {
        title: `Historique Transaction #${finding.transactionId}`,
        section: 'Détail enrichi V4',
        relevance: '100%',
      },
    ],
    recommendation:
      '1) Demander la pièce justificative d’origine (bon de commande / facture signée) ; 2) Contrôler l’historique du fournisseur ; 3) Documenter la preuve avant soumission au Responsable.',
    humanDecision: 'PENDING',
  };
}
