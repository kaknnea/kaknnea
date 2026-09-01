package com.kaknnea.pos.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kaknnea.pos.domain.KitchenTicket;
import com.kaknnea.pos.domain.Sale;
import java.io.IOException;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

/**
 * Broadcast room for the /ws/qr-orders feed: every authenticated staff
 * terminal that is connected gets every event, fanned out unfiltered (no
 * per-client subscriptions/rooms) — a client filters by its own {@code
 * type} field client-side. Unlike CustomerDisplayWebSocketHandler/
 * ScannerRelayWebSocketHandler (strict 1:1 session-code pairing), this is
 * deliberately many-listeners since any terminal might need to know.
 *
 * Originally QR-order-only (hence the class/endpoint name — kept as-is so
 * the already-shipped Flutter POS client, which connects to this exact
 * URL, keeps working with zero changes); now the general order/kitchen
 * event channel too. {@link #broadcast(String, Sale, int)} is the original
 * QR-order-shaped method, untouched, still used by QrOrderService for
 * NEW_QR_ORDER/QR_ORDER_UPDATED. The broadcastXxx methods below are the new
 * ones added for NEW_ORDER/ORDER_ACCEPTED/KITCHEN_TICKET_CREATED/
 * KITCHEN_STATUS_CHANGED — see each method's own doc comment for who
 * publishes it and its payload shape.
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

    /**
     * Original QR-order broadcast shape — see QrOrderService's
     * NEW_QR_ORDER/QR_ORDER_UPDATED calls (unchanged) and, more recently,
     * NEW_ORDER (added alongside NEW_QR_ORDER — see that call site's doc
     * comment). {@code orderSource} was added to the payload specifically
     * for NEW_ORDER's consumer (the POS AppBar's order-notifications
     * button, which needs to label an order CUSTOMER/WAITER/POS) — additive
     * field, no existing consumer reads or is affected by it.
     */
    public void broadcast(String type, Sale sale, int deltaItemCount) {
        Map<String, Object> payload = orderPayload(type, sale, deltaItemCount, Instant.now());
        send(payload, sale.getId());
    }

    /**
     * Same wire shape {@link #broadcast} sends live, built without actually
     * sending it — used by {@code SaleController#pendingReviewNotifications}
     * to replay still-SUBMITTED orders to a POS terminal that just
     * (re)connected, so the Flutter {@code QrOrderEvent.fromJson} parser
     * that already handles the live feed can parse these identically. Takes
     * an explicit {@code timestamp} (the Sale's own {@code createdAt}, not
     * "now") so a replayed order shows when it actually happened, not when
     * the cashier happened to open the app.
     */
    public Map<String, Object> orderPayload(String type, Sale sale, int deltaItemCount, Instant timestamp) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", type);
        payload.put("saleId", sale.getId());
        payload.put("saleNumber", sale.getSaleNumber());
        payload.put("tableId", sale.getTable() == null ? null : sale.getTable().getId());
        payload.put("tableNumber", sale.getTable() == null ? null : sale.getTable().getTableNumber());
        payload.put("section", sale.getTable() == null ? null : sale.getTable().getSection());
        payload.put("orderSource", sale.getOrderSource());
        payload.put("itemCount", sale.getLines().stream()
                .mapToInt(line -> line.getQuantity().intValue())
                .sum());
        payload.put("deltaItemCount", deltaItemCount);
        payload.put("grandTotal", sale.getGrandTotal());
        payload.put("currency", settingsService.get().getCurrency());
        payload.put("timestamp", timestamp.toString());
        return payload;
    }

    /**
     * Published by SaleService#accept, right after a SUBMITTED order
     * (customer/waiter) transitions to ACCEPTED. Intended recipients: every
     * other connected POS terminal today (multi-terminal awareness — the
     * accepting terminal already knows via its own response); a future
     * Waiter app, once built, would use this to show "your order was
     * accepted" without polling.
     */
    public void broadcastOrderAccepted(Sale sale) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "ORDER_ACCEPTED");
        payload.put("saleId", sale.getId());
        payload.put("saleNumber", sale.getSaleNumber());
        payload.put("tableId", sale.getTable() == null ? null : sale.getTable().getId());
        payload.put("tableNumber", sale.getTable() == null ? null : sale.getTable().getTableNumber());
        payload.put("orderSource", sale.getOrderSource());
        payload.put("timestamp", Instant.now().toString());
        send(payload, sale.getId());
    }

    /**
     * Published by SaleService#reject, right after a SUBMITTED order
     * (customer/waiter) transitions to REJECTED — same shape/rationale as
     * {@link #broadcastOrderAccepted}, the counterpart that was missing
     * until now. Intended recipients: every other connected POS terminal,
     * the Waiter app ("order rejected, please try again"), and — since it
     * also reaches every open /ws/qr-orders connection — is the trigger a
     * future customer QR-menu live channel could use instead of polling;
     * today the QR menu app still polls GET .../order-status, which reads
     * this same acceptanceStatus via QrOrderService#mapCustomerStatus.
     */
    public void broadcastOrderRejected(Sale sale) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "ORDER_REJECTED");
        payload.put("saleId", sale.getId());
        payload.put("saleNumber", sale.getSaleNumber());
        payload.put("tableId", sale.getTable() == null ? null : sale.getTable().getId());
        payload.put("tableNumber", sale.getTable() == null ? null : sale.getTable().getTableNumber());
        payload.put("orderSource", sale.getOrderSource());
        payload.put("timestamp", Instant.now().toString());
        send(payload, sale.getId());
    }

    /**
     * Published by KitchenTicketService for KITCHEN_TICKET_CREATED
     * (ticket.status is WAITING at that point) and KITCHEN_STATUS_CHANGED
     * (ticket.status is whatever it just transitioned to — COOKING/
     * FINISHED/CANCELLED). Intended recipients: today, every connected POS
     * terminal (via the existing generic refresh-on-any-event reaction in
     * the Flutter POS's qr_order_events_provider.dart — see this task's
     * final report for why that reaction isn't yet tailored per event
     * type); once built, a Kitchen Display app (to see new/updated
     * tickets) and a Waiter app (to see live prep status for orders they
     * placed) would connect to this same feed.
     */
    public void broadcastKitchenEvent(String type, KitchenTicket ticket) {
        Sale sale = ticket.getSale();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", type);
        payload.put("kitchenTicketId", ticket.getId());
        payload.put("saleId", sale.getId());
        payload.put("saleNumber", sale.getSaleNumber());
        payload.put("tableId", sale.getTable() == null ? null : sale.getTable().getId());
        payload.put("tableNumber", sale.getTable() == null ? null : sale.getTable().getTableNumber());
        payload.put("orderSource", sale.getOrderSource());
        payload.put("status", ticket.getStatus());
        payload.put("timestamp", Instant.now().toString());
        send(payload, sale.getId());
    }

    /**
     * Published by ModifierService/ProductService right after any
     * modifier or product edit (create/update/delete/archive) — see each
     * call site's own comment. No sale/table involved, so the payload is
     * just the type + timestamp; every connected staff terminal (POS,
     * Waiter app) reacts by refetching its own cached catalog rather than
     * trying to patch it in place from this event.
     */
    public void broadcastCatalogUpdated() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("type", "CATALOG_UPDATED");
        payload.put("timestamp", Instant.now().toString());
        send(payload, null);
    }

    /**
     * Every {@code broadcastXxx} method above funnels through here — and
     * every one of them is called from inside a still-open
     * {@code @Transactional} method (e.g. {@code SaleService#accept},
     * {@code KitchenTicketService#create}), synchronously, well before that
     * transaction actually commits. Sending the WebSocket message
     * immediately let a fast client (this app's own Kitchen Display —
     * see {@code KitchenTicketsNotifier#_handleCreated}) receive
     * KITCHEN_TICKET_CREATED and issue its `GET
     * /api/pos/kitchen-tickets/{id}` follow-up fetch before the row was
     * actually visible to that separate connection/transaction — the fetch
     * would silently fail (caught, logged, never retried) and the ticket
     * would only ever show up via the next reconnect's catch-up fetch, i.e.
     * exactly the "need to refresh to see the order" symptom this fixes.
     * Deferring to {@link TransactionSynchronization#afterCommit()} — when a
     * transaction is actually active — guarantees the row is durably
     * visible before anyone hears about it; a rolled-back transaction
     * correctly sends nothing, matching what {@code SaleService#accept}'s
     * own doc comment already assumed happened.
     */
    private void send(Map<String, Object> payload, Long saleIdForLogging) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    doSend(payload, saleIdForLogging);
                }
            });
        } else {
            doSend(payload, saleIdForLogging);
        }
    }

    private void doSend(Map<String, Object> payload, Long saleIdForLogging) {
        String json;
        try {
            json = objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            log.warn("Failed to serialize broadcast for sale {}: {}", saleIdForLogging, e.getMessage());
            return;
        }

        TextMessage message = new TextMessage(json);
        for (WebSocketSession session : sessions) {
            try {
                if (session.isOpen()) {
                    session.sendMessage(message);
                }
            } catch (IOException e) {
                log.debug("Failed to deliver broadcast to session {}: {}", session.getId(), e.getMessage());
            }
        }
    }
}
