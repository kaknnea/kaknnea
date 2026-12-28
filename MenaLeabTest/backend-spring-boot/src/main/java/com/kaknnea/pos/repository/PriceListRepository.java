package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.PriceList;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;

public interface PriceListRepository extends JpaRepository<PriceList, Long> {
    @EntityGraph(attributePaths = {"items"})
    List<PriceList> findAllByActiveTrueOrderByPriorityDescNameAsc();

    @EntityGraph(attributePaths = {"store", "items", "items.product"})
    @Query("select distinct p from PriceList p")
    List<PriceList> findAllWithDetails();

    default List<PriceList> findEffectiveLists(Instant now) {
        return findAllByActiveTrueOrderByPriorityDescNameAsc().stream()
                .filter(priceList -> (priceList.getStartsAt() == null || !priceList.getStartsAt().isAfter(now))
                        && (priceList.getEndsAt() == null || !priceList.getEndsAt().isBefore(now)))
                .toList();
    }
}
