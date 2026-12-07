package com.audit.platform.notification.messaging;

import com.audit.platform.notification.dto.NotificationEmailDto;
import com.audit.platform.notification.messaging.event.NotificationEmailRequestedEvent;
import com.audit.platform.notification.service.NotificationService;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Validator;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.support.KafkaHeaders;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Service;

/**
 * Consommateur Kafka pour les demandes d'envoi d'emails de notification (Jalon V7).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationConsumer {

    private final NotificationService notificationService;
    private final Validator validator;

    @KafkaListener(topics = "${app.kafka.topic.notification:notification.email.requested}")
    public void recevoir(
            @Payload NotificationEmailRequestedEvent event,
            @Header(KafkaHeaders.RECEIVED_PARTITION) int partition,
            @Header(KafkaHeaders.OFFSET) long offset) {

        log.info("[Kafka] Message reçu : eventId={} findingId={} controlCode={} partition={} offset={}",
                event.eventId(), event.findingId(), event.controlCode(), partition, offset);

        // Conversion en DTO de validation (réutilise les contraintes Bean Validation)
        NotificationEmailDto dto = new NotificationEmailDto(
                event.email(),
                event.sujet(),
                event.contenu()
        );

        var violations = validator.validate(dto);
        if (!violations.isEmpty()) {
            throw new ConstraintViolationException("Événement invalide eventId=" + event.eventId(), violations);
        }

        // Envoi du mail de notification via le service mail avec métadonnées complètes
        notificationService.envoyerEmail(dto, event);
        log.info("[Kafka] E-mail envoyé : eventId={} destinataire={}", event.eventId(), event.email());
    }
}
