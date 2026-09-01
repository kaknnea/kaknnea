package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.KitchenTicket;
import com.kaknnea.pos.domain.KitchenTicketLine;
import com.kaknnea.pos.domain.Sale;
import com.kaknnea.pos.domain.SaleLine;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.dto.KitchenTicketDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.KitchenTicketRepository;
import com.kaknnea.pos.repository.SaleRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.util.SecurityUtil;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates the kitchen's copy of an accepted order, and drives its status
 * lifecycle: WAITING -&gt; COOKING -&gt; FINISHED, or WAITING/COOKING -&gt;
 * CANCELLED (see KitchenTicket.status's doc comment). No notifications, no
 * Kitchen/Waiter Flutter UI — this is the backend state machine only. See
 * KitchenTicket's doc comment for why lines are snapshotted rather than a
 * live view of Sale.lines.
 */
@Service
public class KitchenTicketService {
    private final KitchenTicketRepository kitchenTicketRepository;
    private final SaleRepository saleRepository;
    private final UserRepository userRepository;
    private final QrOrderBroadcastService broadcastService;

    public KitchenTicketService(KitchenTicketRepository kitchenTicketRepository,
            SaleRepository saleRepository,
            UserRepository userRepository,
            QrOrderBroadcastService broadcastService) {
        this.kitchenTicketRepository = kitchenTicketRepository;
        this.saleRepository = saleRepository;
        this.userRepository = userRepository;
        this.broadcastService = broadcastService;
    }

    /**
     * Creates the kitchen ticket for {@code saleId} and must not already
     * have one (checked here, and again enforced at the DB level by
     * kitchen_tickets' unique `sale_id`, matching this codebase's existing
     * convention of pairing an application-level check with a DB constraint
     * — see e.g. Sale.saleNumber/clientRef).
     *
     * <p>Acceptance gate: rejects SUBMITTED (still awaiting staff review)
     * and REJECTED, but allows ACCEPTED *and* {@code null}. A null
     * acceptanceStatus means the order never entered the waiter/QR review
     * workflow in the first place — a POS-direct order — which
     * {@link DiningSessionService#billableSales} already treats as
     * "implicitly approved" for billing; this mirrors that same rule for
     * kitchen-sending.
     */
    @Transactional
    public KitchenTicketDtos.KitchenTicketResponse create(Long saleId) {
        Sale sale = saleRepository.findById(saleId).orElseThrow(() -> new ApiException("Sale not found"));

        String acceptance = sale.getAcceptanceStatus();
        if ("SUBMITTED".equals(acceptance) || "REJECTED".equals(acceptance)) {
            throw new ApiException(
                    "Cannot create a kitchen ticket for an order that is not accepted (status: " + acceptance + ")");
        }
        if (kitchenTicketRepository.existsBySaleId(saleId)) {
            throw new ApiException("A kitchen ticket already exists for this order");
        }
        if (sale.getLines().isEmpty()) {
            throw new ApiException("Cannot create a kitchen ticket for an order with no items");
        }

        KitchenTicket ticket = new KitchenTicket();
        ticket.setSale(sale);
        ticket.setCreatedBy(currentActorOrNull());
        ticket.setLines(snapshotLines(sale.getLines(), ticket));

        KitchenTicket saved = kitchenTicketRepository.save(ticket);
        broadcastService.broadcastKitchenEvent("KITCHEN_TICKET_CREATED", saved);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public KitchenTicketDtos.KitchenTicketResponse getBySaleId(Long saleId) {
        return kitchenTicketRepository.findBySaleId(saleId).map(this::toResponse).orElse(null);
    }

    /** By the kitchen ticket's own id — what POS/Waiter poll to retrieve current kitchen status. */
    @Transactional(readOnly = true)
    public KitchenTicketDtos.KitchenTicketResponse getById(Long id) {
        return toResponse(requireTicket(id));
    }

    /** WAITING -> COOKING. */
    @Transactional
    public KitchenTicketDtos.KitchenTicketResponse startCooking(Long id) {
        KitchenTicket ticket = requireTicket(id);
        requireStatus(ticket, "WAITING", "start cooking on");
        ticket.setStatus("COOKING");
        ticket.setCookingStartedAt(Instant.now());
        KitchenTicket saved = kitchenTicketRepository.save(ticket);
        broadcastService.broadcastKitchenEvent("KITCHEN_STATUS_CHANGED", saved);
        return toResponse(saved);
    }

    /** COOKING -> FINISHED. */
    @Transactional
    public KitchenTicketDtos.KitchenTicketResponse finish(Long id) {
        KitchenTicket ticket = requireTicket(id);
        requireStatus(ticket, "COOKING", "finish");
        ticket.setStatus("FINISHED");
        ticket.setFinishedAt(Instant.now());
        KitchenTicket saved = kitchenTicketRepository.save(ticket);
        broadcastService.broadcastKitchenEvent("KITCHEN_STATUS_CHANGED", saved);
        return toResponse(saved);
    }

    /** WAITING or COOKING -> CANCELLED. */
    @Transactional
    public KitchenTicketDtos.KitchenTicketResponse cancel(Long id) {
        KitchenTicket ticket = requireTicket(id);
        requireStatusIn(ticket, Set.of("WAITING", "COOKING"), "cancel");
        ticket.setStatus("CANCELLED");
        ticket.setCancelledAt(Instant.now());
        KitchenTicket saved = kitchenTicketRepository.save(ticket);
        broadcastService.broadcastKitchenEvent("KITCHEN_STATUS_CHANGED", saved);
        return toResponse(saved);
    }

    /**
     * FINISHED -&gt; CUSTOMER_RECEIVED — the waiter confirming they've
     * physically delivered the food. Deliberately a separate transition
     * from the kitchen's own three (start-cooking/finish/cancel): the
     * kitchen's job ends at FINISHED, and this never runs on its behalf —
     * it's triggered only by the waiter app, on the same ticket resource.
     * Guarded exactly like the others (current status must be FINISHED),
     * which is what prevents marking an order received before the kitchen
     * has actually finished it, and prevents doing this twice (a ticket
     * already CUSTOMER_RECEIVED is no longer FINISHED, so a repeat call
     * fails the same guard cleanly instead of silently double-processing).
     */
    @Transactional
    public KitchenTicketDtos.KitchenTicketResponse markCustomerReceived(Long id) {
        KitchenTicket ticket = requireTicket(id);
        requireStatus(ticket, "FINISHED", "mark as received by the customer");
        ticket.setStatus("CUSTOMER_RECEIVED");
        ticket.setCustomerReceivedAt(Instant.now());
        KitchenTicket saved = kitchenTicketRepository.save(ticket);
        broadcastService.broadcastKitchenEvent("KITCHEN_STATUS_CHANGED", saved);
        return toResponse(saved);
    }

    /**
     * Lists tickets across the given statuses, oldest first — feeds the
     * waiter app's order-ticket list (grouped/filtered by status). Read-only,
     * same permission as every other endpoint here; doesn't touch the
     * Kitchen Display, which never calls this (it builds its board purely
     * from the live WebSocket feed).
     */
    @Transactional(readOnly = true)
    public List<KitchenTicketDtos.KitchenTicketResponse> list(List<String> statuses) {
        List<String> effectiveStatuses = (statuses == null || statuses.isEmpty())
                ? List.of("WAITING", "COOKING", "FINISHED", "CUSTOMER_RECEIVED")
                : statuses;
        return kitchenTicketRepository.findByStatusInOrderByCreatedAtAsc(effectiveStatuses).stream()
                .map(this::toResponse)
                .toList();
    }

    private KitchenTicket requireTicket(Long id) {
        return kitchenTicketRepository.findById(id)
                .orElseThrow(() -> new ApiException("Kitchen ticket not found"));
    }

    private void requireStatus(KitchenTicket ticket, String requiredStatus, String action) {
        if (!requiredStatus.equals(ticket.getStatus())) {
            throw new ApiException("Cannot " + action + " a kitchen ticket with status " + ticket.getStatus());
        }
    }

    private void requireStatusIn(KitchenTicket ticket, Set<String> allowedStatuses, String action) {
        if (!allowedStatuses.contains(ticket.getStatus())) {
            throw new ApiException("Cannot " + action + " a kitchen ticket with status " + ticket.getStatus());
        }
    }

    private List<KitchenTicketLine> snapshotLines(List<SaleLine> saleLines, KitchenTicket ticket) {
        return saleLines.stream().map(saleLine -> {
            KitchenTicketLine line = new KitchenTicketLine();
            line.setTicket(ticket);
            line.setProduct(saleLine.getProduct());
            line.setQuantity(saleLine.getQuantity());
            line.setModifierSummary(saleLine.getModifierSummary());
            line.setModifierData(saleLine.getModifierData());
            line.setNote(saleLine.getLineNote());
            line.setRoundId(saleLine.getRoundId());
            return line;
        }).toList();
    }

    private User currentActorOrNull() {
        return userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
    }

    private KitchenTicketDtos.KitchenTicketResponse toResponse(KitchenTicket ticket) {
        Sale sale = ticket.getSale();
        KitchenTicketDtos.KitchenTicketResponse resp = new KitchenTicketDtos.KitchenTicketResponse();
        resp.setId(ticket.getId());
        resp.setSaleId(sale.getId());
        resp.setSaleNumber(sale.getSaleNumber());
        resp.setTableId(sale.getTable() != null ? sale.getTable().getId() : null);
        resp.setTableNumber(sale.getTable() != null ? sale.getTable().getTableNumber() : null);
        resp.setOrderSource(sale.getOrderSource());
        resp.setCreatedAt(ticket.getCreatedAt() != null ? ticket.getCreatedAt().toString() : null);
        resp.setCreatedByName(ticket.getCreatedBy() != null ? ticket.getCreatedBy().getFullName() : null);
        resp.setStatus(ticket.getStatus());
        resp.setCookingStartedAt(ticket.getCookingStartedAt() != null ? ticket.getCookingStartedAt().toString() : null);
        resp.setFinishedAt(ticket.getFinishedAt() != null ? ticket.getFinishedAt().toString() : null);
        resp.setCancelledAt(ticket.getCancelledAt() != null ? ticket.getCancelledAt().toString() : null);
        resp.setCustomerReceivedAt(ticket.getCustomerReceivedAt() != null ? ticket.getCustomerReceivedAt().toString() : null);
        resp.setLines(ticket.getLines().stream().map(line -> {
            KitchenTicketDtos.KitchenTicketLineResponse lr = new KitchenTicketDtos.KitchenTicketLineResponse();
            lr.setProductId(line.getProduct().getId());
            lr.setProductNameEn(line.getProduct().getNameEn());
            lr.setProductNameKm(line.getProduct().getNameKm());
            lr.setQuantity(line.getQuantity());
            lr.setModifierSummary(line.getModifierSummary());
            lr.setNote(line.getNote());
            lr.setRoundId(line.getRoundId());
            return lr;
        }).toList());
        return resp;
    }
}
