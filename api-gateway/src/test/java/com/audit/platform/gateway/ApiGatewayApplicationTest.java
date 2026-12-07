package com.audit.platform.gateway;

import com.audit.platform.gateway.security.AuthController;
import com.audit.platform.gateway.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {
    "eureka.client.enabled=false",
    "spring.cloud.config.enabled=false"
})
class ApiGatewayApplicationTest {

    @Autowired
    private AuthController authController;

    @Autowired
    private JwtService jwtService;

    @Test
    void contextLoads_AndJwtLoginWorks() {
        var response = authController.login(
                new AuthController.LoginRequest("anwar.auditor", "Audit@2026")).block();
        assertThat(response).isNotNull();
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);

        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getBody();
        assertThat(body).containsKeys("token", "accessToken", "user");

        String token = (String) body.get("token");
        Map<String, Object> claims = jwtService.parseAndValidate(token);
        assertThat(claims.get("sub")).isEqualTo("anwar.auditor");
        assertThat(claims.get("role")).isEqualTo("AUDITOR");
    }

    @Test
    void login_InvalidPassword_Returns401() {
        var response = authController.login(
                new AuthController.LoginRequest("anwar.auditor", "wrong")).block();
        assertThat(response).isNotNull();
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
    }
}
