package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Shift;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.dto.ShiftDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.PaymentRepository;
import com.kaknnea.pos.repository.SaleRepository;
import com.kaknnea.pos.repository.ShiftRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.util.RoleUtil;
import com.kaknnea.pos.util.SecurityUtil;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ShiftService {
    private static final BigDecimal VARIANCE_THRESHOLD = new BigDecimal("10.00");

    private final ShiftRepository shiftRepository;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final SaleRepository saleRepository;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;

    public ShiftService(ShiftRepository shiftRepository, UserRepository userRepository,
            PaymentRepository paymentRepository, SaleRepository saleRepository, AuditService auditService,
            PasswordEncoder passwordEncoder) {
        this.shiftRepository = shiftRepository;
        this.userRepository = userRepository;
        this.paymentRepository = paymentRepository;
        this.saleRepository = saleRepository;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
    }

    public List<ShiftDtos.ShiftResponse> list() {
        return shiftRepository.findAll().stream().map(this::toResponse).collect(Collectors.toList());
    }

    public ShiftDtos.ShiftResponse getCurrentShift() {
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElseThrow();
        Shift shift = shiftRepository.findFirstByOpenedByIdAndStatusOrderByOpenedAtDesc(actor.getId(), "OPEN")
                .orElseThrow(() -> new ApiException("No active shift found"));
        return toResponse(shift);
    }

    @Transactional
    public ShiftDtos.ShiftResponse open(ShiftDtos.OpenShiftRequest request) {
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElseThrow();
        Shift shift = new Shift();
        shift.setOpenedBy(actor);
        shift.setOpeningCash(request.getOpeningCash());
        shift.setStatus("OPEN");
        Shift saved = shiftRepository.save(shift);
        return toResponse(saved);
    }

    @Transactional
    public ShiftDtos.ShiftResponse close(Long id, ShiftDtos.CloseShiftRequest request) {
        Shift shift = shiftRepository.findById(id).orElseThrow(() -> new ApiException("Shift not found"));
        if (!"OPEN".equals(shift.getStatus())) {
            throw new ApiException("Shift not open");
        }
        BigDecimal cashSales = paymentRepository.sumByMethodSince(
                "CASH",
                java.time.LocalDateTime.ofInstant(shift.getOpenedAt(), java.time.ZoneOffset.UTC));
        BigDecimal expected = shift.getOpeningCash().add(cashSales);
        BigDecimal variance = request.getClosingCash().subtract(expected).setScale(2, RoundingMode.HALF_UP);

        shift.setClosingCash(request.getClosingCash());
        shift.setExpectedCash(expected);
        shift.setVariance(variance);

        // Check variance threshold
        if (variance.abs().compareTo(VARIANCE_THRESHOLD) > 0) {
            if (RoleUtil.hasRole("OWNER") || RoleUtil.hasRole("MANAGER")) {
                // Manager/Owner can self-approve
                shift.setStatus("CLOSED");
                shift.setClosedAt(java.time.Instant.now());
            } else {
                // Cashier needs approval
                shift.setStatus("PENDING_APPROVAL");
            }
        } else {
            // Variance acceptable, auto-close
            shift.setStatus("CLOSED");
            shift.setClosedAt(java.time.Instant.now());
        }

        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElseThrow();
        shift.setClosedBy(actor);

        Shift saved = shiftRepository.save(shift);

        if ("CLOSED".equals(saved.getStatus())) {
            auditService.log(actor, "SHIFT_CLOSE", "Shift", String.valueOf(saved.getId()), null, saved);
        } else {
            auditService.log(actor, "SHIFT_CLOSE_PENDING", "Shift", String.valueOf(saved.getId()), null,
                    "Variance: " + variance + " exceeds threshold, pending manager approval");
        }

        return toResponse(saved);
    }

    @Transactional
    public ShiftDtos.ShiftResponse approveVariance(Long shiftId, ShiftDtos.ApproveVarianceRequest request) {
        Shift shift = shiftRepository.findById(shiftId)
                .orElseThrow(() -> new ApiException("Shift not found"));

        if (!"PENDING_APPROVAL".equals(shift.getStatus())) {
            throw new ApiException("Shift not pending approval");
        }

        // Verify manager credentials
        User manager = userRepository.findByEmail(request.getManagerEmail())
                .orElseThrow(() -> new ApiException("Manager not found"));

        boolean isManager = manager.getRoles().stream()
                .anyMatch(r -> "MANAGER".equals(r.getName()) || "OWNER".equals(r.getName()));

        if (!isManager) {
            throw new ApiException("User does not have manager privileges");
        }

        // Verify password
        if (!passwordEncoder.matches(request.getPassword(), manager.getPasswordHash())) {
            throw new ApiException("Invalid credentials");
        }

        // Approve and close
        shift.setStatus("CLOSED");
        shift.setClosedAt(java.time.Instant.now());
        shift.setApprovedBy(manager);
        shift.setApprovalNote(request.getNote());

        Shift saved = shiftRepository.save(shift);

        // Audit log
        auditService.log(manager, "SHIFT_VARIANCE_APPROVED", "Shift",
                String.valueOf(shiftId), null,
                "Variance: " + shift.getVariance() + ", Note: " + request.getNote());

        return toResponse(saved);
    }

    private ShiftDtos.ShiftResponse toResponse(Shift shift) {
        ShiftDtos.ShiftResponse resp = new ShiftDtos.ShiftResponse();
        resp.setId(shift.getId());
        resp.setStatus(shift.getStatus());
        resp.setOpenedAt(shift.getOpenedAt());
        resp.setClosedAt(shift.getClosedAt());
        resp.setOpeningCash(shift.getOpeningCash());
        resp.setClosingCash(shift.getClosingCash());
        resp.setExpectedCash(shift.getExpectedCash());
        resp.setVariance(shift.getVariance());
        resp.setOpenedBy(shift.getOpenedBy() != null ? shift.getOpenedBy().getId() : null);
        resp.setClosedBy(shift.getClosedBy() != null ? shift.getClosedBy().getId() : null);
        resp.setApprovedBy(shift.getApprovedBy() != null ? shift.getApprovedBy().getId() : null);
        resp.setApprovalNote(shift.getApprovalNote());
        if (shift.getId() != null) {
            var view = saleRepository.salesByShift(shift.getId());
            if (view != null) {
                resp.setSalesTotal(view.getTotal());
                resp.setSalesCount(view.getCount());
            }
        }
        return resp;
    }
}
