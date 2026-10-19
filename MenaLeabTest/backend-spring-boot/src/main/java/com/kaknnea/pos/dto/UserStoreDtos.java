package com.kaknnea.pos.dto;

import java.time.Instant;
import lombok.Data;

public class UserStoreDtos {

    /** A store the caller may use. Only {@code id}, {@code name} and {@code address}: nothing else about the store. */
    @Data
    public static class PermittedStoreResponse {
        private Long id;
        private String name;
        private String address;
    }

    /** One membership as an administrator sees it (active and revoked), for GET /api/users/{id}/stores. */
    @Data
    public static class MembershipResponse {
        private Long storeId;
        private String storeName;
        private String address;
        private boolean active;
        private Long grantedBy;
        private Instant updatedAt;
    }
}
