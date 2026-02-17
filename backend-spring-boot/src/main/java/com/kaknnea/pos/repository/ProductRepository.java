package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductRepository extends JpaRepository<Product, Long> {
        java.util.Optional<Product> findFirstBySku(String sku);

        Page<Product> findByNameEnContainingIgnoreCaseOrNameKmContainingIgnoreCase(String nameEn, String nameKm,
                        Pageable pageable);

        Page<Product> findByCategoryIdAndNameEnContainingIgnoreCaseOrCategoryIdAndNameKmContainingIgnoreCase(
                        Long categoryId1, String nameEn, Long categoryId2, String nameKm, Pageable pageable);

        java.util.List<Product> findAllByModifierGroups_Id(Long groupId);
}
