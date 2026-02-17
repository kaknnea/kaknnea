package com.kaknnea.pos.mapper;

import com.kaknnea.pos.domain.BusinessSettings;
import com.kaknnea.pos.domain.InvoiceSettings;
import com.kaknnea.pos.dto.SettingsDtos;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface SettingsMapper {
    @Mapping(target = "id", ignore = true)
    @Mapping(target = "createdAt", ignore = true)
    @Mapping(target = "updatedAt", ignore = true)
    BusinessSettings toBusinessEntity(SettingsDtos.BusinessSettingsRequest request);

    SettingsDtos.BusinessSettingsResponse toBusinessResponse(BusinessSettings entity);

    @Mapping(target = "id", ignore = true)
    InvoiceSettings toInvoiceEntity(SettingsDtos.InvoiceSettingsRequest request);

    SettingsDtos.InvoiceSettingsResponse toInvoiceResponse(InvoiceSettings entity);
}
