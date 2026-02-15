package com.kaknnea.pos.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class TransferDtos {
    @Data
    public static class TransferLineRequest {
        @NotNull
        private Long productId;
        @NotNull
        private BigDecimal quantity;
    }

    @Data
    public static class TransferCreateRequest {
        @NotNull
        private Long fromStoreId;
        @NotNull
        private Long toStoreId;
        @Valid
        @NotNull
        private List<TransferLineRequest> lines;
    }

    @Data
    public static class TransferResponse {
        private Long id;
        private Long fromStoreId;
        private Long toStoreId;
        private String status;
        private List<TransferLineResponse> lines;
    }

    @Data
    public static class TransferLineResponse {
        private Long productId;
        private BigDecimal quantity;
    }
}
