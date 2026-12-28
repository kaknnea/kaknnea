ALTER TABLE business_settings
    ADD COLUMN wifi_name VARCHAR(255) NULL,
    ADD COLUMN wifi_password VARCHAR(255) NULL;

ALTER TABLE store_settings
    ADD COLUMN wifi_name VARCHAR(255) NULL,
    ADD COLUMN wifi_password VARCHAR(255) NULL;
