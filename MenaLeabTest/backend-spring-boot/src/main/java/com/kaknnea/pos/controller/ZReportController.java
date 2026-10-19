package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.ZReportDtos;
import com.kaknnea.pos.service.ZReportService;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * The Z Report: read only. A finalized report is created by closing the shift and can never be updated or deleted,
 * so there is intentionally no PUT, POST or DELETE here.
 */
@RestController
@RequestMapping("/api/shifts")
public class ZReportController {
    private final ZReportService zReportService;

    public ZReportController(ZReportService zReportService) {
        this.zReportService = zReportService;
    }

    /** The stored snapshot, never a recalculation; the service checks that the caller may read this shift's report. */
    @GetMapping("/{id}/z-report")
    @PreAuthorize("hasAuthority('PERM_POS_SALE') or hasAuthority('PERM_SHIFT_MANAGE') or hasAuthority('PERM_REPORTS_VIEW')")
    public ZReportDtos.ZReportSnapshot get(@PathVariable Long id) {
        return zReportService.read(id);
    }

    /**
     * The finalized shifts the caller may open as a Z Report (a cashier: their own; a manager, owner, admin, shift
     * manager or REPORTS_VIEW holder: any). Read only; it lists stored reports and creates nothing. It is a separate
     * route from {@code /history} on purpose, so Shift Management's own list keeps its stricter permission.
     */
    @GetMapping("/z-report/history")
    @PreAuthorize("hasAuthority('PERM_POS_SALE') or hasAuthority('PERM_SHIFT_MANAGE') or hasAuthority('PERM_REPORTS_VIEW')")
    public List<ZReportDtos.ZReportListItem> history(@RequestParam(defaultValue = "100") int limit) {
        return zReportService.listAvailable(limit);
    }
}
