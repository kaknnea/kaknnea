package com.kaknnea.pos.controller;

import com.kaknnea.pos.domain.Store;
import com.kaknnea.pos.repository.StoreRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/stores")
public class StoreController {
    private final StoreRepository storeRepository;

    public StoreController(StoreRepository storeRepository) {
        this.storeRepository = storeRepository;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_STORE_MANAGE')")
    public List<Store> list() {
        return storeRepository.findAll();
    }
}
