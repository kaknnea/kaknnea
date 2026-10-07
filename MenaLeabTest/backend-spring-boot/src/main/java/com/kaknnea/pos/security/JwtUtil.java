package com.kaknnea.pos.security;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;

@Component
public class JwtUtil {
    private final Key key;
    private final String issuer;
    private final long accessTokenMinutes;

    public JwtUtil(@Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.issuer}") String issuer,
            @Value("${app.jwt.access-token-minutes}") long accessTokenMinutes) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.issuer = issuer;
        this.accessTokenMinutes = accessTokenMinutes;
    }

    public String generateToken(String subject, List<String> roles, List<String> permissions) {
        return generateToken(subject, roles, permissions, null);
    }

    /** @param terminalId the device the user logged in from (claim "tid"), or null when none was sent */
    public String generateToken(String subject, List<String> roles, List<String> permissions, String terminalId) {
        Instant now = Instant.now();
        Instant exp = now.plusSeconds(accessTokenMinutes * 60);
        var builder = Jwts.builder()
                .setIssuer(issuer)
                .setSubject(subject)
                .setIssuedAt(Date.from(now))
                .setExpiration(Date.from(exp))
                .addClaims(Map.of("roles", roles, "permissions", permissions));
        if (terminalId != null && !terminalId.isBlank()) {
            builder.claim("tid", terminalId.trim());
        }
        return builder.signWith(key, SignatureAlgorithm.HS256).compact();
    }

    public JwtUser parse(String token) {
        var claims = Jwts.parserBuilder().setSigningKey(key).build().parseClaimsJws(token).getBody();
        String email = claims.getSubject();
        @SuppressWarnings("unchecked")
        List<String> roles = (List<String>) claims.get("roles", List.class);
        @SuppressWarnings("unchecked")
        List<String> permissions = (List<String>) claims.get("permissions", List.class);
        return new JwtUser(email, roles, permissions, claims.get("tid", String.class));
    }

    public record JwtUser(String email, List<String> roles, List<String> permissions, String terminalId) {
    }
}
