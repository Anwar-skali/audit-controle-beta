package com.audit.platform.notification.service;

import com.audit.platform.notification.dto.NotificationEmailDto;
import com.audit.platform.notification.dto.NotificationResponseDTO;
import com.audit.platform.notification.event.FindingCreatedEvent;
import com.audit.platform.notification.messaging.event.NotificationEmailRequestedEvent;

import java.util.List;

public interface NotificationService {

    NotificationResponseDTO processFindingEvent(FindingCreatedEvent event);

    void envoyerEmail(NotificationEmailDto dto);

    void envoyerEmail(NotificationEmailDto dto, NotificationEmailRequestedEvent event);

    void seedNotification(NotificationResponseDTO seed);

    long countNotifications();

    List<NotificationResponseDTO> getAllNotifications();

    List<NotificationResponseDTO> getNotificationsByFindingId(Long findingId);

    NotificationResponseDTO getNotificationById(Long id);
}
