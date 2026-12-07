package com.audit.platform.finding.messaging;

import com.audit.platform.finding.messaging.event.NotificationEmailRequestedEvent;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
@Slf4j
public class NotificationPublisher {

    private final KafkaTemplate<String, NotificationEmailRequestedEvent> kafkaTemplate;
    private final String topicNotification;

    public NotificationPublisher(
            KafkaTemplate<String, NotificationEmailRequestedEvent> kafkaTemplate,
            @Value("${app.kafka.topic.notification:notification.email.requested}") String topicNotification) {
        this.kafkaTemplate = kafkaTemplate;
        this.topicNotification = topicNotification;
    }

    public void envoyer(Long findingId, String correlationId, String email, String sujet, String contenu) {
        envoyer(findingId, null, null, null, correlationId, email, sujet, contenu);
    }

    public void envoyer(
            Long findingId,
            Long transactionId,
            String controlCode,
            String severity,
            String correlationId,
            String email,
            String sujet,
            String contenu) {
        NotificationEmailRequestedEvent event = new NotificationEmailRequestedEvent(
                UUID.randomUUID(),
                1,
                Instant.now().toString(),
                correlationId,
                findingId,
                transactionId,
                controlCode,
                severity,
                email,
                sujet,
                contenu
        );

        // Clé de partitionnement = findingId.toString() pour ordonnancement garanti par constat
        String messageKey = findingId != null ? findingId.toString() : UUID.randomUUID().toString();

        kafkaTemplate.send(topicNotification, messageKey, event)
                .whenComplete((result, ex) -> {
                    if (ex != null) {
                        log.error("[Kafka] Échec de publication de l'événement notification pour findingId={} eventId={} : {}",
                                findingId, event.eventId(), ex.getMessage());
                    } else {
                        log.info("[Kafka] Événement notification publié : findingId={} partition={} offset={} eventId={}",
                                findingId,
                                result.getRecordMetadata().partition(),
                                result.getRecordMetadata().offset(),
                                event.eventId());
                    }
                });
    }
}
