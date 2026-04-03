package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.StockMovement;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {
    List<StockMovement> findAllByProductIdOrderByCreatedAtDesc(Long productId);

    List<StockMovement> findAllByStoreIdOrderByCreatedAtDesc(Long storeId);

    /** Replaces unbounded findAll() in movements(). Returns the 500 most recent movements across all stores. */
    List<StockMovement> findTop500ByOrderByCreatedAtDesc();

    boolean existsByProductId(Long productId);
}
