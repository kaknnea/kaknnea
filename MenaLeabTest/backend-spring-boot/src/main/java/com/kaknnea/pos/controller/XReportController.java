package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.XReportDtos;
import com.kaknnea.pos.service.XReportService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Read-only X Report endpoints. Nothing here writes anything. */
@RestController
@RequestMapping("/api/shifts")
public class XReportController {
    private final XReportService xReportService;

    public XReportController(XReportService xReportService) {
        this.xReportService = xReportService;
    }

    /** The calling device's / register's active shift - the client never has to know a shift id. */
    @GetMapping("/x-report/current")
    @PreAuthorize("hasAuthority('PERM_POS_SALE') or hasAuthority('PERM_SHIFT_MANAGE')")
    public XReportDtos.XReportResponse current() {
        return xReportService.current();
    }

    /** A named shift (current or historical); the service checks that the caller may read it. */
    @GetMapping("/{id}/x-report")
    @PreAuthorize("hasAuthority('PERM_POS_SALE') or hasAuthority('PERM_SHIFT_MANAGE') or hasAuthority('PERM_REPORTS_VIEW')")
    public XReportDtos.XReportResponse forShift(@PathVariable Long id,
            @RequestParam(required = false) Long registerId) {
        return xReportService.forShift(id, registerId);
    }
}
