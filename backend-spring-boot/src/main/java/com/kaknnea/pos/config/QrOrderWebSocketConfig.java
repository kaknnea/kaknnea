package com.kaknnea.pos.config;

import com.kaknnea.pos.websocket.QrOrderEventsWebSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

/**
 * Registers the `/ws/qr-orders` live-feed endpoint so POS clients can open a
 * WebSocket and receive QR self-order events (see
 * {@link QrOrderEventsWebSocketHandler}).
 */
@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class QrOrderWebSocketConfig implements WebSocketConfigurer {
    private final QrOrderEventsWebSocketHandler qrOrderEventsWebSocketHandler;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry
                .addHandler(
                        qrOrderEventsWebSocketHandler,
                        "/ws/qr-orders"
                )
                // Restrict to your deployed app origins in production.
                .setAllowedOriginPatterns("*");
    }
}
