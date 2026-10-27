package com.kaknnea.pos.exception;

/**
 * A shift cannot be opened (a till cannot be used) from a POS device that is not bound to a register. Nothing is guessed on the
 * device's behalf: a manager binds the device to a register first (PUT /api/devices/{id}/register). Answered as 400 with
 * {@code code = DEVICE_NOT_REGISTERED} so the POS can show "ask a manager" instead of a generic error.
 */
public class DeviceNotRegisteredException extends ApiException {
    public static final String CODE = "DEVICE_NOT_REGISTERED";

    public DeviceNotRegisteredException() {
        super("This device is not registered to a POS register. Ask a manager to assign it to a register first.");
    }
}
