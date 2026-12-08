package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Register;
import com.kaknnea.pos.domain.Store;
import com.kaknnea.pos.dto.RegisterDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.RegisterRepository;
import com.kaknnea.pos.repository.ShiftRepository;
import com.kaknnea.pos.repository.StoreRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class RegisterService {

    private final RegisterRepository registerRepository;
    private final StoreRepository storeRepository;
    private final ShiftRepository shiftRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.kaknnea.pos.repository.DeviceRepository deviceRepository;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.kaknnea.pos.security.StoreAccessService storeAccess;

    public RegisterService(RegisterRepository registerRepository, StoreRepository storeRepository,
            ShiftRepository shiftRepository) {
        this.registerRepository = registerRepository;
        this.storeRepository = storeRepository;
        this.shiftRepository = shiftRepository;
    }

    @Transactional(readOnly = true)
    public List<RegisterDtos.RegisterResponse> list(Long storeId) {
        List<Register> rows;
        if (storeAccess != null) {
            com.kaknnea.pos.security.StoreAccessService.ReadScope scope = storeAccess.resolveReadScope(storeId);
            if (scope.allStores()) {
                rows = registerRepository.findAllByOrderByStoreIdAscCodeAsc();
            } else if (scope.storeIds().isEmpty()) {
                rows = List.of();
            } else if (scope.storeIds().size() == 1) {
                rows = registerRepository.findByStoreIdOrderByCodeAsc(scope.storeIds().iterator().next());
            } else {
                rows = registerRepository.findAllByOrderByStoreIdAscCodeAsc().stream()
                        .filter(r -> r.getStore() != null && scope.storeIds().contains(r.getStore().getId()))
                        .toList();
            }
        } else {
            rows = storeId == null
                    ? registerRepository.findAllByOrderByStoreIdAscCodeAsc()
                    : registerRepository.findByStoreIdOrderByCodeAsc(storeId);
        }
        return rows.stream().map(this::toResponse).toList();
    }

    @Transactional
    public RegisterDtos.RegisterResponse create(RegisterDtos.CreateRegisterRequest request) {
        Store store = storeRepository.findById(request.getStoreId())
                .orElseThrow(() -> new ApiException("Store not found"));
        String code = request.getCode().trim();
        if (registerRepository.findByStoreIdAndCodeIgnoreCase(store.getId(), code).isPresent()) {
            throw new ApiException("Register code '" + code + "' already exists in this store");
        }
        Register register = new Register();
        register.setStore(store);
        register.setCode(code);
        register.setName(request.getName().trim());
        return toResponse(registerRepository.save(register));
    }

    @Transactional
    public RegisterDtos.RegisterResponse update(Long id, RegisterDtos.UpdateRegisterRequest request) {
        Register register = registerRepository.findById(id).orElseThrow(() -> new ApiException("Register not found"));
        if (request.getName() != null && !request.getName().isBlank()) {
            register.setName(request.getName().trim());
        }
        if (request.getActive() != null) {
            if (!request.getActive() && isInUse(register.getId())) {
                throw new ApiException("Cannot deactivate a register while a shift is open on it");
            }
            register.setActive(request.getActive());
        }
        return toResponse(registerRepository.save(register));
    }

    /**
     * The register a new shift opens on: the one NAMED (it must exist, be active and belong to {@code store}). Nothing is picked on the
     * caller's behalf - not a store's only register, and no "MAIN" register is created: a request that names no register comes from a
     * device that is not bound to one, and is refused with {@code DEVICE_NOT_REGISTERED}.
     */
    @Transactional(readOnly = true)
    public Register resolveForOpen(Store store, Long registerId) {
        if (registerId == null) {
            throw new com.kaknnea.pos.exception.DeviceNotRegisteredException();
        }
        Register register = registerRepository.findById(registerId)
                .orElseThrow(() -> new ApiException("Register not found"));
        if (!register.isActive()) {
            throw new ApiException("This register is inactive");
        }
        if (!register.getStore().getId().equals(store.getId())) {
            throw new ApiException("This register belongs to a different store");
        }
        return register;
    }

    /** The store a register belongs to. */
    @Transactional(readOnly = true)
    /** The register's store id, or null when there is no such register (never throws, so callers can authorize first). */
    public Long storeIdOrNull(Long registerId) {
        return registerRepository.findById(registerId).map(r -> r.getStore().getId()).orElse(null);
    }

    public Long storeIdOf(Long registerId) {
        return registerRepository.findById(registerId).orElseThrow(() -> new ApiException("Register not found"))
                .getStore().getId();
    }

    private boolean isInUse(Long registerId) {
        return !shiftRepository.findByRegisterIdAndStatusIn(registerId, ShiftResolver.ACTIVE_STATUSES).isEmpty();
    }

    private RegisterDtos.RegisterResponse toResponse(Register register) {
        RegisterDtos.RegisterResponse r = new RegisterDtos.RegisterResponse();
        r.setId(register.getId());
        r.setStoreId(register.getStore().getId());
        r.setStoreName(register.getStore().getName());
        r.setCode(register.getCode());
        r.setName(register.getName());
        r.setActive(register.isActive());
        r.setInUse(isInUse(register.getId()));
        if (deviceRepository != null) {
            deviceRepository.findByRegisterId(register.getId()).ifPresent(device -> {
                r.setBoundDeviceId(device.getId());
                r.setBoundDeviceName(device.getName());
                r.setBoundTerminalId(device.getTerminalId());
            });
        }
        return r;
    }
}
