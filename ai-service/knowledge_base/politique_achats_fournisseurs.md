# Politique Achats, Paiements & Conformité Fournisseurs v3.1

## Section 1 — Vérification Bancaire et Fiscale (KYV / Know Your Vendor)
- Avant toute mise en paiement, le numéro d'identifiant fiscal (`taxId` / ICE / TVA) et l'IBAN (`bankAccount`) du fournisseur doivent être validés et correspondre au dossier d'homologation.
- Un changement de coordonnées bancaires ou un virement vers une juridiction inhabituelle exige une confirmation écrite par contre-appel.

## Section 2 — Gestion des Dossiers de Preuves (BF-CON-04)
- **Pièces recevables** :
  - `DOCUMENT` : Bon de commande signé, facture fournisseur certifiée, procès-verbal d'appel d'offres ou dérogation écrite.
  - `ERP_EXTRACT` : Extrait comptable certifié du grand livre ou rapprochement bancaire.
  - `EMAIL` : Confirmation écrite du fournisseur ou validation managériale horodatée.
  - `SCREENSHOT` : Capture du portail bancaire ou de l'interface de contrôle.

## Section 3 — Procédure de Remédiation en Cas d'Anomalie
1. **Constat `CTL-FOURN-BLOQUE` / `CTL-FOURN-INACTIF`** : Geler immédiatement le règlement en comptabilité, vérifier si le fournisseur fait l'objet d'une procédure de renouvellement ou d'un litige juridique, et documenter la décision du Responsable Achats.
2. **Constat `CTL-DOUBLON-01`** : Comparer les numéros de factures internes, références de virements et relevés bancaires ; si le double paiement est avéré, émettre un avis de trop-perçu ou une note de crédit (`CREDIT_NOTE`).
3. **Constat `CTL-SEUIL-01` / `CTL-FRACT-02`** : Exiger le dossier de mise en concurrence ou la justification de l'urgence opérationnelle validée par la Direction Financière.
4. **Constat `CTL-DELAI-03`** : Vérifier le bon de réception physique et rapprocher les dates de prestation effective pour écarter tout risque de cut-off comptable.
