package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.ExpenseDtos;
import com.kaknnea.pos.service.ExpenseService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/expenses")
@RequiredArgsConstructor
public class ExpenseController {

    private final ExpenseService expenseService;

    // Each guard answers to its V197 granular permission.
    private static final String READ_ACCESS =
        "hasAnyAuthority('PERM_FINANCE_EXPENSES_VIEW')";

    private static final String CREATE_ACCESS =
        "hasAnyAuthority('PERM_FINANCE_EXPENSES_CREATE')";

    private static final String EDIT_ACCESS =
        "hasAnyAuthority('PERM_FINANCE_EXPENSES_EDIT')";

    private static final String DELETE_ACCESS =
        "hasAnyAuthority('PERM_FINANCE_EXPENSES_DELETE')";

    private static final String APPROVE_ACCESS =
        "hasAnyAuthority('PERM_FINANCE_EXPENSES_APPROVE')";

    @GetMapping
    @PreAuthorize(READ_ACCESS)
    public List<ExpenseDtos.ExpenseResponse> list(
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long storeId) {
        return expenseService.list(from, to, categoryId, status, storeId);
    }

    @GetMapping("/summary")
    @PreAuthorize(READ_ACCESS)
    public ExpenseDtos.ExpenseSummary summary(@RequestParam(required = false) Long storeId) {
        return expenseService.summary(storeId);
    }

    @PostMapping
    @PreAuthorize(CREATE_ACCESS)
    public ExpenseDtos.ExpenseResponse create(@Valid @RequestBody ExpenseDtos.ExpenseRequest request) {
        return expenseService.create(request);
    }

    @PutMapping("/{id}")
    @PreAuthorize(EDIT_ACCESS)
    public ExpenseDtos.ExpenseResponse update(@PathVariable Long id,
                                               @Valid @RequestBody ExpenseDtos.ExpenseRequest request) {
        return expenseService.update(id, request);
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize(APPROVE_ACCESS)
    public ExpenseDtos.ExpenseResponse approve(@PathVariable Long id) {
        return expenseService.approve(id);
    }

    @PostMapping("/{id}/revert")
    @PreAuthorize(APPROVE_ACCESS)
    public ExpenseDtos.ExpenseResponse revert(@PathVariable Long id) {
        return expenseService.revertToDraft(id);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize(DELETE_ACCESS)
    public void delete(@PathVariable Long id) {
        expenseService.delete(id);
    }
}
