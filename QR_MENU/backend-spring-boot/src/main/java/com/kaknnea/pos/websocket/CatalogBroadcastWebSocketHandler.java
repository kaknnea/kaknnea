package com.kaknnea.pos.websocket;

import com.kaknnea.pos.service.CatalogBroadcastService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * Public feed of "the menu/catalog changed, please refetch" events for the
 * QR-menu customer app. Unlike {@code QrOrderBroadcastWebSocketHandler},
 * this handshake needs NO auth check at all — the menu/catalog data it's
 * telling clients to refetch is already fully public via
 * {@code /api/public/qr/**}, and the event payload itself carries nothing
 * but a type + timestamp. Same no-JWT style as
 * {@code CustomerDisplayWebSocketHandler}/{@code ScannerRelayWebSocketHandler},
 * but a flat many-listener fan-out like {@code QrOrderBroadcastWebSocketHandler}
 * rather than a 1:1 session-code pairing — any number of customer tabs may
 * be open at once, all wanting the same event.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class CatalogBroadcastWebSocketHandler extends TextWebSocketHandler {
    private final CatalogBroadcastService broadcastService;

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        broadcastService.register(session);
    }

    @Override
    public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
        broadcastService.unregister(session);
    }

    @Override
    public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
        broadcastService.unregister(session);
        log.debug("Catalog broadcast transport error for {}: {}", session.getId(), exception.getMessage());
        if (session.isOpen()) {
            session.close(CloseStatus.SERVER_ERROR);
        }
    }
}
