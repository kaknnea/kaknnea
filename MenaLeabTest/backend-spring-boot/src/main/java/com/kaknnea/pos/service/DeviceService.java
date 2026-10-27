package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Device;
import com.kaknnea.pos.domain.Register;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.dto.DeviceDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.DeviceRepository;
import com.kaknnea.pos.repository.RegisterRepository;
import com.kaknnea.pos.repository.ShiftRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.security.DeviceContextFilter;
import com.kaknnea.pos.security.StoreAccessService;
import com.kaknnea.pos.util.SecurityUtil;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.List;
import java.util.Map;

/**
 * Device -> Register -> Store. A device is bound to at most one register (devices.register_id) and a register
 * has at most one device. Binding is an explicit, authorized, audited operation; it is never a side effect of
 * logging in or of a request header.
 */
@Service
public class DeviceService {

    private final DeviceRepository deviceRepository;
    private final RegisterRepository registerRepository;
    private final ShiftRepository shiftRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final StoreAccessService storeAccessService;

    public DeviceService(DeviceRepository deviceRepository, RegisterRepository registerRepository,
            ShiftRepository shiftRepository, UserRepository userRepository, AuditService auditService,
            StoreAccessService storeAccessService) {
        this.deviceRepository = deviceRepository;
        this.registerRepository = registerRepository;
        this.shiftRepository = shiftRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.storeAccessService = storeAccessService;
    }

    @Transactional(readOnly = true)
    public List<DeviceDtos.DeviceResponse> list() {
        return deviceRepository.findAllByOrderByIdAsc().stream().map(this::toResponse).toList();
    }

    /** The calling device as the backend sees it (from the login claim or the transition header). */
    @Transactional(readOnly = true)
    public DeviceDtos.CurrentDeviceResponse current() {
        DeviceDtos.CurrentDeviceResponse response = new DeviceDtos.CurrentDeviceResponse();
        String terminalId = null;
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            terminalId = (String) attrs.getRequest().getAttribute(DeviceContextFilter.TERMINAL_ATTRIBUTE);
        }
        response.setTerminalId(terminalId);
        if (terminalId != null) {
            deviceRepository.findByTerminalId(terminalId).filter(Device::isActive).ifPresent(device -> {
                response.setKnownDevice(true);
                response.setBound(device.getRegister() != null);
                response.setDevice(toResponse(device));
            });
        }
        return response;
    }

    @Transactional
    public DeviceDtos.DeviceResponse bind(Long deviceId, DeviceDtos.BindRegisterRequest request) {
        Device device = deviceRepository.findById(deviceId).orElseThrow(() -> new ApiException("Device not found"));
        Register target = registerRepository.findById(request.getRegisterId())
                .orElseThrow(() -> new ApiException("Register not found"));
        if (!target.isActive()) {
            throw new ApiException("This register is inactive and cannot be bound");
        }
        Register previous = device.getRegister();
        if (previous != null && previous.getId().equals(target.getId())) {
            return toResponse(device); // already bound there
        }
        if (previous != null) {
            requireNoActiveShift(previous, "rebound");
            boolean otherStore = !previous.getStore().getId().equals(target.getStore().getId());
            if (otherStore && !Boolean.TRUE.equals(request.getAllowStoreChange())) {
                throw new ApiException("This device belongs to " + previous.getStore().getName() + "; moving it to "
                        + target.getStore().getName() + " must be requested explicitly (allowStoreChange)");
            }
        }
        deviceRepository.findByRegisterId(target.getId()).ifPresent(other -> {
            if (!other.getId().equals(device.getId())) {
                throw new ApiException("Register " + target.getCode() + " is already bound to device "
                        + other.getTerminalId());
            }
        });
        device.setRegister(target);
        return save(device, previous, target);
    }

    @Transactional
    public DeviceDtos.DeviceResponse unbind(Long deviceId) {
        Device device = deviceRepository.findById(deviceId).orElseThrow(() -> new ApiException("Device not found"));
        Register previous = device.getRegister();
        if (previous == null) {
            return toResponse(device);
        }
        requireNoActiveShift(previous, "unbound");
        device.setRegister(null);
        return save(device, previous, null);
    }

    /**
     * Frees a register that another device holds. The caller needs a terminate permission (checked on the endpoint) AND the
     * register's store: an owner / system admin / all-stores caller, or a caller who may use that store. An active shift on the
     * register blocks it exactly as for a normal unbind. Idempotent: a register nobody holds releases nothing.
     */
    @Transactional
    public DeviceDtos.ForceUnbindResponse forceUnbindRegister(Long registerId) {
        Register register = registerRepository.findById(registerId).orElse(null);
        if (register == null) {
            requireGlobalAccessOrThrowDenied();
            throw new ApiException("Register not found");
        }
        Long storeId = register.getStore().getId();
        requireTerminateScope(storeId);
        DeviceDtos.ForceUnbindResponse response = new DeviceDtos.ForceUnbindResponse();
        response.setStoreId(storeId);
        response.setRegisterId(registerId);
        List<Device> held = deviceRepository.findByRegisterId(registerId).map(List::of).orElse(List.of());
        if (!held.isEmpty()) {
            requireNoActiveShift(register, "unbound");
            release(held, response);
        }
        return response;
    }

    /**
     * Frees every device of a store. All or nothing: when any of the store's registers has an active shift nothing is released,
     * so a half-released store never happens.
     */
    @Transactional
    public DeviceDtos.ForceUnbindResponse forceUnbindStore(Long storeId) {
        requireTerminateScope(storeId);
        DeviceDtos.ForceUnbindResponse response = new DeviceDtos.ForceUnbindResponse();
        response.setStoreId(storeId);
        List<Device> held = deviceRepository.findByRegisterStoreIdOrderByIdAsc(storeId);
        for (Device d : held) {
            requireNoActiveShift(d.getRegister(), "unbound");
        }
        release(held, response);
        return response;
    }

    private void release(List<Device> devices, DeviceDtos.ForceUnbindResponse response) {
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        Map<Device, Long> before = new java.util.LinkedHashMap<>();
        for (Device d : devices) {
            before.put(d, d.getRegister().getId());
            d.setRegister(null);
        }
        deviceRepository.saveAllAndFlush(devices);
        before.forEach((d, registerId) -> {
            auditService.log(actor, "DEVICE_FORCE_UNBIND", "Device", String.valueOf(d.getId()),
                    Map.of("terminalId", d.getTerminalId(), "registerId", registerId),
                    Map.of("terminalId", d.getTerminalId(), "registerId", ""));
            response.getTerminalIds().add(d.getTerminalId());
        });
        response.setUnboundCount(devices.size());
    }

    /** Authorization is decided before existence so "no such register" cannot be used to probe ids. */
    private void requireGlobalAccessOrThrowDenied() {
        if (!storeAccessService.hasAllStoresAccess()) {
            throw new AccessDeniedException("Not authorized for this store");
        }
    }

    private void requireTerminateScope(Long storeId) {
        if (!storeAccessService.hasAllStoresAccess() && !storeAccessService.canUseStore(storeId)) {
            throw new AccessDeniedException("Not authorized for this store");
        }
    }

    /** A drawer in use must not change hands under its shift: no unbind/rebind while the register is active. */
    private void requireNoActiveShift(Register register, String verb) {
        if (!shiftRepository.findByRegisterIdAndStatusIn(register.getId(), ShiftResolver.ACTIVE_STATUSES).isEmpty()) {
            throw new ApiException("This device cannot be " + verb + " while register " + register.getCode()
                    + " has an active shift (open, or waiting for manager approval)");
        }
    }

    private DeviceDtos.DeviceResponse save(Device device, Register previous, Register next) {
        Device saved;
        try {
            saved = deviceRepository.saveAndFlush(device);
        } catch (DataIntegrityViolationException e) {
            throw new ApiException("That register is already bound to another device");
        }
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "DEVICE_REGISTER_BIND", "Device", String.valueOf(saved.getId()),
                Map.of("terminalId", saved.getTerminalId(), "registerId", previous == null ? "" : previous.getId()),
                Map.of("terminalId", saved.getTerminalId(), "registerId", next == null ? "" : next.getId()));
        return toResponse(saved);
    }

    private DeviceDtos.DeviceResponse toResponse(Device device) {
        DeviceDtos.DeviceResponse r = new DeviceDtos.DeviceResponse();
        r.setDeviceId(device.getId());
        r.setTerminalId(device.getTerminalId());
        r.setName(device.getName());
        r.setActive(device.isActive());
        r.setLastSeenAt(device.getLastSeenAt());
        Register register = device.getRegister();
        if (register != null) {
            DeviceDtos.RegisterSummary s = new DeviceDtos.RegisterSummary();
            s.setId(register.getId());
            s.setCode(register.getCode());
            s.setName(register.getName());
            s.setStoreId(register.getStore().getId());
            s.setStoreName(register.getStore().getName());
            s.setActive(register.isActive());
            r.setRegister(s);
        }
        return r;
    }
}
