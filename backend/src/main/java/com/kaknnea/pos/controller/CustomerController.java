package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.CustomerDtos;
import com.kaknnea.pos.dto.PaymentDtos;
import com.kaknnea.pos.service.CustomerService;
import com.kaknnea.pos.service.PaymentService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {
    private final CustomerService customerService;
    private final PaymentService paymentService;

    public CustomerController(CustomerService customerService, PaymentService paymentService) {
        this.customerService = customerService;
        this.paymentService = paymentService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE') or hasRole('ACCOUNTANT')")
    public List<CustomerDtos.CustomerResponse> list() {
        return customerService.list();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE') or hasRole('ACCOUNTANT')")
    public CustomerDtos.CustomerResponse getById(@PathVariable Long id) {
        return customerService.getById(id);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE')")
    public CustomerDtos.CustomerResponse create(@Valid @RequestBody CustomerDtos.CustomerRequest request) {
        return customerService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE')")
    public CustomerDtos.CustomerResponse update(@PathVariable Long id,
            @Valid @RequestBody CustomerDtos.CustomerRequest request) {
        return customerService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE')")
    public void delete(@PathVariable Long id) {
        customerService.delete(id);
    }

    @PostMapping("/{id}/repayments")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE')")
    public PaymentDtos.PaymentResponse recordRepayment(@PathVariable Long id,
            @Valid @RequestBody CustomerDtos.CustomerRepaymentRequest request) {
        return paymentService.recordCustomerRepayment(id, request);
    }

    @GetMapping("/{id}/history")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE') or hasRole('ACCOUNTANT')")
    public List<CustomerDtos.CustomerSaleResponse> history(@PathVariable Long id) {
        return customerService.history(id);
    }

    @GetMapping("/{id}/sales")
    @PreAuthorize("hasAuthority('PERM_CUSTOMER_MANAGE') or hasRole('ACCOUNTANT')")
    public List<CustomerDtos.CustomerSaleResponse> sales(@PathVariable Long id) {
        return customerService.history(id);
    }
}
