package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.SettingsDtos;
import com.kaknnea.pos.service.SettingsService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {
    private final SettingsService settingsService;

    public SettingsController(SettingsService settingsService) {
        this.settingsService = settingsService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public SettingsDtos.SettingsResponse get() {
        return settingsService.get();
    }

    @PutMapping
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public SettingsDtos.SettingsResponse update(@Valid @RequestBody SettingsDtos.SettingsRequest request) {
        return settingsService.update(request);
    }

    @GetMapping("/business")
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public SettingsDtos.BusinessSettingsResponse getBusiness() {
        return settingsService.getBusiness();
    }

    @PutMapping("/business")
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public SettingsDtos.BusinessSettingsResponse updateBusiness(@Valid @RequestBody SettingsDtos.BusinessSettingsRequest request) {
        return settingsService.updateBusiness(request);
    }

    @GetMapping("/invoice")
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public SettingsDtos.InvoiceSettingsResponse getInvoice() {
        return settingsService.getInvoice();
    }

    @PutMapping("/invoice")
    @PreAuthorize("hasAuthority('PERM_SETTINGS_MANAGE')")
    public SettingsDtos.InvoiceSettingsResponse updateInvoice(@Valid @RequestBody SettingsDtos.InvoiceSettingsRequest request) {
        return settingsService.updateInvoice(request);
    }
}
