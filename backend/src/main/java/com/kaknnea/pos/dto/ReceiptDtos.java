package com.kaknnea.pos.dto;

import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class ReceiptDtos {
    @Data
    public static class ReceiptLine {
        private String nameEn;
        private String nameKm;
        private BigDecimal qty;
        private BigDecimal unitPrice;
        private BigDecimal lineTotal;
    }

    @Data
    public static class ReceiptResponse {
        private String businessName;
        private String address;
        private String phone;
        private String currency;
        private String footer;
        private Long saleId;
        private String createdAt;
        private String customerName;
        private String customerPhone;
        private List<ReceiptLine> lines;
        private BigDecimal subtotal;
        private BigDecimal taxAmount;
        private BigDecimal discountAmount;
        private BigDecimal total;
        private BigDecimal paidAmount;
        private String status;
    }
}
