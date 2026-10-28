package com.kaknnea.pos.config;

import com.kaknnea.pos.websocket.QrOrderBroadcastWebSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class QrOrderWebSocketConfig implements WebSocketConfigurer {
    private final QrOrderBroadcastWebSocketHandler qrOrderBroadcastWebSocketHandler;
    private final com.kaknnea.pos.websocket.WsTicketHandshakeInterceptor ticketInterceptor;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry
                .addHandler(qrOrderBroadcastWebSocketHandler, "/ws/qr-orders")
                // ?ticket= from POST /api/ws/ticket (the legacy ?token= only while ws.legacy-token.enabled)
                .addInterceptors(ticketInterceptor)
                // Restrict this to your deployed app origins in production.
                .setAllowedOriginPatterns("*");
    }
}
