package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.InventorySnapshot;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InventorySnapshotRepository extends JpaRepository<InventorySnapshot, Long> {
}
