package com.kaknnea.pos.config;

import com.kaknnea.pos.websocket.CatalogBroadcastWebSocketHandler;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class CatalogWebSocketConfig implements WebSocketConfigurer {
    private final CatalogBroadcastWebSocketHandler catalogBroadcastWebSocketHandler;

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry
                .addHandler(catalogBroadcastWebSocketHandler, "/ws/catalog")
                // Restrict this to your deployed app origins in production.
                .setAllowedOriginPatterns("*");
    }
}
