package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.CashEvent;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CashEventRepository extends JpaRepository<CashEvent, Long> {
    List<CashEvent> findByShiftIdOrderByCreatedAtDesc(Long shiftId);
}

