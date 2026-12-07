package com.audit.platform.notification;

import com.audit.platform.notification.dto.NotificationEmailDto;
import com.audit.platform.notification.messaging.NotificationConsumer;
import com.audit.platform.notification.messaging.event.NotificationEmailRequestedEvent;
import com.audit.platform.notification.service.NotificationService;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class NotificationConsumerTest {

    @Mock
    private NotificationService notificationService;

    private Validator validator;
    private NotificationConsumer consumer;

    @BeforeEach
    void setUp() {
        validator = Validation.buildDefaultValidatorFactory().getValidator();
        consumer = new NotificationConsumer(notificationService, validator);
    }

    @Test
    @DisplayName("Jalon V7: NotificationConsumer receives event, validates DTO and calls notificationService")
    void recevoir_Success() {
        NotificationEmailRequestedEvent event = new NotificationEmailRequestedEvent(
                UUID.randomUUID(),
                1,
                "2026-11-23T20:00:00Z",
                "corr-123",
                42L,
                102L,
                "CTL-SEUIL-01",
                "CRITICAL",
                "auditor@audit-platform.internal",
                "[ALERTE AUDIT] Constat #42",
                "Détails du constat 42"
        );

        consumer.recevoir(event, 0, 150L);

        verify(notificationService).envoyerEmail(any(NotificationEmailDto.class), eq(event));
    }
}
