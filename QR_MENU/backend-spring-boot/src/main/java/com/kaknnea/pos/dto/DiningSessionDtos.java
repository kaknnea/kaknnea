package com.kaknnea.pos.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class DiningSessionDtos {

    @Data
    public static class DiningSessionResponse {
        private Long id;
        private Long tableId;
        private String tableNumber;
        /**
         * The one stable ticket number for this table's whole session (e.g.
         * "TK-2026-00007") — see {@code DocumentNumberUtil#ticketNumber}.
         * Every order (Sale) placed under this session shares this same
         * number; it does not change as more orders are added, only when
         * the session closes and a new one later opens for the table.
         */
        private String ticketNumber;
        /** OPEN, CLOSED. */
        private String status;
        private String openedAt;
        private String closedAt;
        private String openedByName;
        /** Every order (Sale) placed under this session, oldest first — full history, regardless of status. */
        private List<OrderSummary> orders;
        /** All currently-unpaid, accepted items across every order in this session, combined. */
        private OpenBill openBill;
    }

    @Data
    public static class OrderSummary {
        private Long saleId;
        private String saleNumber;
        /** Sale.status — HOLD, IN_PROGRESS, PAID, CREDIT, VOID, ... */
        private String status;
        /** "POS", "CUSTOMER", or "WAITER" — see Sale.orderSource. */
        private String orderSource;
        private BigDecimal grandTotal;
        private String createdAt;
        /** True once a KitchenTicket exists for this order — see KitchenTicketRepository#existsBySaleId. */
        private boolean sentToKitchen;
        /**
         * Staff review of a customer/waiter-submitted order — SUBMITTED,
         * ACCEPTED, REJECTED, or null. See Sale.acceptanceStatus's doc
         * comment for why this is orthogonal to {@link #status}.
         */
        private String acceptanceStatus;
    }

    /**
     * "Table 5 has orders 101/102/103, and they all owe one combined bill" —
     * every unpaid+accepted order (Sale) in the session, combined. Each item
     * still carries its originating {@code saleId}/{@code saleNumber} (see
     * {@link BillItem}), so this never loses which order an item came from —
     * see {@link DiningSessionService#buildOpenBill} for exactly which
     * orders contribute and why.
     */
    @Data
    public static class OpenBill {
        private List<BillItem> items;
        private BigDecimal subtotal;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
        private BigDecimal paidAmount;
        private BigDecimal balanceDue;
        private String currency;

        /**
         * The same {@link #items} broken out per underlying order instead of
         * flattened into one list — every printed bill groups its items by
         * ticket (see {@code DiningSessionService#buildOpenBill}'s per-Sale
         * loop, which builds both in lock-step), so the receipt can show
         * "TKT-2026-00073 — its items — its own Subtotal/Discount/Total"
         * as its own block rather than one anonymous line list under one
         * bill-wide total.
         */
        private List<BillTicketSummary> tickets;
    }

    /**
     * One order's own slice of a bill/receipt — its items plus its own
     * subtotal/discount/tax/total, exactly as that Sale itself carries them.
     * {@code discountAmount} in particular can't be reconstructed from
     * {@link BillItem#getLineTotal()} sums (an invoice-level discount is
     * subtracted after the lines, not baked into any one line — see {@code
     * Sale.discountAmount}'s doc comment), so this is populated straight
     * from the underlying {@code Sale} wherever a ticket-grouped bill is
     * built, never derived after the fact.
     */
    @Data
    public static class BillTicketSummary {
        private Long saleId;
        private String saleNumber;
        private List<BillItem> items;
        private BigDecimal subtotal;
        private BigDecimal discountAmount;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
    }

    /** One line item on the open bill, tagged with the order it came from. */
    @Data
    public static class BillItem {
        private Long saleId;
        private String saleNumber;
        /**
         * "POS", "CUSTOMER" (QR self-order), or "WAITER" — see {@code
         * Sale.orderSource}. Carried through to every bill/receipt this
         * item appears on (single-session pay/credit, combined multi-table
         * pay) so a settled/combined ticket never loses which channel an
         * order came in through, even though the underlying Sale rows stay
         * unmerged either way.
         */
        private String orderSource;
        private Long productId;
        private String productNameEn;
        private BigDecimal quantity;
        private BigDecimal unitPrice;
        private BigDecimal lineTotal;
        private String modifierSummary;
        private String note;
    }

    /**
     * The single receipt for one whole-bill payment — see
     * {@code SaleService#payDiningSessionBill}. Every order that was on the
     * open bill at the moment of payment is folded into these totals
     * ({@code saleIds} keeps the per-order paper trail), but this is the one
     * document the POS should generate/print — never one per underlying
     * Sale.
     */
    @Data
    public static class BillReceiptResponse {
        private String billNumber;
        private Long sessionId;
        private Long tableId;
        private String tableNumber;
        private List<Long> saleIds;
        private List<BillItem> items;
        private List<BillTicketSummary> tickets;
        private BigDecimal subtotal;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
        private BigDecimal amountPaid;
        private BigDecimal changeAmount;
        private String currency;
        private String paidAt;
        private List<BillPaymentLine> payments;
    }

    /** One tendered payment line on a {@link BillReceiptResponse} — same method vocabulary as {@code SaleDtos.PaymentRequest}. */
    @Data
    public static class BillPaymentLine {
        private String method;
        private BigDecimal amount;
    }

    /**
     * "Table 5, 6, 8, and 10 all get paid off together, one payment" —
     * request for {@code SaleService#payCombinedDiningSessionBills}. Each id
     * in {@code sessionIds} is one table's OPEN dining session (from
     * {@link DiningSessionService#listEligibleOpenBills}); tables are never
     * merged by this — every session/Sale stays its own row, this just
     * settles several of them under one payment. Reuses
     * {@code SaleDtos.PaymentRequest} verbatim for {@code payments} so every
     * existing payment method keeps working unchanged.
     */
    @Data
    public static class CombinedBillPayRequest {
        @NotNull
        private List<Long> sessionIds;
        @Valid
        @NotNull
        private List<SaleDtos.PaymentRequest> payments;
    }

    /**
     * The one receipt for a combined multi-table payment. {@link #tables}
     * keeps every included table's own items/subtotal clearly broken out
     * (never merged into a single anonymous line list) so the receipt
     * unambiguously identifies which tables were paid; the remaining fields
     * are the combined total actually charged.
     */
    @Data
    public static class CombinedBillReceiptResponse {
        private String combinedBillNumber;
        private List<TableBillSection> tables;
        private BigDecimal subtotal;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
        private BigDecimal amountPaid;
        private BigDecimal changeAmount;
        private String currency;
        private String paidAt;
        private List<BillPaymentLine> payments;
    }

    /** One table's own slice of a {@link CombinedBillReceiptResponse} — its own bill number, items, and totals, kept distinct from every other table's. */
    @Data
    public static class TableBillSection {
        private Long sessionId;
        private Long tableId;
        private String tableNumber;
        private String billNumber;
        private List<Long> saleIds;
        private List<BillItem> items;
        private List<BillTicketSummary> tickets;
        private BigDecimal subtotal;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
    }

    /**
     * "Table 5's whole open bill becomes customer debt instead of a cash
     * payment" — request for {@code SaleService#creditDiningSessionBill}.
     * Same due/expiry/notes vocabulary as {@code SaleDtos.CreditRequest}
     * (applied identically to every underlying Sale), plus the customer the
     * debt belongs to — required here since, unlike a single-sale credit, a
     * table's open orders don't necessarily already carry a customer.
     */
    @Data
    public static class SessionCreditRequest {
        @NotNull
        private Long customerId;
        private String dueDate;
        private String expiresAt;
        private String notes;
    }

    /**
     * The one receipt for converting a whole table bill to customer credit —
     * mirrors {@link BillReceiptResponse} but for the debt path: no
     * {@code amountPaid}/{@code changeAmount}/{@code payments}, instead the
     * customer the debt now belongs to and the amount added to their
     * balance.
     */
    @Data
    public static class CreditReceiptResponse {
        private String billNumber;
        private Long sessionId;
        private Long tableId;
        private String tableNumber;
        private List<Long> saleIds;
        private List<BillItem> items;
        private List<BillTicketSummary> tickets;
        private BigDecimal subtotal;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
        private Long customerId;
        private String customerName;
        private BigDecimal creditAmount;
        private String dueAt;
        private String currency;
        private String creditedAt;
    }

    /**
     * Looked-up-after-the-fact counterpart to {@link BillReceiptResponse}/
     * {@link CreditReceiptResponse} — {@code GET /api/pos/sales/bill/{billNumber}}
     * rebuilds this from every Sale still carrying that {@code billNumber}
     * (see {@code SaleService#getBillByNumber}), so a bill already settled
     * (and its session already CLOSED) can still be found and shown as one
     * combined view — the Receipts screen otherwise only ever showed the
     * individual TKT rows that happened to share the number, never the
     * bill as a whole. A superset of both settlement-time shapes rather
     * than two separate response types, since a stamped bill is
     * homogeneous in practice (settled via one {@code pay} or one
     * {@code credit} call, never both) — {@code paymentType} says which
     * half of the fields is meaningful; the other half stays null.
     */
    @Data
    public static class BillDetailResponse {
        private String billNumber;
        private Long tableId;
        private String tableNumber;
        private List<Long> saleIds;
        private List<BillItem> items;
        private List<BillTicketSummary> tickets;
        private BigDecimal subtotal;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
        private BigDecimal paidAmount;
        private String currency;

        /** "PAID" or "CREDIT" — which of the two field groups below is populated. */
        private String paymentType;

        // Populated when paymentType == "PAID" (cash/card settlement).
        private String paidAt;
        private List<BillPaymentLine> payments;

        // Populated when paymentType == "CREDIT".
        private Long customerId;
        private String customerName;
        private String dueAt;
        private String creditedAt;

        /**
         * Set only when this is a combined multi-table bill (looked up via
         * {@code combinedBillNumber} — see SaleService#getCombinedBillByNumber)
         * — each table's own section, same shape as {@link
         * CombinedBillReceiptResponse#tables} so a combined bill re-viewed
         * later renders with the same per-table grouping it originally
         * printed with. Null for a single-table bill, where {@link #items}/
         * {@link #tickets} above are already the complete flat list.
         */
        private List<TableBillSection> tableSections;
    }
}
