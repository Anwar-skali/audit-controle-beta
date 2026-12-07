package com.audit.platform.gateway.security;

import com.audit.platform.gateway.security.JwtService.UserAccount;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import reactor.core.publisher.Mono;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Logger log = LoggerFactory.getLogger(AuthController.class);

    private static final List<UserAccount> ACCOUNTS = List.of(
            new UserAccount("u-auditor-1", "anwar.auditor", "Anwar Dahbi Skali",
                    "anwar.auditor@audit-platform.internal", "AUDITOR", "Audit@2026"),
            new UserAccount("u-supervisor-1", "mehdi.responsable", "Mehdi El Bidaoui",
                    "mehdi.responsable@audit-platform.internal", "SUPERVISOR", "Audit@2026"),
            new UserAccount("u-direction-1", "direction", "Direction Générale",
                    "direction@audit-platform.internal", "DIRECTION", "Audit@2026"),
            new UserAccount("u-admin-1", "admin", "Administrateur Système",
                    "admin@audit-platform.internal", "ADMIN", "Admin@2026")
    );

    private final JwtService jwtService;

    public AuthController(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @PostMapping("/login")
    public Mono<ResponseEntity<Object>> login(@RequestBody LoginRequest request) {
        String identifier = request.username() == null ? "" : request.username().trim().toLowerCase();
        String password = request.password() == null ? "" : request.password();

        Optional<UserAccount> match = ACCOUNTS.stream()
                .filter(acc -> (acc.username().equalsIgnoreCase(identifier)
                        || acc.email().equalsIgnoreCase(identifier))
                        && acc.password().equals(password))
                .findFirst();

        if (match.isEmpty()) {
            log.warn("[Auth] Failed login attempt for identifier='{}'", identifier);
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "timestamp", LocalDateTime.now().toString(),
                    "status", 401,
                    "error", "Unauthorized",
                    "message", "Identifiant ou mot de passe incorrect."
            )));
        }

        UserAccount user = match.get();
        String token = jwtService.generateToken(user);
        log.info("[Auth] Successful JWT login for user='{}', role='{}'", user.username(), user.role());

        return Mono.just(ResponseEntity.ok(Map.of(
                "token", token,
                "accessToken", token,
                "expiresIn", jwtService.getExpirationSeconds(),
                "user", Map.of(
                        "id", user.id(),
                        "username", user.username(),
                        "fullName", user.fullName(),
                        "email", user.email(),
                        "role", user.role()
                )
        )));
    }

    @GetMapping("/me")
    public Mono<ResponseEntity<Object>> me(
            @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", 401,
                    "error", "Unauthorized",
                    "message", "Jeton Bearer manquant."
            )));
        }

        try {
            Map<String, Object> claims = jwtService.parseAndValidate(authHeader.substring(7).trim());
            return Mono.just(ResponseEntity.ok(Map.of(
                    "id", claims.getOrDefault("uid", ""),
                    "username", claims.getOrDefault("sub", ""),
                    "fullName", claims.getOrDefault("name", ""),
                    "email", claims.getOrDefault("email", ""),
                    "role", claims.getOrDefault("role", "AUDITOR")
            )));
        } catch (Exception e) {
            return Mono.just(ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "status", 401,
                    "error", "Unauthorized",
                    "message", e.getMessage()
            )));
        }
    }

    public record LoginRequest(String username, String password) {}
}
