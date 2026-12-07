package com.audit.platform.finding;

import com.audit.platform.finding.messaging.NotificationPublisher;
import com.audit.platform.finding.messaging.event.NotificationEmailRequestedEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.SendResult;

import java.util.concurrent.CompletableFuture;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationPublisherTest {

    @Mock
    private KafkaTemplate<String, NotificationEmailRequestedEvent> kafkaTemplate;

    private NotificationPublisher publisher;

    @BeforeEach
    void setUp() {
        publisher = new NotificationPublisher(kafkaTemplate, "notification.email.requested");
    }

    @Test
    @DisplayName("Jalon V7: NotificationPublisher sends event to Kafka topic with key")
    void envoyer_Success() {
        CompletableFuture<SendResult<String, NotificationEmailRequestedEvent>> future = new CompletableFuture<>();
        when(kafkaTemplate.send(eq("notification.email.requested"), eq("55"), any(NotificationEmailRequestedEvent.class)))
                .thenReturn(future);

        publisher.envoyer(55L, "corr-abc", "auditor@audit-platform.internal", "Alerte #55", "Corps de l'alerte");

        verify(kafkaTemplate).send(eq("notification.email.requested"), eq("55"), any(NotificationEmailRequestedEvent.class));
    }
}
