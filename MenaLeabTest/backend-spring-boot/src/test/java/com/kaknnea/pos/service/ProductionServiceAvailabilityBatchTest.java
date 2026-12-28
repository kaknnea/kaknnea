package com.kaknnea.pos.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.ProductionRecipe;
import com.kaknnea.pos.domain.ProductionRecipeLine;
import com.kaknnea.pos.domain.StockItem;
import com.kaknnea.pos.domain.Store;
import com.kaknnea.pos.dto.ProductionDtos;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.ProductionOrderRepository;
import com.kaknnea.pos.repository.ProductionRecipeRepository;
import com.kaknnea.pos.repository.StockItemRepository;
import com.kaknnea.pos.repository.StockMovementRepository;
import com.kaknnea.pos.security.StoreAccessService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class ProductionServiceAvailabilityBatchTest {

    @Mock ProductionRecipeRepository recipeRepository;
    @Mock ProductionOrderRepository orderRepository;
    @Mock ProductRepository productRepository;
    @Mock StockItemRepository stockItemRepository;
    @Mock StockMovementRepository stockMovementRepository;
    @Mock StoreAccessService storeAccess;

    @Test
    void availabilityUsesOneStockLookupForARecipeWithManyComponents() {
        Store store = new Store();
        ReflectionTestUtils.setField(store, "id", 7L);
        when(storeAccess.requireStoreAccessOrDefault(7L)).thenReturn(store);

        ProductionRecipe recipe = new ProductionRecipe();
        ReflectionTestUtils.setField(recipe, "id", 1L);
        recipe.setOutputQuantity(BigDecimal.ONE);
        List<StockItem> stockItems = new ArrayList<>();
        for (long id = 1; id <= 100; id++) {
            Product product = new Product();
            ReflectionTestUtils.setField(product, "id", id);
            product.setNameEn("Component " + id);
            ProductionRecipeLine line = new ProductionRecipeLine();
            line.setRecipe(recipe);
            line.setComponentProduct(product);
            line.setComponentQuantity(BigDecimal.ONE);
            recipe.getLines().add(line);

            StockItem stockItem = new StockItem();
            stockItem.setProduct(product);
            stockItem.setStore(store);
            stockItem.setQuantity(BigDecimal.TEN);
            stockItems.add(stockItem);
        }
        when(recipeRepository.findByIdWithDetails(1L)).thenReturn(Optional.of(recipe));
        when(stockItemRepository.findAllByProductIdInAndStoreId(anyCollection(), eq(7L)))
                .thenReturn(stockItems);

        ProductionDtos.AvailabilityCheckRequest request = new ProductionDtos.AvailabilityCheckRequest();
        request.setRecipeId(1L);
        request.setStoreId(7L);
        request.setProducedQuantity(BigDecimal.ONE);

        ProductionDtos.AvailabilityCheckResponse response = new ProductionService(
                recipeRepository,
                orderRepository,
                productRepository,
                stockItemRepository,
                stockMovementRepository,
                storeAccess).checkAvailability(request);

        assertTrue(response.isAvailable());
        assertEquals(100, response.getComponents().size());
        verify(stockItemRepository, times(1)).findAllByProductIdInAndStoreId(
                org.mockito.ArgumentMatchers.argThat(ids -> ids.size() == 100), eq(7L));
        verify(stockItemRepository, never()).findByProductIdAndStoreId(anyLong(), eq(7L));
    }
}
