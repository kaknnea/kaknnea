package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.Customer;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerRepository extends JpaRepository<Customer, Long> {
}
