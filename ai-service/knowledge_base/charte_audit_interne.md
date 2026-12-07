# Charte de Contrôle Continu & Audit Interne v2.0

## Chapitre 1 — Principes Fondamentaux (RG-01 à RG-03)
- **RG-01 (Référentiel Tiers Actif)** : Aucune transaction de paiement ou virement ne doit être exécutée envers un fournisseur dont le statut est `INACTIVE` ou `BLOCKED` sans dérogation formelle signée par la Direction Financière. Toute opération sur un fournisseur `BLOCKED` est classée en gravité `CRITICAL`.
- **RG-02 (Validation Préalable Inter-Services)** : Toute transaction doit référencer un fournisseur existant dans `supplier-service`, et tout constat d'audit doit référencer une transaction valide dans `transaction-service`.
- **RG-03 (Présomption Neutre de l'Alerte)** : Une alerte générée par une règle déterministe ou par un modèle statistique (Isolation Forest / Loi de Benford) constitue un signal d'anomalie à investiguer, et **jamais** une preuve définitive de fraude.

## Chapitre 2 — Seuils d'Engagement & Fractionnement (RG-04 à RG-05)
- **RG-04 (Seuil Unitaire d'Appel d'Offres)** : Tout engagement supérieur à 50 000 EUR (ou équivalent devise) requiert une pièce justificative d'appel d'offres ou contrat-cadre approuvé (`DOCUMENT` ou `ERP_EXTRACT`).
- **RG-05 (Détection de Fractionnement & Doublons)** : L'émission de plusieurs factures le même jour vers un même fournisseur dont les montants unitaires se situent juste sous le seuil de 50 000 EUR (ex. 49 800 EUR + 49 500 EUR) constitue un indice de contournement de contrôle (fractionnement). De même, deux paiements identiques (même tiers, montant, devise) à court intervalle doivent être vérifiés pour éliminer un double règlement.

## Chapitre 3 — Qualification des Constats, SLA & Human-in-the-Loop (RG-06 à RG-10)
- **RG-06 (Traçabilité & Clôture)** : Un constat `HIGH` ou `CRITICAL` ne peut passer au statut `CLOSED` qu'après rattachement d'au moins une preuve documentaire probante et validation formelle par un `SUPERVISOR` ou `ADMIN` (principe de séparation des tâches).
- **RG-07 (Gouvernance de l'IA Responsable)** : L'Assistant IA opère strictement en **lecture seule**. Il distingue systématiquement les **faits sourcés**, les **hypothèses à vérifier** et ses **limites d'analyse**. L'IA ne peut en aucun cas clôturer un constat ni modifier une base métier ; toute proposition requiert une décision humaine explicite (`ACCEPTED`, `CORRECTED`, `REJECTED`).
- **RG-08 (Délais SLA de Traitement)** : Les constats `CRITICAL` doivent être pris en charge sous 24 heures et investigués sous 48 heures ; les constats `HIGH` sous 5 jours ouvrés.
- **RG-09 (Idempotence & Intégrité Événementielle)** : Les créations critiques utilisent une clé d'idempotence (`idempotencyKey`) et les notifications critiques sont diffusées de manière asynchrone via Apache Kafka (`notification.email.requested`) vers les responsables d'audit.
- **RG-10 (Journalisation & Piste d'Audit)** : Toute consultation sensible, prise en charge, ajout de preuve, décision IA et clôture est tracée avec acteur, rôle et identifiant de corrélation.
