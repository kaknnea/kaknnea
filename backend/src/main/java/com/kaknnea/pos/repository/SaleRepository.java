package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.Sale;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SaleRepository extends JpaRepository<Sale, Long> {
    List<Sale> findByCustomerId(Long customerId);

    Optional<Sale> findByClientRef(String clientRef);

    List<Sale> findByStatusOrderByCreatedAtDesc(String status);

    List<Sale> findByShiftIdAndStatus(Long shiftId, String status);

    List<Sale> findByShiftIdAndStatusOrderByCreatedAtDesc(Long shiftId, String status);

    List<Sale> findByShiftIdOrderByCreatedAtDesc(Long shiftId);

    List<Sale> findAllByOrderByCreatedAtDesc();

    @Query("select sum(s.grandTotal) as total, count(s.id) as count from Sale s where s.shift.id = :shiftId and s.status in ('PAID','CREDIT')")
    ShiftSalesView salesByShift(@Param("shiftId") Long shiftId);
}
