package com.kaknnea.pos.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class InventoryDtos {
    @Data
    public static class StockResponse {
        private Long id;
        private Long productId;
        private String productNameEn;
        private String productNameKm;
        private BigDecimal quantity;
        private BigDecimal lowStockThreshold;
        private Long storeId;
    }

    @Data
    public static class StockAdjustRequest {
        @NotNull
        private Long productId;
        @NotNull
        private BigDecimal quantity;
        private String reason;
    }

    @Data
    public static class StockInRequest {
        @NotNull
        private Long productId;
        @NotNull
        private BigDecimal quantity;
        private String reason;
    }

    @Data
    public static class StockMovementResponse {
        private Long id;
        private Long productId;
        private String movementType;
        private BigDecimal quantity;
        private String reason;
    }

    @Data
    public static class StockValuationResponse {
        private BigDecimal totalValue;
        private List<StockResponse> items;
    }
}
