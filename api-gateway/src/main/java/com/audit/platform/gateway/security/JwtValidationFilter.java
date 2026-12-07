package com.audit.platform.gateway.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Validates Bearer JWT tokens when provided on gateway routes and propagates
 * authenticated user claims via X-Auth-User / X-Auth-Role headers.
 */
@Component
public class JwtValidationFilter implements GlobalFilter, Ordered {

    private static final Logger log = LoggerFactory.getLogger(JwtValidationFilter.class);

    private final JwtService jwtService;
    private final ObjectMapper objectMapper;

    public JwtValidationFilter(JwtService jwtService, ObjectMapper objectMapper) {
        this.jwtService = jwtService;
        this.objectMapper = objectMapper;
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String path = exchange.getRequest().getURI().getPath();
        if (path.startsWith("/api/auth/") || path.startsWith("/actuator/")) {
            return chain.filter(exchange);
        }

        String authHeader = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || authHeader.isBlank()) {
            // Allow unauthenticated health probes & Postman CRUD without Bearer header
            return chain.filter(exchange);
        }

        if (!authHeader.startsWith("Bearer ")) {
            return unauthorized(exchange, "En-tête Authorization Bearer invalide.");
        }

        try {
            String token = authHeader.substring(7).trim();
            Map<String, Object> claims = jwtService.parseAndValidate(token);
            ServerHttpRequest mutated = exchange.getRequest().mutate()
                    .header("X-Auth-User", String.valueOf(claims.getOrDefault("sub", "")))
                    .header("X-Auth-Role", String.valueOf(claims.getOrDefault("role", "")))
                    .build();
            return chain.filter(exchange.mutate().request(mutated).build());
        } catch (Exception e) {
            log.warn("[Gateway JWT] Rejected token on {}: {}", path, e.getMessage());
            return unauthorized(exchange, "Session JWT invalide ou expirée : " + e.getMessage());
        }
    }

    private Mono<Void> unauthorized(ServerWebExchange exchange, String message) {
        exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
        exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_JSON);
        try {
            byte[] body = objectMapper.writeValueAsBytes(Map.of(
                    "timestamp", LocalDateTime.now().toString(),
                    "status", 401,
                    "error", "Unauthorized",
                    "message", message,
                    "path", exchange.getRequest().getURI().getPath()
            ));
            DataBuffer buffer = exchange.getResponse().bufferFactory().wrap(body);
            return exchange.getResponse().writeWith(Mono.just(buffer));
        } catch (Exception e) {
            byte[] fallback = "{\"status\":401,\"error\":\"Unauthorized\"}".getBytes(StandardCharsets.UTF_8);
            return exchange.getResponse().writeWith(
                    Mono.just(exchange.getResponse().bufferFactory().wrap(fallback)));
        }
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
