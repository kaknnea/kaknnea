package com.kaknnea.pos.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kaknnea.pos.domain.Sale;
import java.io.IOException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

/**
 * Broadcast room for the /ws/qr-orders feed: every authenticated POS
 * terminal that is connected gets every QR-order event. Unlike the existing
 * CustomerDisplayWebSocketHandler/ScannerRelayWebSocketHandler (strict 1:1
 * session-code pairing), this is deliberately many-listeners since any
 * terminal might need to know a new QR order arrived.
 */
@Slf4j
@Service
public class QrOrderBroadcastService {
    private final ObjectMapper objectMapper;
    private final SettingsService settingsService;
    private final Set<WebSocketSession> sessions = ConcurrentHashMap.newKeySet();

    public QrOrderBroadcastService(ObjectMapper objectMapper, SettingsService settingsService) {
        this.objectMapper = objectMapper;
        this.settingsService = settingsService;
    }

    public void register(WebSocketSession session) {
        sessions.add(session);
    }

    public void unregister(WebSocketSession session) {
        sessions.remove(session);
    }

    public void broadcast(String type, Sale sale, int deltaItemCount) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", type);
        payload.put("saleId", sale.getId());
        payload.put("saleNumber", sale.getSaleNumber());
        payload.put("tableId", sale.getTable() == null ? null : sale.getTable().getId());
        payload.put("tableNumber", sale.getTable() == null ? null : sale.getTable().getTableNumber());
        payload.put("section", sale.getTable() == null ? null : sale.getTable().getSection());
        payload.put("itemCount", sale.getLines().stream()
                .mapToInt(line -> line.getQuantity().intValue())
                .sum());
        payload.put("deltaItemCount", deltaItemCount);
        payload.put("grandTotal", sale.getGrandTotal());
        payload.put("currency", settingsService.get().getCurrency());
        payload.put("timestamp", Instant.now().toString());

        String json;
        try {
            json = objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            log.warn("Failed to serialize QR order broadcast for sale {}: {}", sale.getId(), e.getMessage());
            return;
        }

        TextMessage message = new TextMessage(json);
        for (WebSocketSession session : sessions) {
            try {
                if (session.isOpen()) {
                    session.sendMessage(message);
                }
            } catch (IOException e) {
                log.debug("Failed to deliver QR order broadcast to session {}: {}", session.getId(), e.getMessage());
            }
        }
    }
}
