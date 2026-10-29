package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.InventoryDtos;
import com.kaknnea.pos.security.AuthConstants;
import com.kaknnea.pos.security.StoreAccessService;
import com.kaknnea.pos.service.InventoryService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/inventory")
public class InventoryController {
    private final InventoryService inventoryService;
    private final StoreAccessService storeAccess;

    public InventoryController(InventoryService inventoryService, StoreAccessService storeAccess) {
        this.inventoryService = inventoryService;
        this.storeAccess = storeAccess;
    }

    /**
     * The store a READ is for: one store (the named one - any store for a caller with all-stores access, see
     * {@link StoreAccessService#requireReadableStore} - else the caller's default), or {@code null} for EVERY store when {@code allStores=true}.
     * "All stores" is explicit (a missing storeId still means "my store", so existing clients are unchanged) and only for a caller with global
     * access: anyone else gets 403, and naming a store as well is a 400.
     */
    private Long readStore(Long storeId, boolean allStores) {
        if (!allStores) {
            return storeAccess.requireReadableStore(storeId).getId();
        }
        if (storeId != null) {
            throw new com.kaknnea.pos.exception.ApiException("Send either storeId or allStores, not both");
        }
        if (!storeAccess.hasAllStoresAccess()) {
            throw new com.kaknnea.pos.exception.ActionForbiddenException("Only Top Management can view every store at once");
        }
        return null;
    }

    @GetMapping("/stocks")
    @PreAuthorize("hasAnyAuthority('PERM_INV_STOCK_LEVELS_VIEW', 'PERM_INV_SUMMARY_VIEW', "
            + AuthConstants.ANY_REPORT_VIEW_AUTHORITIES
            + ")")
    public List<InventoryDtos.StockResponse> list(@RequestParam(required = false) Long storeId,
            @RequestParam(defaultValue = "false") boolean allStores) {
        return inventoryService.listStocks(readStore(storeId, allStores));
    }

    @PostMapping("/stocks/in")
    @PreAuthorize("hasAnyAuthority('PERM_INV_ADJUSTMENTS_STOCK_IN')")
    public InventoryDtos.StockResponse stockIn(@Valid @RequestBody InventoryDtos.StockInRequest request) {
        request.setStoreId(storeAccess.requireStoreAccessOrDefault(request.getStoreId()).getId());
        return inventoryService.stockIn(request);
    }

    @PostMapping("/stock-in")
    @PreAuthorize("hasAnyAuthority('PERM_INV_ADJUSTMENTS_STOCK_IN')")
    public InventoryDtos.StockResponse stockInAlias(@Valid @RequestBody InventoryDtos.StockInRequest request) {
        request.setStoreId(storeAccess.requireStoreAccessOrDefault(request.getStoreId()).getId());
        return inventoryService.stockIn(request);
    }

    @PostMapping("/stocks/adjust")
    @PreAuthorize("hasAnyAuthority('PERM_INV_ADJUSTMENTS_CREATE', 'PERM_INVENTORY_ADJUST')")
    public InventoryDtos.StockResponse adjust(@Valid @RequestBody InventoryDtos.StockAdjustRequest request) {
        request.setStoreId(storeAccess.requireStoreAccessOrDefault(request.getStoreId()).getId());
        return inventoryService.adjust(request);
    }

    @PostMapping("/adjust")
    @PreAuthorize("hasAnyAuthority('PERM_INV_ADJUSTMENTS_CREATE', 'PERM_INVENTORY_ADJUST')")
    public InventoryDtos.StockResponse adjustAlias(@Valid @RequestBody InventoryDtos.StockAdjustRequest request) {
        request.setStoreId(storeAccess.requireStoreAccessOrDefault(request.getStoreId()).getId());
        return inventoryService.adjust(request);
    }

    @GetMapping("/valuation")
    @PreAuthorize("hasAnyAuthority('PERM_INV_VALUATION_VIEW', 'PERM_REPORTS_PROFIT_VIEW') "
            + "or (hasAuthority('PERM_REPORTS_INVENTORY_VIEW') and hasAuthority('PERM_COST_VIEW'))")
    public InventoryDtos.StockValuationResponse valuation(@RequestParam(required = false) Long storeId,
            @RequestParam(defaultValue = "false") boolean allStores) {
        return inventoryService.valuation(readStore(storeId, allStores));
    }

    @GetMapping("/movements")
    @PreAuthorize("hasAnyAuthority('PERM_INV_HISTORY_VIEW', 'PERM_INV_ADJUSTMENTS_VIEW', "
            + AuthConstants.ANY_REPORT_VIEW_AUTHORITIES
            + ")")
    public java.util.List<InventoryDtos.StockMovementResponse> movements(@RequestParam(required = false) Long storeId,
            @RequestParam(defaultValue = "false") boolean allStores) {
        return inventoryService.movements(readStore(storeId, allStores));
    }

    @GetMapping("/counts")
    @PreAuthorize("hasAnyAuthority('PERM_INV_COUNTS_VIEW', "
            + AuthConstants.ANY_REPORT_VIEW_AUTHORITIES
            + ")")
    public List<InventoryDtos.InventoryCountEntryResponse> counts(@RequestParam LocalDate date,
            @RequestParam(required = false) Long storeId) {
        // A missing store falls back to the caller's single permitted store (else 400); a store the caller may not use is a 403 - except for
        // top management (all-stores access), who may read any store's count sheet.
        storeId = storeAccess.requireReadableStore(storeId).getId();
        return inventoryService.listCountEntries(date, storeId);
    }

    @PostMapping("/counts/entry")
    @PreAuthorize("hasAnyAuthority('PERM_INV_COUNTS_ENTER')")
    public InventoryDtos.InventoryCountEntryResponse recordCount(
            @Valid @RequestBody InventoryDtos.InventoryCountEntryRequest request) {
        request.setStoreId(storeAccess.requireStoreAccessOrDefault(request.getStoreId()).getId());
        return inventoryService.recordCount(request);
    }

    @PostMapping("/counts/post")
    @PreAuthorize("hasAnyAuthority('PERM_INV_COUNTS_POST')")
    public InventoryDtos.InventoryCountPostResponse postCount(
            @Valid @RequestBody InventoryDtos.InventoryCountPostRequest request) {
        request.setStoreId(storeAccess.requireStoreAccessOrDefault(request.getStoreId()).getId());
        return inventoryService.postCount(request);
    }
}
