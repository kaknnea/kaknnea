package com.kaknnea.pos.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

public class SettingsDtos {
    @Data
    public static class BusinessSettingsRequest {
        @NotBlank
        private String businessName;
        private String logoUrl;
        private String address;
        private String phone;
        private double taxRate;
        private String currency;
        private String receiptFooter;
        private String defaultLanguage;
    }

    @Data
    public static class BusinessSettingsResponse {
        private Long id;
        private String businessName;
        private String logoUrl;
        private String address;
        private String phone;
        private double taxRate;
        private String currency;
        private String receiptFooter;
        private String defaultLanguage;
    }

    @Data
    public static class InvoiceSettingsRequest {
        private String prefix;
        private Long nextNumber;
        private String footer;
        private boolean showTax;
        private boolean showKhqr;
        private String printerName;
        private String printerType;
        private String printerAddress;
        private String defaultInvoiceFormat;
        private String defaultReceiptFormat;
    }

    @Data
    public static class InvoiceSettingsResponse {
        private Long id;
        private String prefix;
        private Long nextNumber;
        private String footer;
        private boolean showTax;
        private boolean showKhqr;
        private String printerName;
        private String printerType;
        private String printerAddress;
        private String defaultInvoiceFormat;
        private String defaultReceiptFormat;
    }

    @Data
    public static class SettingsRequest {
        @NotBlank
        private String businessName;
        private String logoUrl;
        private String address;
        private String phone;
        private double taxRate;
        private String currency;
        private String receiptFooter;
        private String defaultLanguage;
    }

    @Data
    public static class SettingsResponse {
        private Long id;
        private String businessName;
        private String logoUrl;
        private String address;
        private String phone;
        private double taxRate;
        private String currency;
        private String receiptFooter;
        private String defaultLanguage;
    }
}
