package com.kaknnea.pos.mapper;

import com.kaknnea.pos.domain.Customer;
import com.kaknnea.pos.dto.CustomerDtos;
import javax.annotation.processing.Generated;
import org.springframework.stereotype.Component;

@Generated(
    value = "org.mapstruct.ap.MappingProcessor",
    date = "2026-02-15T17:21:29+0700",
    comments = "version: 1.5.5.Final, compiler: javac, environment: Java 21.0.8 (Eclipse Adoptium)"
)
@Component
public class CustomerMapperImpl implements CustomerMapper {

    @Override
    public CustomerDtos.CustomerResponse toResponse(Customer customer) {
        if ( customer == null ) {
            return null;
        }

        CustomerDtos.CustomerResponse customerResponse = new CustomerDtos.CustomerResponse();

        customerResponse.setId( customer.getId() );
        customerResponse.setType( customer.getType() );
        customerResponse.setNameEn( customer.getNameEn() );
        customerResponse.setNameKm( customer.getNameKm() );
        customerResponse.setPhone( customer.getPhone() );
        customerResponse.setCreditBalance( customer.getCreditBalance() );
        customerResponse.setCreditLimit( customer.getCreditLimit() );

        return customerResponse;
    }
}
