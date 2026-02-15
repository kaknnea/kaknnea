package com.kaknnea.pos.mapper;

import com.kaknnea.pos.domain.BusinessSettings;
import com.kaknnea.pos.domain.InvoiceSettings;
import com.kaknnea.pos.dto.SettingsDtos;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring")
public interface SettingsMapper {
    BusinessSettings toBusinessEntity(SettingsDtos.BusinessSettingsRequest request);

    SettingsDtos.BusinessSettingsResponse toBusinessResponse(BusinessSettings entity);

    InvoiceSettings toInvoiceEntity(SettingsDtos.InvoiceSettingsRequest request);

    SettingsDtos.InvoiceSettingsResponse toInvoiceResponse(InvoiceSettings entity);
}
