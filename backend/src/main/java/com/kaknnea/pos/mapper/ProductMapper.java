package com.kaknnea.pos.mapper;

import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.ProductImage;
import com.kaknnea.pos.dto.ProductDtos;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface ProductMapper {
    @Mapping(target = "categoryId", source = "category.id")
    ProductDtos.ProductResponse toResponse(Product product);

    @Mapping(target = "primary", source = "primaryImage")
    ProductDtos.ProductImageResponse toImageResponse(ProductImage image);
}
