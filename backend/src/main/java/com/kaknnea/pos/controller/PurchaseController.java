package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.PurchaseDtos;
import com.kaknnea.pos.service.PurchaseService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/purchases")
public class PurchaseController {
    private final PurchaseService purchaseService;

    public PurchaseController(PurchaseService purchaseService) {
        this.purchaseService = purchaseService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_PURCHASE_MANAGE')")
    public List<PurchaseDtos.PurchaseResponse> list() {
        return purchaseService.list();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_PURCHASE_MANAGE')")
    public PurchaseDtos.PurchaseResponse create(@Valid @RequestBody PurchaseDtos.PurchaseCreateRequest request) {
        return purchaseService.create(request);
    }

    @PostMapping("/{id}/receive")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_MANAGE')")
    public PurchaseDtos.PurchaseResponse receive(@PathVariable Long id) {
        return purchaseService.receive(id);
    }

    @PostMapping("/{id}/pay")
    @PreAuthorize("hasAuthority('PERM_PURCHASE_MANAGE')")
    public PurchaseDtos.PurchaseResponse pay(@PathVariable Long id, @Valid @RequestBody PurchaseDtos.PurchasePayRequest request) {
        return purchaseService.pay(id, request);
    }
}
