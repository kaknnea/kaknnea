package com.kaknnea.pos.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kaknnea.pos.domain.Category;
import com.kaknnea.pos.domain.ModifierGroup;
import com.kaknnea.pos.domain.ModifierOption;
import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.RestaurantTable;
import com.kaknnea.pos.domain.Sale;
import com.kaknnea.pos.domain.SaleLine;
import com.kaknnea.pos.domain.TicketOperationLog;
import com.kaknnea.pos.dto.HeldTicketDtos;
import com.kaknnea.pos.dto.ProductDtos;
import com.kaknnea.pos.dto.QrPublicDtos;
import com.kaknnea.pos.dto.SettingsDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.CategoryRepository;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.SaleRepository;
import com.kaknnea.pos.repository.TableRepository;
import com.kaknnea.pos.repository.TicketOperationLogRepository;
import com.kaknnea.pos.util.DocumentNumberUtil;
import com.kaknnea.pos.util.TaxCalculator;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Business logic behind the public QR customer-ordering API. Deliberately
 * mirrors HeldTicketService's shape (find-or-create an open Sale, sync
 * lines, recalc via TaxCalculator, log the operation) rather than
 * introducing a parallel order model — a submitted QR order IS a normal
 * held ticket (status HOLD, orderSource CUSTOMER) so the existing POS
 * open-ticket screen shows it with zero changes to that pipeline.
 */
@Service
public class QrOrderService {
    private static final String QR_ORDER_ACTION = "QR_ORDER_SUBMIT";
    private static final Set<String> TABLE_CANNOT_ORDER_STATUSES = Set.of("OUT_OF_ORDER");

    private final TableRepository tableRepository;
    private final SaleRepository saleRepository;
    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final TicketOperationLogRepository ticketOperationLogRepository;
    private final SettingsService settingsService;
    private final QrOrderBroadcastService broadcastService;
    private final ProductService productService;
    private final SaleService saleService;
    private final DiningSessionService diningSessionService;
    private final ObjectMapper objectMapper;

    public QrOrderService(TableRepository tableRepository,
            SaleRepository saleRepository,
            ProductRepository productRepository,
            CategoryRepository categoryRepository,
            TicketOperationLogRepository ticketOperationLogRepository,
            SettingsService settingsService,
            QrOrderBroadcastService broadcastService,
            ProductService productService,
            SaleService saleService,
            DiningSessionService diningSessionService,
            ObjectMapper objectMapper) {
        this.tableRepository = tableRepository;
        this.saleRepository = saleRepository;
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.ticketOperationLogRepository = ticketOperationLogRepository;
        this.settingsService = settingsService;
        this.broadcastService = broadcastService;
        this.productService = productService;
        this.saleService = saleService;
        this.diningSessionService = diningSessionService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public QrPublicDtos.TableInfoResponse resolveTable(String token) {
        return toTableInfoResponse(requireTable(token));
    }

    @Transactional(readOnly = true)
    public List<QrPublicDtos.CategoryResponse> listCategories() {
        return categoryRepository.findAll().stream()
                .filter(Category::isActive)
                .map(this::toCategoryResponse)
                .toList();
    }

    /**
     * Builds the customer menu from two existing sources rather than
     * recomputing stock: {@link ProductService#posCatalog} already has the
     * exact trackInventory/availableSaleQty/outOfStock/lowStock math the POS
     * product grid uses, and the {@link Product} entities (for their
     * modifier groups, which posCatalog's DTO doesn't carry) are fetched
     * once in bulk rather than N+1.
     */
    @Transactional(readOnly = true)
    public List<QrPublicDtos.ProductResponse> listProducts() {
        List<ProductDtos.ProductResponse> catalog = productService.posCatalog(null);
        List<Long> ids = catalog.stream().map(ProductDtos.ProductResponse::getId).toList();
        Map<Long, Product> productsById = productRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Product::getId, p -> p));
        return catalog.stream()
                .map(dto -> toProductResponse(dto, productsById.get(dto.getId())))
                .toList();
    }

    @Transactional
    public QrPublicDtos.QrOrderResponse submitOrder(QrPublicDtos.QrOrderSubmitRequest request) {
        RestaurantTable table = requireTable(request.getTableToken());
        assertTableCanOrder(table);

        TicketOperationLog replay = ticketOperationLogRepository
                .findFirstByActionAndIdempotencyKeyOrderByIdDesc(QR_ORDER_ACTION, request.getRoundId())
                .orElse(null);
        if (replay != null) {
            return toOrderResponse(replay.getTicket(), false, 0);
        }

        try {
            return applyOrder(table, request);
        } catch (OptimisticLockingFailureException ex) {
            // Two customers at the same table submitted within the same instant —
            // retry once against the now-current row rather than failing the order.
            return applyOrder(table, request);
        }
    }

    @Transactional(readOnly = true)
    public QrPublicDtos.QrOrderStatusResponse getOrderStatus(Long saleId, String token) {
        RestaurantTable table = requireTable(token);
        Sale sale = saleRepository.findById(saleId)
                .orElseThrow(() -> new ApiException("Order not found"));
        if (sale.getTable() == null || !sale.getTable().getId().equals(table.getId())) {
            throw new ApiException("Order not found for this table");
        }
        QrPublicDtos.QrOrderStatusResponse response = new QrPublicDtos.QrOrderStatusResponse();
        response.setSaleId(sale.getId());
        response.setSaleNumber(defaultCode(sale));
        response.setTableNumber(table.getTableNumber());
        response.setStatus(mapCustomerStatus(sale.getStatus()));
        response.setItemCount(totalItemCount(sale));
        response.setGrandTotal(sale.getGrandTotal());
        response.setCurrency(settingsService.get().getCurrency());
        return response;
    }

    /**
     * Finds-or-creates the Sale this submission belongs to, appends its
     * lines, and saves — see {@link SaleRepository#findOpenQrSalesForTable}
     * for exactly which existing Sale (if any) counts as still appendable.
     *
     * <p>The boundary matters: a Sale only stays appendable while it's
     * still {@code SUBMITTED} (or has no acceptance workflow at all).
     * Once {@link SaleService#accept} turns it {@code ACCEPTED}, {@link
     * KitchenTicketService#create} has already snapshotted its lines into
     * a {@link com.kaknnea.pos.domain.KitchenTicket} — see that class's doc
     * comment: there is no line-resync mechanism, so silently appending
     * more items to an already-accepted Sale would mean the kitchen never
     * learns about them. Once that line is crossed, a further QR
     * submission always starts a brand-new Sale instead ({@code created =
     * true} here, which the customer app surfaces as "New" rather than
     * "Updated" — see {@code order_sent_screen.dart}'s doc comment on the
     * QR menu app) — still attached to the table's same open {@link
     * com.kaknnea.pos.domain.DiningSession} via {@link
     * DiningSessionService#getOrOpenActiveSession} below, so the table's
     * ticket identity never changes, only which Sale a given order lives
     * on. This exactly mirrors {@link WaiterOrderService}'s own
     * new-Sale-per-submission behavior once review has started; the two
     * only differ in that a QR order additionally merges consecutive
     * still-pending rounds from what the customer app treats as one
     * ongoing "my order" (see {@code confirm_screen.dart}'s doc comment on
     * that app), rather than starting a new Sale on every tap.
     *
     * <p>Known limitation: because an anonymous QR order carries no
     * per-customer/device identity (see {@link Sale#getCreatedBy()}
     * staying null here), two different guests at the same table who both
     * submit before either order has been reviewed will merge into one
     * Sale — there is no way for the backend to tell them apart at that
     * point. Once any order is reviewed, later submissions correctly
     * separate again as described above.
     */
    private QrPublicDtos.QrOrderResponse applyOrder(RestaurantTable table, QrPublicDtos.QrOrderSubmitRequest request) {
        List<Sale> openQrSales = saleRepository.findOpenQrSalesForTable(table.getId());
        Sale sale = openQrSales.isEmpty() ? null : openQrSales.get(0);
        boolean created = sale == null;
        if (sale == null) {
            sale = new Sale();
            sale.setStatus("HOLD");
            sale.setOrderSource("CUSTOMER");
            sale.setOrderMode("DINE_IN");
            sale.setTable(table);
            // No staff actor for an anonymous customer order — mirrors
            // Sale.createdBy staying null for QR self-orders (V118).
            sale.setDiningSession(diningSessionService.getOrOpenActiveSession(table, null));
            // Starts the accept/reject workflow — see Sale.acceptanceStatus
            // and SaleService#accept/#reject.
            sale.setAcceptanceStatus("SUBMITTED");
            sale.setSubtotal(BigDecimal.ZERO);
            sale.setDiscountAmount(BigDecimal.ZERO);
            sale.setTaxAmount(BigDecimal.ZERO);
            sale.setGrandTotal(BigDecimal.ZERO);
            sale.setTotalAmount(BigDecimal.ZERO);
            sale.setPaidAmount(BigDecimal.ZERO);
            sale.setChangeAmount(BigDecimal.ZERO);
        }

        int addedItemCount = appendLines(sale, request.getItems(), request.getRoundId());

        // Same check every POS create/hold/pay path already runs before
        // persisting — rejects the whole submission (nothing saved yet) if
        // a tracked product's stock can't cover this sale's total lines.
        saleService.validateStockAvailable(sale);

        recalculateTotals(sale);

        Sale saved = saleRepository.save(sale);
        if (saved.getSaleNumber() == null || saved.getSaleNumber().isBlank()) {
            saved.setSaleNumber(DocumentNumberUtil.heldTicketNumber(saved));
            saved = saleRepository.save(saved);
        }

        if (created && "AVAILABLE".equalsIgnoreCase(table.getStatus())) {
            table.setStatus("OCCUPIED");
            tableRepository.save(table);
        }

        logOperation(saved, request.getRoundId());
        broadcastService.broadcast(created ? "NEW_QR_ORDER" : "QR_ORDER_UPDATED", saved, addedItemCount);
        if (created) {
            // General "a new order arrived" event, alongside the QR-
            // specific one above (kept for backward compat with the
            // already-shipped Flutter POS client) — see
            // QrOrderBroadcastService's doc comment.
            broadcastService.broadcast("NEW_ORDER", saved, addedItemCount);
        }

        return toOrderResponse(saved, created, addedItemCount);
    }

    /**
     * Package-private (not {@code private}) so {@link WaiterOrderService}
     * can reuse this exact product/modifier resolution and pricing logic
     * for staff-submitted orders, rather than duplicating it — a waiter's
     * device sends the same "productId + quantity + modifier selections"
     * shape a customer's QR menu does (see {@code WaiterOrderDtos}), and
     * these rules must not be able to drift between the two submission
     * paths.
     */
    int appendLines(Sale sale, List<QrPublicDtos.OrderItemRequest> items, String roundId) {
        int totalQty = 0;
        for (QrPublicDtos.OrderItemRequest item : items) {
            if (item.getQuantity() == null || item.getQuantity().compareTo(BigDecimal.ZERO) <= 0) {
                throw new ApiException("Quantity must be greater than zero");
            }
            Product product = productRepository.findById(item.getProductId())
                    .orElseThrow(() -> new ApiException("Product not found"));
            if (!product.isActive() || !product.isSellable()) {
                throw new ApiException(product.getNameEn() + " is currently unavailable");
            }

            ModifierResolution modifiers = resolveModifiers(product, item.getModifierSelections());

            SaleLine line = new SaleLine();
            line.setSale(sale);
            line.setProduct(product);
            line.setQuantity(item.getQuantity());
            BigDecimal unitPrice = product.getPrice().add(modifiers.priceDelta());
            line.setUnitPrice(unitPrice);
            line.setTaxRate(product.getTaxRate());
            line.setLineDiscount(BigDecimal.ZERO);
            line.setLineNote(item.getNote());
            line.setModifierSummary(buildModifierSummary(modifiers.selections()));
            line.setModifierData(toJson(modifiers.selections()));
            line.setLineTotal(unitPrice.multiply(item.getQuantity()));
            line.setRoundId(roundId);
            sale.getLines().add(line);

            totalQty += item.getQuantity().setScale(0, RoundingMode.HALF_UP).intValue();
        }
        return totalQty;
    }

    /**
     * Enforces what the POS UI already enforces by construction but a raw
     * HTTP client could bypass: every required modifier group must have a
     * selection, single-select groups can't have more than one, and every
     * selected option must actually belong to one of this product's groups.
     */
    private ModifierResolution resolveModifiers(Product product, List<QrPublicDtos.ModifierSelectionRequest> selections) {
        List<HeldTicketDtos.SelectedModifierPayload> resolved = new ArrayList<>();
        BigDecimal priceDelta = BigDecimal.ZERO;

        if (selections != null) {
            for (QrPublicDtos.ModifierSelectionRequest selection : selections) {
                ModifierGroup group = product.getModifierGroups().stream()
                        .filter(g -> g.getId().equals(selection.getGroupId()))
                        .findFirst()
                        .orElseThrow(() -> new ApiException(
                                "Invalid modifier selection for " + product.getNameEn()));
                ModifierOption option = group.getOptions().stream()
                        .filter(o -> o.getId().equals(selection.getOptionId()) && o.isActive())
                        .findFirst()
                        .orElseThrow(() -> new ApiException(
                                "Invalid modifier option for " + product.getNameEn()));

                HeldTicketDtos.SelectedModifierPayload payload = new HeldTicketDtos.SelectedModifierPayload();
                payload.setGroupId(group.getId());
                payload.setGroupName(group.getNameEn());
                payload.setOptionId(option.getId());
                payload.setOptionName(option.getNameEn());
                payload.setPriceDelta(option.getPriceDelta());
                resolved.add(payload);
                priceDelta = priceDelta.add(option.getPriceDelta());
            }
        }

        for (ModifierGroup group : product.getModifierGroups()) {
            if (!group.isActive()) {
                continue;
            }
            long selectedCount = resolved.stream().filter(r -> r.getGroupId().equals(group.getId())).count();
            if (group.isRequired() && selectedCount == 0) {
                throw new ApiException("\"" + group.getNameEn() + "\" is required for " + product.getNameEn());
            }
            if (!group.isMultiSelect() && selectedCount > 1) {
                throw new ApiException("\"" + group.getNameEn() + "\" allows only one selection");
            }
        }

        return new ModifierResolution(resolved, priceDelta);
    }

    /**
     * Mirrors HeldTicketService.recalculateTotals — same convention
     * (lineTotal already net, TaxCalculator per line). Package-private —
     * see {@link #appendLines}'s doc comment; also reused by
     * {@link WaiterOrderService}.
     */
    void recalculateTotals(Sale sale) {
        BigDecimal subtotal = sale.getLines().stream()
                .map(SaleLine::getLineTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal tax = TaxCalculator.computeLineTaxes(sale.getLines(), subtotal, BigDecimal.ZERO);
        BigDecimal grandTotal = subtotal.add(tax).setScale(2, RoundingMode.HALF_UP);

        sale.setSubtotal(subtotal);
        sale.setDiscountAmount(BigDecimal.ZERO);
        sale.setTaxAmount(tax);
        sale.setTaxRate(TaxCalculator.blendedTaxRate(subtotal, tax));
        sale.setGrandTotal(grandTotal);
        sale.setTotalAmount(grandTotal);
        if (sale.getPaidAmount() == null) {
            sale.setPaidAmount(BigDecimal.ZERO);
        }
        if (sale.getChangeAmount() == null) {
            sale.setChangeAmount(BigDecimal.ZERO);
        }
    }

    private RestaurantTable requireTable(String token) {
        if (token == null || token.isBlank()) {
            throw new ApiException("Invalid table QR code");
        }
        RestaurantTable table = tableRepository.findByQrToken(token)
                .orElseThrow(() -> new ApiException("Table not found. Please rescan the QR code."));
        if (!Boolean.TRUE.equals(table.getIsActive())) {
            throw new ApiException("This table is currently inactive.");
        }
        return table;
    }

    private void assertTableCanOrder(RestaurantTable table) {
        String status = table.getStatus() == null ? "" : table.getStatus().toUpperCase(Locale.ROOT);
        if (TABLE_CANNOT_ORDER_STATUSES.contains(status)) {
            throw new ApiException("This table is not accepting orders right now.");
        }
    }

    private QrPublicDtos.TableInfoResponse toTableInfoResponse(RestaurantTable table) {
        SettingsDtos.SettingsResponse settings = settingsService.get();
        QrPublicDtos.TableInfoResponse response = new QrPublicDtos.TableInfoResponse();
        response.setTableId(table.getId());
        response.setTableNumber(table.getTableNumber());
        response.setDisplayName(table.getDisplayName());
        response.setSection(table.getSection());
        response.setStatus(table.getStatus());
        response.setCanOrder(Boolean.TRUE.equals(table.getIsActive())
                && !TABLE_CANNOT_ORDER_STATUSES.contains(
                        table.getStatus() == null ? "" : table.getStatus().toUpperCase(Locale.ROOT)));
        response.setBusinessName(settings.getBusinessName());
        response.setLogoUrl(settings.getLogoUrl());
        response.setCurrencyCode(settings.getCurrency());
        response.setCurrencySymbol(com.kaknnea.pos.util.MoneyFormatter.symbol(settings.getCurrency()));
        return response;
    }

    private QrPublicDtos.CategoryResponse toCategoryResponse(Category category) {
        QrPublicDtos.CategoryResponse response = new QrPublicDtos.CategoryResponse();
        response.setId(category.getId());
        response.setNameEn(category.getNameEn());
        response.setNameKm(category.getNameKm());
        return response;
    }

    private QrPublicDtos.ProductResponse toProductResponse(ProductDtos.ProductResponse dto, Product entity) {
        QrPublicDtos.ProductResponse response = new QrPublicDtos.ProductResponse();
        response.setId(dto.getId());
        response.setCategoryId(dto.getCategoryId());
        response.setNameEn(dto.getNameEn());
        response.setNameKm(dto.getNameKm());
        response.setDescription(dto.getDescription());
        response.setImageUrl(dto.getImageUrl());
        response.setPrice(dto.getPrice());
        response.setTrackInventory(dto.isTrackInventory());
        response.setAvailableSaleQty(dto.getAvailableSaleQty());
        response.setOutOfStock(dto.isOutOfStock());
        response.setLowStock(dto.isLowStock());
        response.setModifierGroups(entity == null ? List.of() : entity.getModifierGroups().stream()
                .filter(ModifierGroup::isActive)
                .sorted((a, b) -> Integer.compare(a.getDisplayOrder(), b.getDisplayOrder()))
                .map(this::toModifierGroupResponse)
                .toList());
        return response;
    }

    private QrPublicDtos.ModifierGroupResponse toModifierGroupResponse(ModifierGroup group) {
        QrPublicDtos.ModifierGroupResponse response = new QrPublicDtos.ModifierGroupResponse();
        response.setId(group.getId());
        response.setNameEn(group.getNameEn());
        response.setNameKm(group.getNameKm());
        response.setRequired(group.isRequired());
        response.setMultiSelect(group.isMultiSelect());
        response.setOptions(group.getOptions().stream()
                .filter(ModifierOption::isActive)
                .sorted((a, b) -> Integer.compare(a.getDisplayOrder(), b.getDisplayOrder()))
                .map(this::toModifierOptionResponse)
                .toList());
        return response;
    }

    private QrPublicDtos.ModifierOptionResponse toModifierOptionResponse(ModifierOption option) {
        QrPublicDtos.ModifierOptionResponse response = new QrPublicDtos.ModifierOptionResponse();
        response.setId(option.getId());
        response.setNameEn(option.getNameEn());
        response.setNameKm(option.getNameKm());
        response.setPriceDelta(option.getPriceDelta());
        return response;
    }

    private QrPublicDtos.QrOrderResponse toOrderResponse(Sale sale, boolean created, int addedItemCount) {
        QrPublicDtos.QrOrderResponse response = new QrPublicDtos.QrOrderResponse();
        response.setSaleId(sale.getId());
        response.setSaleNumber(defaultCode(sale));
        response.setTableNumber(sale.getTable() == null ? null : sale.getTable().getTableNumber());
        response.setItemCount(totalItemCount(sale));
        response.setGrandTotal(sale.getGrandTotal());
        response.setCurrency(settingsService.get().getCurrency());
        response.setCreated(created);
        return response;
    }

    private int totalItemCount(Sale sale) {
        return sale.getLines().stream()
                .mapToInt(l -> l.getQuantity().setScale(0, RoundingMode.HALF_UP).intValue())
                .sum();
    }

    private String defaultCode(Sale sale) {
        return DocumentNumberUtil.heldTicketNumber(sale);
    }

    private String buildModifierSummary(List<HeldTicketDtos.SelectedModifierPayload> selections) {
        if (selections == null || selections.isEmpty()) {
            return null;
        }
        Map<String, List<String>> byGroup = new LinkedHashMap<>();
        for (HeldTicketDtos.SelectedModifierPayload selection : selections) {
            byGroup.computeIfAbsent(selection.getGroupName(), key -> new ArrayList<>())
                    .add(selection.getOptionName());
        }
        return byGroup.entrySet().stream()
                .map(entry -> entry.getKey() + ": " + String.join(", ", entry.getValue()))
                .collect(Collectors.joining(", "));
    }

    private String toJson(List<HeldTicketDtos.SelectedModifierPayload> selections) {
        if (selections == null || selections.isEmpty()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(selections);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    private void logOperation(Sale sale, String roundId) {
        TicketOperationLog op = new TicketOperationLog();
        op.setTicket(sale);
        op.setAction(QR_ORDER_ACTION);
        op.setIdempotencyKey(roundId);
        op.setActor(null);
        op.setPayloadJson("{\"saleId\":" + sale.getId() + "}");
        ticketOperationLogRepository.save(op);
    }

    private String mapCustomerStatus(String saleStatus) {
        if (saleStatus == null) {
            return "SENT";
        }
        return switch (saleStatus.toUpperCase(Locale.ROOT)) {
            case "PAID", "CREDIT" -> "COMPLETED";
            case "VOID" -> "CANCELLED";
            default -> "SENT";
        };
    }

    private record ModifierResolution(List<HeldTicketDtos.SelectedModifierPayload> selections, BigDecimal priceDelta) {
    }
}
