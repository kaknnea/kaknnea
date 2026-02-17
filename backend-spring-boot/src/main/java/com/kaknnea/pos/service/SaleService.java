package com.kaknnea.pos.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.kaknnea.pos.domain.*;
import com.kaknnea.pos.dto.SaleDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.*;
import com.kaknnea.pos.util.RoleUtil;
import com.kaknnea.pos.util.SecurityUtil;
// import com.kaknnea.pos.service.AuditService;
// import com.kaknnea.pos.service.PdfService;

@Service
public class SaleService {
    @Transactional
    public void processSale(Sale sale) {
        // ...existing code...
    }

    private final SaleRepository saleRepository;
    private final ProductRepository productRepository;
    private final StockItemRepository stockItemRepository;
    private final StockMovementRepository stockMovementRepository;
    private final PaymentRepository paymentRepository;
    private final SaleDiscountRepository saleDiscountRepository;
    private final CustomerRepository customerRepository;
    private final CustomerCreditAccountRepository creditAccountRepository;
    private final ShiftRepository shiftRepository;
    private final BusinessSettingsRepository businessSettingsRepository;
    private final TableRepository tableRepository;
    private final PdfService pdfService;
    private final AuditService auditService;
    private final CashEventService cashEventService;
    private final UserRepository userRepository;

    public SaleService(SaleRepository saleRepository,
            ProductRepository productRepository,
            StockItemRepository stockItemRepository,
            StockMovementRepository stockMovementRepository,
            PaymentRepository paymentRepository,
            SaleDiscountRepository saleDiscountRepository,
            CustomerRepository customerRepository,
            CustomerCreditAccountRepository creditAccountRepository,
            ShiftRepository shiftRepository,
            BusinessSettingsRepository businessSettingsRepository,
            TableRepository tableRepository,
            PdfService pdfService,
            AuditService auditService,
            CashEventService cashEventService,
            UserRepository userRepository) {
        this.saleRepository = saleRepository;
        this.productRepository = productRepository;
        this.stockItemRepository = stockItemRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.paymentRepository = paymentRepository;
        this.saleDiscountRepository = saleDiscountRepository;
        this.customerRepository = customerRepository;
        this.creditAccountRepository = creditAccountRepository;
        this.shiftRepository = shiftRepository;
        this.businessSettingsRepository = businessSettingsRepository;
        this.tableRepository = tableRepository;
        this.pdfService = pdfService;
        this.auditService = auditService;
        this.cashEventService = cashEventService;
        this.userRepository = userRepository;
    }

    // All methods (create, update, hold, resume, voidSale, pay, credit, refund,
    // repayCreditSale, receipt, invoicePdf, listByStatus, listByShift) are already
    // implemented below and inside this class.
    // ...existing methods...

    @Transactional
    public SaleDtos.SaleResponse create(SaleDtos.SaleCreateRequest request) {
        if (request.getClientRef() != null && !request.getClientRef().isBlank()) {
            Sale existing = saleRepository.findByClientRef(request.getClientRef()).orElse(null);
            if (existing != null) {
                return toResponse(existing);
            }
        }

        Sale sale = new Sale();
        sale.setStatus("DRAFT");
        sale.setClientRef(request.getClientRef());

        // Set current shift
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElseThrow();
        sale.setCreatedBy(actor);
        Shift currentShift = shiftRepository.findFirstByOpenedByIdAndStatusOrderByOpenedAtDesc(actor.getId(), "OPEN")
                .orElse(null);
        if (currentShift == null) {
            throw new ApiException("Open a shift before creating a sale");
        }
        sale.setShift(currentShift);

        if (request.getCustomerId() != null) {
            sale.setCustomer(customerRepository.findById(request.getCustomerId()).orElse(null));
        }

        if (request.getTableId() != null) {
            sale.setTable(tableRepository.findById(request.getTableId()).orElse(null));
        }

        sale.setLines(request.getLines().stream().map(lineReq -> {
            Product product = productRepository.findById(lineReq.getProductId())
                    .orElseThrow(() -> new ApiException("Product not found"));
            SaleLine line = new SaleLine();
            line.setSale(sale);
            line.setProduct(product);
            line.setQuantity(lineReq.getQuantity());
            line.setUnitPrice(lineReq.getUnitPrice());
            line.setLineDiscount(lineReq.getLineDiscount() == null ? BigDecimal.ZERO : lineReq.getLineDiscount());
            line.setLineNote(lineReq.getNote());
            line.setModifierSummary(lineReq.getModifierSummary());
            line.setModifierData(lineReq.getModifierData());
            BigDecimal lineTotal = lineReq.getUnitPrice().multiply(lineReq.getQuantity())
                    .subtract(line.getLineDiscount());
            line.setLineTotal(lineTotal);
            return line;
        }).collect(Collectors.toList()));

        BigDecimal subtotal = sale.getLines().stream().map(SaleLine::getLineTotal).reduce(BigDecimal.ZERO,
                BigDecimal::add);
        BigDecimal discount = request.getInvoiceDiscount() == null ? BigDecimal.ZERO : request.getInvoiceDiscount();
        BigDecimal taxable = subtotal.subtract(discount);
        BigDecimal taxAmount = taxable.multiply(BigDecimal.valueOf(request.getTaxRate())).setScale(2,
                RoundingMode.HALF_UP);
        BigDecimal grandTotal = taxable.add(taxAmount);
        sale.setSubtotal(subtotal);
        sale.setDiscountAmount(discount);
        sale.setTaxRate(request.getTaxRate());
        sale.setTaxAmount(taxAmount);
        sale.setGrandTotal(grandTotal);
        sale.setTotalAmount(grandTotal);
        sale.setPaidAmount(BigDecimal.ZERO);
        sale.setChangeAmount(BigDecimal.ZERO);
        sale.setNote(request.getNote());

        Sale saved = saleRepository.save(sale);
        persistInvoiceDiscount(saved, discount);
        return toResponse(saved);
    }

    @Transactional
    public SaleDtos.SaleResponse hold(Long id) {
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if ("PAID".equals(sale.getStatus()) || "VOID".equals(sale.getStatus()) || "REFUNDED".equals(sale.getStatus())
                || "CREDIT".equals(sale.getStatus())) {
            throw new ApiException("Cannot hold finalized sale");
        }
        sale.setStatus("HOLD");
        return toResponse(saleRepository.save(sale));
    }

    @Transactional
    public SaleDtos.SaleResponse resume(Long id) {
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if (!"HOLD".equals(sale.getStatus())) {
            throw new ApiException("Sale is not on hold");
        }
        sale.setStatus("DRAFT");
        return toResponse(saleRepository.save(sale));
    }

    @Transactional
    public SaleDtos.SaleResponse update(Long id, SaleDtos.SaleCreateRequest request) {
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if ("PAID".equals(sale.getStatus()) || "VOID".equals(sale.getStatus()) || "REFUNDED".equals(sale.getStatus())) {
            throw new ApiException("Cannot update finalized sale");
        }
        sale.getLines().clear();
        List<SaleLine> lines = request.getLines().stream().map(lineReq -> {
            Product product = productRepository.findById(lineReq.getProductId())
                    .orElseThrow(() -> new ApiException("Product not found"));
            SaleLine line = new SaleLine();
            line.setSale(sale);
            line.setProduct(product);
            line.setQuantity(lineReq.getQuantity());
            line.setUnitPrice(lineReq.getUnitPrice());
            line.setLineDiscount(lineReq.getLineDiscount() == null ? BigDecimal.ZERO : lineReq.getLineDiscount());
            line.setLineNote(lineReq.getNote());
            line.setModifierSummary(lineReq.getModifierSummary());
            line.setModifierData(lineReq.getModifierData());
            BigDecimal lineTotal = lineReq.getUnitPrice().multiply(lineReq.getQuantity())
                    .subtract(line.getLineDiscount());
            line.setLineTotal(lineTotal);
            return line;
        }).collect(Collectors.toList());
        sale.setLines(lines);

        BigDecimal subtotal = lines.stream().map(SaleLine::getLineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal discount = request.getInvoiceDiscount() == null ? BigDecimal.ZERO : request.getInvoiceDiscount();
        BigDecimal taxable = subtotal.subtract(discount);
        BigDecimal taxAmount = taxable.multiply(BigDecimal.valueOf(request.getTaxRate())).setScale(2,
                RoundingMode.HALF_UP);
        BigDecimal grandTotal = taxable.add(taxAmount);
        sale.setSubtotal(subtotal);
        sale.setDiscountAmount(discount);
        sale.setTaxRate(request.getTaxRate());
        sale.setTaxAmount(taxAmount);
        sale.setGrandTotal(grandTotal);
        sale.setTotalAmount(grandTotal);
        sale.setPaidAmount(BigDecimal.ZERO);
        sale.setChangeAmount(BigDecimal.ZERO);
        sale.setNote(request.getNote());

        Sale saved = saleRepository.save(sale);
        persistInvoiceDiscount(saved, discount);
        return toResponse(saved);
    }

    @Transactional
    public SaleDtos.SaleResponse voidSale(Long id, String reason) {
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if ("PAID".equals(sale.getStatus())) {
            throw new ApiException("Cannot void paid sale");
        }
        if ("CREDIT".equals(sale.getStatus())) {
            throw new ApiException("Cannot void credit sale");
        }
        sale.setStatus("VOID");
        if (reason != null && !reason.isBlank()) {
            sale.setNote(reason);
        }
        Sale saved = saleRepository.save(sale);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SALE_VOID", "Sale", String.valueOf(saved.getId()), null, saved);
        return toResponse(saved);
    }

    @Transactional
    public SaleDtos.SaleResponse pay(Long id, SaleDtos.PayRequest request) {
        requireOpenShiftForActor();
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if ("VOID".equals(sale.getStatus())) {
            throw new ApiException("Cannot pay voided sale");
        }
        if ("CREDIT".equals(sale.getStatus())) {
            throw new ApiException("Cannot pay credit sale");
        }
        if ("PAID".equals(sale.getStatus()) || sale.getPaidAmount().compareTo(sale.getGrandTotal()) >= 0) {
            return toResponse(sale);
        }
        for (SaleDtos.PaymentRequest pr : request.getPayments()) {
            Payment payment = new Payment();
            payment.setSale(sale);
            payment.setMethod(pr.getMethod());
            payment.setAmount(pr.getAmount());
            paymentRepository.save(payment);
            sale.setPaidAmount(sale.getPaidAmount().add(pr.getAmount()));
        }
        if (sale.getPaidAmount().compareTo(sale.getGrandTotal()) >= 0) {
            sale.setStatus("PAID");
            applyStockForSale(sale);
        }
        Sale saved = saleRepository.save(sale);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SALE_PAYMENT", "Sale", String.valueOf(saved.getId()), null, saved);
        BigDecimal cashPaid = request.getPayments().stream()
                .filter(pr -> "CASH".equalsIgnoreCase(pr.getMethod()))
                .map(SaleDtos.PaymentRequest::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (cashPaid.compareTo(BigDecimal.ZERO) > 0) {
            cashEventService.recordInternal(
                    saved.getShift(),
                    "SALE_CASH",
                    cashPaid,
                    "Cash payment",
                    saved,
                    actor);
        }
        return toResponse(saved);
    }

    @Transactional
    public SaleDtos.SaleResponse credit(Long id) {
        requireOpenShiftForActor();
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if ("VOID".equals(sale.getStatus()) || "REFUNDED".equals(sale.getStatus())) {
            throw new ApiException("Cannot credit voided or refunded sale");
        }
        if ("PAID".equals(sale.getStatus())) {
            throw new ApiException("Sale is already paid");
        }
        if ("CREDIT".equals(sale.getStatus())) {
            throw new ApiException("Sale is already on credit");
        }
        Customer customer = sale.getCustomer();
        if (customer == null) {
            throw new ApiException("Customer is required for credit sale");
        }
        BigDecimal creditAmount = sale.getGrandTotal().subtract(sale.getPaidAmount());
        if (creditAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException("No remaining balance to credit");
        }

        BigDecimal currentBalance = customer.getCreditBalance() == null ? BigDecimal.ZERO : customer.getCreditBalance();
        BigDecimal nextBalance = currentBalance.add(creditAmount);
        BigDecimal creditLimit = customer.getCreditLimit() == null ? BigDecimal.ZERO : customer.getCreditLimit();
        if (creditLimit.compareTo(BigDecimal.ZERO) > 0 && nextBalance.compareTo(creditLimit) > 0) {
            throw new ApiException("Credit limit exceeded");
        }

        customer.setCreditBalance(nextBalance);
        customerRepository.save(customer);
        CustomerCreditAccount account = creditAccountRepository.findByCustomerId(customer.getId()).orElse(null);
        if (account == null) {
            account = new CustomerCreditAccount();
            account.setCustomer(customer);
        }
        account.setBalance(nextBalance);
        account.setCreditLimit(customer.getCreditLimit());
        creditAccountRepository.save(account);

        sale.setStatus("CREDIT");
        applyStockForSale(sale);
        Sale saved = saleRepository.save(sale);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SALE_CREDIT", "Sale", String.valueOf(saved.getId()), null, saved);
        return toResponse(saved);
    }

    @Transactional
    public SaleDtos.SaleResponse refund(Long id, SaleDtos.RefundRequest request) {
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if (!"PAID".equals(sale.getStatus())) {
            throw new ApiException("Only paid sales can be refunded");
        }
        if (request.getAmount().compareTo(sale.getPaidAmount()) > 0) {
            throw new ApiException("Refund exceeds paid amount");
        }
        Payment payment = new Payment();
        payment.setSale(sale);
        payment.setMethod(request.getMethod());
        payment.setAmount(request.getAmount().negate());
        paymentRepository.save(payment);
        sale.setPaidAmount(sale.getPaidAmount().subtract(request.getAmount()));
        boolean fullRefund = sale.getPaidAmount().compareTo(BigDecimal.ZERO) <= 0;
        if (fullRefund) {
            sale.setStatus("REFUNDED");
            applyReturnStock(sale);
        }
        Sale saved = saleRepository.save(sale);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SALE_REFUND", "Sale", String.valueOf(saved.getId()), null, saved);
        if ("CASH".equalsIgnoreCase(request.getMethod())) {
            cashEventService.recordInternal(
                    saved.getShift(),
                    "REFUND_CASH",
                    request.getAmount().negate(),
                    request.getReason() != null ? request.getReason() : "Cash refund",
                    saved,
                    actor);
        }
        return toResponse(saved);
    }

    @Transactional
    public SaleDtos.SaleResponse repayCreditSale(Long id, SaleDtos.CreditRepaymentRequest request) {
        requireOpenShiftForActor();
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        if (!"CREDIT".equals(sale.getStatus())) {
            throw new ApiException("Only credit sales can be repaid");
        }
        if (request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException("Repayment amount must be greater than zero");
        }
        Customer customer = sale.getCustomer();
        if (customer == null) {
            throw new ApiException("Customer is required for credit repayment");
        }

        BigDecimal remaining = sale.getGrandTotal().subtract(sale.getPaidAmount());
        if (request.getAmount().compareTo(remaining) > 0) {
            throw new ApiException("Repayment exceeds remaining balance");
        }

        Payment payment = new Payment();
        payment.setSale(sale);
        payment.setMethod(request.getMethod());
        payment.setAmount(request.getAmount());
        payment.setNotes(request.getNotes());
        paymentRepository.save(payment);

        sale.setPaidAmount(sale.getPaidAmount().add(request.getAmount()));
        if (sale.getPaidAmount().compareTo(sale.getGrandTotal()) >= 0) {
            sale.setStatus("PAID");
        }
        Sale saved = saleRepository.save(sale);

        BigDecimal currentBalance = customer.getCreditBalance() == null ? BigDecimal.ZERO : customer.getCreditBalance();
        BigDecimal nextBalance = currentBalance.subtract(request.getAmount());
        if (nextBalance.compareTo(BigDecimal.ZERO) < 0) {
            nextBalance = BigDecimal.ZERO;
        }
        customer.setCreditBalance(nextBalance);
        customerRepository.save(customer);
        CustomerCreditAccount account = creditAccountRepository.findByCustomerId(customer.getId()).orElse(null);
        if (account != null) {
            account.setBalance(nextBalance);
            account.setCreditLimit(customer.getCreditLimit());
            creditAccountRepository.save(account);
        }

        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "SALE_REPAYMENT", "Sale", String.valueOf(saved.getId()), null, saved);
        return toResponse(saved);
    }

    private void applyStockForSale(Sale sale) {
        for (SaleLine line : sale.getLines()) {
            // Skip inventory update if product doesn't track inventory
            if (!line.getProduct().isTrackInventory()) {
                continue;
            }
            StockItem item = stockItemRepository.findByProductIdAndStoreId(line.getProduct().getId(), 1L)
                    .orElseThrow(() -> new ApiException("Stock item missing"));
            BigDecimal newQty = item.getQuantity().subtract(line.getQuantity());
            if (newQty.compareTo(BigDecimal.ZERO) < 0 && !(RoleUtil.hasRole("OWNER") || RoleUtil.hasRole("MANAGER"))) {
                throw new ApiException("Insufficient stock for product " + line.getProduct().getNameEn());
            }
            item.setQuantity(newQty);
            stockItemRepository.save(item);
            StockMovement movement = new StockMovement();
            movement.setProduct(line.getProduct());
            movement.setStore(item.getStore());
            movement.setMovementType("SALE");
            movement.setQuantity(line.getQuantity().negate());
            movement.setReason("Sale");
            stockMovementRepository.save(movement);
        }
    }

    private void applyReturnStock(Sale sale) {
        for (SaleLine line : sale.getLines()) {
            // Skip inventory update if product doesn't track inventory
            if (!line.getProduct().isTrackInventory()) {
                continue;
            }
            StockItem item = stockItemRepository.findByProductIdAndStoreId(line.getProduct().getId(), 1L)
                    .orElseThrow(() -> new ApiException("Stock item missing"));
            item.setQuantity(item.getQuantity().add(line.getQuantity()));
            stockItemRepository.save(item);
            StockMovement movement = new StockMovement();
            movement.setProduct(line.getProduct());
            movement.setStore(item.getStore());
            movement.setMovementType("RETURN");
            movement.setQuantity(line.getQuantity());
            movement.setReason("Refund");
            stockMovementRepository.save(movement);
        }
    }

    private SaleDtos.SaleResponse toResponse(Sale sale) {
        SaleDtos.SaleResponse resp = new SaleDtos.SaleResponse();
        resp.setId(sale.getId());
        resp.setInvoiceNumber(sale.getSaleNumber() != null ? sale.getSaleNumber() : sale.getId().toString());
        resp.setStatus(sale.getStatus());
        resp.setSubtotal(sale.getSubtotal());
        resp.setDiscountAmount(sale.getDiscountAmount());
        resp.setTaxRate(sale.getTaxRate());
        resp.setTaxAmount(sale.getTaxAmount());
        resp.setGrandTotal(sale.getGrandTotal());
        resp.setPaidAmount(sale.getPaidAmount());
        resp.setNote(sale.getNote());
        resp.setCustomerId(sale.getCustomer() != null ? sale.getCustomer().getId() : null);
        resp.setCustomerName(sale.getCustomer() != null ? sale.getCustomer().getNameEn() : null);
        resp.setTableId(sale.getTable() != null ? sale.getTable().getId() : null);
        resp.setTableNumber(sale.getTable() != null ? sale.getTable().getTableNumber() : null);
        resp.setCashierName(sale.getCreatedBy() != null ? sale.getCreatedBy().getFullName() : null);
        resp.setCreatedAt(sale.getCreatedAt() != null ? sale.getCreatedAt().toString() : null);
        resp.setEndDate(sale.getUpdatedAt() != null ? sale.getUpdatedAt().toString() : null);
        resp.setLines(sale.getLines().stream().map(line -> {
            SaleDtos.SaleLineResponse lr = new SaleDtos.SaleLineResponse();
            lr.setId(line.getId());
            lr.setProductId(line.getProduct().getId());
            lr.setProductNameEn(line.getProduct().getNameEn());
            lr.setProductNameKm(line.getProduct().getNameKm());
            lr.setQuantity(line.getQuantity());
            lr.setUnitPrice(line.getUnitPrice());
            lr.setLineDiscount(line.getLineDiscount());
            lr.setLineTotal(line.getLineTotal());
            lr.setNote(line.getLineNote());
            lr.setModifierSummary(line.getModifierSummary());
            lr.setModifierData(line.getModifierData());
            return lr;
        }).collect(Collectors.toList()));
        return resp;
    }

    public java.util.List<SaleDtos.SaleResponse> listByStatus(String status) {
        return saleRepository.findByStatusOrderByCreatedAtDesc(status).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public java.util.List<SaleDtos.SaleResponse> listAll() {
        return saleRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    public java.util.List<SaleDtos.SaleResponse> listByShift(Long shiftId, String status) {
        if (status != null && !status.isBlank()) {
            return saleRepository.findByShiftIdAndStatusOrderByCreatedAtDesc(shiftId, status).stream()
                    .map(this::toResponse)
                    .collect(Collectors.toList());
        } else {
            return saleRepository.findByShiftIdOrderByCreatedAtDesc(shiftId).stream()
                    .map(this::toResponse)
                    .collect(Collectors.toList());
        }
    }

    public java.util.List<SaleDtos.SaleResponse> listFiltered(
            Long shiftId,
            String status,
            Instant dateFrom,
            Instant dateTo,
            String query) {
        String normalizedStatus = (status == null || status.isBlank()) ? null : status;
        String normalizedQuery = (query == null || query.isBlank()) ? null : query.trim();
        return saleRepository.findFiltered(shiftId, normalizedStatus, dateFrom, dateTo).stream()
                .filter(sale -> matchesQuery(sale, normalizedQuery))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    private boolean matchesQuery(Sale sale, String query) {
        if (query == null) {
            return true;
        }
        String needle = query.toLowerCase(Locale.ROOT);
        if (containsIgnoreCase(sale.getSaleNumber(), needle)) {
            return true;
        }
        if (sale.getId() != null && sale.getId().toString().contains(query)) {
            return true;
        }
        if (sale.getCreatedBy() != null && containsIgnoreCase(sale.getCreatedBy().getFullName(), needle)) {
            return true;
        }
        return sale.getCustomer() != null && containsIgnoreCase(sale.getCustomer().getNameEn(), needle);
    }

    private boolean containsIgnoreCase(String value, String needleLower) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(needleLower);
    }

    private void requireOpenShiftForActor() {
        User actor = userRepository.findByEmail(SecurityUtil.currentUsername())
                .orElseThrow(() -> new ApiException("User not found"));
        Shift currentShift = shiftRepository.findFirstByOpenedByIdAndStatusOrderByOpenedAtDesc(actor.getId(), "OPEN")
                .orElse(null);
        if (currentShift == null) {
            throw new ApiException("Open a shift before processing sales");
        }
    }

    private void persistInvoiceDiscount(Sale sale, BigDecimal discount) {
        sale.getDiscounts().clear();
        if (discount == null || discount.compareTo(BigDecimal.ZERO) <= 0)
            return;
        SaleDiscount d = new SaleDiscount();
        d.setSale(sale);
        d.setDiscountType("INVOICE");
        d.setAmount(discount);
        sale.getDiscounts().add(d);
        saleDiscountRepository.save(d);
    }

    public com.kaknnea.pos.dto.ReceiptDtos.ReceiptResponse receipt(Long id) {
        Sale sale = saleRepository.findById(id).orElseThrow(() -> new ApiException("Sale not found"));
        var settings = businessSettingsRepository.findAll().stream().findFirst().orElse(null);
        com.kaknnea.pos.dto.ReceiptDtos.ReceiptResponse resp = new com.kaknnea.pos.dto.ReceiptDtos.ReceiptResponse();
        if (settings != null) {
            resp.setBusinessName(settings.getBusinessName());
            resp.setAddress(settings.getAddress());
            resp.setPhone(settings.getPhone());
            resp.setCurrency(settings.getCurrency());
            resp.setFooter(settings.getReceiptFooter());
        }
        resp.setSaleId(sale.getId());
        resp.setCreatedAt(sale.getCreatedAt() != null ? sale.getCreatedAt().toString() : null);
        if (sale.getCustomer() != null) {
            resp.setCustomerName(sale.getCustomer().getNameEn());
            resp.setCustomerPhone(sale.getCustomer().getPhone());
        }
        resp.setSubtotal(sale.getSubtotal());
        resp.setTaxAmount(sale.getTaxAmount());
        resp.setDiscountAmount(sale.getDiscountAmount());
        resp.setTotal(sale.getGrandTotal());
        resp.setPaidAmount(sale.getPaidAmount());
        resp.setStatus(sale.getStatus());
        resp.setLines(sale.getLines().stream().map(line -> {
            com.kaknnea.pos.dto.ReceiptDtos.ReceiptLine rl = new com.kaknnea.pos.dto.ReceiptDtos.ReceiptLine();
            rl.setNameEn(line.getProduct().getNameEn());
            rl.setNameKm(line.getProduct().getNameKm());
            rl.setQty(line.getQuantity());
            rl.setUnitPrice(line.getUnitPrice());
            rl.setLineTotal(line.getLineTotal());
            return rl;
        }).collect(java.util.stream.Collectors.toList()));
        return resp;
    }

    public byte[] invoicePdf(Long id, Boolean thermal) {
        var receipt = receipt(id);
        String html = (thermal != null && thermal)
                ? generateThermalReceiptHtml(receipt)
                : generateStandardInvoiceHtml(receipt);
        return pdfService.renderHtmlToPdf(html);
    }

    private String generateStandardInvoiceHtml(com.kaknnea.pos.dto.ReceiptDtos.ReceiptResponse receipt) {
        String qrImage = buildQrImageData(receipt.getSaleId(), 160);
        String currency = receipt.getCurrency();
        String symbol = currencySymbol(currency);
        StringBuilder html = new StringBuilder();
        html.append("<html><head><style>")
                .append("body{font-family:'KhmerFallback','Noto Sans Khmer','Hanuman','Khmer OS','Khmer OS System','Arial Unicode MS',Arial,Helvetica,sans-serif;font-size:12px;}")
                .append(".title{font-size:18px;font-weight:bold;}")
                .append("table{width:100%;border-collapse:collapse;}")
                .append("th,td{border:1px solid #ddd;padding:6px;text-align:left;}")
                .append(".qr{margin-top:12px;text-align:center;}")
                .append("</style></head><body>")
                .append("<div class='title'>Invoice #").append(receipt.getSaleId()).append("</div>")
                .append("<div>").append(nullToEmpty(receipt.getBusinessName())).append("</div>")
                .append("<div>").append(nullToEmpty(receipt.getAddress())).append("</div>")
                .append("<div>").append(nullToEmpty(receipt.getPhone())).append("</div>")
                .append("<hr/>")
                .append("<table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>");
        if (receipt.getLines() != null) {
            for (var line : receipt.getLines()) {
                String name = buildItemName(line.getNameKm(), line.getNameEn());
                html.append("<tr><td>").append(name).append("</td>")
                        .append("<td>").append(line.getQty()).append("</td>")
                        .append("<td>").append(symbol).append(formatMoney(line.getUnitPrice(), currency))
                        .append("</td>")
                        .append("<td>").append(symbol).append(formatMoney(line.getLineTotal(), currency))
                        .append("</td></tr>");
            }
        }
        html.append("</tbody></table>")
                .append("<div>Subtotal: ").append(symbol).append(formatMoney(receipt.getSubtotal(), currency))
                .append("</div>")
                .append("<div>Tax: ").append(symbol).append(formatMoney(receipt.getTaxAmount(), currency))
                .append("</div>")
                .append("<div>Discount: ").append(symbol).append(formatMoney(receipt.getDiscountAmount(), currency))
                .append("</div>")
                .append("<div>Total: ").append(symbol).append(formatMoney(receipt.getTotal(), currency))
                .append("</div>");

        appendPaymentSummary(html, receipt, symbol, currency);

        if (receipt.getFooter() != null && !receipt.getFooter().isBlank()) {
            html.append("<div style='margin-top:8px;'>").append(receipt.getFooter()).append("</div>");
        }
        if (qrImage != null) {
            html.append("<div class='qr'>")
                    .append("<img src='").append(qrImage).append("' width='120' height='120' />")
                    .append("<div>Scan to view invoice</div>")
                    .append("</div>");
        }
        html.append("</body></html>");
        return html.toString();
    }

    private String generateThermalReceiptHtml(com.kaknnea.pos.dto.ReceiptDtos.ReceiptResponse receipt) {
        String qrImage = buildQrImageData(receipt.getSaleId(), 120);
        String currency = receipt.getCurrency();
        String symbol = currencySymbol(currency);
        StringBuilder html = new StringBuilder();
        html.append("<!DOCTYPE html><html><head><meta charset='UTF-8'/><style>")
                .append("@page { size: 80mm auto; margin: 0; }")
                .append("body { font-family: 'KhmerFallback','Noto Sans Khmer','Hanuman','Khmer OS','Khmer OS System','Arial Unicode MS','Courier New', monospace; font-size: 10px; width: 80mm; margin: 0 auto; padding: 5mm; color: #000; }")
                .append(".center { text-align: center; }")
                .append(".bold { font-weight: bold; }")
                .append(".line { border-top: 1px dashed #000; margin: 3px 0; }")
                .append(".row { display: flex; justify-content: space-between; margin: 2px 0; }")
                .append(".total { font-size: 12px; font-weight: bold; }")
                .append("table { width: 100%; border-collapse: collapse; }")
                .append("th, td { padding: 2px 0; text-align: left; font-size: 10px; }")
                .append("th { font-weight: bold; }")
                .append("td.num, th.num { text-align: right; }")
                .append("</style></head><body>");

        // Header
        html.append("<div class='center bold'>")
                .append(nullToEmpty(receipt.getBusinessName())).append("<br/>")
                .append(nullToEmpty(receipt.getAddress())).append("<br/>")
                .append(nullToEmpty(receipt.getPhone())).append("<br/>")
                .append("</div>")
                .append("<div class='line'></div>");

        // Invoice info
        String dateTime = "";
        if (receipt.getCreatedAt() != null) {
            try {
                java.time.Instant instant = java.time.Instant.parse(receipt.getCreatedAt());
                dateTime = java.time.ZonedDateTime.ofInstant(instant, java.time.ZoneId.systemDefault())
                        .format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
            } catch (java.time.format.DateTimeParseException ex) {
                try {
                    dateTime = java.time.LocalDateTime.parse(receipt.getCreatedAt())
                            .format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
                } catch (java.time.format.DateTimeParseException ignored) {
                    dateTime = receipt.getCreatedAt();
                }
            }
        }
        html.append("<div class='center'>")
                .append("វិក្កយបត្រលេខ / Invoice #").append(receipt.getSaleId()).append("<br/>")
                .append(dateTime)
                .append("</div>")
                .append("<div class='line'></div>");

        // Items
        html.append("<table><thead><tr>")
                .append("<th>Item</th>")
                .append("<th class='num'>Qty</th>")
                .append("<th class='num'>Price</th>")
                .append("<th class='num'>Total</th>")
                .append("</tr></thead><tbody>");
        if (receipt.getLines() != null) {
            for (var line : receipt.getLines()) {
                String itemName = buildItemName(line.getNameKm(), line.getNameEn());
                html.append("<tr>")
                        .append("<td>").append(itemName).append("</td>")
                        .append("<td class='num'>").append(line.getQty()).append("</td>")
                        .append("<td class='num'>").append(formatMoney(line.getUnitPrice(), currency)).append("</td>")
                        .append("<td class='num'>").append(formatMoney(line.getLineTotal(), currency)).append("</td>")
                        .append("</tr>");
            }
        }
        html.append("</tbody></table>");

        html.append("<div class='line'></div>");

        // Totals
        html.append("<div class='row'>")
                .append("  <span>សរុបរង / Subtotal:</span>")
                .append("  <span>").append(symbol).append(formatMoney(receipt.getSubtotal(), currency))
                .append("</span>")
                .append("</div>");

        if (receipt.getDiscountAmount() != null
                && receipt.getDiscountAmount().compareTo(java.math.BigDecimal.ZERO) > 0) {
            html.append("<div class='row'>")
                    .append("  <span>បញ្ចុះតម្លៃ / Discount:</span>")
                    .append("  <span>-").append(symbol).append(formatMoney(receipt.getDiscountAmount(), currency))
                    .append("</span>")
                    .append("</div>");
        }

        if (receipt.getTaxAmount() != null && receipt.getTaxAmount().compareTo(java.math.BigDecimal.ZERO) > 0) {
            html.append("<div class='row'>")
                    .append("  <span>ពន្ធ / Tax:</span>")
                    .append("  <span>").append(symbol).append(formatMoney(receipt.getTaxAmount(), currency))
                    .append("</span>")
                    .append("</div>");
        }

        html.append("<div class='line'></div>");
        html.append("<div class='row total'>")
                .append("  <span>សរុប / TOTAL:</span>")
                .append("  <span>").append(symbol).append(formatMoney(receipt.getTotal(), currency)).append("</span>")
                .append("</div>");

        appendPaymentSummary(html, receipt, symbol, currency);

        // Footer
        String footer = receipt.getFooter();
        if (footer != null && !footer.isEmpty()) {
            html.append("<div class='line'></div>")
                    .append("<div class='center'>").append(footer).append("</div>");
        }

        if (qrImage != null) {
            html.append("<div class='line'></div>")
                    .append("<div class='center'>")
                    .append("<img src='").append(qrImage).append("' width='120' height='120' />")
                    .append("<div>Scan to view invoice</div>")
                    .append("</div>");
        }

        html.append("<div class='center' style='margin-top: 5mm;'>")
                .append("អរគុណ! / Thank You!")
                .append("</div>");

        html.append("</body></html>");
        return html.toString();
    }

    private void appendPaymentSummary(StringBuilder html,
            com.kaknnea.pos.dto.ReceiptDtos.ReceiptResponse receipt,
            String symbol,
            String currency) {
        BigDecimal total = receipt.getTotal() == null ? BigDecimal.ZERO : receipt.getTotal();
        BigDecimal paid = receipt.getPaidAmount() == null ? BigDecimal.ZERO : receipt.getPaidAmount();
        BigDecimal balance = total.subtract(paid);
        BigDecimal change = paid.subtract(total);

        html.append("<div style='margin-top:6px;'>")
                .append("<div>Paid: ").append(symbol).append(formatMoney(paid, currency)).append("</div>");

        if (balance.compareTo(BigDecimal.ZERO) > 0) {
            html.append("<div>Balance: ").append(symbol).append(formatMoney(balance, currency)).append("</div>");
        }
        if (change.compareTo(BigDecimal.ZERO) > 0) {
            html.append("<div>Change: ").append(symbol).append(formatMoney(change, currency)).append("</div>");
        }
        if (receipt.getStatus() != null) {
            html.append("<div>Status: ").append(receipt.getStatus()).append("</div>");
        }
        html.append("</div>");
    }

    private String buildItemName(String nameKm, String nameEn) {
        String km = nameKm == null ? "" : nameKm.trim();
        String en = nameEn == null ? "" : nameEn.trim();
        if (!km.isEmpty() && !en.isEmpty() && !km.equalsIgnoreCase(en)) {
            return km + " (" + en + ")";
        }
        return !km.isEmpty() ? km : en;
    }

    private String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    private String currencySymbol(String currency) {
        if (currency == null) {
            return "";
        }
        String code = currency.trim().toUpperCase(java.util.Locale.US);
        if ("KHR".equals(code)) {
            return "៛";
        }
        if ("USD".equals(code)) {
            return "$";
        }
        return code + " ";
    }

    private String formatMoney(BigDecimal amount, String currency) {
        BigDecimal safe = amount == null ? BigDecimal.ZERO : amount;
        if (currency != null && "KHR".equalsIgnoreCase(currency)) {
            return String.format(java.util.Locale.US, "%,.0f", safe);
        }
        return String.format(java.util.Locale.US, "%,.2f", safe);
    }

    private String buildQrImageData(Long saleId, int size) {
        String baseUrl = System.getenv("QR_BASE_URL");
        if (baseUrl == null || baseUrl.isBlank()) {
            baseUrl = "http://localhost:4200";
        }
        if (baseUrl.endsWith("/")) {
            baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
        }
        String data = baseUrl + "/invoice/" + saleId;
        try {
            com.google.zxing.common.BitMatrix matrix = new com.google.zxing.qrcode.QRCodeWriter()
                    .encode(data, com.google.zxing.BarcodeFormat.QR_CODE, size, size);
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            com.google.zxing.client.j2se.MatrixToImageWriter.writeToStream(matrix, "PNG", out);
            return "data:image/png;base64," + java.util.Base64.getEncoder().encodeToString(out.toByteArray());
        } catch (Exception e) {
            return null;
        }
    }

}
