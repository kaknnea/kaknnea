package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.ProductDtos;
import com.kaknnea.pos.service.ProductService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products")
public class ProductController {
    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_PRODUCT_MANAGE') or hasAuthority('PERM_POS_SALE') or hasRole('ACCOUNTANT')")
    public Page<ProductDtos.ProductResponse> search(@RequestParam(defaultValue = "") String q,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return productService.search(q, categoryId, PageRequest.of(page, size));
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_PRODUCT_MANAGE')")
    public ProductDtos.ProductResponse create(@Valid @RequestBody ProductDtos.ProductRequest request) {
        return productService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_MANAGE')")
    public ProductDtos.ProductResponse update(@PathVariable Long id,
            @Valid @RequestBody ProductDtos.ProductRequest request) {
        return productService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_MANAGE')")
    public void delete(@PathVariable Long id) {
        productService.delete(id);
    }

    @PostMapping("/seed-samples")
    @PreAuthorize("hasAuthority('PERM_PRODUCT_MANAGE')")
    public ProductDtos.SampleSeedResponse seedSamples(@RequestBody ProductDtos.SampleSeedRequest request) {
        return productService.seedSampleProducts(request);
    }
}
