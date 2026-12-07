package com.audit.platform.notification.config;

import com.audit.platform.notification.dto.NotificationResponseDTO;
import com.audit.platform.notification.service.NotificationService;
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
public class NotificationDataSeeder implements CommandLineRunner {

    private final NotificationService notificationService;

    @Override
    public void run(String... args) {
        if (notificationService.countNotifications() > 0) {
            return;
        }

        List<NotificationResponseDTO> seeds = List.of(
                NotificationResponseDTO.builder()
                        .findingId(1L)
                        .transactionId(2L)
                        .controlCode("CTL-SEUIL-01")
                        .severity("CRITICAL")
                        .recipientEmail("responsable-audit@audit-platform.internal")
                        .subject("[ALERTE CRITIQUE] Constat #1 — CTL-SEUIL-01 (Transaction #2)")
                        .message("Un constat de gravité CRITICAL a été créé pour la transaction FAC-2026-0892 (128 000 EUR). Investigation requise.")
                        .status("SENT")
                        .sentAt(LocalDateTime.of(2026, 11, 20, 16, 0, 4))
                        .build(),
                NotificationResponseDTO.builder()
                        .findingId(2L)
                        .transactionId(4L)
                        .controlCode("CTL-DOUBLON-01")
                        .severity("HIGH")
                        .recipientEmail("auditor@audit-platform.internal")
                        .subject("[ALERTE ÉLEVÉE] Constat #2 — CTL-DOUBLON-01 (Transaction #4)")
                        .message("Suspicion de double paiement détectée sur EuroMed Equipements SAS (64 200,50 EUR).")
                        .status("SENT")
                        .sentAt(LocalDateTime.of(2026, 11, 22, 9, 30, 5))
                        .build(),
                NotificationResponseDTO.builder()
                        .findingId(4L)
                        .transactionId(7L)
                        .controlCode("CTL-FOURN-BLOQUE")
                        .severity("CRITICAL")
                        .recipientEmail("responsable-audit@audit-platform.internal")
                        .subject("[ALERTE CRITIQUE] Constat #4 — CTL-FOURN-BLOQUE (Transaction #7)")
                        .message("Tentative de virement vers un fournisseur bloqué (Iberia Supply Chain SL, 87 900 EUR).")
                        .status("SENT")
                        .sentAt(LocalDateTime.of(2026, 12, 1, 14, 20, 2))
                        .build()
        );

        seeds.forEach(notificationService::seedNotification);
        log.info("[Seed] {} notifications initiales chargées.", seeds.size());
    }
}
