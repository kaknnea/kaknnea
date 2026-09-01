package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.RestaurantTable;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface TableRepository extends JpaRepository<RestaurantTable, Long> {

    Optional<RestaurantTable> findByTableNumber(String tableNumber);

    /**
     * Same convention as {@code SaleRepository#findByIdForUpdate} — locks
     * this table's row for the rest of the caller's transaction so two
     * concurrent requests for the same table (e.g. two waiter submissions,
     * or a submission racing a payment) serialize instead of both reading a
     * stale state. See {@code DiningSessionService#getOrOpenActiveSession}
     * for why this is needed: without it, two concurrent callers could each
     * find no OPEN session and both create one for the same table.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from RestaurantTable t where t.id = :id")
    Optional<RestaurantTable> findByIdForUpdate(@Param("id") Long id);

    Optional<RestaurantTable> findByQrToken(String qrToken);

    boolean existsByQrToken(String qrToken);

    Page<RestaurantTable> findByStatus(String status, Pageable pageable);

    Page<RestaurantTable> findBySection(String section, Pageable pageable);

    Page<RestaurantTable> findByIsActiveTrue(Pageable pageable);

    @Query("SELECT t FROM RestaurantTable t WHERE t.isActive = true AND t.status = :status ORDER BY t.tableNumber")
    List<RestaurantTable> findActiveByStatus(@Param("status") String status);

    @Query("SELECT t FROM RestaurantTable t WHERE t.isActive = true ORDER BY t.tableNumber")
    List<RestaurantTable> findAllActive();

    long countByIsActive(boolean isActive);

    long countByStatusAndIsActive(String status, boolean isActive);

    long countByStatus(String status);
}
