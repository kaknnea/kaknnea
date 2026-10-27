package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.DiscountDtos;
import com.kaknnea.pos.security.AuthConstants;
import com.kaknnea.pos.service.DiscountService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Discount catalog: reading the list is broad (anyone who can process a
 * sale needs to be able to pick a discount at checkout — same shape as
 * LoyaltyController#listRewards' READ_ACCESS), creating/editing/deleting
 * stays OWNER/MANAGER only, same as the rewards permission's shape.
 */
@RestController
@RequestMapping("/api/discounts")
@RequiredArgsConstructor
public class DiscountController {
    private static final String READ_ACCESS =
            "hasAnyAuthority('PERM_DISCOUNT_MANAGE', " + AuthConstants.ANY_POS_REGISTER_AUTHORITIES + ", " + AuthConstants.ANY_REPORT_VIEW_AUTHORITIES + ")";

    private static final String MANAGE_ACCESS =
            "hasAuthority('PERM_DISCOUNT_MANAGE')";

    private final DiscountService discountService;

    @GetMapping
    @PreAuthorize("hasAnyAuthority('PERM_CATALOG_DISCOUNTS_VIEW', 'PERM_DISCOUNT_MANAGE', " + AuthConstants.ANY_POS_REGISTER_AUTHORITIES + ", " + AuthConstants.ANY_REPORT_VIEW_AUTHORITIES + ")")
    public List<DiscountDtos.DiscountResponse> list() {
        return discountService.list();
    }

    @PostMapping
    @PreAuthorize("hasAnyAuthority('PERM_CATALOG_DISCOUNTS_CREATE', 'PERM_DISCOUNT_MANAGE')")
    public DiscountDtos.DiscountResponse create(@Valid @RequestBody DiscountDtos.DiscountRequest request) {
        return discountService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('PERM_CATALOG_DISCOUNTS_EDIT', 'PERM_DISCOUNT_MANAGE')")
    public DiscountDtos.DiscountResponse update(@PathVariable Long id,
            @Valid @RequestBody DiscountDtos.DiscountRequest request) {
        return discountService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyAuthority('PERM_CATALOG_DISCOUNTS_DELETE', 'PERM_DISCOUNT_MANAGE')")
    public void delete(@PathVariable Long id) {
        discountService.delete(id);
    }
}
