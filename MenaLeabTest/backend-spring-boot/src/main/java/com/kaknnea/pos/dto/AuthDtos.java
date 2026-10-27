package com.kaknnea.pos.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

public class AuthDtos {
    @Data
    public static class LoginRequest {
        @Email
        @NotBlank
        private String email;
        @NotBlank
        private String password;

        private String terminalId;
    }



    @Data
    public static class LoginResponse {
        private String token;
        private UserResponse user;
    }

    /** GET /api/auth/me: the caller as the server sees them NOW (roles and permissions are read fresh, not from the token). */
    @Data
    public static class MeResponse {
        private Long id;
        private String email;
        private String fullName;
        private List<String> roles;
        private List<String> permissions;
        /** The permissions that apply in the current store. With one role per user this equals {@code permissions}; the field exists so apps need no change when a per-store role arrives. */
        private List<String> effectivePermissions;
        private List<UserStoreDtos.PermittedStoreResponse> stores;
        private Long defaultStoreId;
        /** AUDIT or ENFORCE: whether approval violations are only logged or refused. */
        private String enforcementMode;
        private java.math.BigDecimal discountLimitPercent;
        private java.math.BigDecimal cashEventLimit;
        /** A holder of POS_REFUND refunds up to this amount without a second person (store currency). */
        private java.math.BigDecimal refundApprovalLimit;
        /** True when the caller may use every store (an OWNER, a member of all of them, or anyone in a one-store shop): they may edit the company settings. */
        private boolean allStoresAccess;
        /** True for the OWNER: refunds never need a second person. */
        private boolean refundApprovalExempt;
    }

    @Data
    public static class UserResponse {
        private Long id;
        private String email;
        private String fullName;
        private List<String> roles;
        private List<String> permissions;
    }
}
