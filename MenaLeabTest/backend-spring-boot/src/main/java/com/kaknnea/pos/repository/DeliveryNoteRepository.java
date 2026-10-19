package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.DeliveryNote;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DeliveryNoteRepository extends JpaRepository<DeliveryNote, Long> {
    Optional<DeliveryNote> findTopByOrderByIdDesc();
    boolean existsBySaleIdAndStatusIn(Long saleId, Collection<String> statuses);
    boolean existsBySaleIdAndStatusInAndIdNot(Long saleId, Collection<String> statuses, Long id);

    /**
     * The note row, locked for the rest of the transaction, so two requests for the same note take turns and the second
     * one reads the status the first one wrote. Always taken AFTER the sale row lock (see
     * {@code DeliveryNoteService#updateStatus}), the order refund, void and payment use for the sale.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select n from DeliveryNote n where n.id = :id")
    Optional<DeliveryNote> findByIdForUpdate(@Param("id") Long id);
}
