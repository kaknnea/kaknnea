package com.kaknnea.pos.websocket;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Live feed of QR self-order activity to authenticated POS/staff listeners
 * (frontend `QrOrderEventsClient` connects to `/ws/qr-orders?token=...`).
 *
 * Every connection is a listener-only POS client — nothing is sent back over
 * this socket. Events are pushed to all open sessions via {@link #broadcast},
 * so a new QR order can be delivered to the POS for an immediate refresh
 * (Open Tickets / banner / chime) without polling.
 */
@Slf4j
@Component
public class QrOrderEventsWebSocketHandler extends TextWebSocketHandler {
    private final ConcurrentMap<String, WebSocketSession> sessions =
            new ConcurrentHashMap<>();

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        WebSocketSession safe = new ConcurrentWebSocketSessionDecorator(
                session, 5_000, 32 * 1024);
        sessions.put(session.getId(), safe);
        log.info("QR order events listener connected: {}", session.getId());
    }

    @Override
    public void afterConnectionClosed(
            WebSocketSession session, CloseStatus status) {
        sessions.remove(session.getId());
        log.info("QR order events listener disconnected: {}", session.getId());
    }

    @Override
    protected void handleTextMessage(
            WebSocketSession session, TextMessage message) {
        // Listener-only channel — the POS client never sends anything back.
    }

    /** Push a JSON payload to every connected POS listener. */
    public void broadcast(String json) {
        TextMessage message = new TextMessage(json);
        for (WebSocketSession session : sessions.values()) {
            try {
                if (session.isOpen()) {
                    session.sendMessage(message);
                }
            } catch (IOException e) {
                log.warn("Failed to push QR order event to {}: {}",
                        session.getId(), e.getMessage());
            }
        }
    }

    /** Number of connected POS listeners (for diagnostics). */
    public int connectedClients() {
        return sessions.size();
    }
}
