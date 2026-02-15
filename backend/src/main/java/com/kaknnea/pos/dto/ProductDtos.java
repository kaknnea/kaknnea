package com.kaknnea.pos.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

public class ProductDtos {
    @Data
    public static class ProductImageRequest {
        private String url;
        private boolean primary;
    }

    @Data
    public static class ProductImageResponse {
        private Long id;
        private String url;
        private boolean primary;
    }

    @Data
    public static class ProductRequest {
        @NotBlank
        private String sku;
        @NotBlank
        private String barcode;
        @NotBlank
        private String nameEn;
        @NotBlank
        private String nameKm;
        private String imageUrl;
        @NotNull
        private BigDecimal cost;
        @NotNull
        private BigDecimal price;
        private boolean active = true;
        private boolean trackInventory = false;
        @NotNull
        private Long categoryId;
        private List<ProductImageRequest> images;
    }

    @Data
    public static class SampleSeedRequest {
        private String businessType;
        private Boolean resetAll;
    }

    @Data
    public static class SampleSeedResponse {
        private String businessType;
        private int categoriesCreated;
        private int productsCreated;
    }

    @Data
    public static class ProductResponse {
        private Long id;
        private String sku;
        private String barcode;
        private String nameEn;
        private String nameKm;
        private String imageUrl;
        private BigDecimal cost;
        private BigDecimal price;
        private boolean active;
        private boolean trackInventory;
        private Long categoryId;
        private List<ProductImageResponse> images;
    }
}
