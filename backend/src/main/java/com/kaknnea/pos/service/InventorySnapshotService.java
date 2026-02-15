package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.InventorySnapshot;
import com.kaknnea.pos.repository.InventorySnapshotRepository;
import com.kaknnea.pos.repository.StockItemRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;

@Service
public class InventorySnapshotService {
    private final InventorySnapshotRepository inventorySnapshotRepository;
    private final StockItemRepository stockItemRepository;

    public InventorySnapshotService(InventorySnapshotRepository inventorySnapshotRepository, StockItemRepository stockItemRepository) {
        this.inventorySnapshotRepository = inventorySnapshotRepository;
        this.stockItemRepository = stockItemRepository;
    }

    public void snapshot(LocalDate date) {
        stockItemRepository.findAll().forEach(item -> {
            InventorySnapshot snap = new InventorySnapshot();
            snap.setSnapshotDate(date);
            snap.setProduct(item.getProduct());
            snap.setStore(item.getStore());
            snap.setQuantity(item.getQuantity());
            inventorySnapshotRepository.save(snap);
        });
    }
}
