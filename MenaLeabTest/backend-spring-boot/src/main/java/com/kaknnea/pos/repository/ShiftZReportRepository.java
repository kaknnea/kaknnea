package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.ShiftZReport;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Deliberately NOT a JpaRepository: a finalized Z Report can be created and read, never updated or deleted, so this
 * repository exposes only {@code save} (used once, by the finalizing transaction) and reads.
 */
public interface ShiftZReportRepository extends Repository<ShiftZReport, Long> {

    ShiftZReport save(ShiftZReport report);

    Optional<ShiftZReport> findByShiftId(Long shiftId);

    boolean existsByShiftId(Long shiftId);

    /**
     * One row of the "which Z Reports can I open" list. Read from the columns of the report and its shift only - the
     * stored snapshot JSON is never loaded for a listing.
     */
    interface ListRow {
        Long getShiftId();
        String getReportNumber();
        Instant getFinalizedAt();
        String getStoreName();
        String getRegisterCode();
        String getRegisterName();
        Long getOpenedById();
        String getOpenedByName();
        Instant getOpenedAt();
        Instant getClosedAt();
        BigDecimal getClosingCash();
        BigDecimal getVariance();
    }

    String LIST_SELECT = """
            select s.id as shiftId, z.reportNumber as reportNumber, z.finalizedAt as finalizedAt,
                   st.name as storeName, r.code as registerCode, r.name as registerName,
                   u.id as openedById, u.fullName as openedByName, s.openedAt as openedAt, s.closedAt as closedAt,
                   s.closingCash as closingCash, s.variance as variance
            from ShiftZReport z join z.shift s left join s.openedBy u left join s.store st left join s.register r
            """;

    /** Every finalized report, newest first - only for callers who may read any shift's report. */
    @Query(LIST_SELECT + " order by z.finalizedAt desc, z.id desc")
    List<ListRow> findAllListed(Pageable page);

    /** Only the reports of shifts this user opened. */
    @Query(LIST_SELECT + " where u.id = :userId order by z.finalizedAt desc, z.id desc")
    List<ListRow> findListedByOpenedBy(@Param("userId") Long userId, Pageable page);

    /** Daily Report: (shiftId, reportNumber, snapshotJson) of the finalized shifts in [shiftIds] - read only, one query. */
    @Query("select z.shift.id, z.reportNumber, z.snapshotJson from ShiftZReport z where z.shift.id in :shiftIds")
    List<Object[]> snapshotsForShifts(@Param("shiftIds") java.util.Collection<Long> shiftIds);
}
