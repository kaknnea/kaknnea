package com.kaknnea.pos.repository;

import com.kaknnea.pos.domain.ProductionRecipe;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductionRecipeRepository extends JpaRepository<ProductionRecipe, Long> {
    boolean existsByOutputProductIdAndNameIgnoreCase(Long outputProductId, String name);

    @EntityGraph(attributePaths = {
            "outputProduct",
            "outputProduct.stockUnit",
            "lines",
            "lines.componentProduct",
            "lines.componentProduct.stockUnit"
    })
    @Query("select distinct r from ProductionRecipe r")
    List<ProductionRecipe> findAllWithDetails();

    @EntityGraph(attributePaths = {
            "outputProduct",
            "outputProduct.stockUnit",
            "lines",
            "lines.componentProduct",
            "lines.componentProduct.stockUnit"
    })
    @Query("select distinct r from ProductionRecipe r where r.id = :id")
    Optional<ProductionRecipe> findByIdWithDetails(@Param("id") Long id);
}
