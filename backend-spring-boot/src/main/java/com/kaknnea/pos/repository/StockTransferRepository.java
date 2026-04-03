package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.StockTransfer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StockTransferRepository extends JpaRepository<StockTransfer, Long> {
    /** Replaces unbounded findAll() in list(). Returns the 200 most recent transfers. */
    List<StockTransfer> findTop200ByOrderByIdDesc();
}
