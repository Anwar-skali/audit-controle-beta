package com.audit.platform.notification.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record NotificationEmailDto(
        @NotBlank(message = "L'adresse email est obligatoire")
        @Email(message = "Format d'adresse email invalide")
        String email,
        @NotBlank(message = "Le sujet est obligatoire")
        String sujet,
        @NotBlank(message = "Le contenu est obligatoire")
        String contenu
) {}
