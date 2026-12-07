# Guide d'Analyse Quantitative & Détection Statistique d'Anomalies (Phase 2)

## Loi de Benford (Analyse des Premiers Chiffres Significatifs)
- Dans des séries comptables et financières naturelles non manipulées, le premier chiffre significatif $d \in \{1..9\}$ suit la distribution logarithmique de Benford : $P(d) = \log_{10}(1 + 1/d)$ (environ 30,1% pour le chiffre 1, 17,6% pour 2, jusqu'à 4,6% pour 9).
- Une surreprésentation anormale des chiffres 4 ou 9 (par exemple des factures répétées à 49 800 EUR ou 49 500 EUR juste sous un plafond d'autorisation de 50 000 EUR) provoque une déviation mesurable (MAD / Chi-2) et doit déclencher une revue ciblée pour risque de fractionnement.

## Isolation Forest (Détection Multivariée d'Outliers)
- L'algorithme Isolation Forest attribue un score d'anomalie aux transactions en combinant plusieurs dimensions : montant brut, échelle logarithmique, fréquence d'opérations du fournisseur et horodatage.
- Un score élevé signale une transaction atypique par rapport au profil historique du portefeuille, sans constituer à lui seul une qualification juridique de fraude (RG-03).
