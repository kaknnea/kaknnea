package com.kaknnea.pos.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

public class SupplierDtos {
    @Data
    public static class SupplierRequest {
        @NotBlank
        private String name;
        private String phone;
        private String email;
        private String address;
    }

    @Data
    public static class SupplierResponse {
        private Long id;
        private String name;
        private String phone;
        private String email;
        private String address;
    }
}
