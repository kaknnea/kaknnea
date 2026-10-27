package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.DeviceDtos;
import com.kaknnea.pos.service.DeviceService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Devices and their register binding. Binding is a management operation; any signed-in user may ask who they are. */
@RestController
@RequestMapping("/api/devices")
public class DeviceController {

    // Granular permissions (V193) only; the legacy fallbacks were purged.
    private static final String BIND = "hasAnyAuthority('PERM_SHIFTS_REGISTERS_BIND_DEVICE')";
    private static final String LIST = "hasAnyAuthority('PERM_SHIFTS_REGISTERS_VIEW', 'PERM_SHIFTS_REGISTERS_BIND_DEVICE')";

    private final DeviceService deviceService;

    public DeviceController(DeviceService deviceService) {
        this.deviceService = deviceService;
    }

    @GetMapping
    @PreAuthorize(LIST)
    public List<DeviceDtos.DeviceResponse> list() {
        return deviceService.list();
    }

    @GetMapping("/current")
    @PreAuthorize("isAuthenticated()")
    public DeviceDtos.CurrentDeviceResponse current() {
        return deviceService.current();
    }

    @PutMapping("/{id}/register")
    @PreAuthorize(BIND)
    public DeviceDtos.DeviceResponse bind(@PathVariable Long id,
            @Valid @RequestBody DeviceDtos.BindRegisterRequest request) {
        return deviceService.bind(id, request);
    }

    @DeleteMapping("/{id}/register")
    @PreAuthorize(BIND)
    public DeviceDtos.DeviceResponse unbind(@PathVariable Long id) {
        return deviceService.unbind(id);
    }
}
