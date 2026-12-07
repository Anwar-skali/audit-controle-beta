package com.audit.platform.notification.messaging.event;

import java.util.UUID;

/**
 * Contrat d'événement versionné pour la notification Kafka (Jalon V7).
 */
public record NotificationEmailRequestedEvent(
        /** Identifiant unique de l'événement (généré côté producteur). */
        UUID eventId,
        /** Version du contrat. Initialement 1. */
        int eventVersion,
        /** Horodatage UTC de création de l'événement (format ISO-8601). */
        String occurredAt,
        /** Identifiant de corrélation. */
        String correlationId,
        Long findingId,
        Long transactionId,
        String controlCode,
        String severity,
        String email,
        String sujet,
        String contenu
) {}
