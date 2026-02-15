package com.kaknnea.pos.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;

public class ShiftDtos {
    @Data
    public static class OpenShiftRequest {
        @NotNull
        private BigDecimal openingCash;
    }

    @Data
    public static class CloseShiftRequest {
        @NotNull
        private BigDecimal closingCash;
    }

    @Data
    public static class ApproveVarianceRequest {
        @NotNull
        private String managerEmail;
        @NotNull
        private String password;
        private String note;
    }

    @Data
    public static class ShiftResponse {
        private Long id;
        private String status;
        private Instant openedAt;
        private Instant closedAt;
        private BigDecimal openingCash;
        private BigDecimal closingCash;
        private BigDecimal expectedCash;
        private BigDecimal variance;
        private Long openedBy;
        private Long closedBy;
        private Long approvedBy;
        private String approvalNote;
        private BigDecimal salesTotal;
        private long salesCount;
    }
}
