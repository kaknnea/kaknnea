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

    /** Created on demand for a store that has no register yet, so apps that don't pick one keep working. */
    static final String DEFAULT_CODE = "MAIN";
    static final String DEFAULT_NAME = "Main Register";

    private final RegisterRepository registerRepository;
    private final StoreRepository storeRepository;
    private final ShiftRepository shiftRepository;

    public RegisterService(RegisterRepository registerRepository, StoreRepository storeRepository,
            ShiftRepository shiftRepository) {
        this.registerRepository = registerRepository;
        this.storeRepository = storeRepository;
        this.shiftRepository = shiftRepository;
    }

    @Transactional(readOnly = true)
    public List<RegisterDtos.RegisterResponse> list(Long storeId) {
        List<Register> rows = storeId == null
                ? registerRepository.findAllByOrderByStoreIdAscCodeAsc()
                : registerRepository.findByStoreIdOrderByCodeAsc(storeId);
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
     * The register a new shift opens on: the requested one (must exist, be active and belong to {@code store}),
     * else the store's only active register - created as "MAIN" if the store has none. A store with several
     * registers needs an explicit choice.
     */
    @Transactional
    public Register resolveForOpen(Store store, Long registerId) {
        if (registerId != null) {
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
        List<Register> active = registerRepository.findByStoreIdAndActiveTrueOrderByCodeAsc(store.getId());
        if (active.size() == 1) {
            return active.get(0);
        }
        if (active.size() > 1) {
            throw new ApiException("This store has several registers - choose one to open the shift on");
        }
        if (!registerRepository.findByStoreIdOrderByCodeAsc(store.getId()).isEmpty()) {
            throw new ApiException("This store has no active register");
        }
        Register created = new Register();
        created.setStore(store);
        created.setCode(DEFAULT_CODE);
        created.setName(DEFAULT_NAME);
        return registerRepository.save(created);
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
        return r;
    }
}
