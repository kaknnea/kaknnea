package com.kaknnea.pos.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class SaleDtos {
    @Data
    public static class SaleLineRequest {
        @NotNull
        private Long productId;
        @NotNull
        private BigDecimal quantity;
        @NotNull
        private BigDecimal unitPrice;
        private BigDecimal lineDiscount = BigDecimal.ZERO;
        private String note;
        private String modifierSummary;
        private String modifierData;
    }

    @Data
    public static class SaleCreateRequest {
        private Long customerId;
        private Long tableId;
        private Long heldTicketId;
        private String terminalId;
        private String idempotencyKey;
        private String note;
        private BigDecimal invoiceDiscount = BigDecimal.ZERO;
        private double taxRate = 0.0;
        private String clientRef;
        @Valid
        @NotNull
        private List<SaleLineRequest> lines;
    }

    @Data
    public static class SaleResponse {
        private Long id;
        private String invoiceNumber;
        private String status;
        private BigDecimal subtotal;
        private BigDecimal discountAmount;
        private double taxRate;
        private BigDecimal taxAmount;
        private BigDecimal grandTotal;
        private BigDecimal paidAmount;
        private String note;
        private Long customerId;
        private String customerName;
        private Long tableId;
        private String tableNumber;
        private String cashierName;
        private String createdAt;
        private String endDate;
        private List<SaleLineResponse> lines;
    }

    @Data
    public static class SaleLineResponse {
        private Long id;
        private Long productId;
        private String productNameEn;
        private String productNameKm;
        private BigDecimal quantity;
        private BigDecimal unitPrice;
        private BigDecimal lineDiscount;
        private BigDecimal lineTotal;
        private String note;
        private String modifierSummary;
        private String modifierData;
    }

    @Data
    public static class PaymentRequest {
        @NotNull
        private String method;
        @NotNull
        private BigDecimal amount;
    }

    @Data
    public static class PayRequest {
        @Valid
        @NotNull
        private List<PaymentRequest> payments;
    }

    @Data
    public static class RefundRequest {
        @NotNull
        private BigDecimal amount;
        @NotNull
        private String method;
        private String reason;
    }

    @Data
    public static class CreditRepaymentRequest {
        @NotNull
        private BigDecimal amount;
        @NotNull
        private String method;
        private String notes;
    }
}
