package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.Shift;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ShiftRepository extends JpaRepository<Shift, Long> {
    Optional<Shift> findFirstByOpenedByIdAndStatusOrderByOpenedAtDesc(Long openedById, String status);
    /** Every shift of one status for a cashier (a cashier may run one shift per register). */
    List<Shift> findByOpenedByIdAndStatus(Long openedById, String status);

    /** The active (OPEN / PENDING_APPROVAL) shifts of a register - at most one, guaranteed by the database. */
    List<Shift> findByRegisterIdAndStatusIn(Long registerId, java.util.Collection<String> statuses);

    /**
     * Loads a shift and takes its row lock (SELECT ... FOR UPDATE). Close, approve and reject all start here, so a
     * cashier's close and a manager's decision on the same shift take turns instead of interleaving.
     */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select s from Shift s where s.id = :id")
    Optional<Shift> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") Long id);

    /**
     * The shift's CURRENT status read under a row lock, bypassing any copy already loaded in this transaction.
     * Drawer movements check this, so a payment cannot slip in while a close is deciding the shift's fate.
     */
    @org.springframework.data.jpa.repository.Query(value = "select status from shifts where id = :id for update", nativeQuery = true)
    String lockStatusById(@org.springframework.data.repository.query.Param("id") Long id);

    @EntityGraph(attributePaths = {"openedBy", "closedBy", "store", "register"})
    List<Shift> findByStatusOrderByClosedAtAscIdAsc(String status);

    Optional<Shift> findFirstByOpenedByIdAndStoreIdAndStatusOrderByOpenedAtDesc(Long openedById, Long storeId, String status);

    @EntityGraph(attributePaths = {"openedBy", "store"})
    List<Shift> findByOpenedAtGreaterThanEqualAndOpenedAtLessThanOrderByOpenedAtAsc(Instant start, Instant end);

    @EntityGraph(attributePaths = {"openedBy", "store"})
    @Query("""
            select s from Shift s
            where s.closedAt >= :start
              and s.closedAt < :end
              and s.variance is not null
              and s.variance <> 0
            order by s.closedAt desc
            """)
    List<Shift> findCashAdjustmentShifts(Instant start, Instant end);
}
