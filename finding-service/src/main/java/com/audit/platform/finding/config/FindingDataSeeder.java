package com.audit.platform.finding.config;

import com.audit.platform.finding.entity.Finding;
import com.audit.platform.finding.repository.FindingRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;

@Component
@Profile("!test")
@RequiredArgsConstructor
@Slf4j
public class FindingDataSeeder implements CommandLineRunner {

    private final FindingRepository findingRepository;

    @Override
    public void run(String... args) {
        if (findingRepository.count() > 0) {
            return;
        }

        List<Finding> seeds = List.of(
                Finding.builder()
                        .transactionId(2L)
                        .controlCode("CTL-SEUIL-01")
                        .severity("CRITICAL")
                        .description("Dépassement important du seuil d'engagement unitaire (128 000 EUR > 50 000 EUR) sans pièce justificative d'appel d'offres rattachée.")
                        .status("IN_PROGRESS")
                        .idempotencyKey("SEED-FND-1")
                        .createdAt(LocalDateTime.of(2026, 11, 20, 16, 0))
                        .build(),
                Finding.builder()
                        .transactionId(4L)
                        .controlCode("CTL-DOUBLON-01")
                        .severity("HIGH")
                        .description("Doublon potentiel détecté : paiement PAY-2026-0413 identique à PAY-2026-0412 (64 200,50 EUR, fournisseur EuroMed Equipements SAS, à 4 minutes d'intervalle).")
                        .status("OPEN")
                        .idempotencyKey("SEED-FND-2")
                        .createdAt(LocalDateTime.of(2026, 11, 22, 9, 30))
                        .build(),
                Finding.builder()
                        .transactionId(5L)
                        .controlCode("CTL-FOURN-INACTIF")
                        .severity("HIGH")
                        .description("Violation RG-01 : transaction émise vers le fournisseur Global Consulting Partners Ltd dont le statut est INACTIVE sans dérogation enregistrée.")
                        .status("PENDING_VALIDATION")
                        .idempotencyKey("SEED-FND-3")
                        .createdAt(LocalDateTime.of(2026, 11, 25, 17, 45))
                        .build(),
                Finding.builder()
                        .transactionId(7L)
                        .controlCode("CTL-FOURN-BLOQUE")
                        .severity("CRITICAL")
                        .description("Tentative de virement (87 900 EUR) vers un fournisseur au statut BLOCKED (Iberia Supply Chain SL). Flux bloqué pour investigation.")
                        .status("OPEN")
                        .idempotencyKey("SEED-FND-4")
                        .createdAt(LocalDateTime.of(2026, 12, 1, 14, 20))
                        .build(),
                Finding.builder()
                        .transactionId(10L)
                        .controlCode("CTL-FRACT-02")
                        .severity("MEDIUM")
                        .description("Suspicion de fractionnement : deux factures de 49 800 EUR et 49 500 EUR émises le même jour sous le seuil unitaire de 50 000 EUR.")
                        .status("OPEN")
                        .idempotencyKey("SEED-FND-5")
                        .createdAt(LocalDateTime.of(2026, 12, 4, 10, 15))
                        .build(),
                Finding.builder()
                        .transactionId(1L)
                        .controlCode("CTL-DELAI-03")
                        .severity("LOW")
                        .description("Écart mineur de date entre bon de réception et facture fournisseur régularisé après vérification documentaire.")
                        .status("CLOSED")
                        .idempotencyKey("SEED-FND-6")
                        .createdAt(LocalDateTime.of(2026, 11, 18, 12, 0))
                        .build()
        );

        findingRepository.saveAll(seeds);
        log.info("[Seed] {} constats d'audit MVP initialisés dans finding_db.", seeds.size());
    }
}
