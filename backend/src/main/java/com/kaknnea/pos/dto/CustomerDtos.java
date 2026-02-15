package com.kaknnea.pos.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;

public class CustomerDtos {
    @Data
    public static class CustomerSaleResponse {
        private Long saleId;
        private String status;
        private String createdAt;
        private java.math.BigDecimal grandTotal;
        private java.math.BigDecimal paidAmount;
    }

    @Data
    public static class CustomerRequest {
        @NotBlank
        private String type;
        @NotBlank
        private String nameEn;
        @NotBlank
        private String nameKm;
        private String phone;
        private BigDecimal creditLimit = BigDecimal.ZERO;
    }

    @Data
    public static class CustomerRepaymentRequest {
        @NotNull
        private BigDecimal amount;
        @NotBlank
        private String paymentMethod;
        private String notes;
        private Long storeId;
    }

    @Data
    public static class CustomerResponse {
        private Long id;
        private String type;
        private String nameEn;
        private String nameKm;
        private String phone;
        private BigDecimal creditBalance;
        private BigDecimal creditLimit;
    }
}
