package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.CustomerCreditOpeningBalance;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerCreditOpeningBalanceRepository extends JpaRepository<CustomerCreditOpeningBalance, Long> {
    boolean existsByCustomerId(Long customerId);

    List<CustomerCreditOpeningBalance> findByCustomerIdAndRemainingAmountGreaterThanOrderByCreatedAtAsc(
            Long customerId,
            java.math.BigDecimal remainingAmount);
}
