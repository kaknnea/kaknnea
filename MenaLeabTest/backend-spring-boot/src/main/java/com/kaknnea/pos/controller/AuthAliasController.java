package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.AuthDtos;
import com.kaknnea.pos.dto.SecurityDtos;
import com.kaknnea.pos.security.ClientIdentityPolicy;
import com.kaknnea.pos.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/auth")
public class AuthAliasController {
    private final AuthService authService;

    /** Optional (a controller built by hand in a unit test has none): the "every staff app signs in as a device" rule. */
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private ClientIdentityPolicy clientIdentity;

    public AuthAliasController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public AuthDtos.LoginResponse login(@Valid @RequestBody AuthDtos.LoginRequest request, HttpServletRequest http) {
        if (clientIdentity != null) {
            clientIdentity.checkLogin(http.getHeader(ClientIdentityPolicy.CLIENT_HEADER), request);
        }
        return authService.login(request, http.getRemoteAddr(), http.getHeader("User-Agent"));
    }

    @PostMapping("/request-reset")
    public SecurityDtos.PasswordResetResponse requestReset(
            @Valid @RequestBody SecurityDtos.PasswordResetRequest request) {
        return authService.requestPasswordReset(request);
    }

    @PostMapping("/reset")
    public SecurityDtos.PasswordResetResponse reset(@Valid @RequestBody SecurityDtos.PasswordResetConfirm request) {
        return authService.resetPassword(request);
    }

    @PostMapping("/change-password")
    public SecurityDtos.PasswordResetResponse changePassword(
            @Valid @RequestBody SecurityDtos.PasswordChangeRequest request,
            Authentication authentication) {
        return authService.changePassword(authentication.getName(), request);
    }
}
