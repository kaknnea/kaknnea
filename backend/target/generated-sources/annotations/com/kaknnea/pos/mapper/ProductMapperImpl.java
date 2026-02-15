package com.kaknnea.pos.mapper;

import com.kaknnea.pos.domain.Category;
import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.ProductImage;
import com.kaknnea.pos.dto.ProductDtos;
import java.util.ArrayList;
import java.util.List;
import javax.annotation.processing.Generated;
import org.springframework.stereotype.Component;

@Generated(
    value = "org.mapstruct.ap.MappingProcessor",
    date = "2026-02-15T14:19:56+0700",
    comments = "version: 1.5.5.Final, compiler: javac, environment: Java 21.0.8 (Eclipse Adoptium)"
)
@Component
public class ProductMapperImpl implements ProductMapper {

    @Override
    public ProductDtos.ProductResponse toResponse(Product product) {
        if ( product == null ) {
            return null;
        }

        ProductDtos.ProductResponse productResponse = new ProductDtos.ProductResponse();

        productResponse.setCategoryId( productCategoryId( product ) );
        productResponse.setId( product.getId() );
        productResponse.setSku( product.getSku() );
        productResponse.setBarcode( product.getBarcode() );
        productResponse.setNameEn( product.getNameEn() );
        productResponse.setNameKm( product.getNameKm() );
        productResponse.setImageUrl( product.getImageUrl() );
        productResponse.setCost( product.getCost() );
        productResponse.setPrice( product.getPrice() );
        productResponse.setActive( product.isActive() );
        productResponse.setTrackInventory( product.isTrackInventory() );
        productResponse.setImages( productImageListToProductImageResponseList( product.getImages() ) );

        return productResponse;
    }

    @Override
    public ProductDtos.ProductImageResponse toImageResponse(ProductImage image) {
        if ( image == null ) {
            return null;
        }

        ProductDtos.ProductImageResponse productImageResponse = new ProductDtos.ProductImageResponse();

        productImageResponse.setPrimary( image.isPrimaryImage() );
        productImageResponse.setId( image.getId() );
        productImageResponse.setUrl( image.getUrl() );

        return productImageResponse;
    }

    private Long productCategoryId(Product product) {
        if ( product == null ) {
            return null;
        }
        Category category = product.getCategory();
        if ( category == null ) {
            return null;
        }
        Long id = category.getId();
        if ( id == null ) {
            return null;
        }
        return id;
    }

    protected List<ProductDtos.ProductImageResponse> productImageListToProductImageResponseList(List<ProductImage> list) {
        if ( list == null ) {
            return null;
        }

        List<ProductDtos.ProductImageResponse> list1 = new ArrayList<ProductDtos.ProductImageResponse>( list.size() );
        for ( ProductImage productImage : list ) {
            list1.add( toImageResponse( productImage ) );
        }

        return list1;
    }
}
