package com.kaknnea.pos.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.time.Instant;

public class DeviceDtos {

    @Data
    public static class BindRegisterRequest {
        @NotNull
        private Long registerId;
        /**
         * Must be true to move a device that is already bound to a register of ANOTHER store.
         * Never implied; the move is audited.
         */
        private Boolean allowStoreChange = false;
    }

    @Data
    public static class RegisterSummary {
        private Long id;
        private String code;
        private String name;
        private Long storeId;
        private String storeName;
        private boolean active;
    }

    @Data
    public static class DeviceResponse {
        private Long deviceId;
        private String terminalId;
        private String name;
        private boolean active;
        private Instant lastSeenAt;
        /** NULL while the device is not bound to a register (legacy / unassigned). */
        private RegisterSummary register;
    }

    /** What the backend currently believes about the calling device. */
    @Data
    public static class CurrentDeviceResponse {
        private String terminalId;
        /** True when the request carries a terminal id that matches an active device. */
        private boolean knownDevice;
        private boolean bound;
        private DeviceResponse device;
    }
}
