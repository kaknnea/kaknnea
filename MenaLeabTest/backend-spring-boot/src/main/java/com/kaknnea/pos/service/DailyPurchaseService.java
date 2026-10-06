package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.DailyPurchase;
import com.kaknnea.pos.util.BusinessTime;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.dto.DailyPurchaseDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.DailyPurchaseRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.util.SecurityUtil;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Day-to-day purchases with no supplier: record, correct, remove, total up. */
@Service
@RequiredArgsConstructor
public class DailyPurchaseService {

    private final DailyPurchaseRepository repository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    @Transactional(readOnly = true)
    public List<DailyPurchaseDtos.DailyPurchaseResponse> list(String from, String to) {
        LocalDate fromDate = parseDate(from, BusinessTime.today());
        LocalDate toDate = parseDate(to, fromDate);
        requireOrdered(fromDate, toDate);
        return repository
                .findByActiveTrueAndPurchaseDateBetweenOrderByPurchaseDateDescIdDesc(fromDate, toDate)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public DailyPurchaseDtos.DailyPurchaseSummary summary(String from, String to) {
        LocalDate fromDate = parseDate(from, BusinessTime.today());
        LocalDate toDate = parseDate(to, fromDate);
        requireOrdered(fromDate, toDate);
        List<DailyPurchase> rows = repository
                .findByActiveTrueAndPurchaseDateBetweenOrderByPurchaseDateDescIdDesc(fromDate, toDate);
        DailyPurchaseDtos.DailyPurchaseSummary summary = new DailyPurchaseDtos.DailyPurchaseSummary();
        summary.setFrom(fromDate.toString());
        summary.setTo(toDate.toString());
        summary.setCount(rows.size());
        summary.setTotalAmount(rows.stream()
                .map(DailyPurchase::getTotalPrice)
                .reduce(BigDecimal.ZERO, BigDecimal::add));
        return summary;
    }

    @Transactional
    public DailyPurchaseDtos.DailyPurchaseResponse create(DailyPurchaseDtos.DailyPurchaseRequest request) {
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        DailyPurchase purchase = new DailyPurchase();
        apply(purchase, request);
        purchase.setCreatedBy(actor);
        DailyPurchase saved = repository.save(purchase);
        auditService.log(actor, "DAILY_PURCHASE_CREATE", "DailyPurchase", String.valueOf(saved.getId()), null, saved);
        return toResponse(saved);
    }

    @Transactional
    public DailyPurchaseDtos.DailyPurchaseResponse update(Long id, DailyPurchaseDtos.DailyPurchaseRequest request) {
        DailyPurchase purchase = requireActive(id);
        apply(purchase, request);
        DailyPurchase saved = repository.save(purchase);
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "DAILY_PURCHASE_UPDATE", "DailyPurchase", String.valueOf(saved.getId()), null, saved);
        return toResponse(saved);
    }

    /** Takes it off the lists and totals; the row is kept (soft delete) for the audit trail. */
    @Transactional
    public void delete(Long id) {
        DailyPurchase purchase = requireActive(id);
        purchase.setActive(false);
        repository.save(purchase);
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "DAILY_PURCHASE_DELETE", "DailyPurchase", String.valueOf(id), purchase, null);
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private DailyPurchase requireActive(Long id) {
        return repository.findById(id)
                .filter(DailyPurchase::isActive)
                .orElseThrow(() -> new ApiException("Daily purchase not found"));
    }

    /** Copies the request onto [purchase]; fills the total from qty x price when none was typed. */
    void apply(DailyPurchase purchase, DailyPurchaseDtos.DailyPurchaseRequest request) {
        purchase.setPurchaseDate(parseDate(request.getPurchaseDate(), BusinessTime.today()));
        purchase.setItemName(request.getItemName().trim());
        purchase.setQuantity(request.getQuantity());
        purchase.setUnit(blankToNull(request.getUnit()));
        purchase.setUnitPrice(request.getUnitPrice().setScale(2, RoundingMode.HALF_UP));
        BigDecimal total = request.getTotalPrice() != null
                ? request.getTotalPrice()
                : request.getQuantity().multiply(request.getUnitPrice());
        purchase.setTotalPrice(total.setScale(2, RoundingMode.HALF_UP));
        purchase.setNote(blankToNull(request.getNote()));
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static LocalDate parseDate(String value, LocalDate fallback) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new ApiException("Date must look like 2026-10-06");
        }
    }

    private static void requireOrdered(LocalDate from, LocalDate to) {
        if (to.isBefore(from)) {
            throw new ApiException("Date To cannot be earlier than Date From");
        }
    }

    private DailyPurchaseDtos.DailyPurchaseResponse toResponse(DailyPurchase p) {
        DailyPurchaseDtos.DailyPurchaseResponse r = new DailyPurchaseDtos.DailyPurchaseResponse();
        r.setId(p.getId());
        r.setPurchaseDate(p.getPurchaseDate().toString());
        r.setItemName(p.getItemName());
        r.setQuantity(p.getQuantity());
        r.setUnit(p.getUnit());
        r.setUnitPrice(p.getUnitPrice());
        r.setTotalPrice(p.getTotalPrice());
        r.setNote(p.getNote());
        r.setCreatedByName(p.getCreatedBy() == null ? null : p.getCreatedBy().getFullName());
        r.setCreatedAt(p.getCreatedAt() == null ? null : p.getCreatedAt().toString());
        return r;
    }
}
