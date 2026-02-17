package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.SupplierDtos;
import com.kaknnea.pos.service.SupplierService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
public class SupplierController {
    private final SupplierService supplierService;

    public SupplierController(SupplierService supplierService) {
        this.supplierService = supplierService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_SUPPLIER_MANAGE')")
    public List<SupplierDtos.SupplierResponse> list() {
        return supplierService.list();
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_SUPPLIER_MANAGE')")
    public SupplierDtos.SupplierResponse create(@Valid @RequestBody SupplierDtos.SupplierRequest request) {
        return supplierService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_SUPPLIER_MANAGE')")
    public SupplierDtos.SupplierResponse update(@PathVariable Long id, @Valid @RequestBody SupplierDtos.SupplierRequest request) {
        return supplierService.update(id, request);
    }
}
