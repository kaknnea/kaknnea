package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.BusinessSettings;
import com.kaknnea.pos.domain.InvoiceSettings;
import com.kaknnea.pos.dto.SettingsDtos;
import com.kaknnea.pos.repository.BusinessSettingsRepository;
import com.kaknnea.pos.repository.InvoiceSettingsRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.util.SecurityUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SettingsService {
    private final BusinessSettingsRepository repository;
    private final InvoiceSettingsRepository invoiceSettingsRepository;
    private final AuditService auditService;
    private final UserRepository userRepository;

    public SettingsService(BusinessSettingsRepository repository, InvoiceSettingsRepository invoiceSettingsRepository,
            AuditService auditService, UserRepository userRepository) {
        this.repository = repository;
        this.invoiceSettingsRepository = invoiceSettingsRepository;
        this.auditService = auditService;
        this.userRepository = userRepository;
    }

    public SettingsDtos.SettingsResponse get() {
        BusinessSettings settings = repository.findAll().stream().findFirst().orElse(null);
        if (settings == null) {
            SettingsDtos.SettingsResponse resp = new SettingsDtos.SettingsResponse();
            resp.setBusinessName("KAKNNEA POS");
            resp.setCurrency("KHR");
            resp.setDefaultLanguage("km");
            resp.setTaxRate(0.0);
            return resp;
        }
        return toResponse(settings);
    }

    @Transactional
    public SettingsDtos.SettingsResponse update(SettingsDtos.SettingsRequest request) {
        BusinessSettings before = repository.findAll().stream().findFirst().orElse(null);
        BusinessSettings settings = before != null ? before : new BusinessSettings();
        settings.setBusinessName(request.getBusinessName());
        settings.setLogoUrl(request.getLogoUrl());
        settings.setAddress(request.getAddress());
        settings.setPhone(request.getPhone());
        settings.setTaxRate(request.getTaxRate());
        settings.setCurrency(request.getCurrency());
        settings.setReceiptFooter(request.getReceiptFooter());
        settings.setDefaultLanguage(request.getDefaultLanguage());
        BusinessSettings saved = repository.save(settings);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SETTINGS_UPDATE", "BusinessSettings", String.valueOf(saved.getId()), before, saved);
        return toResponse(saved);
    }

    public SettingsDtos.BusinessSettingsResponse getBusiness() {
        BusinessSettings settings = repository.findAll().stream().findFirst().orElse(null);
        if (settings == null) {
            SettingsDtos.BusinessSettingsResponse resp = new SettingsDtos.BusinessSettingsResponse();
            resp.setBusinessName("KAKNNEA POS");
            resp.setCurrency("KHR");
            resp.setDefaultLanguage("km");
            resp.setTaxRate(0.0);
            return resp;
        }
        return toBusinessResponse(settings);
    }

    @Transactional
    public SettingsDtos.BusinessSettingsResponse updateBusiness(SettingsDtos.BusinessSettingsRequest request) {
        BusinessSettings before = repository.findAll().stream().findFirst().orElse(null);
        BusinessSettings settings = before != null ? before : new BusinessSettings();
        settings.setBusinessName(request.getBusinessName());
        settings.setLogoUrl(request.getLogoUrl());
        settings.setAddress(request.getAddress());
        settings.setPhone(request.getPhone());
        settings.setTaxRate(request.getTaxRate());
        settings.setCurrency(request.getCurrency());
        settings.setReceiptFooter(request.getReceiptFooter());
        settings.setDefaultLanguage(request.getDefaultLanguage());
        BusinessSettings saved = repository.save(settings);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SETTINGS_BUSINESS_UPDATE", "BusinessSettings", String.valueOf(saved.getId()), before,
                saved);
        return toBusinessResponse(saved);
    }

    public SettingsDtos.InvoiceSettingsResponse getInvoice() {
        InvoiceSettings settings = invoiceSettingsRepository.findAll().stream().findFirst().orElse(null);
        if (settings == null) {
            InvoiceSettings def = new InvoiceSettings();
            def.setPrefix("INV");
            def.setNextNumber(1L);
            def.setFooter("Thank you for your purchase");
            def.setShowTax(true);
            def.setShowKhqr(true);
            def.setDefaultInvoiceFormat("STANDARD");
            def.setDefaultReceiptFormat("THERMAL");
            settings = invoiceSettingsRepository.save(def);
        }
        return toInvoiceResponse(settings);
    }

    @Transactional
    public SettingsDtos.InvoiceSettingsResponse updateInvoice(SettingsDtos.InvoiceSettingsRequest request) {
        InvoiceSettings before = invoiceSettingsRepository.findAll().stream().findFirst().orElse(null);
        InvoiceSettings settings = before != null ? before : new InvoiceSettings();
        if (request.getPrefix() != null)
            settings.setPrefix(request.getPrefix());
        if (request.getNextNumber() != null)
            settings.setNextNumber(request.getNextNumber());
        settings.setFooter(request.getFooter());
        settings.setShowTax(request.isShowTax());
        settings.setShowKhqr(request.isShowKhqr());
        settings.setPrinterName(request.getPrinterName());
        settings.setPrinterType(request.getPrinterType());
        settings.setPrinterAddress(request.getPrinterAddress());
        if (request.getDefaultInvoiceFormat() != null) {
            settings.setDefaultInvoiceFormat(request.getDefaultInvoiceFormat());
        }
        if (request.getDefaultReceiptFormat() != null) {
            settings.setDefaultReceiptFormat(request.getDefaultReceiptFormat());
        }
        InvoiceSettings saved = invoiceSettingsRepository.save(settings);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SETTINGS_INVOICE_UPDATE", "InvoiceSettings", String.valueOf(saved.getId()), before,
                saved);
        return toInvoiceResponse(saved);
    }

    private SettingsDtos.SettingsResponse toResponse(BusinessSettings settings) {
        if (settings == null)
            return null;
        SettingsDtos.SettingsResponse resp = new SettingsDtos.SettingsResponse();
        resp.setId(settings.getId());
        resp.setBusinessName(settings.getBusinessName());
        resp.setLogoUrl(settings.getLogoUrl());
        resp.setAddress(settings.getAddress());
        resp.setPhone(settings.getPhone());
        resp.setTaxRate(settings.getTaxRate());
        resp.setCurrency(settings.getCurrency());
        resp.setReceiptFooter(settings.getReceiptFooter());
        resp.setDefaultLanguage(settings.getDefaultLanguage());
        return resp;
    }

    private SettingsDtos.BusinessSettingsResponse toBusinessResponse(BusinessSettings settings) {
        SettingsDtos.BusinessSettingsResponse resp = new SettingsDtos.BusinessSettingsResponse();
        resp.setId(settings.getId());
        resp.setBusinessName(settings.getBusinessName());
        resp.setLogoUrl(settings.getLogoUrl());
        resp.setAddress(settings.getAddress());
        resp.setPhone(settings.getPhone());
        resp.setTaxRate(settings.getTaxRate());
        resp.setCurrency(settings.getCurrency());
        resp.setReceiptFooter(settings.getReceiptFooter());
        resp.setDefaultLanguage(settings.getDefaultLanguage());
        return resp;
    }

    private SettingsDtos.InvoiceSettingsResponse toInvoiceResponse(InvoiceSettings settings) {
        SettingsDtos.InvoiceSettingsResponse resp = new SettingsDtos.InvoiceSettingsResponse();
        resp.setId(settings.getId());
        resp.setPrefix(settings.getPrefix());
        resp.setNextNumber(settings.getNextNumber());
        resp.setFooter(settings.getFooter());
        resp.setShowTax(settings.isShowTax());
        resp.setShowKhqr(settings.isShowKhqr());
        resp.setPrinterName(settings.getPrinterName());
        resp.setPrinterType(settings.getPrinterType());
        resp.setPrinterAddress(settings.getPrinterAddress());
        resp.setDefaultInvoiceFormat(settings.getDefaultInvoiceFormat());
        resp.setDefaultReceiptFormat(settings.getDefaultReceiptFormat());
        return resp;
    }
}
