import type {
  ControlRule,
  DetectedAnomaly,
  Finding,
  Supplier,
  Transaction,
} from '../types/audit';

export function runDeterministicControls(
  transactions: Transaction[],
  suppliers: Supplier[],
  findings: Finding[],
  rules: ControlRule[]
): DetectedAnomaly[] {
  const supplierMap = new Map(suppliers.map((s) => [s.id, s]));
  const findingKeys = new Set(
    findings.map((f) => `${f.transactionId}:${f.controlCode}`)
  );

  const anomalies: DetectedAnomaly[] = [];
  const activeRules = rules.filter((r) => r.enabled);

  // Pre-group for duplicate & split detection
  const dupBuckets = new Map<string, Transaction[]>();
  const daySupplierBuckets = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    const dupKey = `${tx.supplierId}|${Number(tx.amount).toFixed(2)}|${tx.currency}`;
    const list = dupBuckets.get(dupKey) || [];
    list.push(tx);
    dupBuckets.set(dupKey, list);

    const day = (tx.transactionDate || '').slice(0, 10);
    const splitKey = `${tx.supplierId}|${day}|${tx.currency}`;
    const splitList = daySupplierBuckets.get(splitKey) || [];
    splitList.push(tx);
    daySupplierBuckets.set(splitKey, splitList);
  }

  for (const tx of transactions) {
    const supplier = supplierMap.get(tx.supplierId);
    const supplierName = supplier?.name || `Fournisseur #${tx.supplierId}`;

    for (const rule of activeRules) {
      if (rule.category === 'THRESHOLD') {
        const threshold = rule.thresholdAmount ?? 50000;
        if (Number(tx.amount) > threshold) {
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: rule.severity,
            explanation: `Montant de ${Number(tx.amount).toLocaleString('fr-FR')} ${tx.currency} supérieur au seuil configuré (${threshold.toLocaleString('fr-FR')} ${tx.currency}).`,
            alreadyHasFinding: findingKeys.has(`${tx.id}:${rule.code}`),
          });
        }
      }

      if (rule.category === 'DUPLICATE') {
        const dupKey = `${tx.supplierId}|${Number(tx.amount).toFixed(2)}|${tx.currency}`;
        const matches = dupBuckets.get(dupKey) || [];
        if (matches.length > 1) {
          const otherRefs = matches
            .filter((m) => m.id !== tx.id)
            .map((m) => m.reference)
            .join(', ');
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: rule.severity,
            explanation: `Correspondance exacte fournisseur/montant/devise détectée avec : ${otherRefs}.`,
            alreadyHasFinding: findingKeys.has(`${tx.id}:${rule.code}`),
          });
        }
      }

      if (rule.category === 'SUPPLIER_STATUS') {
        if (!supplier) {
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: 'CRITICAL',
            explanation: `Référence fournisseur #${tx.supplierId} introuvable dans le référentiel (violation RG-01).`,
            alreadyHasFinding: findingKeys.has(`${tx.id}:${rule.code}`),
          });
        } else if (supplier.status !== 'ACTIVE') {
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: supplier.status === 'BLOCKED' ? 'CRITICAL' : rule.severity,
            explanation: `Fournisseur "${supplier.name}" au statut ${supplier.status} (doit être ACTIVE selon RG-01).`,
            alreadyHasFinding:
              findingKeys.has(`${tx.id}:${rule.code}`) ||
              findingKeys.has(`${tx.id}:CTL-FOURN-INACTIF`) ||
              findingKeys.has(`${tx.id}:CTL-FOURN-BLOQUE`),
          });
        }
      }

      if (rule.category === 'DATE_COHERENCE') {
        const txDate = new Date(tx.transactionDate);
        const now = new Date('2026-12-06T23:59:59');
        if (Number.isNaN(txDate.getTime())) {
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: rule.severity,
            explanation: `Format de date invalide (${tx.transactionDate}).`,
            alreadyHasFinding: findingKeys.has(`${tx.id}:${rule.code}`),
          });
        } else if (txDate > now) {
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: rule.severity,
            explanation: `Date d'opération postérieure à la date courante (${tx.transactionDate.slice(0, 10)}).`,
            alreadyHasFinding: findingKeys.has(`${tx.id}:${rule.code}`),
          });
        } else if (supplier && new Date(tx.transactionDate) < new Date(supplier.createdAt)) {
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: rule.severity,
            explanation: `Date de transaction (${tx.transactionDate.slice(0, 10)}) antérieure à l'enregistrement du fournisseur (${supplier.createdAt.slice(0, 10)}).`,
            alreadyHasFinding: findingKeys.has(`${tx.id}:${rule.code}`),
          });
        }
      }

      if (rule.category === 'SPLIT_AMOUNT') {
        const day = (tx.transactionDate || '').slice(0, 10);
        const splitKey = `${tx.supplierId}|${day}|${tx.currency}`;
        const bucket = daySupplierBuckets.get(splitKey) || [];
        const threshold = rule.thresholdAmount ?? 50000;
        const total = bucket.reduce((acc, item) => acc + Number(item.amount), 0);
        if (bucket.length > 1 && Number(tx.amount) <= threshold && total > threshold) {
          anomalies.push({
            id: `${rule.code}-${tx.id}`,
            ruleCode: rule.code,
            ruleName: rule.name,
            transactionId: tx.id,
            transactionRef: tx.reference,
            supplierName,
            amount: Number(tx.amount),
            currency: tx.currency,
            severity: rule.severity,
            explanation: `${bucket.length} opérations le ${day} totalisant ${total.toLocaleString('fr-FR')} ${tx.currency} (> ${threshold.toLocaleString('fr-FR')} ${tx.currency}), chacune sous le seuil unitaire.`,
            alreadyHasFinding: findingKeys.has(`${tx.id}:${rule.code}`),
          });
        }
      }
    }
  }

  return anomalies;
}
