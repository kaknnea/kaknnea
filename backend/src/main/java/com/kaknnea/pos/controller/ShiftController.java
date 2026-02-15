package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.ShiftDtos;
import com.kaknnea.pos.service.ShiftService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/shifts")
public class ShiftController {
    private final ShiftService shiftService;

    public ShiftController(ShiftService shiftService) {
        this.shiftService = shiftService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_SHIFT_MANAGE')")
    public List<ShiftDtos.ShiftResponse> list() {
        return shiftService.list();
    }

    @GetMapping("/current")
    @PreAuthorize("hasAuthority('PERM_POS_SALE')")
    public ShiftDtos.ShiftResponse getCurrentShift() {
        return shiftService.getCurrentShift();
    }

    @GetMapping("/history")
    @PreAuthorize("hasAuthority('PERM_SHIFT_MANAGE')")
    public List<ShiftDtos.ShiftResponse> history() {
        return shiftService.list();
    }

    @PostMapping("/open")
    @PreAuthorize("hasAuthority('PERM_SHIFT_MANAGE')")
    public ShiftDtos.ShiftResponse open(@Valid @RequestBody ShiftDtos.OpenShiftRequest request) {
        return shiftService.open(request);
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("hasAuthority('PERM_SHIFT_MANAGE')")
    public ShiftDtos.ShiftResponse close(@PathVariable Long id,
            @Valid @RequestBody ShiftDtos.CloseShiftRequest request) {
        return shiftService.close(id, request);
    }

    @PostMapping("/{id}/approve-variance")
    @PreAuthorize("hasAnyAuthority('PERM_SHIFT_MANAGE', 'PERM_MANAGER', 'PERM_OWNER')")
    public ShiftDtos.ShiftResponse approveVariance(@PathVariable Long id,
            @Valid @RequestBody ShiftDtos.ApproveVarianceRequest request) {
        return shiftService.approveVariance(id, request);
    }
}
