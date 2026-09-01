package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.KitchenTicket;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface KitchenTicketRepository extends JpaRepository<KitchenTicket, Long> {

    boolean existsBySaleId(Long saleId);

    Optional<KitchenTicket> findBySaleId(Long saleId);

    /** Feeds the waiter app's ticket list (grouped/filtered by status) — see KitchenTicketService#list. */
    List<KitchenTicket> findByStatusInOrderByCreatedAtAsc(Collection<String> statuses);
}
