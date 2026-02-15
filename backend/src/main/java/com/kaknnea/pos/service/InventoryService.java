package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.StockItem;
import com.kaknnea.pos.domain.StockMovement;
import com.kaknnea.pos.domain.Store;
import com.kaknnea.pos.dto.InventoryDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.StoreRepository;
import com.kaknnea.pos.repository.StockItemRepository;
import com.kaknnea.pos.repository.StockMovementRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.util.RoleUtil;
import com.kaknnea.pos.util.SecurityUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class InventoryService {
    private final StockItemRepository stockItemRepository;
    private final StockMovementRepository stockMovementRepository;
    private final ProductRepository productRepository;
    private final StoreRepository storeRepository;
    private final AuditService auditService;
    private final UserRepository userRepository;

    public InventoryService(StockItemRepository stockItemRepository,
                            StockMovementRepository stockMovementRepository,
                            ProductRepository productRepository,
                            StoreRepository storeRepository,
                            AuditService auditService,
                            UserRepository userRepository) {
        this.stockItemRepository = stockItemRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.productRepository = productRepository;
        this.storeRepository = storeRepository;
        this.auditService = auditService;
        this.userRepository = userRepository;
    }

    public List<InventoryDtos.StockResponse> listStocks() {
        return stockItemRepository.findAll().stream().map(this::toStockResponse).collect(Collectors.toList());
    }

    @Transactional
    public InventoryDtos.StockResponse stockIn(InventoryDtos.StockInRequest request) {
        Product product = productRepository.findById(request.getProductId())
                .orElseThrow(() -> new ApiException("Product not found"));
        Store store = storeRepository.findById(1L).orElseThrow();
        StockItem item = stockItemRepository.findByProductIdAndStoreId(product.getId(), store.getId())
                .orElseGet(() -> {
                    StockItem s = new StockItem();
                    s.setProduct(product);
                    s.setStore(store);
                    s.setQuantity(BigDecimal.ZERO);
                    s.setLowStockThreshold(new BigDecimal("5"));
                    return s;
                });
        item.setQuantity(item.getQuantity().add(request.getQuantity()));
        StockItem saved = stockItemRepository.save(item);
        StockMovement movement = new StockMovement();
        movement.setProduct(product);
        movement.setStore(store);
        movement.setMovementType("IN");
        movement.setQuantity(request.getQuantity());
        movement.setReason(request.getReason());
        stockMovementRepository.save(movement);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "STOCK_IN", "StockItem", String.valueOf(saved.getId()), null, saved);
        return toStockResponse(saved);
    }

    @Transactional
    public InventoryDtos.StockResponse adjust(InventoryDtos.StockAdjustRequest request) {
        Product product = productRepository.findById(request.getProductId())
                .orElseThrow(() -> new ApiException("Product not found"));
        Store store = storeRepository.findById(1L).orElseThrow();
        StockItem item = stockItemRepository.findByProductIdAndStoreId(product.getId(), store.getId())
                .orElseThrow(() -> new ApiException("Stock item not found"));
        BigDecimal newQty = item.getQuantity().add(request.getQuantity());
        if (newQty.compareTo(BigDecimal.ZERO) < 0 && !(RoleUtil.hasRole("OWNER") || RoleUtil.hasRole("MANAGER"))) {
            throw new ApiException("Negative stock not allowed");
        }
        item.setQuantity(newQty);
        StockItem saved = stockItemRepository.save(item);
        StockMovement movement = new StockMovement();
        movement.setProduct(product);
        movement.setStore(store);
        movement.setMovementType("ADJUST");
        movement.setQuantity(request.getQuantity());
        movement.setReason(request.getReason());
        stockMovementRepository.save(movement);
        var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
        auditService.log(actor, "STOCK_ADJUST", "StockItem", String.valueOf(saved.getId()), null, saved);
        return toStockResponse(saved);
    }

    public InventoryDtos.StockValuationResponse valuation() {
        var items = listStocks();
        BigDecimal total = items.stream()
                .map(i -> {
                    Product p = productRepository.findById(i.getProductId()).orElse(null);
                    if (p == null) return BigDecimal.ZERO;
                    return p.getCost().multiply(i.getQuantity());
                })
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        InventoryDtos.StockValuationResponse resp = new InventoryDtos.StockValuationResponse();
        resp.setItems(items);
        resp.setTotalValue(total);
        return resp;
    }

    public List<InventoryDtos.StockMovementResponse> movements() {
        return stockMovementRepository.findAll().stream().map(m -> {
            InventoryDtos.StockMovementResponse resp = new InventoryDtos.StockMovementResponse();
            resp.setId(m.getId());
            resp.setProductId(m.getProduct().getId());
            resp.setMovementType(m.getMovementType());
            resp.setQuantity(m.getQuantity());
            resp.setReason(m.getReason());
            return resp;
        }).collect(Collectors.toList());
    }

    private InventoryDtos.StockResponse toStockResponse(StockItem item) {
        InventoryDtos.StockResponse resp = new InventoryDtos.StockResponse();
        resp.setId(item.getId());
        resp.setProductId(item.getProduct().getId());
        resp.setProductNameEn(item.getProduct().getNameEn());
        resp.setProductNameKm(item.getProduct().getNameKm());
        resp.setQuantity(item.getQuantity());
        resp.setLowStockThreshold(item.getLowStockThreshold());
        resp.setStoreId(item.getStore().getId());
        return resp;
    }
}
