package com.kaknnea.pos.websocket;

import com.kaknnea.pos.security.JwtUtil;
import com.kaknnea.pos.service.QrOrderBroadcastService;
import java.net.URI;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * POS-facing feed of QR-order events. Unlike the pairing sockets
 * (CustomerDisplayWebSocketHandler/ScannerRelayWebSocketHandler), this one
 * carries real order/table data, so — even though /ws/** is permitAll at the
 * HTTP security layer — the handshake requires a valid staff JWT passed as
 * ?token=, verified here with the same JwtUtil used for REST auth.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class QrOrderBroadcastWebSocketHandler extends TextWebSocketHandler {
    private final JwtUtil jwtUtil;
    private final QrOrderBroadcastService broadcastService;

    @Override
    public void afterConnectionEstablished(WebSocketSession session) throws Exception {
        String token = extractToken(session.getUri());
        if (token == null || token.isBlank()) {
            session.close(new CloseStatus(1008, "Missing auth token"));
            return;
        }
        try {
            jwtUtil.parse(token);
        } catch (Exception ex) {
            session.close(new CloseStatus(1008, "Invalid or expired token"));
            return;
        }
        broadcastService.register(session);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        broadcastService.unregister(session);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
        broadcastService.unregister(session);
        log.debug("QR order broadcast transport error for {}: {}", session.getId(), exception.getMessage());
        if (session.isOpen()) {
            session.close(CloseStatus.SERVER_ERROR);
        }
    }

    private String extractToken(URI uri) {
        if (uri == null) {
            return null;
        }
        return UriComponentsBuilder.fromUri(uri).build().getQueryParams().getFirst("token");
    }
}
