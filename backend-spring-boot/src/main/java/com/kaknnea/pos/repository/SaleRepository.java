package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.Sale;
import java.util.List;
import java.util.Optional;
import java.math.BigDecimal;
import java.time.Instant;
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

    @Query("select count(s.id) from Sale s where s.shift.id = :shiftId and s.status = 'HOLD'")
    long countHeldTicketsByShift(@Param("shiftId") Long shiftId);

    @Query("select count(s.id) from Sale s where s.shift.id = :shiftId and s.status in ('DRAFT','IN_PROGRESS')")
    long countInProgressTicketsByShift(@Param("shiftId") Long shiftId);

    @Query("select coalesce(sum(s.grandTotal - s.paidAmount), 0) from Sale s where s.shift.id = :shiftId and s.status = 'CREDIT'")
    BigDecimal outstandingCreditByShift(@Param("shiftId") Long shiftId);

    List<Sale> findAllByOrderByCreatedAtDesc();

    @Query("""
            select s from Sale s
            where (:shiftId is null or s.shift.id = :shiftId)
              and (:status is null or s.status = :status)
              and (:dateFrom is null or s.createdAt >= :dateFrom)
              and (:dateTo is null or s.createdAt < :dateTo)
            order by s.createdAt desc
            """)
    List<Sale> findFiltered(
            @Param("shiftId") Long shiftId,
            @Param("status") String status,
            @Param("dateFrom") Instant dateFrom,
            @Param("dateTo") Instant dateTo);

    @Query("select sum(s.totalAmount) as total, count(s.id) as count from Sale s where s.shift.id = :shiftId and s.status in ('PAID','CREDIT')")
    ShiftSalesView salesByShift(@Param("shiftId") Long shiftId);
}
