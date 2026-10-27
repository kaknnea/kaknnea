package com.kaknnea.pos.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.util.List;

public class UserDtos {
    @Data
    public static class UserCreateRequest {
        @Email
        @NotBlank
        private String email;
        @NotBlank
        private String fullName;
        @NotBlank
        private String password;
        private List<String> roles;
        /** Optional: bind the new account to this one store. A branch manager may name only a store of their own. */
        private Long storeId;
    }

    @Data
    public static class UserResponse {
        private Long id;
        private String email;
        private String fullName;
        private boolean active;
        private List<String> roles;
        /** True when THIS account holds SYSTEM_GLOBAL_ACCESS (a permission, not a role name): it may use every store. */
        private boolean allStoresAccess;
    }

    /** One role per user; {@code roles} is a list only so the API can say clearly that more than one is refused. */
    @Data
    public static class UserRolesRequest {
        private List<String> roles;
        private String reason;
    }

    /** The full set of EXTRA permissions the user should hold on top of their role. */
    @Data
    public static class UserPermissionsRequest {
        private List<String> permissions;
        private String reason;
    }

    /**
     * What the permission dialog needs: the role's permissions (read-only), the user's extra permissions, and the permissions the
     * CALLER may hand out ({@code grantable}, the subset rule's left-hand side). Extra permissions the caller does not hold are still
     * listed so the dialog can send them back unchanged.
     */
    @Data
    public static class UserPermissionsResponse {
        private Long userId;
        private List<String> roles;
        private List<String> rolePermissions;
        private List<String> extraPermissions;
        private List<PermissionOption> grantable;
    }

    @Data
    public static class PermissionOption {
        private String name;
        private String description;
    }

    @Data
    public static class UserStatusRequest {
        private boolean active;
    }
}
