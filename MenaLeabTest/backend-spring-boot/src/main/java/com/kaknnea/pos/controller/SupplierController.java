package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.SupplierDtos;
import com.kaknnea.pos.security.AuthConstants;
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
    @PreAuthorize("hasAnyAuthority('PERM_INV_SUPPLIERS_VIEW', 'PERM_INV_PURCHASES_VIEW', 'PERM_SUPPLIER_MANAGE', "
            + AuthConstants.ANY_REPORT_VIEW_AUTHORITIES
            + ")")
    public List<SupplierDtos.SupplierResponse> list() {
        return supplierService.list();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('PERM_INV_SUPPLIERS_VIEW', 'PERM_INV_PURCHASES_VIEW', 'PERM_SUPPLIER_MANAGE', "
            + AuthConstants.ANY_REPORT_VIEW_AUTHORITIES
            + ")")
    public SupplierDtos.SupplierResponse get(@PathVariable Long id) {
        return supplierService.get(id);
    }

    @PostMapping
    @PreAuthorize("hasAnyAuthority('PERM_INV_SUPPLIERS_MANAGE', 'PERM_SUPPLIER_MANAGE')")
    public SupplierDtos.SupplierResponse create(@Valid @RequestBody SupplierDtos.SupplierRequest request) {
        return supplierService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('PERM_INV_SUPPLIERS_MANAGE', 'PERM_SUPPLIER_MANAGE')")
    public SupplierDtos.SupplierResponse update(@PathVariable Long id, @Valid @RequestBody SupplierDtos.SupplierRequest request) {
        return supplierService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('PERM_INV_SUPPLIERS_DELETE', 'PERM_SUPPLIER_MANAGE')")
    public void delete(@PathVariable Long id) {
        supplierService.delete(id);
    }
}
