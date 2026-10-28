package com.kaknnea.pos.security;

import com.kaknnea.pos.domain.Device;
import com.kaknnea.pos.repository.DeviceRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Works out which device a request comes from and which register that device is bound to, and records the
 * answer as request attributes for {@code ShiftResolver}. It rejects a request only from a TERMINATED device (a manager revoked it,
 * see {@code DeviceService#terminate}): 401 {@code DEVICE_TERMINATED}, so the app drops its session. Signing in is left to
 * {@code AuthService}, which answers with a message the sign-in screen can show.
 *
 * <p>Terminal identity, strongest first:
 * <ol>
 *   <li>the {@code tid} claim signed into the JWT at login (set by {@link JwtAuthFilter});</li>
 *   <li>the {@value #TERMINAL_HEADER} header - a transition fallback for sessions without the claim.</li>
 * </ol>
 * When the claim exists the header is ignored. Neither is cryptographic device attestation: the terminal id is
 * whatever the client declared at login, so binding is a consistency/safety control (it removes ambiguity and
 * stops a cashier steering money to an arbitrary register), not a defence against a deliberately forged id.
 * Only an ACTIVE device produces a binding: through the register it holds, or - when it holds none - through the store assigned to it.
 * Anything else is a legacy, unbound request.
 */
@Component
public class DeviceContextFilter extends OncePerRequestFilter {

    public static final String TERMINAL_HEADER = "X-Terminal-Id";
    public static final String TERMINATED_CODE = "DEVICE_TERMINATED";
    public static final String TERMINAL_ATTRIBUTE = "kaknnea.terminalId";
    public static final String BOUND_REGISTER_ATTRIBUTE = "kaknnea.boundRegisterId";
    /** The store assigned to an active device that holds NO register (a waiter phone, a kitchen screen); see {@code DeviceService#assignStore}. */
    public static final String DEVICE_STORE_ATTRIBUTE = "kaknnea.deviceStoreId";
    public static final String DEVICE_ATTRIBUTE = "kaknnea.deviceId";

    private final DeviceRepository deviceRepository;

    public DeviceContextFilter(DeviceRepository deviceRepository) {
        this.deviceRepository = deviceRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String terminalId = (String) request.getAttribute(TERMINAL_ATTRIBUTE);
        if (terminalId == null || terminalId.isBlank()) {
            terminalId = request.getHeader(TERMINAL_HEADER);
        }
        if (terminalId != null && !terminalId.isBlank()) {
            terminalId = terminalId.trim();
            request.setAttribute(TERMINAL_ATTRIBUTE, terminalId);
            Device device = deviceRepository.findByTerminalId(terminalId).orElse(null);
            if (device != null && !device.isActive() && !isSignIn(request)) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType("application/json");
                response.getWriter().write("{\"message\":\"This device has been terminated.\",\"code\":\"" + TERMINATED_CODE + "\"}");
                return;
            }
            if (device != null && device.isActive()) {
                request.setAttribute(DEVICE_ATTRIBUTE, device.getId());
                if (device.getRegister() != null) {
                    request.setAttribute(BOUND_REGISTER_ATTRIBUTE, device.getRegister().getId());
                } else if (device.getStore() != null) {
                    // no register, but top management put it in a store: that store is its physical context, like a register's store
                    request.setAttribute(DEVICE_STORE_ATTRIBUTE, device.getStore().getId());
                }
            }
        }
        chain.doFilter(request, response);
    }

    private static boolean isSignIn(HttpServletRequest request) {
        return request.getRequestURI() != null && request.getRequestURI().endsWith("/api/auth/login");
    }
}
