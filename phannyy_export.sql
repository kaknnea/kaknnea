-- MySQL dump 10.13  Distrib 9.6.0, for Linux (x86_64)
--
-- Host: localhost    Database: phannyy
-- ------------------------------------------------------
-- Server version	9.6.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `actor_id` bigint NOT NULL,
  `action` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_id` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `before_json` json DEFAULT NULL,
  `after_json` json DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`actor_id`),
  KEY `idx_entity_type_id` (`entity`,`entity_id`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_audit_logs_created_id` (`created_at`,`id`),
  CONSTRAINT `fk_audit_logs_user` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_logs`
--

LOCK TABLES `audit_logs` WRITE;
/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `business_settings`
--

DROP TABLE IF EXISTS `business_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `business_settings` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `business_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `business_address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `business_phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `business_email` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tax_id` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `default_currency` varchar(3) COLLATE utf8mb4_unicode_ci DEFAULT 'KHR',
  `default_language` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT 'km',
  `require_shift_for_sales` tinyint(1) NOT NULL DEFAULT '1',
  `auto_print_receipt` tinyint(1) NOT NULL DEFAULT '0',
  `cash_rounding_mode` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT 'NONE',
  `cash_rounding_interval` int NOT NULL DEFAULT '0',
  `enable_favorites` tinyint(1) NOT NULL DEFAULT '0',
  `sale_screen_layout` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT 'GRID',
  `product_grid_columns` int NOT NULL DEFAULT '4',
  `receipt_show_customer` tinyint(1) NOT NULL DEFAULT '1',
  `receipt_show_barcode` tinyint(1) NOT NULL DEFAULT '0',
  `receipt_paper_width` int NOT NULL DEFAULT '58',
  `discount_presets` text COLLATE utf8mb4_unicode_ci,
  `require_discount_reason` tinyint(1) NOT NULL DEFAULT '0',
  `require_pin_for_pos` tinyint(1) NOT NULL DEFAULT '0',
  `enable_kitchen_display` tinyint(1) NOT NULL DEFAULT '0',
  `kitchen_printer_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `low_stock_alert` tinyint(1) NOT NULL DEFAULT '1',
  `low_stock_alert_email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `show_demo_account` tinyint(1) NOT NULL DEFAULT '1',
  `logo_url` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `website` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tax_rate` double NOT NULL DEFAULT '0',
  `currency` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'KHR',
  `receipt_footer` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pos_layout_config` longtext COLLATE utf8mb4_unicode_ci,
  `open_ticket_config` longtext COLLATE utf8mb4_unicode_ci,
  `khqr_image_url` text COLLATE utf8mb4_unicode_ci,
  `menu_base_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reservation_grace_period_minutes` int NOT NULL DEFAULT '15',
  `loyalty_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `loyalty_earn_rate` int NOT NULL DEFAULT '1000',
  `loyalty_min_redeem_points` int NOT NULL DEFAULT '0',
  `loyalty_combined_redeem_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `held_ticket_stale_timeout_minutes` int NOT NULL DEFAULT '30',
  `tax_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `item_tax_mode_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `global_tax_mode_enabled` tinyint(1) NOT NULL DEFAULT '0',
  `kitchen_send_enabled` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `business_settings`
--

LOCK TABLES `business_settings` WRITE;
/*!40000 ALTER TABLE `business_settings` DISABLE KEYS */;
INSERT INTO `business_settings` VALUES (1,'KAKNNEA POS System','Phnom Penh, Cambodia','+855 23 123 456','info@kaknnea.local','TAX-KH-2024','KHR','km',1,0,'NONE',0,0,'GRID',4,1,0,58,NULL,0,0,0,NULL,1,NULL,1,NULL,'2026-10-03 04:08:46',NULL,'Phnom Penh, Cambodia','+855 23 123 456',NULL,0,'KHR',NULL,NULL,NULL,NULL,NULL,15,1,1000,0,1,30,1,1,0,1);
/*!40000 ALTER TABLE `business_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cart_items`
--

DROP TABLE IF EXISTS `cart_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cart_items` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `cart_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` int DEFAULT '1',
  `unit_price` decimal(10,2) DEFAULT NULL,
  `discount_amount` decimal(10,2) DEFAULT '0.00',
  `note` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `total_price` decimal(10,2) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_cart_product` (`cart_id`,`product_id`),
  KEY `idx_cart_id` (`cart_id`),
  KEY `idx_product_id` (`product_id`),
  KEY `idx_cart_updated` (`cart_id`,`updated_at` DESC),
  CONSTRAINT `cart_items_ibfk_1` FOREIGN KEY (`cart_id`) REFERENCES `carts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cart_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cart_items`
--

LOCK TABLES `cart_items` WRITE;
/*!40000 ALTER TABLE `cart_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `cart_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `carts`
--

DROP TABLE IF EXISTS `carts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `carts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_id` bigint DEFAULT NULL,
  `store_id` bigint DEFAULT NULL,
  `total_amount` decimal(10,2) DEFAULT '0.00',
  `item_count` int DEFAULT '0',
  `status` enum('ACTIVE','COMPLETED','ABANDONED') COLLATE utf8mb4_unicode_ci DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_customer_id` (`customer_id`),
  KEY `idx_status` (`status`),
  KEY `idx_created_at` (`created_at` DESC),
  CONSTRAINT `carts_ibfk_1` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Shopping carts for POS';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `carts`
--

LOCK TABLES `carts` WRITE;
/*!40000 ALTER TABLE `carts` DISABLE KEYS */;
/*!40000 ALTER TABLE `carts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cash_events`
--

DROP TABLE IF EXISTS `cash_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cash_events` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `shift_id` bigint NOT NULL,
  `sale_id` bigint DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  `type` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cash_event_shift` (`shift_id`),
  KEY `idx_cash_event_created` (`created_at`),
  KEY `fk_cash_event_sale` (`sale_id`),
  KEY `fk_cash_event_user` (`user_id`),
  CONSTRAINT `fk_cash_event_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`),
  CONSTRAINT `fk_cash_event_shift` FOREIGN KEY (`shift_id`) REFERENCES `shifts` (`id`),
  CONSTRAINT `fk_cash_event_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cash_events`
--

LOCK TABLES `cash_events` WRITE;
/*!40000 ALTER TABLE `cash_events` DISABLE KEYS */;
/*!40000 ALTER TABLE `cash_events` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `parent_id` bigint DEFAULT NULL,
  `name_km` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_en` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `display_order` int NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_active` (`active`),
  KEY `fk_categories_parent` (`parent_id`),
  CONSTRAINT `fk_categories_parent` FOREIGN KEY (`parent_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=31 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (12,NULL,'កង្កែប','កង្កែប',NULL,1,1,'2026-10-03 04:10:29',NULL),(13,NULL,'បាយ និងមី','បាយ និងមី',NULL,2,1,'2026-10-03 04:10:29',NULL),(14,NULL,'ញ៉ាំ','ញ៉ាំ',NULL,3,1,'2026-10-03 04:10:29',NULL),(15,NULL,'បង្គា','បង្គា',NULL,4,1,'2026-10-03 04:10:29',NULL),(16,NULL,'អាហារសម្រន់','អាហារសម្រន់',NULL,5,1,'2026-10-03 04:10:29',NULL),(17,NULL,'ពោះវៀន','ពោះវៀន',NULL,6,1,'2026-10-03 04:10:29',NULL),(18,NULL,'សាច់គោ','សាច់គោ',NULL,7,1,'2026-10-03 04:10:29',NULL),(19,NULL,'មាន់','មាន់',NULL,8,1,'2026-10-03 04:10:29',NULL),(20,NULL,'ត្រី','ត្រី',NULL,9,1,'2026-10-03 04:10:29',NULL),(21,NULL,'ផ្សេងៗ','ផ្សេងៗ',NULL,10,1,'2026-10-03 04:10:29',NULL),(22,NULL,'មឹក','មឹក',NULL,11,1,'2026-10-03 04:10:29',NULL),(23,NULL,'ពោត','ពោត',NULL,12,1,'2026-10-03 04:10:29',NULL),(24,NULL,'អន្ទង់','អន្ទង់',NULL,13,1,'2026-10-03 04:10:29',NULL),(25,NULL,'ខ្យង','ខ្យង',NULL,14,1,'2026-10-03 04:10:29',NULL),(26,NULL,'កន្ធាយ','កន្ធាយ',NULL,15,1,'2026-10-03 04:10:29',NULL),(27,NULL,'ស៊ុប និងឆ្នាំង','ស៊ុប និងឆ្នាំង',NULL,16,1,'2026-10-03 04:10:29',NULL),(28,NULL,'អយស្ទ័រ','អយស្ទ័រ',NULL,17,1,'2026-10-03 04:10:29',NULL),(29,NULL,'ស្រាបៀរ','ស្រាបៀរ',NULL,18,1,'2026-10-03 04:10:29',NULL),(30,NULL,'ជ្រូក','ជ្រូក',NULL,19,1,'2026-10-03 04:10:29',NULL);
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `currencies`
--

DROP TABLE IF EXISTS `currencies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `currencies` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `code` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `symbol` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL,
  `exchange_rate` decimal(18,6) NOT NULL DEFAULT '1.000000',
  `display_order` int NOT NULL DEFAULT '0',
  `is_default` tinyint(1) NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `currencies`
--

LOCK TABLES `currencies` WRITE;
/*!40000 ALTER TABLE `currencies` DISABLE KEYS */;
INSERT INTO `currencies` VALUES (1,'KHR','Khmer Riel','៛',1.000000,10,1,1,'2026-10-03 04:08:54','2026-10-03 04:08:54'),(2,'USD','US Dollar','$',0.000244,20,0,1,'2026-10-03 04:08:54','2026-10-03 04:08:54');
/*!40000 ALTER TABLE `currencies` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer_adjustments`
--

DROP TABLE IF EXISTS `customer_adjustments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_adjustments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_id` bigint NOT NULL,
  `type` varchar(20) NOT NULL,
  `reference_number` varchar(60) NOT NULL,
  `amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `reason` varchar(255) DEFAULT NULL,
  `note` varchar(500) DEFAULT NULL,
  `created_by` varchar(150) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_ca_reference` (`reference_number`),
  KEY `idx_ca_customer_created` (`customer_id`,`created_at`),
  CONSTRAINT `fk_v79_ca_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `chk_v79_ca_amount` CHECK ((`amount` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer_adjustments`
--

LOCK TABLES `customer_adjustments` WRITE;
/*!40000 ALTER TABLE `customer_adjustments` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer_adjustments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer_credit_accounts`
--

DROP TABLE IF EXISTS `customer_credit_accounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_credit_accounts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_id` bigint NOT NULL,
  `credit_limit` decimal(18,2) NOT NULL DEFAULT '0.00',
  `balance` decimal(18,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id`),
  UNIQUE KEY `customer_id` (`customer_id`),
  CONSTRAINT `fk_cca_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer_credit_accounts`
--

LOCK TABLES `customer_credit_accounts` WRITE;
/*!40000 ALTER TABLE `customer_credit_accounts` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer_credit_accounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer_credit_allocations`
--

DROP TABLE IF EXISTS `customer_credit_allocations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_credit_allocations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `payment_id` bigint NOT NULL,
  `customer_id` bigint NOT NULL,
  `target_type` varchar(32) NOT NULL,
  `sale_id` bigint DEFAULT NULL,
  `opening_balance_id` bigint DEFAULT NULL,
  `amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `note` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cca_customer_created` (`customer_id`,`created_at`),
  KEY `idx_cca_payment` (`payment_id`),
  KEY `idx_cca_sale` (`sale_id`),
  KEY `idx_cca_opening` (`opening_balance_id`),
  CONSTRAINT `fk_v47_cca_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_v47_cca_opening` FOREIGN KEY (`opening_balance_id`) REFERENCES `customer_credit_opening_balances` (`id`),
  CONSTRAINT `fk_v47_cca_payment` FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`),
  CONSTRAINT `fk_v47_cca_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer_credit_allocations`
--

LOCK TABLES `customer_credit_allocations` WRITE;
/*!40000 ALTER TABLE `customer_credit_allocations` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer_credit_allocations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer_credit_opening_balances`
--

DROP TABLE IF EXISTS `customer_credit_opening_balances`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_credit_opening_balances` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_id` bigint NOT NULL,
  `original_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `remaining_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `note` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ccob_customer` (`customer_id`),
  KEY `idx_ccob_customer_remaining` (`customer_id`,`remaining_amount`),
  CONSTRAINT `fk_v47_ccob_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer_credit_opening_balances`
--

LOCK TABLES `customer_credit_opening_balances` WRITE;
/*!40000 ALTER TABLE `customer_credit_opening_balances` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer_credit_opening_balances` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customers`
--

DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'RETAIL',
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `name_en` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_km` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `display_name` varchar(180) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_person` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_terms` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tax_number` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `credit_limit` decimal(18,2) NOT NULL DEFAULT '0.00',
  `credit_balance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `credit_hold` tinyint(1) NOT NULL DEFAULT '0' COMMENT '1 = manually blocked from new credit sales regardless of limit',
  `loyalty_points` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_customers_customer_code` (`customer_code`),
  KEY `idx_phone` (`phone`),
  KEY `idx_active` (`active`)
) ENGINE=InnoDB AUTO_INCREMENT=25 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customers`
--

LOCK TABLES `customers` WRITE;
/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `delivery_note_lines`
--

DROP TABLE IF EXISTS `delivery_note_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `delivery_note_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `delivery_note_id` bigint NOT NULL,
  `sale_line_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_delivery_note_lines_note` (`delivery_note_id`),
  KEY `fk_delivery_note_lines_sale_line` (`sale_line_id`),
  CONSTRAINT `fk_delivery_note_lines_note` FOREIGN KEY (`delivery_note_id`) REFERENCES `delivery_notes` (`id`),
  CONSTRAINT `fk_delivery_note_lines_sale_line` FOREIGN KEY (`sale_line_id`) REFERENCES `sale_lines` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `delivery_note_lines`
--

LOCK TABLES `delivery_note_lines` WRITE;
/*!40000 ALTER TABLE `delivery_note_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `delivery_note_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `delivery_notes`
--

DROP TABLE IF EXISTS `delivery_notes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `delivery_notes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `note_number` varchar(60) NOT NULL,
  `sale_id` bigint NOT NULL,
  `customer_id` bigint DEFAULT NULL,
  `status` varchar(40) NOT NULL,
  `delivery_date` date NOT NULL,
  `contact_name` varchar(150) DEFAULT NULL,
  `contact_phone` varchar(50) DEFAULT NULL,
  `delivery_address` varchar(255) DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `note_number` (`note_number`),
  KEY `fk_delivery_notes_sale` (`sale_id`),
  KEY `fk_delivery_notes_customer` (`customer_id`),
  CONSTRAINT `fk_delivery_notes_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_delivery_notes_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `delivery_notes`
--

LOCK TABLES `delivery_notes` WRITE;
/*!40000 ALTER TABLE `delivery_notes` DISABLE KEYS */;
/*!40000 ALTER TABLE `delivery_notes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `devices`
--

DROP TABLE IF EXISTS `devices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `devices` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint DEFAULT NULL,
  `terminal_id` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `last_seen_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `terminal_id` (`terminal_id`),
  KEY `fk_devices_user` (`user_id`),
  CONSTRAINT `fk_devices_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `devices`
--

LOCK TABLES `devices` WRITE;
/*!40000 ALTER TABLE `devices` DISABLE KEYS */;
/*!40000 ALTER TABLE `devices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `dining_sessions`
--

DROP TABLE IF EXISTS `dining_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `dining_sessions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `table_id` bigint NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'OPEN',
  `opened_at` timestamp NULL DEFAULT NULL,
  `closed_at` timestamp NULL DEFAULT NULL,
  `opened_by` bigint DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_dining_sessions_opened_by` (`opened_by`),
  KEY `idx_dining_sessions_table_status` (`table_id`,`status`),
  CONSTRAINT `fk_dining_sessions_opened_by` FOREIGN KEY (`opened_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_dining_sessions_table` FOREIGN KEY (`table_id`) REFERENCES `tables` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dining_sessions`
--

LOCK TABLES `dining_sessions` WRITE;
/*!40000 ALTER TABLE `dining_sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `dining_sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `discounts`
--

DROP TABLE IF EXISTS `discounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `discounts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name_en` varchar(150) NOT NULL,
  `name_km` varchar(150) DEFAULT NULL,
  `discount_type` varchar(20) NOT NULL DEFAULT 'FIXED',
  `discount_value` decimal(18,2) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `discounts`
--

LOCK TABLES `discounts` WRITE;
/*!40000 ALTER TABLE `discounts` DISABLE KEYS */;
/*!40000 ALTER TABLE `discounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `employee_advance_payments`
--

DROP TABLE IF EXISTS `employee_advance_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `employee_advance_payments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `advance_id` bigint NOT NULL,
  `payment_date` date NOT NULL,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `source` varchar(20) NOT NULL DEFAULT 'MANUAL',
  `reference` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_advance_payment_advance` (`advance_id`),
  CONSTRAINT `fk_employee_advance_payment_advance` FOREIGN KEY (`advance_id`) REFERENCES `employee_advances` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `employee_advance_payments`
--

LOCK TABLES `employee_advance_payments` WRITE;
/*!40000 ALTER TABLE `employee_advance_payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `employee_advance_payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `employee_advances`
--

DROP TABLE IF EXISTS `employee_advances`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `employee_advances` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `employee_id` bigint NOT NULL,
  `advance_date` date NOT NULL,
  `type` varchar(20) NOT NULL DEFAULT 'ADVANCE',
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `remaining_balance` decimal(15,2) NOT NULL DEFAULT '0.00',
  `repayment_method` varchar(30) NOT NULL DEFAULT 'PAYROLL_DEDUCTION',
  `installment_count` int DEFAULT NULL,
  `installment_amount` decimal(15,2) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'OPEN',
  `note` text,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_by_id` bigint DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_advance_created_by` (`created_by_id`),
  KEY `idx_employee_advance_employee` (`employee_id`),
  CONSTRAINT `fk_employee_advance_created_by` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_employee_advance_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `employee_advances`
--

LOCK TABLES `employee_advances` WRITE;
/*!40000 ALTER TABLE `employee_advances` DISABLE KEYS */;
/*!40000 ALTER TABLE `employee_advances` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `employee_expenses`
--

DROP TABLE IF EXISTS `employee_expenses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `employee_expenses` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `employee_id` bigint NOT NULL,
  `expense_date` date NOT NULL,
  `description` varchar(255) NOT NULL,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `payment_method` varchar(30) DEFAULT 'CASH',
  `reference` varchar(100) DEFAULT NULL,
  `note` text,
  `status` varchar(20) NOT NULL DEFAULT 'DRAFT',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_by_id` bigint DEFAULT NULL,
  `approved_by_id` bigint DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_employee_expense_created_by` (`created_by_id`),
  KEY `fk_employee_expense_approved_by` (`approved_by_id`),
  KEY `idx_employee_expense_employee` (`employee_id`),
  CONSTRAINT `fk_employee_expense_approved_by` FOREIGN KEY (`approved_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_employee_expense_created_by` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_employee_expense_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `employee_expenses`
--

LOCK TABLES `employee_expenses` WRITE;
/*!40000 ALTER TABLE `employee_expenses` DISABLE KEYS */;
/*!40000 ALTER TABLE `employee_expenses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `employees`
--

DROP TABLE IF EXISTS `employees`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `employees` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `employee_code` varchar(30) DEFAULT NULL,
  `full_name` varchar(140) NOT NULL,
  `phone` varchar(40) DEFAULT NULL,
  `email` varchar(150) DEFAULT NULL,
  `position` varchar(80) DEFAULT NULL,
  `department` varchar(80) DEFAULT NULL,
  `hire_date` date DEFAULT NULL,
  `base_salary` decimal(15,2) NOT NULL DEFAULT '0.00',
  `pay_type` varchar(20) NOT NULL DEFAULT 'MONTHLY',
  `status` varchar(20) NOT NULL DEFAULT 'ACTIVE',
  `linked_user_id` bigint DEFAULT NULL,
  `notes` text,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `employee_code` (`employee_code`),
  KEY `fk_employee_user` (`linked_user_id`),
  KEY `idx_employee_status` (`status`),
  CONSTRAINT `fk_employee_user` FOREIGN KEY (`linked_user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `employees`
--

LOCK TABLES `employees` WRITE;
/*!40000 ALTER TABLE `employees` DISABLE KEYS */;
/*!40000 ALTER TABLE `employees` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eod_aging_summaries`
--

DROP TABLE IF EXISTS `eod_aging_summaries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eod_aging_summaries` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `eod_snapshot_id` bigint NOT NULL,
  `aging_bucket` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `total_balance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `invoice_count` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `eod_snapshot_id` (`eod_snapshot_id`),
  CONSTRAINT `eod_aging_summaries_ibfk_1` FOREIGN KEY (`eod_snapshot_id`) REFERENCES `eod_snapshots` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eod_aging_summaries`
--

LOCK TABLES `eod_aging_summaries` WRITE;
/*!40000 ALTER TABLE `eod_aging_summaries` DISABLE KEYS */;
/*!40000 ALTER TABLE `eod_aging_summaries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eod_collection_summaries`
--

DROP TABLE IF EXISTS `eod_collection_summaries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eod_collection_summaries` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `eod_snapshot_id` bigint NOT NULL,
  `payment_method` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `total_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `transaction_count` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `eod_snapshot_id` (`eod_snapshot_id`),
  CONSTRAINT `eod_collection_summaries_ibfk_1` FOREIGN KEY (`eod_snapshot_id`) REFERENCES `eod_snapshots` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eod_collection_summaries`
--

LOCK TABLES `eod_collection_summaries` WRITE;
/*!40000 ALTER TABLE `eod_collection_summaries` DISABLE KEYS */;
/*!40000 ALTER TABLE `eod_collection_summaries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eod_customer_credits`
--

DROP TABLE IF EXISTS `eod_customer_credits`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eod_customer_credits` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `eod_snapshot_id` bigint NOT NULL,
  `customer_id` bigint NOT NULL,
  `customer_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `credit_limit` decimal(18,2) NOT NULL DEFAULT '0.00',
  `current_balance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `status` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `eod_snapshot_id` (`eod_snapshot_id`),
  KEY `customer_id` (`customer_id`),
  CONSTRAINT `eod_customer_credits_ibfk_1` FOREIGN KEY (`eod_snapshot_id`) REFERENCES `eod_snapshots` (`id`) ON DELETE CASCADE,
  CONSTRAINT `eod_customer_credits_ibfk_2` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eod_customer_credits`
--

LOCK TABLES `eod_customer_credits` WRITE;
/*!40000 ALTER TABLE `eod_customer_credits` DISABLE KEYS */;
/*!40000 ALTER TABLE `eod_customer_credits` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eod_invoice_snapshots`
--

DROP TABLE IF EXISTS `eod_invoice_snapshots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eod_invoice_snapshots` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `eod_snapshot_id` bigint NOT NULL,
  `sale_id` bigint NOT NULL,
  `invoice_no` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `invoice_date` date NOT NULL,
  `customer_id` bigint DEFAULT NULL,
  `customer_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `total_sale` decimal(18,2) NOT NULL DEFAULT '0.00',
  `paid_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `balance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `days_outstanding` int NOT NULL DEFAULT '0',
  `aging_bucket` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_status` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `customer_id` (`customer_id`),
  KEY `idx_eod_invoice_snapshot` (`eod_snapshot_id`),
  KEY `idx_eod_invoice_sale` (`sale_id`),
  CONSTRAINT `eod_invoice_snapshots_ibfk_1` FOREIGN KEY (`eod_snapshot_id`) REFERENCES `eod_snapshots` (`id`) ON DELETE CASCADE,
  CONSTRAINT `eod_invoice_snapshots_ibfk_2` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`),
  CONSTRAINT `eod_invoice_snapshots_ibfk_3` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eod_invoice_snapshots`
--

LOCK TABLES `eod_invoice_snapshots` WRITE;
/*!40000 ALTER TABLE `eod_invoice_snapshots` DISABLE KEYS */;
/*!40000 ALTER TABLE `eod_invoice_snapshots` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `eod_snapshots`
--

DROP TABLE IF EXISTS `eod_snapshots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `eod_snapshots` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `eod_date` date NOT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PROCESSING',
  `net_sales_today` decimal(18,2) NOT NULL DEFAULT '0.00',
  `cash_collected_today` decimal(18,2) NOT NULL DEFAULT '0.00',
  `new_credit_today` decimal(18,2) NOT NULL DEFAULT '0.00',
  `total_ar_balance` decimal(18,2) NOT NULL DEFAULT '0.00',
  `overdue_gt_30_days` decimal(18,2) NOT NULL DEFAULT '0.00',
  `total_sales_count` int NOT NULL DEFAULT '0',
  `total_payments_count` int NOT NULL DEFAULT '0',
  `processed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `processed_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_eod_date` (`eod_date`),
  KEY `idx_eod_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `eod_snapshots`
--

LOCK TABLES `eod_snapshots` WRITE;
/*!40000 ALTER TABLE `eod_snapshots` DISABLE KEYS */;
/*!40000 ALTER TABLE `eod_snapshots` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `expense_categories`
--

DROP TABLE IF EXISTS `expense_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `expense_categories` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name_en` varchar(120) NOT NULL,
  `name_km` varchar(120) NOT NULL,
  `color` varchar(20) DEFAULT '#6366f1',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `expense_categories`
--

LOCK TABLES `expense_categories` WRITE;
/*!40000 ALTER TABLE `expense_categories` DISABLE KEYS */;
INSERT INTO `expense_categories` VALUES (1,'Rent & Utilities','ជួល និងប្រាក់ប្រើប្រាស់','#6366f1',1,'2026-10-03 04:08:57.000000',NULL),(2,'Salaries & Wages','ប្រាក់ខែ និងប្រាក់ឈ្នួល','#10b981',1,'2026-10-03 04:08:57.000000',NULL),(3,'Supplies & Materials','ការផ្គត់ផ្គង់ និងសម្ភារៈ','#f59e0b',1,'2026-10-03 04:08:57.000000',NULL),(4,'Marketing & Advertising','ទីផ្សារ និងការផ្សាយពាណិជ្ជកម្ម','#3b82f6',1,'2026-10-03 04:08:57.000000',NULL),(5,'Transport & Delivery','ដឹកជញ្ជូន និងចែកចាយ','#f97316',1,'2026-10-03 04:08:57.000000',NULL),(6,'Repairs & Maintenance','ជួសជុល និងថែទាំ','#8b5cf6',1,'2026-10-03 04:08:57.000000',NULL),(7,'Food & Entertainment','អាហារ និងកំសាន្ត','#ec4899',1,'2026-10-03 04:08:57.000000',NULL),(8,'Bank & Finance Charges','ការគិតប្រាក់ធនាគារ','#06b6d4',1,'2026-10-03 04:08:57.000000',NULL),(9,'Other','ផ្សេងៗ','#94a3b8',1,'2026-10-03 04:08:57.000000',NULL),(10,'Office Supplies','សម្ភារៈការិយាល័យ','#3b82f6',1,'2026-10-03 04:08:57.000000',NULL),(11,'Equipment & Fixtures','គ្រឿងបរិក្ខារ និងឧបករណ៍','#8b5cf6',1,'2026-10-03 04:08:57.000000',NULL),(12,'Inventory Purchase','ការទិញស្តុក','#f59e0b',1,'2026-10-03 04:08:57.000000',NULL),(13,'Packaging Materials','វត្ថុធាតុដើមវេចខ្ចប់','#f97316',1,'2026-10-03 04:08:57.000000',NULL),(14,'Taxes & Licenses','ពន្ធ និងអាជ្ញាបណ្ណ','#ef4444',1,'2026-10-03 04:08:57.000000',NULL),(15,'Cleaning & Hygiene','សំអាត និងអនាម័យ','#14b8a6',1,'2026-10-03 04:08:57.000000',NULL),(16,'Staff Meals & Benefits','អាហារ និងសុខុមាលភាពបុគ្គលិក','#a3e635',1,'2026-10-03 04:08:57.000000',NULL),(17,'Training & Development','បណ្តុះបណ្តាល និងអភិវឌ្ឍន៍','#fb923c',1,'2026-10-03 04:08:57.000000',NULL),(18,'Events & Promotions','ព្រឹត្តិការណ៍ និងការផ្សព្វផ្សាយ','#84cc16',1,'2026-10-03 04:08:57.000000',NULL);
/*!40000 ALTER TABLE `expense_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `expenses`
--

DROP TABLE IF EXISTS `expenses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `expenses` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `expense_number` varchar(30) DEFAULT NULL,
  `expense_date` date NOT NULL,
  `category_id` bigint NOT NULL,
  `description` varchar(255) NOT NULL,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `payment_method` varchar(30) NOT NULL DEFAULT 'CASH',
  `reference` varchar(100) DEFAULT NULL,
  `note` text,
  `status` varchar(20) NOT NULL DEFAULT 'APPROVED',
  `created_by_id` bigint DEFAULT NULL,
  `approved_by_id` bigint DEFAULT NULL,
  `approved_at` datetime(6) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `expense_number` (`expense_number`),
  KEY `fk_expense_created_by` (`created_by_id`),
  KEY `fk_expense_approved_by` (`approved_by_id`),
  KEY `idx_expense_date` (`expense_date`),
  KEY `idx_expense_category` (`category_id`),
  KEY `idx_expense_status` (`status`),
  CONSTRAINT `fk_expense_approved_by` FOREIGN KEY (`approved_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_expense_category` FOREIGN KEY (`category_id`) REFERENCES `expense_categories` (`id`),
  CONSTRAINT `fk_expense_created_by` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `expenses`
--

LOCK TABLES `expenses` WRITE;
/*!40000 ALTER TABLE `expenses` DISABLE KEYS */;
/*!40000 ALTER TABLE `expenses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `flyway_schema_history`
--

DROP TABLE IF EXISTS `flyway_schema_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `flyway_schema_history` (
  `installed_rank` int NOT NULL,
  `version` varchar(50) DEFAULT NULL,
  `description` varchar(200) NOT NULL,
  `type` varchar(20) NOT NULL,
  `script` varchar(1000) NOT NULL,
  `checksum` int DEFAULT NULL,
  `installed_by` varchar(100) NOT NULL,
  `installed_on` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `execution_time` int NOT NULL,
  `success` tinyint(1) NOT NULL,
  PRIMARY KEY (`installed_rank`),
  KEY `flyway_schema_history_s_idx` (`success`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `flyway_schema_history`
--

LOCK TABLES `flyway_schema_history` WRITE;
/*!40000 ALTER TABLE `flyway_schema_history` DISABLE KEYS */;
INSERT INTO `flyway_schema_history` VALUES (1,'1','init','SQL','V1__init.sql',-1097710935,'root','2026-10-03 04:08:46',515,1),(2,'2','seed','SQL','V2__seed.sql',1381480346,'root','2026-10-03 04:08:46',28,1),(3,'13','cart system','SQL','V13__cart_system.sql',-1619830785,'root','2026-10-03 04:08:47',66,1),(4,'14','payment system','SQL','V14__payment_system.sql',1485444342,'root','2026-10-03 04:08:47',125,1),(5,'15','add payment failure reason','SQL','V15__add_payment_failure_reason.sql',-1112674313,'root','2026-10-03 04:08:47',49,1),(6,'16','upgrade legacy payments','SQL','V16__upgrade_legacy_payments.sql',1931756886,'root','2026-10-03 04:08:47',51,1),(7,'17','update customers bilingual','SQL','V17__update_customers_bilingual.sql',279103092,'root','2026-10-03 04:08:47',107,1),(8,'18','add category parent','SQL','V18__add_category_parent.sql',498976288,'root','2026-10-03 04:08:47',63,1),(9,'19','create devices table','SQL','V19__create_devices_table.sql',686930198,'root','2026-10-03 04:08:47',31,1),(10,'20','create missing tables','SQL','V20__create_missing_tables.sql',-704061732,'root','2026-10-03 04:08:47',44,1),(11,'21','add store timestamps','SQL','V21__add_store_timestamps.sql',1801349984,'root','2026-10-03 04:08:47',12,1),(12,'22','add sales timestamps','SQL','V22__add_sales_timestamps.sql',-1090777847,'root','2026-10-03 04:08:47',80,1),(13,'23','sales allow null sale number','SQL','V23__sales_allow_null_sale_number.sql',1709112756,'root','2026-10-03 04:08:47',71,1),(14,'24','create sale lines table','SQL','V24__create_sale_lines_table.sql',1300662600,'root','2026-10-03 04:08:47',34,1),(15,'25','create sale discounts table','SQL','V25__create_sale_discounts_table.sql',-255547467,'root','2026-10-03 04:08:48',30,1),(16,'26','business settings columns','SQL','V26__business_settings_columns.sql',-388256871,'root','2026-10-03 04:08:48',87,1),(17,'27','shift approval columns','SQL','V27__shift_approval_columns.sql',-168728989,'root','2026-10-03 04:08:48',140,1),(18,'28','stock items and movements','SQL','V28__stock_items_and_movements.sql',-1676432584,'root','2026-10-03 04:08:48',462,1),(19,'29','fix customer type default','SQL','V29__fix_customer_type_default.sql',334785345,'root','2026-10-03 04:08:48',57,1),(20,'31','drop legacy stock movements type','SQL','V31__drop_legacy_stock_movements_type.sql',-876559093,'root','2026-10-03 04:08:48',51,1),(21,'32','add category manage permission','SQL','V32__add_category_manage_permission.sql',1218132343,'root','2026-10-03 04:08:48',7,1),(22,'33','modifiers and product groups','SQL','V33__modifiers_and_product_groups.sql',-1716842826,'root','2026-10-03 04:08:49',78,1),(23,'34','allow payments without cart','SQL','V34__allow_payments_without_cart.sql',-2010499968,'root','2026-10-03 04:08:49',19,1),(24,'35','add printer settings','SQL','V35__add_printer_settings.sql',315144665,'root','2026-10-03 04:08:49',39,1),(25,'36','sale line notes modifiers','SQL','V36__sale_line_notes_modifiers.sql',-626641367,'root','2026-10-03 04:08:49',47,1),(26,'37','seed sample products note','SQL','V37__seed_sample_products_note.sql',-133936298,'root','2026-10-03 04:08:49',3,1),(27,'38','add product inventory tracking','SQL','V38__add_product_inventory_tracking.sql',-1135537649,'root','2026-10-03 04:08:49',35,1),(28,'39','update existing products inventory tracking','SQL','V39__update_existing_products_inventory_tracking.sql',-969787106,'root','2026-10-03 04:08:49',8,1),(29,'40','eod owner reports','SQL','V40__eod_owner_reports.sql',-902903922,'root','2026-10-03 04:08:49',150,1),(30,'41','create tables table','SQL','V41__create_tables_table.sql',-1910059975,'root','2026-10-03 04:08:49',57,1),(31,'42','add table id to sales','SQL','V42__add_table_id_to_sales.sql',1708485048,'root','2026-10-03 04:08:49',336,1),(32,'43','create cash events table','SQL','V43__create_cash_events_table.sql',-1096152949,'root','2026-10-03 04:08:50',40,1),(33,'44','align shifts columns for current entity','SQL','V44__align_shifts_columns_for_current_entity.sql',11418169,'root','2026-10-03 04:08:50',442,1),(34,'45','align sales columns for current entity','SQL','V45__align_sales_columns_for_current_entity.sql',1259311649,'root','2026-10-03 04:08:50',453,1),(35,'46','add sales version column','SQL','V46__add_sales_version_column.sql',-1189530034,'root','2026-10-03 04:08:51',93,1),(36,'47','credit ledger and allocations','SQL','V47__credit_ledger_and_allocations.sql',1230733175,'root','2026-10-03 04:08:51',510,1),(37,'48','payments reference uniqueness','SQL','V48__payments_reference_uniqueness.sql',-214765085,'root','2026-10-03 04:08:51',37,1),(38,'49','held tickets split merge support','SQL','V49__held_tickets_split_merge_support.sql',372360869,'root','2026-10-03 04:08:52',976,1),(39,'50','advanced product inventory','SQL','V50__advanced_product_inventory.sql',-417802986,'root','2026-10-03 04:08:53',654,1),(40,'51','product commerce and purchasing documents','SQL','V51__product_commerce_and_purchasing_documents.sql',176645961,'root','2026-10-03 04:08:54',965,1),(41,'52','settings domain redesign','SQL','V52__settings_domain_redesign.sql',-461664048,'root','2026-10-03 04:08:54',68,1),(42,'53','normalize modifier permission','SQL','V53__normalize_modifier_permission.sql',875611782,'root','2026-10-03 04:08:54',4,1),(43,'54','restore legacy purchase tables','SQL','V54__restore_legacy_purchase_tables.sql',-1708978466,'root','2026-10-03 04:08:54',62,1),(44,'55','restore legacy stock transfer tables','SQL','V55__restore_legacy_stock_transfer_tables.sql',-1923343573,'root','2026-10-03 04:08:54',71,1),(45,'56','pos workflow hardening','SQL','V56__pos_workflow_hardening.sql',123277838,'root','2026-10-03 04:08:54',286,1),(46,'57','pos layout and open ticket settings','SQL','V57__pos_layout_and_open_ticket_settings.sql',-828191368,'root','2026-10-03 04:08:55',33,1),(47,'58','operations expansion','SQL','V58__operations_expansion.sql',-953970467,'root','2026-10-03 04:08:55',212,1),(48,'59','purchase order document fields','SQL','V59__purchase_order_document_fields.sql',1480978562,'root','2026-10-03 04:08:55',146,1),(49,'60','purchasing phase1 erp','SQL','V60__purchasing_phase1_erp.sql',1241626100,'root','2026-10-03 04:08:55',93,1),(50,'61','purchase attachments','SQL','V61__purchase_attachments.sql',-1947127854,'root','2026-10-03 04:08:55',43,1),(51,'62','customer crm expansion','SQL','V62__customer_crm_expansion.sql',1256498238,'root','2026-10-03 04:08:55',125,1),(52,'63','sales order document fields','SQL','V63__sales_order_document_fields.sql',1165156905,'root','2026-10-03 04:08:55',123,1),(53,'64','sales order charge fields','SQL','V64__sales_order_charge_fields.sql',1329224761,'root','2026-10-03 04:08:55',95,1),(54,'65','inventory reference numbers','SQL','V65__inventory_reference_numbers.sql',710099009,'root','2026-10-03 04:08:56',305,1),(55,'66','production enhancements','SQL','V66__production_enhancements.sql',-754153664,'root','2026-10-03 04:08:56',50,1),(56,'67','price list moq','SQL','V67__price_list_moq.sql',157561164,'root','2026-10-03 04:08:56',53,1),(57,'68','customer credit hold','SQL','V68__customer_credit_hold.sql',-333980600,'root','2026-10-03 04:08:56',42,1),(58,'69','production order workflow','SQL','V69__production_order_workflow.sql',2139773660,'root','2026-10-03 04:08:56',59,1),(59,'70','upgrade unit master','SQL','V70__upgrade_unit_master.sql',1922136660,'root','2026-10-03 04:08:56',288,1),(60,'71','add khqr and extend logo url','SQL','V71__add_khqr_and_extend_logo_url.sql',-1686566760,'root','2026-10-03 04:08:56',69,1),(61,'72','add khqr image url column','SQL','V72__add_khqr_image_url_column.sql',1853034088,'root','2026-10-03 04:08:57',6,1),(62,'73','add sale delivery and order mode','SQL','V73__add_sale_delivery_and_order_mode.sql',444805501,'root','2026-10-03 04:08:57',651,1),(63,'74','create expense module','SQL','V74__create_expense_module.sql',-2027384493,'root','2026-10-03 04:08:57',109,1),(64,'75','add expense and admin permissions','SQL','V75__add_expense_and_admin_permissions.sql',-1397586388,'root','2026-10-03 04:08:57',12,1),(65,'76','seed expense categories','SQL','V76__seed_expense_categories.sql',-381862656,'root','2026-10-03 04:08:57',13,1),(66,'77','seed sample expenses','SQL','V77__seed_sample_expenses.sql',-2080268050,'root','2026-10-03 04:08:57',6,1),(67,'78','seed demo business data','SQL','V78__seed_demo_business_data.sql',-408506740,'root','2026-10-03 04:08:57',23,1),(68,'79','customer adjustments','SQL','V79__customer_adjustments.sql',445437815,'root','2026-10-03 04:08:58',64,1),(69,'80','remove demo sample seed data','SQL','V80__remove_demo_sample_seed_data.sql',-1641818329,'root','2026-10-03 04:08:58',33,1),(70,'81','stock applied and purchase store','SQL','V81__stock_applied_and_purchase_store.sql',-1650173479,'root','2026-10-03 04:08:58',204,1),(71,'82','inventory indexes and movement type length','SQL','V82__inventory_indexes_and_movement_type_length.sql',-212903453,'root','2026-10-03 04:08:58',77,1),(72,'83','sale line refunded quantity','SQL','V83__sale_line_refunded_quantity.sql',-64402456,'root','2026-10-03 04:08:58',47,1),(73,'84','sale line delivery and stock tracking','SQL','V84__sale_line_delivery_and_stock_tracking.sql',-512760846,'root','2026-10-03 04:08:58',92,1),(74,'85','supplier invoice store and stock applied','SQL','V85__supplier_invoice_store_and_stock_applied.sql',-1982732600,'root','2026-10-03 04:08:58',186,1),(75,'86','remove legacy and e2e seed customers','SQL','V86__remove_legacy_and_e2e_seed_customers.sql',1678486102,'root','2026-10-03 04:08:58',18,1),(76,'87','normalize legacy document numbers','SQL','V87__normalize_legacy_document_numbers.sql',818353835,'root','2026-10-03 04:08:58',12,1),(77,'88','create other income module','SQL','V88__create_other_income_module.sql',1038218888,'root','2026-10-03 04:08:59',115,1),(78,'89','approve active accounting records','SQL','V89__approve_active_accounting_records.sql',709970219,'root','2026-10-03 04:08:59',34,1),(79,'90','remove remaining sample expenses','SQL','V90__remove_remaining_sample_expenses.sql',-1190916722,'root','2026-10-03 04:08:59',4,1),(80,'91','mark zero total supplier bills paid','SQL','V91__mark_zero_total_supplier_bills_paid.sql',601498146,'root','2026-10-03 04:08:59',6,1),(81,'92','create employee management module','SQL','V92__create_employee_management_module.sql',-1147483132,'root','2026-10-03 04:08:59',304,1),(82,'93','add employee advance installments','SQL','V93__add_employee_advance_installments.sql',-434122736,'root','2026-10-03 04:08:59',48,1),(83,'94','clear unscheduled advance installments','SQL','V94__clear_unscheduled_advance_installments.sql',1550685599,'root','2026-10-03 04:08:59',4,1),(84,'95','add system admin user','SQL','V95__add_system_admin_user.sql',-1795248264,'root','2026-10-03 04:08:59',8,1),(85,'96','business shift requirement setting','SQL','V96__business_shift_requirement_setting.sql',1692030892,'root','2026-10-03 04:08:59',19,1),(86,'97','purchase list performance indexes','SQL','V97__purchase_list_performance_indexes.sql',-1312985398,'root','2026-10-03 04:08:59',187,1),(87,'98','finance summary performance indexes','SQL','V98__finance_summary_performance_indexes.sql',532923241,'root','2026-10-03 04:09:00',209,1),(88,'99','report query performance indexes','SQL','V99__report_query_performance_indexes.sql',-1985324165,'root','2026-10-03 04:09:00',119,1),(89,'100','audit inventory eod report indexes','SQL','V100__audit_inventory_eod_report_indexes.sql',2131921660,'root','2026-10-03 04:09:00',179,1),(90,'101','supplier product history indexes','SQL','V101__supplier_product_history_indexes.sql',-75115550,'root','2026-10-03 04:09:00',140,1),(91,'102','create system settings table','SQL','V102__create_system_settings_table.sql',-1297361284,'root','2026-10-03 04:09:00',28,1),(92,'103','add year prefix to document numbers','SQL','V103__add_year_prefix_to_document_numbers.sql',1373144690,'root','2026-10-03 04:09:00',13,1),(93,'104','create recurring invoice templates','SQL','V104__create_recurring_invoice_templates.sql',-988934046,'root','2026-10-03 04:09:00',28,1),(94,'105','add estimate fields to sales','SQL','V105__add_estimate_fields_to_sales.sql',-1483020878,'root','2026-10-03 04:09:00',111,1),(95,'106','add show demo account setting','SQL','V106__add_show_demo_account_setting.sql',-644013518,'root','2026-10-03 04:09:00',19,1),(96,'107','seed extended payment methods','SQL','V107__seed_extended_payment_methods.sql',-159754162,'root','2026-10-03 04:09:00',10,1),(97,'108','add auto print receipt setting','SQL','V108__add_auto_print_receipt_setting.sql',-1780880488,'root','2026-10-03 04:09:00',20,1),(98,'109','add remaining business settings columns','SQL','V109__add_remaining_business_settings_columns.sql',-1440436185,'root','2026-10-03 04:09:01',260,1),(99,'110','add transfer manage permission','SQL','V110__add_transfer_manage_permission.sql',594609664,'root','2026-10-03 04:09:01',6,1),(100,'111','add completed at to stock transfers','SQL','V111__add_completed_at_to_stock_transfers.sql',-1265944678,'root','2026-10-03 04:09:01',55,1),(101,'112','add exchange rate to sales','SQL','V112__add_exchange_rate_to_sales.sql',1676225502,'root','2026-10-03 04:09:01',153,1),(102,'113','add website to business settings','SQL','V113__add_website_to_business_settings.sql',1536373685,'root','2026-10-03 04:09:01',22,1),(103,'114','restore stocked product purchasable flags','SQL','V114__restore_stocked_product_purchasable_flags.sql',2087434209,'root','2026-10-03 04:09:01',9,1),(104,'115','add credit expiry to sales','SQL','V115__add_credit_expiry_to_sales.sql',1751980609,'root','2026-10-03 04:09:01',115,1),(105,'116','add tax rate to products','SQL','V116__add_tax_rate_to_products.sql',1754742274,'root','2026-10-03 04:09:01',220,1),(106,'117','add tax rate to sale lines','SQL','V117__add_tax_rate_to_sale_lines.sql',701210034,'root','2026-10-03 04:09:02',91,1),(107,'118','qr self ordering','SQL','V118__qr_self_ordering.sql',2046682551,'root','2026-10-03 04:09:02',312,1),(108,'119','add round id to sale lines','SQL','V119__add_round_id_to_sale_lines.sql',1558647664,'root','2026-10-03 04:09:02',48,1),(109,'120','create reservations table','SQL','V120__create_reservations_table.sql',383544700,'root','2026-10-03 04:09:02',78,1),(110,'121','add reservation grace period to business settings','SQL','V121__add_reservation_grace_period_to_business_settings.sql',64121319,'root','2026-10-03 04:09:02',19,1),(111,'122','add note to cart items','SQL','V122__add_note_to_cart_items.sql',-1357962731,'root','2026-10-03 04:09:02',50,1),(112,'123','create dining sessions table','SQL','V123__create_dining_sessions_table.sql',707990981,'root','2026-10-03 04:09:03',368,1),(113,'124','add order acceptance to sales','SQL','V124__add_order_acceptance_to_sales.sql',1554208309,'root','2026-10-03 04:09:04',1027,1),(114,'125','rename qr self order source to customer','SQL','V125__rename_qr_self_order_source_to_customer.sql',988192179,'root','2026-10-03 04:09:04',12,1),(115,'126','create kitchen tickets','SQL','V126__create_kitchen_tickets.sql',1584724463,'root','2026-10-03 04:09:04',88,1),(116,'127','add status to kitchen tickets','SQL','V127__add_status_to_kitchen_tickets.sql',-1131522441,'root','2026-10-03 04:09:04',216,1),(117,'128','add customer received to kitchen tickets','SQL','V128__add_customer_received_to_kitchen_tickets.sql',795908408,'root','2026-10-03 04:09:04',51,1),(118,'129','add bill number to sales','SQL','V129__add_bill_number_to_sales.sql',6598842,'root','2026-10-03 04:09:04',193,1),(119,'130','add combined bill number to sales','SQL','V130__add_combined_bill_number_to_sales.sql',-1820587883,'root','2026-10-03 04:09:05',201,1),(120,'131','add invoice discount to sales','SQL','V131__add_invoice_discount_to_sales.sql',415531535,'root','2026-10-03 04:09:05',146,1),(121,'132','create order audit log','SQL','V132__create_order_audit_log.sql',-289935278,'root','2026-10-03 04:09:05',85,1),(122,'133','backfill held ticket invoice discount','SQL','V133__backfill_held_ticket_invoice_discount.sql',-2102790884,'root','2026-10-03 04:09:05',15,1),(123,'134','create customer loyalty','SQL','V134__create_customer_loyalty.sql',-1819816999,'root','2026-10-03 04:09:06',766,1),(124,'135','loyalty settings and permission','SQL','V135__loyalty_settings_and_permission.sql',-332710441,'root','2026-10-03 04:09:06',99,1),(125,'136','add min order amount to rewards','SQL','V136__add_min_order_amount_to_rewards.sql',275428122,'root','2026-10-03 04:09:06',50,1),(126,'137','add min order required flag to rewards','SQL','V137__add_min_order_required_flag_to_rewards.sql',1108159721,'root','2026-10-03 04:09:06',50,1),(127,'138','add loyalty combined redeem setting','SQL','V138__add_loyalty_combined_redeem_setting.sql',-1440725443,'root','2026-10-03 04:09:06',34,1),(128,'139','add held ticket release permission','SQL','V139__add_held_ticket_release_permission.sql',45941463,'root','2026-10-03 04:09:06',5,1),(129,'140','held ticket stale release','SQL','V140__held_ticket_stale_release.sql',-114562263,'root','2026-10-03 04:09:06',165,1),(130,'141','create discounts table','SQL','V141__create_discounts_table.sql',-1949356436,'root','2026-10-03 04:09:06',28,1),(131,'142','tax master switch and frozen line tax','SQL','V142__tax_master_switch_and_frozen_line_tax.sql',-1530955640,'root','2026-10-03 04:09:07',322,1),(132,'143','tax mode item or global','SQL','V143__tax_mode_item_or_global.sql',1571661409,'root','2026-10-03 04:09:07',184,1),(133,'144','kitchen send toggle','SQL','V144__kitchen_send_toggle.sql',81660740,'root','2026-10-03 04:09:07',21,1);
/*!40000 ALTER TABLE `flyway_schema_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `goods_receipt_lines`
--

DROP TABLE IF EXISTS `goods_receipt_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `goods_receipt_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `goods_receipt_id` bigint NOT NULL,
  `purchase_order_line_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `received_quantity` decimal(18,2) NOT NULL,
  `unit_cost` decimal(18,2) NOT NULL,
  `line_total` decimal(18,2) NOT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_goods_receipt_lines_receipt` (`goods_receipt_id`),
  KEY `fk_goods_receipt_lines_po_line` (`purchase_order_line_id`),
  KEY `idx_goods_receipt_lines_product_receipt` (`product_id`,`goods_receipt_id`),
  CONSTRAINT `fk_goods_receipt_lines_po_line` FOREIGN KEY (`purchase_order_line_id`) REFERENCES `purchase_order_lines` (`id`),
  CONSTRAINT `fk_goods_receipt_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_goods_receipt_lines_receipt` FOREIGN KEY (`goods_receipt_id`) REFERENCES `goods_receipts` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `goods_receipt_lines`
--

LOCK TABLES `goods_receipt_lines` WRITE;
/*!40000 ALTER TABLE `goods_receipt_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `goods_receipt_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `goods_receipts`
--

DROP TABLE IF EXISTS `goods_receipts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `goods_receipts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `reference_number` varchar(30) DEFAULT NULL,
  `purchase_order_id` bigint NOT NULL,
  `supplier_id` bigint NOT NULL,
  `store_id` bigint NOT NULL,
  `status` varchar(40) NOT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `total_amount` decimal(18,2) NOT NULL,
  `received_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `reference_number` (`reference_number`),
  KEY `fk_goods_receipts_po` (`purchase_order_id`),
  KEY `fk_goods_receipts_supplier` (`supplier_id`),
  KEY `fk_goods_receipts_store` (`store_id`),
  KEY `idx_goods_receipts_received_created` (`received_at`,`created_at`,`id`),
  CONSTRAINT `fk_goods_receipts_po` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders` (`id`),
  CONSTRAINT `fk_goods_receipts_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`),
  CONSTRAINT `fk_goods_receipts_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `goods_receipts`
--

LOCK TABLES `goods_receipts` WRITE;
/*!40000 ALTER TABLE `goods_receipts` DISABLE KEYS */;
/*!40000 ALTER TABLE `goods_receipts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_snapshots`
--

DROP TABLE IF EXISTS `inventory_snapshots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_snapshots` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `snapshot_date` date NOT NULL,
  `product_id` bigint NOT NULL,
  `store_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `counted_quantity` decimal(18,2) DEFAULT NULL,
  `variance_quantity` decimal(18,2) DEFAULT NULL,
  `count_status` varchar(20) NOT NULL DEFAULT 'SNAPSHOT',
  `posted_at` timestamp NULL DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_inventory_snapshot_store` (`store_id`),
  KEY `idx_inventory_snapshots_date_store` (`snapshot_date`,`store_id`),
  KEY `idx_inventory_snapshots_date_created` (`snapshot_date`,`created_at`,`id`),
  KEY `idx_inventory_snapshots_product_posted` (`product_id`,`posted_at`,`id`),
  CONSTRAINT `fk_inventory_snapshot_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_inventory_snapshot_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory_snapshots`
--

LOCK TABLES `inventory_snapshots` WRITE;
/*!40000 ALTER TABLE `inventory_snapshots` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventory_snapshots` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_settings`
--

DROP TABLE IF EXISTS `invoice_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_settings` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `prefix` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'INV',
  `next_number` bigint NOT NULL DEFAULT '1',
  `footer` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `show_tax` tinyint(1) NOT NULL DEFAULT '1',
  `show_khqr` tinyint(1) NOT NULL DEFAULT '1',
  `printer_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `printer_type` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `printer_address` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `default_invoice_format` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `default_receipt_format` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_settings`
--

LOCK TABLES `invoice_settings` WRITE;
/*!40000 ALTER TABLE `invoice_settings` DISABLE KEYS */;
INSERT INTO `invoice_settings` VALUES (1,'INV',1,'Thank you for your purchase',1,1,NULL,NULL,NULL,'STANDARD','THERMAL');
/*!40000 ALTER TABLE `invoice_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kitchen_ticket_lines`
--

DROP TABLE IF EXISTS `kitchen_ticket_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kitchen_ticket_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `kitchen_ticket_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `modifier_summary` varchar(512) DEFAULT NULL,
  `modifier_data` longtext,
  `note` varchar(500) DEFAULT NULL,
  `round_id` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_kitchen_ticket_lines_product` (`product_id`),
  KEY `idx_kitchen_ticket_lines_ticket` (`kitchen_ticket_id`),
  CONSTRAINT `fk_kitchen_ticket_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_kitchen_ticket_lines_ticket` FOREIGN KEY (`kitchen_ticket_id`) REFERENCES `kitchen_tickets` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kitchen_ticket_lines`
--

LOCK TABLES `kitchen_ticket_lines` WRITE;
/*!40000 ALTER TABLE `kitchen_ticket_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `kitchen_ticket_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `kitchen_tickets`
--

DROP TABLE IF EXISTS `kitchen_tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `kitchen_tickets` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `sale_id` bigint NOT NULL,
  `created_by` bigint DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'WAITING',
  `cooking_started_at` timestamp NULL DEFAULT NULL,
  `finished_at` timestamp NULL DEFAULT NULL,
  `cancelled_at` timestamp NULL DEFAULT NULL,
  `customer_received_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_kitchen_tickets_sale` (`sale_id`),
  KEY `fk_kitchen_tickets_created_by` (`created_by`),
  KEY `idx_kitchen_tickets_status` (`status`),
  CONSTRAINT `fk_kitchen_tickets_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_kitchen_tickets_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `kitchen_tickets`
--

LOCK TABLES `kitchen_tickets` WRITE;
/*!40000 ALTER TABLE `kitchen_tickets` DISABLE KEYS */;
/*!40000 ALTER TABLE `kitchen_tickets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `login_audit_logs`
--

DROP TABLE IF EXISTS `login_audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_audit_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint DEFAULT NULL,
  `email` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `success` tinyint(1) NOT NULL,
  `ip_address` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_id` (`user_id`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_login_audit_logs_created_id` (`created_at`,`id`),
  CONSTRAINT `login_audit_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `login_audit_logs`
--

LOCK TABLES `login_audit_logs` WRITE;
/*!40000 ALTER TABLE `login_audit_logs` DISABLE KEYS */;
INSERT INTO `login_audit_logs` VALUES (1,1,'owner@kaknnea.local',1,'127.0.0.1','Dart/3.11 (dart:io)','2026-10-03 04:21:18');
/*!40000 ALTER TABLE `login_audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `modifier_groups`
--

DROP TABLE IF EXISTS `modifier_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `modifier_groups` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name_en` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_km` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `required` tinyint(1) NOT NULL DEFAULT '0',
  `multi_select` tinyint(1) NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `display_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_modifier_groups_active` (`active`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `modifier_groups`
--

LOCK TABLES `modifier_groups` WRITE;
/*!40000 ALTER TABLE `modifier_groups` DISABLE KEYS */;
INSERT INTO `modifier_groups` VALUES (1,'Size','ទំហំ',1,0,1,1,'2026-10-03 04:08:57',NULL),(2,'Sugar Level','កម្រិតស្ករ',0,0,1,2,'2026-10-03 04:08:57',NULL),(3,'Ice Level','កម្រិតទឹកកក',0,0,1,3,'2026-10-03 04:08:57',NULL),(4,'Add-ons','បន្ថែម',0,1,1,4,'2026-10-03 04:08:57',NULL),(5,'Cooking Style','របៀបចំអិន',0,0,1,5,'2026-10-03 04:08:57',NULL);
/*!40000 ALTER TABLE `modifier_groups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `modifier_options`
--

DROP TABLE IF EXISTS `modifier_options`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `modifier_options` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `group_id` bigint NOT NULL,
  `name_en` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_km` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `price_delta` decimal(18,2) NOT NULL DEFAULT '0.00',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `display_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_modifier_options_group` (`group_id`),
  KEY `idx_modifier_options_active` (`active`),
  CONSTRAINT `fk_modifier_options_group` FOREIGN KEY (`group_id`) REFERENCES `modifier_groups` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `modifier_options`
--

LOCK TABLES `modifier_options` WRITE;
/*!40000 ALTER TABLE `modifier_options` DISABLE KEYS */;
INSERT INTO `modifier_options` VALUES (1,1,'Small (S)','តូច',-1000.00,1,1,'2026-10-03 04:08:57',NULL),(2,1,'Medium (M)','មធ្យម',0.00,1,2,'2026-10-03 04:08:57',NULL),(3,1,'Large (L)','ធំ',2000.00,1,3,'2026-10-03 04:08:57',NULL),(4,1,'X-Large (XL)','ធំខ្លាំង',4000.00,1,4,'2026-10-03 04:08:57',NULL),(5,2,'0% (No Sugar)','គ្មានស្ករ',0.00,1,1,'2026-10-03 04:08:57',NULL),(6,2,'25% (Light)','ស្ករតិច',0.00,1,2,'2026-10-03 04:08:57',NULL),(7,2,'50% (Half)','ស្ករពាក់',0.00,1,3,'2026-10-03 04:08:57',NULL),(8,2,'75% (Less Sweet)','ស្ករច្រើនតិច',0.00,1,4,'2026-10-03 04:08:57',NULL),(9,2,'100% (Full)','ស្ករពេញ',0.00,1,5,'2026-10-03 04:08:57',NULL),(10,3,'No Ice','គ្មានទឹកកក',0.00,1,1,'2026-10-03 04:08:57',NULL),(11,3,'Less Ice','ទឹកកកតិច',0.00,1,2,'2026-10-03 04:08:57',NULL),(12,3,'Normal Ice','ទឹកកកធម្មតា',0.00,1,3,'2026-10-03 04:08:57',NULL),(13,3,'Extra Ice','ទឹកកកច្រើន',0.00,1,4,'2026-10-03 04:08:57',NULL),(14,4,'Extra Espresso Shot','កាហ្វេបន្ថែម',3000.00,1,1,'2026-10-03 04:08:57',NULL),(15,4,'Tapioca Pearls','គ្រាប់',2000.00,1,2,'2026-10-03 04:08:57',NULL),(16,4,'Aloe Vera','អាឡូវ៉េរ៉ា',2000.00,1,3,'2026-10-03 04:08:57',NULL),(17,4,'Grass Jelly','ជ្រក់',2000.00,1,4,'2026-10-03 04:08:57',NULL),(18,4,'Coconut Jelly','ដូង',2000.00,1,5,'2026-10-03 04:08:57',NULL),(19,5,'Well Done','ឆ្អិនស្ងួត',0.00,1,1,'2026-10-03 04:08:57',NULL),(20,5,'Medium','ឆ្អិតក្លែក',0.00,1,2,'2026-10-03 04:08:57',NULL),(21,5,'Steamed','ចំហុយ',0.00,1,3,'2026-10-03 04:08:57',NULL),(22,5,'Grilled','អាំង',1000.00,1,4,'2026-10-03 04:08:57',NULL);
/*!40000 ALTER TABLE `modifier_options` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_audit_log`
--

DROP TABLE IF EXISTS `order_audit_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_audit_log` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `sale_id` bigint NOT NULL,
  `dining_session_id` bigint DEFAULT NULL,
  `ticket_number` varchar(50) DEFAULT NULL,
  `actor_user_id` bigint NOT NULL,
  `actor_full_name` varchar(255) NOT NULL,
  `actor_email` varchar(255) NOT NULL,
  `source` varchar(20) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_order_audit_log_sale` (`sale_id`),
  KEY `fk_order_audit_log_session` (`dining_session_id`),
  KEY `idx_order_audit_log_actor` (`actor_user_id`,`created_at`),
  KEY `idx_order_audit_log_created_at` (`created_at`),
  CONSTRAINT `fk_order_audit_log_actor` FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_order_audit_log_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`),
  CONSTRAINT `fk_order_audit_log_session` FOREIGN KEY (`dining_session_id`) REFERENCES `dining_sessions` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_audit_log`
--

LOCK TABLES `order_audit_log` WRITE;
/*!40000 ALTER TABLE `order_audit_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_audit_log` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `other_income_categories`
--

DROP TABLE IF EXISTS `other_income_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `other_income_categories` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name_en` varchar(120) NOT NULL,
  `name_km` varchar(120) NOT NULL,
  `color` varchar(20) DEFAULT '#16a34a',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `other_income_categories`
--

LOCK TABLES `other_income_categories` WRITE;
/*!40000 ALTER TABLE `other_income_categories` DISABLE KEYS */;
INSERT INTO `other_income_categories` VALUES (1,'Interest Income','ចំណូលការប្រាក់','#16a34a',1,'2026-10-03 04:08:58.000000',NULL),(2,'Rental Income','ចំណូលជួល','#0ea5e9',1,'2026-10-03 04:08:58.000000',NULL),(3,'Service Income','ចំណូលសេវាកម្ម','#22c55e',1,'2026-10-03 04:08:58.000000',NULL),(4,'Asset Sale','ចំណូលលក់ទ្រព្យសកម្ម','#f59e0b',1,'2026-10-03 04:08:58.000000',NULL),(5,'Other Income','ចំណូលផ្សេងៗ','#64748b',1,'2026-10-03 04:08:58.000000',NULL);
/*!40000 ALTER TABLE `other_income_categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `other_incomes`
--

DROP TABLE IF EXISTS `other_incomes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `other_incomes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `income_number` varchar(30) DEFAULT NULL,
  `income_date` date NOT NULL,
  `category_id` bigint NOT NULL,
  `payer_name` varchar(160) DEFAULT NULL,
  `description` varchar(255) NOT NULL,
  `amount` decimal(15,2) NOT NULL DEFAULT '0.00',
  `payment_method` varchar(30) NOT NULL DEFAULT 'CASH',
  `reference` varchar(100) DEFAULT NULL,
  `note` text,
  `status` varchar(20) NOT NULL DEFAULT 'APPROVED',
  `created_by_id` bigint DEFAULT NULL,
  `approved_by_id` bigint DEFAULT NULL,
  `approved_at` datetime(6) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `income_number` (`income_number`),
  KEY `fk_other_income_created_by` (`created_by_id`),
  KEY `fk_other_income_approved_by` (`approved_by_id`),
  KEY `idx_other_income_date` (`income_date`),
  KEY `idx_other_income_category` (`category_id`),
  KEY `idx_other_income_status` (`status`),
  CONSTRAINT `fk_other_income_approved_by` FOREIGN KEY (`approved_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_other_income_category` FOREIGN KEY (`category_id`) REFERENCES `other_income_categories` (`id`),
  CONSTRAINT `fk_other_income_created_by` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `other_incomes`
--

LOCK TABLES `other_incomes` WRITE;
/*!40000 ALTER TABLE `other_incomes` DISABLE KEYS */;
/*!40000 ALTER TABLE `other_incomes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_audit_log`
--

DROP TABLE IF EXISTS `payment_audit_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_audit_log` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `payment_id` bigint NOT NULL,
  `action` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `old_status` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `new_status` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor_role` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `details` text COLLATE utf8mb4_unicode_ci,
  `timestamp` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_payment` (`payment_id`),
  KEY `idx_audit_action` (`action`),
  KEY `idx_audit_timestamp` (`timestamp`),
  CONSTRAINT `fk_audit_payment` FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_audit_log`
--

LOCK TABLES `payment_audit_log` WRITE;
/*!40000 ALTER TABLE `payment_audit_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_audit_log` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_methods`
--

DROP TABLE IF EXISTS `payment_methods`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_methods` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `display_order` int NOT NULL DEFAULT '0',
  `is_cash` tinyint(1) NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_methods`
--

LOCK TABLES `payment_methods` WRITE;
/*!40000 ALTER TABLE `payment_methods` DISABLE KEYS */;
INSERT INTO `payment_methods` VALUES (1,'CASH','Cash',10,1,1,'2026-10-03 04:08:54','2026-10-03 04:08:54'),(2,'CARD','Card',20,0,1,'2026-10-03 04:08:54','2026-10-03 04:08:54'),(3,'BANK_TRANSFER','Bank Transfer',30,0,1,'2026-10-03 04:08:54','2026-10-03 04:08:54'),(4,'MOBILE_WALLET','Mobile Wallet',40,0,1,'2026-10-03 04:08:54','2026-10-03 04:08:54'),(5,'ABA','ABA Pay',10,0,1,'2026-10-03 04:09:00','2026-10-03 04:09:00'),(6,'KHQR','KHQR',20,0,1,'2026-10-03 04:09:00','2026-10-03 04:09:00'),(7,'WING','Wing',30,0,1,'2026-10-03 04:09:00','2026-10-03 04:09:00'),(8,'ACLEDA','ACLEDA Bank',40,0,1,'2026-10-03 04:09:00','2026-10-03 04:09:00'),(9,'TRUE_MONEY','TrueMoney',50,0,1,'2026-10-03 04:09:00','2026-10-03 04:09:00'),(10,'CHECK','Check',60,0,1,'2026-10-03 04:09:00','2026-10-03 04:09:00'),(11,'OTHER','Other',999,0,1,'2026-10-03 04:09:00','2026-10-03 04:09:00');
/*!40000 ALTER TABLE `payment_methods` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payment_settings`
--

DROP TABLE IF EXISTS `payment_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_settings` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `store_id` bigint NOT NULL,
  `stripe_public_key` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stripe_secret_key` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stripe_webhook_secret` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `paypal_client_id` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `paypal_client_secret` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `paypal_webhook_id` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payment_timeout_seconds` int DEFAULT '300',
  `enable_cash_payment` tinyint(1) DEFAULT '1',
  `enable_card_payment` tinyint(1) DEFAULT '1',
  `enable_mobile_wallet` tinyint(1) DEFAULT '0',
  `enable_bank_transfer` tinyint(1) DEFAULT '0',
  `daily_transaction_limit` decimal(18,2) DEFAULT NULL,
  `currency_code` varchar(3) COLLATE utf8mb4_unicode_ci DEFAULT 'USD',
  `tax_rate` decimal(5,4) DEFAULT '0.1000',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `store_id` (`store_id`),
  KEY `idx_settings_store` (`store_id`),
  CONSTRAINT `fk_settings_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payment_settings`
--

LOCK TABLES `payment_settings` WRITE;
/*!40000 ALTER TABLE `payment_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `sale_id` bigint DEFAULT NULL,
  `shift_id` bigint DEFAULT NULL,
  `method` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(18,2) NOT NULL,
  `reference` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `change_amount` decimal(18,2) DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `processed_at` timestamp NULL DEFAULT NULL,
  `failure_reason` text COLLATE utf8mb4_unicode_ci,
  `cart_id` bigint DEFAULT NULL,
  `customer_id` bigint DEFAULT NULL,
  `store_id` bigint DEFAULT NULL,
  `currency` varchar(3) COLLATE utf8mb4_unicode_ci DEFAULT 'USD',
  `payment_method` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transaction_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reference_number` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `error_message` text COLLATE utf8mb4_unicode_ci,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_payments_reference_number` (`reference_number`),
  KEY `idx_sale_id` (`sale_id`),
  KEY `idx_method` (`method`),
  KEY `fk_payments_shift` (`shift_id`),
  KEY `idx_payments_status_created_id` (`status`,`created_at`,`id`),
  CONSTRAINT `fk_payments_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`),
  CONSTRAINT `fk_payments_shift` FOREIGN KEY (`shift_id`) REFERENCES `shifts` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payments`
--

LOCK TABLES `payments` WRITE;
/*!40000 ALTER TABLE `payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payroll_lines`
--

DROP TABLE IF EXISTS `payroll_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payroll_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `payroll_run_id` bigint NOT NULL,
  `employee_id` bigint NOT NULL,
  `base_pay` decimal(15,2) NOT NULL DEFAULT '0.00',
  `bonus` decimal(15,2) NOT NULL DEFAULT '0.00',
  `deductions` decimal(15,2) NOT NULL DEFAULT '0.00',
  `advance_deduction` decimal(15,2) NOT NULL DEFAULT '0.00',
  `net_pay` decimal(15,2) NOT NULL DEFAULT '0.00',
  `note` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_payroll_line_employee` (`payroll_run_id`,`employee_id`),
  KEY `fk_payroll_line_employee` (`employee_id`),
  CONSTRAINT `fk_payroll_line_employee` FOREIGN KEY (`employee_id`) REFERENCES `employees` (`id`),
  CONSTRAINT `fk_payroll_line_run` FOREIGN KEY (`payroll_run_id`) REFERENCES `payroll_runs` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payroll_lines`
--

LOCK TABLES `payroll_lines` WRITE;
/*!40000 ALTER TABLE `payroll_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `payroll_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `payroll_runs`
--

DROP TABLE IF EXISTS `payroll_runs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payroll_runs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `period_start` date NOT NULL,
  `period_end` date NOT NULL,
  `pay_date` date NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'DRAFT',
  `total_gross` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_deductions` decimal(15,2) NOT NULL DEFAULT '0.00',
  `total_net` decimal(15,2) NOT NULL DEFAULT '0.00',
  `note` text,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_by_id` bigint DEFAULT NULL,
  `approved_by_id` bigint DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_payroll_run_created_by` (`created_by_id`),
  KEY `fk_payroll_run_approved_by` (`approved_by_id`),
  KEY `idx_payroll_run_period` (`period_start`,`period_end`),
  CONSTRAINT `fk_payroll_run_approved_by` FOREIGN KEY (`approved_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_payroll_run_created_by` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `payroll_runs`
--

LOCK TABLES `payroll_runs` WRITE;
/*!40000 ALTER TABLE `payroll_runs` DISABLE KEYS */;
/*!40000 ALTER TABLE `payroll_runs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permissions`
--

DROP TABLE IF EXISTS `permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=33 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permissions`
--

LOCK TABLES `permissions` WRITE;
/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
INSERT INTO `permissions` VALUES (1,'PRODUCT_MANAGE','Manage products and inventory'),(2,'POS_SALE','Create and process sales'),(3,'CUSTOMER_MANAGE','Manage customer accounts'),(4,'REPORTS_VIEW','View financial reports'),(5,'USERS_MANAGE','Manage user accounts'),(6,'SETTINGS_MANAGE','System settings'),(7,'INVENTORY_ADJUST','Adjust stock levels'),(8,'SHIFT_MANAGE','Manage cashier shifts'),(9,'PAYMENT_PROCESS','Process payments'),(10,'VOID_SALE','Void sales transactions'),(11,'PERM_CATEGORY_MANAGE','Manage categories'),(12,'MODIFIER_MANAGE','Manage modifier groups and options'),(13,'EXPENSE_MANAGE','Record and approve business expenses'),(14,'ADMIN','Elevated administrative access'),(15,'REPORT_VIEW','View financial and operational reports'),(16,'SUPPLIER_MANAGE','Manage supplier and vendor records'),(17,'PURCHASE_MANAGE','Create and process purchase orders'),(18,'INVENTORY_MANAGE','Manage stock levels, transfers and adjustments'),(19,'OWNER','Full system owner access'),(20,'CUSTOMER_VIEW','View customer records'),(21,'EMPLOYEE_VIEW','View employee profiles and balances'),(22,'EMPLOYEE_MANAGE','Manage employees, employee expenses, and advances'),(23,'PAYROLL_VIEW','View payroll runs and payroll lines'),(24,'PAYROLL_MANAGE','Create, approve, and pay payroll runs'),(25,'TRANSFER_MANAGE','Create and process stock transfer orders'),(26,'RESERVATION_VIEW','View table reservations'),(27,'RESERVATION_MANAGE','Create, confirm, and cancel table reservations'),(28,'DINING_SESSION_VIEW','View a table\'s active dining session and its orders'),(29,'DINING_SESSION_MANAGE','Close a table\'s dining session'),(30,'LOYALTY_MANAGE','Manage the loyalty reward catalog and make manual customer points adjustments'),(31,'HELD_TICKET_RELEASE','Manually release a stuck in-progress held ticket back to HOLD'),(32,'DISCOUNT_MANAGE','Manage the named discount catalog (create/edit/delete)');
/*!40000 ALTER TABLE `permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `points_transactions`
--

DROP TABLE IF EXISTS `points_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `points_transactions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_id` bigint NOT NULL,
  `sale_id` bigint DEFAULT NULL,
  `type` varchar(20) NOT NULL,
  `points` int NOT NULL,
  `balance_after` int NOT NULL,
  `note` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `created_by` varchar(150) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_points_tx_sale` (`sale_id`),
  KEY `idx_points_tx_customer` (`customer_id`,`created_at`),
  CONSTRAINT `fk_points_tx_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_points_tx_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `points_transactions`
--

LOCK TABLES `points_transactions` WRITE;
/*!40000 ALTER TABLE `points_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `points_transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `predefined_tickets`
--

DROP TABLE IF EXISTS `predefined_tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `predefined_tickets` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `store_id` varchar(80) NOT NULL,
  `terminal_id` varchar(80) DEFAULT NULL,
  `name` varchar(120) NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_predefined_scope` (`store_id`,`terminal_id`,`active`,`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `predefined_tickets`
--

LOCK TABLES `predefined_tickets` WRITE;
/*!40000 ALTER TABLE `predefined_tickets` DISABLE KEYS */;
/*!40000 ALTER TABLE `predefined_tickets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `price_list_items`
--

DROP TABLE IF EXISTS `price_list_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `price_list_items` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `price_list_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `price` decimal(18,2) NOT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `minimum_order_qty` decimal(18,4) DEFAULT NULL COMMENT 'Wholesale minimum order quantity; NULL means no minimum enforced',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_price_list_items` (`price_list_id`,`product_id`),
  KEY `fk_price_list_items_product` (`product_id`),
  CONSTRAINT `fk_price_list_items_price_list` FOREIGN KEY (`price_list_id`) REFERENCES `price_lists` (`id`),
  CONSTRAINT `fk_price_list_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `price_list_items`
--

LOCK TABLES `price_list_items` WRITE;
/*!40000 ALTER TABLE `price_list_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `price_list_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `price_lists`
--

DROP TABLE IF EXISTS `price_lists`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `price_lists` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `currency_code` varchar(12) NOT NULL,
  `customer_group` varchar(80) DEFAULT NULL,
  `store_id` bigint DEFAULT NULL,
  `starts_at` timestamp NULL DEFAULT NULL,
  `ends_at` timestamp NULL DEFAULT NULL,
  `priority` int NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_price_lists_store` (`store_id`),
  CONSTRAINT `fk_price_lists_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `price_lists`
--

LOCK TABLES `price_lists` WRITE;
/*!40000 ALTER TABLE `price_lists` DISABLE KEYS */;
/*!40000 ALTER TABLE `price_lists` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_bundle_components`
--

DROP TABLE IF EXISTS `product_bundle_components`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_bundle_components` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `bundle_product_id` bigint NOT NULL,
  `component_product_id` bigint NOT NULL,
  `component_quantity` decimal(18,2) NOT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_bundle_component_bundle_product` (`bundle_product_id`),
  KEY `fk_bundle_component_component_product` (`component_product_id`),
  CONSTRAINT `fk_bundle_component_bundle_product` FOREIGN KEY (`bundle_product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_bundle_component_component_product` FOREIGN KEY (`component_product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_bundle_components`
--

LOCK TABLES `product_bundle_components` WRITE;
/*!40000 ALTER TABLE `product_bundle_components` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_bundle_components` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_images`
--

DROP TABLE IF EXISTS `product_images`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_images` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `product_id` bigint NOT NULL,
  `url` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_primary` tinyint(1) NOT NULL DEFAULT '0',
  `display_order` int NOT NULL DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_product_id` (`product_id`),
  CONSTRAINT `fk_product_images_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_images`
--

LOCK TABLES `product_images` WRITE;
/*!40000 ALTER TABLE `product_images` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_images` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_modifier_groups`
--

DROP TABLE IF EXISTS `product_modifier_groups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_modifier_groups` (
  `product_id` bigint NOT NULL,
  `group_id` bigint NOT NULL,
  PRIMARY KEY (`product_id`,`group_id`),
  KEY `fk_product_modifier_groups_group` (`group_id`),
  CONSTRAINT `fk_product_modifier_groups_group` FOREIGN KEY (`group_id`) REFERENCES `modifier_groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_product_modifier_groups_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_modifier_groups`
--

LOCK TABLES `product_modifier_groups` WRITE;
/*!40000 ALTER TABLE `product_modifier_groups` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_modifier_groups` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_unit_conversions`
--

DROP TABLE IF EXISTS `product_unit_conversions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_unit_conversions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `source_product_id` bigint NOT NULL,
  `target_product_id` bigint NOT NULL,
  `source_unit_id` bigint NOT NULL,
  `target_unit_id` bigint NOT NULL,
  `ratio` decimal(18,4) NOT NULL,
  `conversion_type` varchar(40) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  KEY `fk_product_conv_source_product` (`source_product_id`),
  KEY `fk_product_conv_target_product` (`target_product_id`),
  KEY `fk_product_conv_source_unit` (`source_unit_id`),
  KEY `fk_product_conv_target_unit` (`target_unit_id`),
  CONSTRAINT `fk_product_conv_source_product` FOREIGN KEY (`source_product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_product_conv_source_unit` FOREIGN KEY (`source_unit_id`) REFERENCES `units` (`id`),
  CONSTRAINT `fk_product_conv_target_product` FOREIGN KEY (`target_product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_product_conv_target_unit` FOREIGN KEY (`target_unit_id`) REFERENCES `units` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_unit_conversions`
--

LOCK TABLES `product_unit_conversions` WRITE;
/*!40000 ALTER TABLE `product_unit_conversions` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_unit_conversions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `production_order_lines`
--

DROP TABLE IF EXISTS `production_order_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `production_order_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `production_order_id` bigint NOT NULL,
  `component_product_id` bigint NOT NULL,
  `planned_quantity` decimal(18,2) NOT NULL,
  `consumed_quantity` decimal(18,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_production_order_lines_order` (`production_order_id`),
  KEY `fk_production_order_lines_component` (`component_product_id`),
  CONSTRAINT `fk_production_order_lines_component` FOREIGN KEY (`component_product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_production_order_lines_order` FOREIGN KEY (`production_order_id`) REFERENCES `production_orders` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `production_order_lines`
--

LOCK TABLES `production_order_lines` WRITE;
/*!40000 ALTER TABLE `production_order_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `production_order_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `production_orders`
--

DROP TABLE IF EXISTS `production_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `production_orders` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `order_number` varchar(30) DEFAULT NULL,
  `recipe_id` bigint NOT NULL,
  `store_id` bigint NOT NULL,
  `status` varchar(40) NOT NULL,
  `planned_quantity` decimal(18,2) NOT NULL,
  `produced_quantity` decimal(18,2) NOT NULL,
  `waste_quantity` decimal(18,2) NOT NULL DEFAULT '0.00',
  `posted_at` timestamp NULL DEFAULT NULL,
  `started_at` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `cancelled_at` datetime DEFAULT NULL,
  `cancel_reason` varchar(255) DEFAULT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_by` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_number` (`order_number`),
  KEY `fk_production_orders_recipe` (`recipe_id`),
  KEY `fk_production_orders_store` (`store_id`),
  CONSTRAINT `fk_production_orders_recipe` FOREIGN KEY (`recipe_id`) REFERENCES `production_recipes` (`id`),
  CONSTRAINT `fk_production_orders_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `production_orders`
--

LOCK TABLES `production_orders` WRITE;
/*!40000 ALTER TABLE `production_orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `production_orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `production_recipe_lines`
--

DROP TABLE IF EXISTS `production_recipe_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `production_recipe_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `recipe_id` bigint NOT NULL,
  `component_product_id` bigint NOT NULL,
  `component_quantity` decimal(18,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_production_recipe_lines_recipe` (`recipe_id`),
  KEY `fk_production_recipe_lines_component` (`component_product_id`),
  CONSTRAINT `fk_production_recipe_lines_component` FOREIGN KEY (`component_product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_production_recipe_lines_recipe` FOREIGN KEY (`recipe_id`) REFERENCES `production_recipes` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `production_recipe_lines`
--

LOCK TABLES `production_recipe_lines` WRITE;
/*!40000 ALTER TABLE `production_recipe_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `production_recipe_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `production_recipes`
--

DROP TABLE IF EXISTS `production_recipes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `production_recipes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `output_product_id` bigint NOT NULL,
  `output_quantity` decimal(18,2) NOT NULL,
  `active` bit(1) NOT NULL DEFAULT b'1',
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_production_recipes_output_name` (`output_product_id`,`name`),
  CONSTRAINT `fk_production_recipes_output_product` FOREIGN KEY (`output_product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `production_recipes`
--

LOCK TABLES `production_recipes` WRITE;
/*!40000 ALTER TABLE `production_recipes` DISABLE KEYS */;
/*!40000 ALTER TABLE `production_recipes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `category_id` bigint NOT NULL,
  `sku` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `barcode` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name_km` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name_en` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` decimal(18,2) NOT NULL,
  `cost` decimal(18,2) NOT NULL,
  `description` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `image_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `track_inventory` tinyint(1) NOT NULL DEFAULT '0',
  `sellable` tinyint(1) NOT NULL DEFAULT '1',
  `purchasable` tinyint(1) NOT NULL DEFAULT '0',
  `product_type` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'SALE_ITEM',
  `low_stock_threshold` decimal(18,2) NOT NULL DEFAULT '5.00',
  `sale_unit_id` bigint DEFAULT NULL,
  `purchase_unit_id` bigint DEFAULT NULL,
  `stock_unit_id` bigint DEFAULT NULL,
  `parent_product_id` bigint DEFAULT NULL,
  `variant_label` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bundle_mode` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tax_rate` double NOT NULL,
  `tax_enabled` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `sku` (`sku`),
  KEY `idx_sku` (`sku`),
  KEY `idx_barcode` (`barcode`),
  KEY `idx_category_id` (`category_id`),
  KEY `idx_active` (`active`),
  KEY `fk_products_sale_unit` (`sale_unit_id`),
  KEY `fk_products_purchase_unit` (`purchase_unit_id`),
  KEY `fk_products_stock_unit` (`stock_unit_id`),
  KEY `fk_products_parent_product` (`parent_product_id`),
  CONSTRAINT `fk_products_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`),
  CONSTRAINT `fk_products_parent_product` FOREIGN KEY (`parent_product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_products_purchase_unit` FOREIGN KEY (`purchase_unit_id`) REFERENCES `units` (`id`),
  CONSTRAINT `fk_products_sale_unit` FOREIGN KEY (`sale_unit_id`) REFERENCES `units` (`id`),
  CONSTRAINT `fk_products_stock_unit` FOREIGN KEY (`stock_unit_id`) REFERENCES `units` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=280 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (53,12,'MN-0001','9900000001','កង្កែបអាំងអំបិលម្ទេស ចានតូច','កង្កែបអាំងអំបិលម្ទេស ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(54,12,'MN-0002','9900000002','កង្កែបអាំងអំបិលម្ទេស ចានធំ','កង្កែបអាំងអំបិលម្ទេស ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(55,12,'MN-0003','9900000003','កង្កែបឆាក្តៅ ចានតូច','កង្កែបឆាក្តៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(56,12,'MN-0004','9900000004','កង្កែបឆាក្តៅ ចានធំ','កង្កែបឆាក្តៅ ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(57,12,'MN-0005','9900000005','កង្កែបបំពងម្សៅ ចានតូច','កង្កែបបំពងម្សៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(58,12,'MN-0006','9900000006','កង្កែបបំពងម្សៅ ចានធំ','កង្កែបបំពងម្សៅ ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(59,12,'MN-0007','9900000007','កង្កែបលីងអំបិលម្ទេស ចានតូច','កង្កែបលីងអំបិលម្ទេស ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(60,12,'MN-0008','9900000008','កង្កែបលីងអំបិលម្ទេស ចានធំ','កង្កែបលីងអំបិលម្ទេស ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(61,13,'MN-0009','9900000009','ចាយឆា ចានតូច','ចាយឆា ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(62,13,'MN-0010','9900000010','ចាយឆា ចានធំ','ចាយឆា ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(63,13,'MN-0011','9900000011','ចាយឆាស្បែកឡាក់ ចានតូច','ចាយឆាស្បែកឡាក់ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(64,13,'MN-0012','9900000012','ចាយឆាស្បែកឡាក់ ចានធំ','ចាយឆាស្បែកឡាក់ ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(65,13,'MN-0013','9900000013','មីឆា ចានតូច','មីឆា ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(66,13,'MN-0014','9900000014','មីឆា ចានធំ','មីឆា ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(67,13,'MN-0015','9900000015','បបរមាន់ ១ ឆ្នាំង','បបរមាន់ ១ ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(68,12,'MN-0016','9900000016','បបរកង្កែប','បបរកង្កែប',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(69,14,'MN-0017','9900000017','ញ៉ាំត្រយូងចេកពោះគោ ចានតូច','ញ៉ាំត្រយូងចេកពោះគោ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(70,14,'MN-0018','9900000018','ញ៉ាំត្រយូងចេកពោះគោ ចានធំ','ញ៉ាំត្រយូងចេកពោះគោ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(71,14,'MN-0019','9900000019','ញ៉ាំត្រយូងចេកកំពិស ចានតូច','ញ៉ាំត្រយូងចេកកំពិស ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(72,14,'MN-0020','9900000020','ញ៉ាំត្រយូងចេកកំពិស ចានធំ','ញ៉ាំត្រយូងចេកកំពិស ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(73,14,'MN-0021','9900000021','ញ៉ាំស្វាយត្រីឆ្អើរ ចានតូច','ញ៉ាំស្វាយត្រីឆ្អើរ ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(74,14,'MN-0022','9900000022','ញ៉ាំស្វាយត្រីឆ្អើរ ចានធំ','ញ៉ាំស្វាយត្រីឆ្អើរ ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(75,14,'MN-0023','9900000023','ភ្លាសាច់គោ ចានតូច','ភ្លាសាច់គោ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(76,14,'MN-0024','9900000024','ភ្លាសាច់គោ ចានធំ','ភ្លាសាច់គោ ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(77,15,'MN-0025','9900000025','បង្គាភ្លាម្រះ ចានតូច','បង្គាភ្លាម្រះ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(78,15,'MN-0026','9900000026','បង្គាភ្លាម្រះ ចានធំ','បង្គាភ្លាម្រះ ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(79,14,'MN-0027','9900000027','ញ៉ាំមីសួរគ្រឿងសមុទ្រ ចានតូច','ញ៉ាំមីសួរគ្រឿងសមុទ្រ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(80,14,'MN-0028','9900000028','ញ៉ាំមីសួរគ្រឿងសមុទ្រ ចានធំ','ញ៉ាំមីសួរគ្រឿងសមុទ្រ ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(81,14,'MN-0029','9900000029','ខាត់ណាទឹកភ្នែក ចានតូច','ខាត់ណាទឹកភ្នែក ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(82,14,'MN-0030','9900000030','ខាត់ណាទឹកភ្នែក ចានធំ','ខាត់ណាទឹកភ្នែក ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(83,15,'MN-0031','9900000031','បង្គាគ្រៀមគល់ខ្ទឹម ចានតូច','បង្គាគ្រៀមគល់ខ្ទឹម ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(84,15,'MN-0032','9900000032','បង្គាគ្រៀមគល់ខ្ទឹម ចានធំ','បង្គាគ្រៀមគល់ខ្ទឹម ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(85,16,'MN-0033','9900000033','កំពិសបំពងចេកខ្ចី ចានតូច','កំពិសបំពងចេកខ្ចី ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(86,16,'MN-0034','9900000034','កំពិសបំពងចេកខ្ចី ចានធំ','កំពិសបំពងចេកខ្ចី ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(87,17,'MN-0035','9900000035','ពោះវៀនស្ពៃជូរ ចានតូច','ពោះវៀនស្ពៃជូរ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(88,17,'MN-0036','9900000036','ពោះវៀនស្ពៃជូរ ចានធំ','ពោះវៀនស្ពៃជូរ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(89,17,'MN-0037','9900000037','ពោះវៀនអាំងអំបិលម្ទេស ចានតូច','ពោះវៀនអាំងអំបិលម្ទេស ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(90,17,'MN-0038','9900000038','ពោះវៀនអាំងអំបិលម្ទេស ចានធំ','ពោះវៀនអាំងអំបិលម្ទេស ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(91,17,'MN-0039','9900000039','ខម្រាំពោះវៀន ចានតូច','ខម្រាំពោះវៀន ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(92,17,'MN-0040','9900000040','ខម្រាំពោះវៀន ចានធំ','ខម្រាំពោះវៀន ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(93,17,'MN-0041','9900000041','ពោះវៀនឆាអំពិលទុំ ចានតូច','ពោះវៀនឆាអំពិលទុំ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(94,17,'MN-0042','9900000042','ពោះវៀនឆាអំពិលទុំ ចានធំ','ពោះវៀនឆាអំពិលទុំ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(95,18,'MN-0043','9900000043','អណ្តាតគោអាំង ចានតូច','អណ្តាតគោអាំង ចានតូច',23000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(96,18,'MN-0044','9900000044','អណ្តាតគោអាំង ចានធំ','អណ្តាតគោអាំង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(97,18,'MN-0045','9900000045','អណ្តាតគោឆាអង្គ្រង ចានតូច','អណ្តាតគោឆាអង្គ្រង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(98,18,'MN-0046','9900000046','អណ្តាតគោឆាអង្គ្រង ចានធំ','អណ្តាតគោឆាអង្គ្រង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(99,18,'MN-0047','9900000047','អណ្តាតគោខ្មុំ ចានតូច','អណ្តាតគោខ្មុំ ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(100,18,'MN-0048','9900000048','អណ្តាតគោខ្មុំ ចានធំ','អណ្តាតគោខ្មុំ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(101,18,'MN-0049','9900000049','អណ្តាតគោបំពងល្ហុង ចានតូច','អណ្តាតគោបំពងល្ហុង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(102,18,'MN-0050','9900000050','អណ្តាតគោបំពងល្ហុង ចានធំ','អណ្តាតគោបំពងល្ហុង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(103,18,'MN-0051','9900000051','អណ្តាតគោឆាអំពិលទុំ ចានតូច','អណ្តាតគោឆាអំពិលទុំ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(104,18,'MN-0052','9900000052','អណ្តាតគោឆាអំពិលទុំ ចានធំ','អណ្តាតគោឆាអំពិលទុំ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(105,19,'MN-0053','9900000053','មាន់បំពងចេកខ្ចី ចានតូច','មាន់បំពងចេកខ្ចី ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(106,19,'MN-0054','9900000054','មាន់បំពងចេកខ្ចី ចានធំ','មាន់បំពងចេកខ្ចី ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(107,19,'MN-0055','9900000055','មាន់លីងអំបិលម្ទេស ចានតូច','មាន់លីងអំបិលម្ទេស ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(108,19,'MN-0056','9900000056','មាន់លីងអំបិលម្ទេស ចានធំ','មាន់លីងអំបិលម្ទេស ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(109,19,'MN-0057','9900000057','មាន់ឆាក្តៅ ចានតូច','មាន់ឆាក្តៅ ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(110,19,'MN-0058','9900000058','មាន់ឆាក្តៅ ចានធំ','មាន់ឆាក្តៅ ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(111,19,'MN-0059','9900000059','ជើងមាន់បំពងខ្ទឹមស ចានតូច','ជើងមាន់បំពងខ្ទឹមស ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(112,19,'MN-0060','9900000060','ជើងមាន់បំពងខ្ទឹមស ចានធំ','ជើងមាន់បំពងខ្ទឹមស ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(113,19,'MN-0061','9900000061','ជើងមាន់អាំងអំបិលម្ទេស ចានតូច','ជើងមាន់អាំងអំបិលម្ទេស ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(114,19,'MN-0062','9900000062','ជើងមាន់អាំងអំបិលម្ទេស ចានធំ','ជើងមាន់អាំងអំបិលម្ទេស ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(115,19,'MN-0063','9900000063','ជើងមាន់ឆាអំពិលទុំ ចានតូច','ជើងមាន់ឆាអំពិលទុំ ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(116,19,'MN-0064','9900000064','ជើងមាន់ឆាអំពិលទុំ ចានធំ','ជើងមាន់ឆាអំពិលទុំ ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(117,18,'MN-0065','9900000065','សរសៃកែងគោអាំងអំបិលម្ទេស ចានតូច','សរសៃកែងគោអាំងអំបិលម្ទេស ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(118,18,'MN-0066','9900000066','សរសៃកែងគោអាំងអំបិលម្ទេស ចានធំ','សរសៃកែងគោអាំងអំបិលម្ទេស ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(119,18,'MN-0067','9900000067','សរសៃកែងគោឆាក្តៅ ចានតូច','សរសៃកែងគោឆាក្តៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(120,18,'MN-0068','9900000068','សរសៃកែងគោឆាក្តៅ ចានធំ','សរសៃកែងគោឆាក្តៅ ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(121,18,'MN-0069','9900000069','សរសៃកែងគោឆាកែង ចានតូច','សរសៃកែងគោឆាកែង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(122,18,'MN-0070','9900000070','សរសៃកែងគោឆាកែង ចានធំ','សរសៃកែងគោឆាកែង ចានធំ',28000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(123,20,'MN-0071','9900000071','ត្រីវៀលអាំង ចានតូច','ត្រីវៀលអាំង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(124,20,'MN-0072','9900000072','ត្រីវៀលអាំង ចានធំ','ត្រីវៀលអាំង ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(125,21,'MN-0073','9900000073','ម្ហូបអ្នកស្វាយរៀង ចានតូច','ម្ហូបអ្នកស្វាយរៀង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(126,21,'MN-0074','9900000074','ម្ហូបអ្នកស្វាយរៀង ចានធំ','ម្ហូបអ្នកស្វាយរៀង ចានធំ',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(127,21,'MN-0075','9900000075','នាកាច់អាំង ចានតូច','នាកាច់អាំង ចានតូច',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(128,21,'MN-0076','9900000076','នាកាច់អាំង ចានធំ','នាកាច់អាំង ចានធំ',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(129,21,'MN-0077','9900000077','នាដើមចេក មួយឈុត','នាដើមចេក មួយឈុត',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(130,21,'MN-0078','9900000078','នាឆាក្តៅ ចានតូច','នាឆាក្តៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(131,21,'MN-0079','9900000079','នាឆាក្តៅ ចានធំ','នាឆាក្តៅ ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(132,21,'MN-0080','9900000080','នាលីងអំបិលម្ទេស ចានតូច','នាលីងអំបិលម្ទេស ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(133,21,'MN-0081','9900000081','នាលីងអំបិលម្ទេស ចានធំ','នាលីងអំបិលម្ទេស ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(134,18,'MN-0082','9900000082','សាច់គោទឹកកក មួយឈុត','សាច់គោទឹកកក មួយឈុត',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(135,14,'MN-0083','9900000083','ភ្លាចាត់តេ ចានតូច','ភ្លាចាត់តេ ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(136,14,'MN-0084','9900000084','ភ្លាចាត់តេ ចានធំ','ភ្លាចាត់តេ ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(137,20,'MN-0085','9900000085','បបែលស្រស់អាំង','បបែលស្រស់អាំង',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(138,22,'MN-0086','9900000086','មឹកអាំងអំបិលម្ទេស ចានតូច','មឹកអាំងអំបិលម្ទេស ចានតូច',26000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(139,22,'MN-0087','9900000087','មឹកអាំងអំបិលម្ទេស ចានធំ','មឹកអាំងអំបិលម្ទេស ចានធំ',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(140,22,'MN-0088','9900000088','មឹកបំពងម្សៅ ចានតូច','មឹកបំពងម្សៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(141,22,'MN-0089','9900000089','មឹកបំពងម្សៅ ចានធំ','មឹកបំពងម្សៅ ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(142,22,'MN-0090','9900000090','មឹកឆាម្រេចខ្ចី ចានតូច','មឹកឆាម្រេចខ្ចី ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(143,22,'MN-0091','9900000091','មឹកឆាម្រេចខ្ចី ចានធំ','មឹកឆាម្រេចខ្ចី ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(144,22,'MN-0092','9900000092','មឹកឆាក្តៅ ចានតូច','មឹកឆាក្តៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(145,22,'MN-0093','9900000093','មឹកឆាក្តៅ ចានធំ','មឹកឆាក្តៅ ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(146,22,'MN-0094','9900000094','មឹកពីងពាងអាំង ចានតូច','មឹកពីងពាងអាំង ចានតូច',22500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(147,22,'MN-0095','9900000095','មឹកពីងពាងអាំង ចានធំ','មឹកពីងពាងអាំង ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(148,22,'MN-0096','9900000096','មឹកពីងពាងស្រុះ ចានតូច','មឹកពីងពាងស្រុះ ចានតូច',22500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(149,22,'MN-0097','9900000097','មឹកពីងពាងស្រុះ ចានធំ','មឹកពីងពាងស្រុះ ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(150,22,'MN-0098','9900000098','ភ្លាមឹកពីពាង ចានតូច','ភ្លាមឹកពីពាង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(151,22,'MN-0099','9900000099','ភ្លាមឹកពីពាង ចានធំ','ភ្លាមឹកពីពាង ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(152,23,'MN-0100','9900000100','ពោតលីងបង្គា ចានតូច','ពោតលីងបង្គា ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(153,23,'MN-0101','9900000101','ពោតលីងបង្គា ចានធំ','ពោតលីងបង្គា ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(154,23,'MN-0102','9900000102','ពោតលីងពងទាប្រៃ ចានតូច','ពោតលីងពងទាប្រៃ ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(155,23,'MN-0103','9900000103','ពោតលីងពងទាប្រៃ ចានធំ','ពោតលីងពងទាប្រៃ ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(156,24,'MN-0104','9900000104','អន្ទង់ស្រើងម្ទេស 1 pot','អន្ទង់ស្រើងម្ទេស 1 pot',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(157,24,'MN-0105','9900000105','អន្ទង់អប់ត្រយូងចេក 1 pot','អន្ទង់អប់ត្រយូងចេក 1 pot',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(158,24,'MN-0106','9900000106','អន្ទង់អាំងអំបិលម្ទេស ចានតូច','អន្ទង់អាំងអំបិលម្ទេស ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(159,24,'MN-0107','9900000107','អន្ទង់អាំងអំបិលម្ទេស ចានធំ','អន្ទង់អាំងអំបិលម្ទេស ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(160,24,'MN-0108','9900000108','អន្ទង់ឆាក្តៅ ចានតូច','អន្ទង់ឆាក្តៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(161,24,'MN-0109','9900000109','អន្ទង់ឆាក្តៅ ចានធំ','អន្ទង់ឆាក្តៅ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(162,24,'MN-0110','9900000110','អន្ទង់ឆាកែង ចានតូច','អន្ទង់ឆាកែង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(163,24,'MN-0111','9900000111','អន្ទង់ឆាកែង ចានធំ','អន្ទង់ឆាកែង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(164,20,'MN-0112','9900000112','ត្រីបឹងកញ្ឆែត 1 pot','ត្រីបឹងកញ្ឆែត 1 pot',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(165,20,'MN-0113','9900000113','ត្រីដុត ១ក្បាល','ត្រីដុត ១ក្បាល',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(166,20,'MN-0114','9900000114','ត្រីសាចក់ដុត ១ក្បាល','ត្រីសាចក់ដុត ១ក្បាល',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(167,20,'MN-0115','9900000115','ត្រីសាចក់ចំហ៊ុយមីសួរ','ត្រីសាចក់ចំហ៊ុយមីសួរ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(168,18,'MN-0116','9900000116','គោលើជ្រុញ ចានតូច','គោលើជ្រុញ ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(169,18,'MN-0117','9900000117','គោលើជ្រុញ ចានធំ','គោលើជ្រុញ ចានធំ',35000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(170,18,'MN-0118','9900000118','សាច់គោអាំង ចានតូច','សាច់គោអាំង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(171,18,'MN-0119','9900000119','សាច់គោអាំង ចានធំ','សាច់គោអាំង ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(172,18,'MN-0120','9900000120','ឈាមទា ស៊ីឈាន ចានតូច','ឈាមទា ស៊ីឈាន ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(173,18,'MN-0121','9900000121','ឈាមទា ស៊ីឈាន ចានធំ','ឈាមទា ស៊ីឈាន ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(174,18,'MN-0122','9900000122','សាច់គោឆាអង្គ្រង ចានតូច','សាច់គោឆាអង្គ្រង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(175,18,'MN-0123','9900000123','សាច់គោឆាអង្គ្រង ចានធំ','សាច់គោឆាអង្គ្រង ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(176,18,'MN-0124','9900000124','សាច់គោបំពងល្ហុង ចានតូច','សាច់គោបំពងល្ហុង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(177,18,'MN-0125','9900000125','សាច់គោបំពងល្ហុង ចានធំ','សាច់គោបំពងល្ហុង ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(178,18,'MN-0126','9900000126','ឡុកឡាក់សាច់គោ ចានតូច','ឡុកឡាក់សាច់គោ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(179,18,'MN-0127','9900000127','ឡុកឡាក់សាច់គោ ចានធំ','ឡុកឡាក់សាច់គោ ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(180,18,'MN-0128','9900000128','ឡាបសាច់គោ ចានតូច','ឡាបសាច់គោ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(181,18,'MN-0129','9900000129','ឡាបសាច់គោ ចានធំ','ឡាបសាច់គោ ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(182,18,'MN-0130','9900000130','សាច់គោឆាក្តៅ ចានតូច','សាច់គោឆាក្តៅ ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(183,18,'MN-0131','9900000131','សាច់គោឆាក្តៅ ចានធំ','សាច់គោឆាក្តៅ ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(184,18,'MN-0132','9900000132','ពោះគោទឹកប្រហុក ចានតូច','ពោះគោទឹកប្រហុក ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(185,18,'MN-0133','9900000133','ពោះគោទឹកប្រហុក ចានធំ','ពោះគោទឹកប្រហុក ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(186,25,'MN-0134','9900000134','ខ្យងចំហុយម្រេច ចានតូច','ខ្យងចំហុយម្រេច ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(187,25,'MN-0135','9900000135','ខ្យងចំហុយម្រេច ចានធំ','ខ្យងចំហុយម្រេច ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(188,25,'MN-0136','9900000136','ខ្យងអាំងអំបិលម្ទេស ចានតូច','ខ្យងអាំងអំបិលម្ទេស ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(189,25,'MN-0137','9900000137','ខ្យងអាំងអំបិលម្ទេស ចានធំ','ខ្យងអាំងអំបិលម្ទេស ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(190,20,'MN-0138','9900000138','កូនត្រីបំពង ចានតូច','កូនត្រីបំពង ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(191,20,'MN-0139','9900000139','កូនត្រីបំពង ចានធំ','កូនត្រីបំពង ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(192,20,'MN-0140','9900000140','ត្រីក្រហមចំហ៊ុយមីសួ','ត្រីក្រហមចំហ៊ុយមីសួ',38000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(193,20,'MN-0141','9900000141','ត្រីក្រហមចំហ៊ុយក្រូចឆ្មា','ត្រីក្រហមចំហ៊ុយក្រូចឆ្មា',38000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(194,20,'MN-0142','9900000142','ត្រីក្រហមដុត','ត្រីក្រហមដុត',38000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(195,16,'MN-0143','9900000143','ដំឡូងបារាំងបំពង ចានតូច','ដំឡូងបារាំងបំពង ចានតូច',12500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(196,16,'MN-0144','9900000144','ដំឡូងបារាំងបំពង ចានធំ','ដំឡូងបារាំងបំពង ចានធំ',18000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(197,16,'MN-0145','9900000145','ស្វាយក្រឡុក ចានតូច','ស្វាយក្រឡុក ចានតូច',10000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(198,16,'MN-0146','9900000146','ស្វាយក្រឡុក ចានធំ','ស្វាយក្រឡុក ចានធំ',12000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(199,16,'MN-0147','9900000147','ក្តាមប្រៃ ចានតូច','ក្តាមប្រៃ ចានតូច',15000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(200,16,'MN-0148','9900000148','ក្តាមប្រៃ ចានធំ','ក្តាមប្រៃ ចានធំ',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(201,26,'MN-0149','9900000149','កន្ធាយខ្ទឹមស 0.7kg','កន្ធាយខ្ទឹមស 0.7kg',60000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(202,26,'MN-0150','9900000150','កន្ធាយខ្ទឹមស 1pcs','កន្ធាយខ្ទឹមស 1pcs',90000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(203,26,'MN-0151','9900000151','កន្ធាយថ្នាំចិន 0.7kg','កន្ធាយថ្នាំចិន 0.7kg',60000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(204,26,'MN-0152','9900000152','កន្ធាយថ្នាំចិន 1pcs','កន្ធាយថ្នាំចិន 1pcs',90000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(205,26,'MN-0153','9900000153','កន្ធាយឆាក្តៅ 0.7kg','កន្ធាយឆាក្តៅ 0.7kg',60000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(206,26,'MN-0154','9900000154','កន្ធាយឆាក្តៅ 1pcs','កន្ធាយឆាក្តៅ 1pcs',90000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(207,20,'MN-0155','9900000155','ព្រុយត្រីអាំងអំបិលម្ទេស ចានតូច','ព្រុយត្រីអាំងអំបិលម្ទេស ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(208,20,'MN-0156','9900000156','ព្រុយត្រីអាំងអំបិលម្ទេស ចានធំ','ព្រុយត្រីអាំងអំបិលម្ទេស ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(209,16,'MN-0157','9900000157','យីហ៊ីអាំង','យីហ៊ីអាំង',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(210,16,'MN-0158','9900000158','កូននាង ចានតូច','កូននាង ចានតូច',18000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(211,16,'MN-0159','9900000159','កូននាង ចានធំ','កូននាង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(212,19,'MN-0160','9900000160','សរសៃកែងមាន់បំពង','សរសៃកែងមាន់បំពង',23000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(213,18,'MN-0161','9900000161','ដៀតក្របី ចានតូច','ដៀតក្របី ចានតូច',20500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(214,18,'MN-0162','9900000162','ដៀតក្របី ចានធំ','ដៀតក្របី ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(215,19,'MN-0163','9900000163','សរសៃកែងមាន់លីងអំបិលម្ទេស','សរសៃកែងមាន់លីងអំបិលម្ទេស',23000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(216,27,'MN-0164','9900000164','ស៊ុបគោ ១ឈុត','ស៊ុបគោ ១ឈុត',40000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(217,26,'MN-0165','9900000165','ស៊ុបកន្ធាយ ១ឈុត 0.7kg','ស៊ុបកន្ធាយ ១ឈុត 0.7kg',80000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(218,26,'MN-0166','9900000166','ស៊ុបកន្ធាយ ១ឈុត 1pcs','ស៊ុបកន្ធាយ ១ឈុត 1pcs',100000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(219,27,'MN-0167','9900000167','ស៊ុបអន្ទង់ ១ឈុត','ស៊ុបអន្ទង់ ១ឈុត',40000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(220,27,'MN-0168','9900000168','ស៊ុបត្រីក្រហម ១ឈុត','ស៊ុបត្រីក្រហម ១ឈុត',35000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(221,15,'MN-0169','9900000169','បង្គាកោះកុង ចានតូច','បង្គាកោះកុង ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(222,15,'MN-0170','9900000170','បង្គាកោះកុង ចានធំ','បង្គាកោះកុង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(223,15,'MN-0171','9900000171','បង្គាអាំង ចានតូច','បង្គាអាំង ចានតូច',23000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(224,15,'MN-0172','9900000172','បង្គាអាំង ចានធំ','បង្គាអាំង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(225,15,'MN-0173','9900000173','បង្គាត្រាំទឹកត្រី ចានតូច','បង្គាត្រាំទឹកត្រី ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(226,15,'MN-0174','9900000174','បង្គាត្រាំទឹកត្រី ចានធំ','បង្គាត្រាំទឹកត្រី ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(227,15,'MN-0175','9900000175','បង្គាបំពងម្សៅ ចានតូច','បង្គាបំពងម្សៅ ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(228,15,'MN-0176','9900000176','បង្គាបំពងម្សៅ ចានធំ','បង្គាបំពងម្សៅ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(229,15,'MN-0177','9900000177','បង្គាអប់មីសួរ','បង្គាអប់មីសួរ',35000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(230,27,'MN-0178','9900000178','ម្ជូរគ្រឿងឆ្អឹងជំនី ១ឆ្នាំង','ម្ជូរគ្រឿងឆ្អឹងជំនី ១ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(231,13,'MN-0179','9900000179','ចាយឆាកាពិ ចានតូច','ចាយឆាកាពិ ចានតូច',18000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(232,13,'MN-0180','9900000180','ចាយឆាកាពិ ចានធំ','ចាយឆាកាពិ ចានធំ',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(233,27,'MN-0181','9900000181','ស្ងោរចាំងប៊ូឆ្អឹងជំនី ១ឆ្នាំង','ស្ងោរចាំងប៊ូឆ្អឹងជំនី ១ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(234,27,'MN-0182','9900000182','ស៊ុបខ្យង ១ឈុត','ស៊ុបខ្យង ១ឈុត',35000.00,0.00,NULL,NULL,0,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(235,27,'MN-0183','9900000183','កុងយ៉ាំគ្រឿងសមុទ្រ ១ឆ្នាំង','កុងយ៉ាំគ្រឿងសមុទ្រ ១ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(236,27,'MN-0184','9900000184','ម្ជូរគ្រឿងសាច់គោ ១ឆ្នាំង','ម្ជូរគ្រឿងសាច់គោ ១ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(237,27,'MN-0185','9900000185','ឆាំងប៊ូរកង្កែប ១ឆ្នាំង','ឆាំងប៊ូរកង្កែប ១ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(238,27,'MN-0186','9900000186','ស្ងោជ្រក់ត្រី ១ឆ្នាំង','ស្ងោជ្រក់ត្រី ១ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(239,27,'MN-0187','9900000187','ម្ជូរយួនត្រី ១ឆ្នាំង','ម្ជូរយួនត្រី ១ឆ្នាំង',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(240,18,'MN-0188','9900000188','ខ្លាញ់គោចំហ៊ុយម្រេច','ខ្លាញ់គោចំហ៊ុយម្រេច',35000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(241,28,'MN-0189','9900000189','អយស្ទ័រស្រស់ ១គ្រាប់','អយស្ទ័រស្រស់ ១គ្រាប់',8000.00,0.00,NULL,NULL,0,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(242,28,'MN-0190','9900000190','អយស្ទ័រអាំង ១គ្រាប់','អយស្ទ័រអាំង ១គ្រាប់',8000.00,0.00,NULL,NULL,0,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(243,16,'MN-0191','9900000191','ញ៉ាំព្រិលលាភ ចានតូច','ញ៉ាំព្រិលលាភ ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(244,16,'MN-0192','9900000192','ញ៉ាំព្រិលលាភ ចានធំ','ញ៉ាំព្រិលលាភ ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(245,20,'MN-0193','9900000193','ត្រីឆ្លូញចៀន ចានតូច','ត្រីឆ្លូញចៀន ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(246,20,'MN-0194','9900000194','ត្រីឆ្លូញចៀន ចានធំ','ត្រីឆ្លូញចៀន ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(247,20,'MN-0195','9900000195','ត្រីកេះចៀន ចានតូច','ត្រីកេះចៀន ចានតូច',23000.00,0.00,NULL,NULL,0,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(248,20,'MN-0196','9900000196','ត្រីកេះចៀន ចានធំ','ត្រីកេះចៀន ចានធំ',35000.00,0.00,NULL,NULL,0,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(249,20,'MN-0197','9900000197','ប្រហិតត្រី','ប្រហិតត្រី',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(250,16,'MN-0198','9900000198','អណ្តាតនាបំពងខ្ទឹមស ចានតូច','អណ្តាតនាបំពងខ្ទឹមស ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(251,16,'MN-0199','9900000199','អណ្តាតនាបំពងខ្ទឹមស ចានធំ','អណ្តាតនាបំពងខ្ទឹមស ចានធំ',38000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(252,16,'MN-0200','9900000200','ផ្សិតបំពងម្លប់ដួង ចានតូច','ផ្សិតបំពងម្លប់ដួង ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(253,16,'MN-0201','9900000201','ផ្សិតបំពងម្លប់ដួង ចានធំ','ផ្សិតបំពងម្លប់ដួង ចានធំ',30000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(254,29,'MN-0202','9900000202','Anchor កំប៉ុង','Anchor កំប៉ុង',4000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(255,29,'MN-0203','9900000203','Tiger កំប៉ុង','Tiger កំប៉ុង',4500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(256,29,'MN-0204','9900000204','ABC កំប៉ុង','ABC កំប៉ុង',8000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(257,29,'MN-0205','9900000205','Anchor ដប','Anchor ដប',5000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(258,29,'MN-0206','9900000206','Tiger ដប','Tiger ដប',5000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(259,29,'MN-0207','9900000207','Tiger ដប ស','Tiger ដប ស',5500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(260,29,'MN-0208','9900000208','Heineken ដប','Heineken ដប',7000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(261,29,'MN-0209','9900000209','ABC ដប','ABC ដប',9000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(262,29,'MN-0210','9900000210','Anchor កំប៉ុង ស','Anchor កំប៉ុង ស',4500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(263,29,'MN-0211','9900000211','ABC ដប 330ml','ABC ដប 330ml',7500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(264,29,'MN-0212','9900000212','ABC កំប៉ុង 330ml','ABC កំប៉ុង 330ml',6500.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(265,30,'MN-0213','9900000213','ជ្រូកដុតពិសេស','ជ្រូកដុតពិសេស',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(266,18,'MN-0214','9900000214','កន្ទុយគោអាំង ចានតូច','កន្ទុយគោអាំង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(267,18,'MN-0215','9900000215','កន្ទុយគោអាំង ចានធំ','កន្ទុយគោអាំង ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(268,18,'MN-0216','9900000216','ក្រលៀនគោអាំង ចានតូច','ក្រលៀនគោអាំង ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(269,18,'MN-0217','9900000217','ក្រលៀនគោអាំង ចានធំ','ក្រលៀនគោអាំង ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(270,18,'MN-0218','9900000218','បូកគោអាំងអំបិលម្ទេស ចានតូច','បូកគោអាំងអំបិលម្ទេស ចានតូច',22000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(271,18,'MN-0219','9900000219','បូកគោអាំងអំបិលម្ទេស ចានធំ','បូកគោអាំងអំបិលម្ទេស ចានធំ',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(272,18,'MN-0220','9900000220','កន្សោមដោះគោ ចានតូច','កន្សោមដោះគោ ចានតូច',25000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(273,18,'MN-0221','9900000221','កន្សោមដោះគោ ចានធំ','កន្សោមដោះគោ ចានធំ',35000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(274,16,'MN-0222','9900000222','នំបុ័ងបំពង ចានតូច','នំបុ័ងបំពង ចានតូច',20000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(275,16,'MN-0223','9900000223','នំបុ័ងបំពង ចានធំ','នំបុ័ងបំពង ចានធំ',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(276,24,'MN-0224','9900000224','អន្ទង់ទឹកកកអប់','អន្ទង់ទឹកកកអប់',32000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(277,30,'MN-0225','9900000225','ឆាជ្រូកព្រៃ ចានតូច','ឆាជ្រូកព្រៃ ចានតូច',27000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(278,30,'MN-0226','9900000226','ឆាជ្រូកព្រៃ ចានធំ','ឆាជ្រូកព្រៃ ចានធំ',37000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0),(279,30,'MN-0227','9900000227','ម្ជូរគ្រឿងជ្រូកព្រៃ','ម្ជូរគ្រឿងជ្រូកព្រៃ',42000.00,0.00,NULL,NULL,1,'2026-10-03 04:10:29',NULL,0,1,0,'SALE_ITEM',5.00,1,1,1,NULL,NULL,NULL,0,0);
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_activities`
--

DROP TABLE IF EXISTS `purchase_activities`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_activities` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `document_type` varchar(40) NOT NULL,
  `document_id` bigint NOT NULL,
  `action` varchar(60) NOT NULL,
  `summary` varchar(255) NOT NULL,
  `actor_email` varchar(150) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_purchase_activities_doc` (`document_type`,`document_id`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_activities`
--

LOCK TABLES `purchase_activities` WRITE;
/*!40000 ALTER TABLE `purchase_activities` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_activities` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_attachments`
--

DROP TABLE IF EXISTS `purchase_attachments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_attachments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `document_type` varchar(32) NOT NULL,
  `document_id` bigint NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `file_url` varchar(1024) NOT NULL,
  `content_type` varchar(128) DEFAULT NULL,
  `created_by_email` varchar(255) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_purchase_attachments_document` (`document_type`,`document_id`,`created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_attachments`
--

LOCK TABLES `purchase_attachments` WRITE;
/*!40000 ALTER TABLE `purchase_attachments` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_attachments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_lines`
--

DROP TABLE IF EXISTS `purchase_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `purchase_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `unit_cost` decimal(18,2) NOT NULL,
  `line_total` decimal(18,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_legacy_purchase_lines_purchase` (`purchase_id`),
  KEY `idx_purchase_lines_product_purchase` (`product_id`,`purchase_id`),
  CONSTRAINT `fk_legacy_purchase_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_legacy_purchase_lines_purchase` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_lines`
--

LOCK TABLES `purchase_lines` WRITE;
/*!40000 ALTER TABLE `purchase_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_order_lines`
--

DROP TABLE IF EXISTS `purchase_order_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_order_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `purchase_order_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `ordered_quantity` decimal(18,2) NOT NULL,
  `received_quantity` decimal(18,2) NOT NULL DEFAULT '0.00',
  `unit_cost` decimal(18,2) NOT NULL,
  `line_total` decimal(18,2) NOT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_purchase_order_lines_order` (`purchase_order_id`),
  KEY `fk_purchase_order_lines_product` (`product_id`),
  CONSTRAINT `fk_purchase_order_lines_order` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders` (`id`),
  CONSTRAINT `fk_purchase_order_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_order_lines`
--

LOCK TABLES `purchase_order_lines` WRITE;
/*!40000 ALTER TABLE `purchase_order_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_order_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_orders`
--

DROP TABLE IF EXISTS `purchase_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_orders` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `reference_number` varchar(30) DEFAULT NULL,
  `supplier_id` bigint NOT NULL,
  `store_id` bigint NOT NULL,
  `order_deadline` date DEFAULT NULL,
  `expected_arrival` date DEFAULT NULL,
  `purchase_representative_id` bigint DEFAULT NULL,
  `status` varchar(40) NOT NULL,
  `tax_rate` decimal(18,4) NOT NULL DEFAULT '0.0000',
  `subtotal` decimal(18,2) NOT NULL,
  `tax_amount` decimal(18,2) NOT NULL,
  `total_amount` decimal(18,2) NOT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `ordered_at` timestamp NULL DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `reference_number` (`reference_number`),
  KEY `fk_purchase_orders_store` (`store_id`),
  KEY `idx_purchase_orders_representative` (`purchase_representative_id`),
  KEY `idx_purchase_orders_supplier_status_ordered` (`supplier_id`,`status`,`ordered_at`),
  KEY `idx_purchase_orders_ordered_id` (`ordered_at`,`id`),
  KEY `idx_purchase_orders_status` (`status`),
  CONSTRAINT `fk_purchase_orders_representative` FOREIGN KEY (`purchase_representative_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_purchase_orders_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`),
  CONSTRAINT `fk_purchase_orders_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_orders`
--

LOCK TABLES `purchase_orders` WRITE;
/*!40000 ALTER TABLE `purchase_orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_return_lines`
--

DROP TABLE IF EXISTS `purchase_return_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_return_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `purchase_return_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `unit_cost` decimal(18,2) NOT NULL,
  `line_total` decimal(18,2) NOT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_purchase_return_lines_return` (`purchase_return_id`),
  KEY `fk_purchase_return_lines_product` (`product_id`),
  CONSTRAINT `fk_purchase_return_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_purchase_return_lines_return` FOREIGN KEY (`purchase_return_id`) REFERENCES `purchase_returns` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_return_lines`
--

LOCK TABLES `purchase_return_lines` WRITE;
/*!40000 ALTER TABLE `purchase_return_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_return_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_returns`
--

DROP TABLE IF EXISTS `purchase_returns`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_returns` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `supplier_id` bigint NOT NULL,
  `goods_receipt_id` bigint DEFAULT NULL,
  `supplier_invoice_id` bigint DEFAULT NULL,
  `store_id` bigint NOT NULL,
  `status` varchar(40) NOT NULL,
  `return_date` date NOT NULL,
  `total_amount` decimal(18,2) NOT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_purchase_returns_supplier` (`supplier_id`),
  KEY `fk_purchase_returns_grn` (`goods_receipt_id`),
  KEY `fk_purchase_returns_invoice` (`supplier_invoice_id`),
  KEY `fk_purchase_returns_store` (`store_id`),
  KEY `idx_purchase_returns_created_id` (`created_at`,`id`),
  CONSTRAINT `fk_purchase_returns_grn` FOREIGN KEY (`goods_receipt_id`) REFERENCES `goods_receipts` (`id`),
  CONSTRAINT `fk_purchase_returns_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `supplier_invoices` (`id`),
  CONSTRAINT `fk_purchase_returns_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`),
  CONSTRAINT `fk_purchase_returns_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_returns`
--

LOCK TABLES `purchase_returns` WRITE;
/*!40000 ALTER TABLE `purchase_returns` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_returns` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_rfq_lines`
--

DROP TABLE IF EXISTS `purchase_rfq_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_rfq_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `purchase_rfq_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `requested_quantity` decimal(18,2) NOT NULL,
  `estimated_unit_cost` decimal(18,2) NOT NULL DEFAULT '0.00',
  `line_total` decimal(18,2) NOT NULL DEFAULT '0.00',
  `last_purchase_cost` decimal(18,2) DEFAULT NULL,
  `line_note` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_purchase_rfq_lines_rfq` (`purchase_rfq_id`),
  KEY `fk_purchase_rfq_lines_product` (`product_id`),
  CONSTRAINT `fk_purchase_rfq_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_purchase_rfq_lines_rfq` FOREIGN KEY (`purchase_rfq_id`) REFERENCES `purchase_rfqs` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_rfq_lines`
--

LOCK TABLES `purchase_rfq_lines` WRITE;
/*!40000 ALTER TABLE `purchase_rfq_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_rfq_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_rfqs`
--

DROP TABLE IF EXISTS `purchase_rfqs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_rfqs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `supplier_id` bigint DEFAULT NULL,
  `store_id` bigint DEFAULT NULL,
  `status` varchar(40) NOT NULL,
  `target_date` date DEFAULT NULL,
  `request_reference` varchar(120) DEFAULT NULL,
  `notes` varchar(500) DEFAULT NULL,
  `subtotal` decimal(18,2) NOT NULL DEFAULT '0.00',
  `tax_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `total_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `approved_at` timestamp NULL DEFAULT NULL,
  `approved_by_email` varchar(150) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_purchase_rfqs_supplier` (`supplier_id`),
  KEY `fk_purchase_rfqs_store` (`store_id`),
  KEY `idx_purchase_rfqs_status` (`status`),
  CONSTRAINT `fk_purchase_rfqs_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`),
  CONSTRAINT `fk_purchase_rfqs_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_rfqs`
--

LOCK TABLES `purchase_rfqs` WRITE;
/*!40000 ALTER TABLE `purchase_rfqs` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_rfqs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchases`
--

DROP TABLE IF EXISTS `purchases`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchases` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `supplier_id` bigint NOT NULL,
  `status` varchar(20) NOT NULL,
  `subtotal` decimal(18,2) NOT NULL,
  `tax_amount` decimal(18,2) NOT NULL,
  `total_amount` decimal(18,2) NOT NULL,
  `paid_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `store_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_legacy_purchases_supplier` (`supplier_id`),
  KEY `fk_purchases_store` (`store_id`),
  CONSTRAINT `fk_legacy_purchases_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`),
  CONSTRAINT `fk_purchases_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchases`
--

LOCK TABLES `purchases` WRITE;
/*!40000 ALTER TABLE `purchases` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchases` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `recurring_invoice_templates`
--

DROP TABLE IF EXISTS `recurring_invoice_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `recurring_invoice_templates` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'User-friendly template name',
  `description` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Optional description',
  `frequency` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'DAILY | WEEKLY | MONTHLY | YEARLY',
  `interval_count` int NOT NULL DEFAULT '1' COMMENT 'Every N days/weeks/months/years',
  `day_of_week` int DEFAULT NULL COMMENT '0=Sun..6=Sat (for WEEKLY)',
  `day_of_month` int DEFAULT NULL COMMENT '1-31 (for MONTHLY/YEARLY)',
  `month_of_year` int DEFAULT NULL COMMENT '1-12 (for YEARLY)',
  `next_run_date` date NOT NULL COMMENT 'Next scheduled generation date',
  `end_date` date DEFAULT NULL COMMENT 'Optional end date for the recurrence',
  `max_occurrences` int DEFAULT NULL COMMENT 'Maximum number of invoices to generate',
  `occurrences_count` int NOT NULL DEFAULT '0' COMMENT 'How many invoices have been generated so far',
  `customer_id` bigint DEFAULT NULL COMMENT 'FK to customers',
  `display_name` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Order display name template',
  `payment_terms` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT 'CASH',
  `delivery_charge` decimal(18,2) NOT NULL DEFAULT '0.00',
  `other_charge` decimal(18,2) NOT NULL DEFAULT '0.00',
  `deposit_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `note` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `invoice_discount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `tax_rate` double NOT NULL DEFAULT '0',
  `delivery_recipient_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_phone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `lines_json` longtext COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'JSON array of line items',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `last_generated_at` timestamp NULL DEFAULT NULL,
  `last_invoice_id` bigint DEFAULT NULL COMMENT 'FK to sales table (last generated invoice)',
  PRIMARY KEY (`id`),
  KEY `idx_recurring_active_next` (`active`,`next_run_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `recurring_invoice_templates`
--

LOCK TABLES `recurring_invoice_templates` WRITE;
/*!40000 ALTER TABLE `recurring_invoice_templates` DISABLE KEYS */;
/*!40000 ALTER TABLE `recurring_invoice_templates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `reservations`
--

DROP TABLE IF EXISTS `reservations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `reservations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `table_id` bigint NOT NULL,
  `customer_id` bigint DEFAULT NULL,
  `customer_name` varchar(150) NOT NULL,
  `customer_phone` varchar(30) NOT NULL,
  `reservation_date` date NOT NULL,
  `reservation_time` time NOT NULL,
  `guest_count` int NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'CONFIRMED',
  `notes` varchar(500) DEFAULT NULL,
  `created_by` bigint DEFAULT NULL,
  `confirmed_at` timestamp NULL DEFAULT NULL,
  `arrived_at` timestamp NULL DEFAULT NULL,
  `seated_at` timestamp NULL DEFAULT NULL,
  `completed_at` timestamp NULL DEFAULT NULL,
  `cancelled_at` timestamp NULL DEFAULT NULL,
  `no_show_at` timestamp NULL DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_reservations_customer` (`customer_id`),
  KEY `fk_reservations_created_by` (`created_by`),
  KEY `idx_reservations_table_date` (`table_id`,`reservation_date`,`status`),
  KEY `idx_reservations_date_status` (`reservation_date`,`status`),
  CONSTRAINT `fk_reservations_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_reservations_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_reservations_table` FOREIGN KEY (`table_id`) REFERENCES `tables` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `reservations`
--

LOCK TABLES `reservations` WRITE;
/*!40000 ALTER TABLE `reservations` DISABLE KEYS */;
/*!40000 ALTER TABLE `reservations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `rewards`
--

DROP TABLE IF EXISTS `rewards`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `rewards` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name_en` varchar(150) NOT NULL,
  `name_km` varchar(150) DEFAULT NULL,
  `points_cost` int NOT NULL,
  `discount_type` varchar(20) NOT NULL DEFAULT 'FIXED',
  `discount_value` decimal(18,2) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `min_order_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `min_order_required` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `rewards`
--

LOCK TABLES `rewards` WRITE;
/*!40000 ALTER TABLE `rewards` DISABLE KEYS */;
/*!40000 ALTER TABLE `rewards` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `role_permissions`
--

DROP TABLE IF EXISTS `role_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permissions` (
  `role_id` bigint NOT NULL,
  `permission_id` bigint NOT NULL,
  PRIMARY KEY (`role_id`,`permission_id`),
  KEY `fk_role_permissions_permission` (`permission_id`),
  CONSTRAINT `fk_role_permissions_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_role_permissions_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `role_permissions`
--

LOCK TABLES `role_permissions` WRITE;
/*!40000 ALTER TABLE `role_permissions` DISABLE KEYS */;
INSERT INTO `role_permissions` VALUES (1,1),(2,1),(5,1),(1,2),(2,2),(3,2),(5,2),(1,3),(2,3),(3,3),(5,3),(1,4),(2,4),(4,4),(5,4),(1,5),(5,5),(1,6),(5,6),(1,7),(2,7),(5,7),(1,8),(2,8),(5,8),(1,9),(2,9),(3,9),(5,9),(1,10),(5,10),(1,11),(2,11),(5,11),(1,12),(2,12),(5,12),(1,13),(2,13),(4,13),(5,13),(1,14),(5,14),(1,15),(2,15),(4,15),(5,15),(1,16),(2,16),(5,16),(1,17),(2,17),(5,17),(1,18),(2,18),(5,18),(1,19),(5,19),(5,20),(1,21),(2,21),(4,21),(5,21),(1,22),(2,22),(5,22),(1,23),(2,23),(4,23),(5,23),(1,24),(4,24),(5,24),(1,25),(2,25),(1,26),(2,26),(3,26),(1,27),(2,27),(3,27),(1,28),(2,28),(3,28),(1,29),(2,29),(3,29),(1,30),(2,30),(1,31),(2,31),(1,32),(2,32);
/*!40000 ALTER TABLE `role_permissions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES (1,'OWNER','Business Owner - Full system access',1),(2,'MANAGER','Store Manager - Sales and reports',1),(3,'CASHIER','Point of Sale Operator',1),(4,'ACCOUNTANT','Financial reports and audits',1),(5,'SYSTEM_ADMIN','System Administrator - unrestricted platform configuration',1);
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_discounts`
--

DROP TABLE IF EXISTS `sale_discounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_discounts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `sale_id` bigint NOT NULL,
  `discount_type` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(18,2) NOT NULL,
  `reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sale_discounts_sale_id` (`sale_id`),
  CONSTRAINT `fk_sale_discounts_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_discounts`
--

LOCK TABLES `sale_discounts` WRITE;
/*!40000 ALTER TABLE `sale_discounts` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_discounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_items`
--

DROP TABLE IF EXISTS `sale_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_items` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `sale_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` int NOT NULL,
  `unit_price` decimal(18,2) NOT NULL,
  `line_discount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `line_total` decimal(18,2) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_sale_id` (`sale_id`),
  KEY `idx_product_id` (`product_id`),
  CONSTRAINT `fk_sale_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_sale_items_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_items`
--

LOCK TABLES `sale_items` WRITE;
/*!40000 ALTER TABLE `sale_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_lines`
--

DROP TABLE IF EXISTS `sale_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `sale_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `unit_price` decimal(18,2) NOT NULL,
  `line_discount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `line_total` decimal(18,2) NOT NULL,
  `line_note` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `modifier_summary` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `modifier_data` longtext COLLATE utf8mb4_unicode_ci,
  `refunded_quantity` decimal(18,2) NOT NULL DEFAULT '0.00',
  `delivered_quantity` decimal(18,2) NOT NULL DEFAULT '0.00',
  `stock_deducted_quantity` decimal(18,2) NOT NULL DEFAULT '0.00',
  `tax_rate` double NOT NULL,
  `round_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tax_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `taxable_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `tax_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id`),
  KEY `idx_sale_lines_sale_id` (`sale_id`),
  KEY `idx_sale_lines_product_id` (`product_id`),
  CONSTRAINT `fk_sale_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_sale_lines_sale` FOREIGN KEY (`sale_id`) REFERENCES `sales` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_lines`
--

LOCK TABLES `sale_lines` WRITE;
/*!40000 ALTER TABLE `sale_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sales`
--

DROP TABLE IF EXISTS `sales`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sales` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `sale_number` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cashier_id` bigint DEFAULT NULL,
  `customer_id` bigint DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `closed_reason` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `subtotal` decimal(18,2) NOT NULL DEFAULT '0.00',
  `discount_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `tax_rate` double NOT NULL DEFAULT '0.1',
  `tax_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `grand_total` decimal(18,2) NOT NULL DEFAULT '0.00',
  `total_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `paid_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `change_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `note` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `display_name` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comment` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `client_ref` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `terminal_id` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `paid_at` timestamp NULL DEFAULT NULL,
  `voided_at` timestamp NULL DEFAULT NULL,
  `voided_by_id` bigint DEFAULT NULL,
  `assigned_employee_id` bigint DEFAULT NULL,
  `predefined_ticket_id` bigint DEFAULT NULL,
  `void_reason` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `shift_id` bigint DEFAULT NULL,
  `table_id` bigint DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `credit_issued_at` timestamp NULL DEFAULT NULL,
  `credit_due_at` timestamp NULL DEFAULT NULL,
  `credit_term_days` int DEFAULT NULL,
  `order_date` date DEFAULT NULL,
  `delivery_date` date DEFAULT NULL,
  `payment_terms` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_charge` decimal(18,2) NOT NULL DEFAULT '0.00',
  `other_charge` decimal(18,2) NOT NULL DEFAULT '0.00',
  `deposit_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `estimate_expiry_date` date DEFAULT NULL,
  `estimate_sent_at` datetime DEFAULT NULL,
  `estimate_accepted_at` datetime DEFAULT NULL,
  `estimate_declined_at` datetime DEFAULT NULL,
  `estimate_decline_reason` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `converted_from_estimate_id` bigint DEFAULT NULL,
  `order_mode` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_recipient_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_phone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_landmark` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `delivery_note` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `stock_applied` tinyint(1) NOT NULL DEFAULT '0',
  `exchange_rate_khr` decimal(18,6) DEFAULT NULL,
  `credit_expires_at` timestamp NULL DEFAULT NULL,
  `order_source` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'POS',
  `dining_session_id` bigint DEFAULT NULL,
  `acceptance_status` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `accepted_at` timestamp NULL DEFAULT NULL,
  `accepted_by_id` bigint DEFAULT NULL,
  `rejected_at` timestamp NULL DEFAULT NULL,
  `rejected_by_id` bigint DEFAULT NULL,
  `bill_number` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `combined_bill_number` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `invoice_discount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `redeemed_reward_id` bigint DEFAULT NULL,
  `points_redeemed` int NOT NULL DEFAULT '0',
  `points_applied` tinyint(1) NOT NULL DEFAULT '0',
  `last_activity_at` timestamp NULL DEFAULT NULL,
  `global_tax_enabled` tinyint(1) NOT NULL DEFAULT '1',
  `tax_mode` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PER_ITEM',
  PRIMARY KEY (`id`),
  UNIQUE KEY `sale_number` (`sale_number`),
  KEY `fk_sales_voided_by` (`voided_by_id`),
  KEY `idx_sale_number` (`sale_number`),
  KEY `idx_cashier_id` (`cashier_id`),
  KEY `idx_status` (`status`),
  KEY `idx_created_at` (`created_at`),
  KEY `fk_sales_shift_id` (`shift_id`),
  KEY `fk_sales_table_id` (`table_id`),
  KEY `idx_sales_client_ref` (`client_ref`),
  KEY `idx_sales_customer_credit_fifo` (`customer_id`,`status`,`credit_due_at`,`created_at`),
  KEY `idx_sales_assigned_employee` (`assigned_employee_id`),
  KEY `idx_sales_predefined_ticket` (`predefined_ticket_id`,`status`),
  KEY `idx_sales_status_credit_due` (`status`,`credit_due_at`,`created_at`,`id`),
  KEY `idx_sales_status_created_id` (`status`,`created_at`,`id`),
  KEY `idx_sales_status_order_created` (`status`,`order_date`,`created_at`,`id`),
  KEY `idx_sales_estimate_status` (`status`,`estimate_expiry_date`),
  KEY `idx_sales_dining_session` (`dining_session_id`),
  KEY `fk_sales_accepted_by` (`accepted_by_id`),
  KEY `fk_sales_rejected_by` (`rejected_by_id`),
  KEY `idx_sales_acceptance_status` (`acceptance_status`),
  KEY `idx_sales_bill_number` (`bill_number`),
  KEY `idx_sales_combined_bill_number` (`combined_bill_number`),
  KEY `fk_sales_redeemed_reward` (`redeemed_reward_id`),
  CONSTRAINT `fk_sales_accepted_by` FOREIGN KEY (`accepted_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_sales_assigned_employee` FOREIGN KEY (`assigned_employee_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_sales_cashier` FOREIGN KEY (`cashier_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_sales_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`),
  CONSTRAINT `fk_sales_dining_session` FOREIGN KEY (`dining_session_id`) REFERENCES `dining_sessions` (`id`),
  CONSTRAINT `fk_sales_predefined_ticket` FOREIGN KEY (`predefined_ticket_id`) REFERENCES `predefined_tickets` (`id`),
  CONSTRAINT `fk_sales_redeemed_reward` FOREIGN KEY (`redeemed_reward_id`) REFERENCES `rewards` (`id`),
  CONSTRAINT `fk_sales_rejected_by` FOREIGN KEY (`rejected_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_sales_shift_id` FOREIGN KEY (`shift_id`) REFERENCES `shifts` (`id`),
  CONSTRAINT `fk_sales_table_id` FOREIGN KEY (`table_id`) REFERENCES `tables` (`id`),
  CONSTRAINT `fk_sales_voided_by` FOREIGN KEY (`voided_by_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sales`
--

LOCK TABLES `sales` WRITE;
/*!40000 ALTER TABLE `sales` DISABLE KEYS */;
/*!40000 ALTER TABLE `sales` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `shifts`
--

DROP TABLE IF EXISTS `shifts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `shifts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `opened_by` bigint DEFAULT NULL,
  `cashier_id` bigint DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `opening_cash` decimal(18,2) NOT NULL,
  `closing_cash` decimal(18,2) DEFAULT NULL,
  `expected_cash` decimal(18,2) DEFAULT NULL,
  `variance` decimal(18,2) DEFAULT NULL,
  `cash_variance` decimal(18,2) DEFAULT NULL,
  `opened_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `closed_at` timestamp NULL DEFAULT NULL,
  `closed_by` bigint DEFAULT NULL,
  `approved_by_id` bigint DEFAULT NULL,
  `store_id` bigint DEFAULT NULL,
  `approval_note` text COLLATE utf8mb4_unicode_ci,
  `approved_at` timestamp NULL DEFAULT NULL,
  `notes` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_cashier_id` (`cashier_id`),
  KEY `idx_status` (`status`),
  KEY `fk_shift_approved_by` (`approved_by_id`),
  KEY `fk_shift_closed_by` (`closed_by`),
  KEY `idx_opened_by` (`opened_by`),
  KEY `fk_shifts_store` (`store_id`),
  KEY `idx_shifts_opened_id` (`opened_at`,`id`),
  KEY `idx_shifts_closed_variance` (`closed_at`,`variance`),
  CONSTRAINT `fk_shift_approved_by` FOREIGN KEY (`approved_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_shift_closed_by` FOREIGN KEY (`closed_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_shift_opened_by` FOREIGN KEY (`opened_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_shifts_approved_by` FOREIGN KEY (`approved_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_shifts_cashier` FOREIGN KEY (`cashier_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_shifts_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `shifts`
--

LOCK TABLES `shifts` WRITE;
/*!40000 ALTER TABLE `shifts` DISABLE KEYS */;
/*!40000 ALTER TABLE `shifts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_items`
--

DROP TABLE IF EXISTS `stock_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_items` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `product_id` bigint NOT NULL,
  `store_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL DEFAULT '0.00',
  `low_stock_threshold` decimal(18,2) NOT NULL DEFAULT '0.00',
  `version` bigint DEFAULT '0',
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_stock_items_store_product` (`store_id`,`product_id`),
  KEY `fk_stock_items_product` (`product_id`),
  KEY `idx_stock_items_low_stock` (`low_stock_threshold`,`quantity`,`id`),
  CONSTRAINT `fk_stock_items_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_stock_items_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_items`
--

LOCK TABLES `stock_items` WRITE;
/*!40000 ALTER TABLE `stock_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_movements`
--

DROP TABLE IF EXISTS `stock_movements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_movements` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `product_id` bigint NOT NULL,
  `store_id` bigint NOT NULL,
  `movement_type` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `reason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `unit_price` decimal(18,2) DEFAULT NULL,
  `total_value` decimal(18,2) DEFAULT NULL,
  `reference` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by_id` bigint DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_stock_movements_user` (`created_by_id`),
  KEY `idx_product_id` (`product_id`),
  KEY `idx_created_at` (`created_at`),
  KEY `idx_stock_movements_store_created` (`store_id`,`created_at` DESC),
  KEY `idx_stock_movements_product_created` (`product_id`,`created_at` DESC),
  CONSTRAINT `fk_stock_movements_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_stock_movements_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`),
  CONSTRAINT `fk_stock_movements_user` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_movements`
--

LOCK TABLES `stock_movements` WRITE;
/*!40000 ALTER TABLE `stock_movements` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_movements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_transfer_lines`
--

DROP TABLE IF EXISTS `stock_transfer_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_transfer_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `transfer_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_legacy_stock_transfer_lines_transfer` (`transfer_id`),
  KEY `idx_stock_transfer_lines_product_transfer` (`product_id`,`transfer_id`),
  CONSTRAINT `fk_legacy_stock_transfer_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_legacy_stock_transfer_lines_transfer` FOREIGN KEY (`transfer_id`) REFERENCES `stock_transfers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_transfer_lines`
--

LOCK TABLES `stock_transfer_lines` WRITE;
/*!40000 ALTER TABLE `stock_transfer_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_transfer_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stock_transfers`
--

DROP TABLE IF EXISTS `stock_transfers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stock_transfers` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `transfer_number` varchar(30) DEFAULT NULL,
  `from_store_id` bigint NOT NULL,
  `to_store_id` bigint NOT NULL,
  `status` varchar(20) NOT NULL,
  `notes` text,
  `completed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `transfer_number` (`transfer_number`),
  KEY `fk_legacy_stock_transfers_from_store` (`from_store_id`),
  KEY `fk_legacy_stock_transfers_to_store` (`to_store_id`),
  CONSTRAINT `fk_legacy_stock_transfers_from_store` FOREIGN KEY (`from_store_id`) REFERENCES `stores` (`id`),
  CONSTRAINT `fk_legacy_stock_transfers_to_store` FOREIGN KEY (`to_store_id`) REFERENCES `stores` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stock_transfers`
--

LOCK TABLES `stock_transfers` WRITE;
/*!40000 ALTER TABLE `stock_transfers` DISABLE KEYS */;
/*!40000 ALTER TABLE `stock_transfers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stocks`
--

DROP TABLE IF EXISTS `stocks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stocks` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `product_id` bigint NOT NULL,
  `quantity` int NOT NULL DEFAULT '0',
  `fifo_value` decimal(18,2) NOT NULL DEFAULT '0.00',
  `last_adjusted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `product_id` (`product_id`),
  KEY `idx_product_id` (`product_id`),
  CONSTRAINT `fk_stocks_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stocks`
--

LOCK TABLES `stocks` WRITE;
/*!40000 ALTER TABLE `stocks` DISABLE KEYS */;
/*!40000 ALTER TABLE `stocks` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `stores`
--

DROP TABLE IF EXISTS `stores`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `stores` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `stores`
--

LOCK TABLES `stores` WRITE;
/*!40000 ALTER TABLE `stores` DISABLE KEYS */;
INSERT INTO `stores` VALUES (1,'Main Store','Phnom Penh, Cambodia','+855 23 123 456','2026-10-03 04:08:48','2026-10-03 04:08:48');
/*!40000 ALTER TABLE `stores` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_catalog_items`
--

DROP TABLE IF EXISTS `supplier_catalog_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_catalog_items` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `supplier_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `supplier_sku` varchar(80) DEFAULT NULL,
  `purchase_unit_id` bigint DEFAULT NULL,
  `last_cost` decimal(18,2) DEFAULT NULL,
  `lead_time_days` int DEFAULT NULL,
  `minimum_order_quantity` decimal(18,2) DEFAULT NULL,
  `pack_size` decimal(18,2) DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_supplier_catalog_product` (`product_id`),
  KEY `fk_supplier_catalog_unit` (`purchase_unit_id`),
  KEY `idx_supplier_catalog_items_supplier` (`supplier_id`),
  CONSTRAINT `fk_supplier_catalog_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`),
  CONSTRAINT `fk_supplier_catalog_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`),
  CONSTRAINT `fk_supplier_catalog_unit` FOREIGN KEY (`purchase_unit_id`) REFERENCES `units` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_catalog_items`
--

LOCK TABLES `supplier_catalog_items` WRITE;
/*!40000 ALTER TABLE `supplier_catalog_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_catalog_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_invoice_lines`
--

DROP TABLE IF EXISTS `supplier_invoice_lines`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_invoice_lines` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `supplier_invoice_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `quantity` decimal(18,2) NOT NULL,
  `unit_cost` decimal(18,2) NOT NULL,
  `line_total` decimal(18,2) NOT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_supplier_invoice_lines_invoice` (`supplier_invoice_id`),
  KEY `idx_supplier_invoice_lines_product_invoice` (`product_id`,`supplier_invoice_id`),
  CONSTRAINT `fk_supplier_invoice_lines_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `supplier_invoices` (`id`),
  CONSTRAINT `fk_supplier_invoice_lines_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_invoice_lines`
--

LOCK TABLES `supplier_invoice_lines` WRITE;
/*!40000 ALTER TABLE `supplier_invoice_lines` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_invoice_lines` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_invoices`
--

DROP TABLE IF EXISTS `supplier_invoices`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_invoices` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `supplier_id` bigint NOT NULL,
  `purchase_order_id` bigint DEFAULT NULL,
  `goods_receipt_id` bigint DEFAULT NULL,
  `status` varchar(40) NOT NULL,
  `invoice_number` varchar(120) NOT NULL,
  `invoice_date` date NOT NULL,
  `due_date` date DEFAULT NULL,
  `subtotal` decimal(18,2) NOT NULL,
  `tax_amount` decimal(18,2) NOT NULL,
  `total_amount` decimal(18,2) NOT NULL,
  `paid_amount` decimal(18,2) NOT NULL DEFAULT '0.00',
  `outstanding_amount` decimal(18,2) NOT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `store_id` bigint DEFAULT NULL,
  `stock_applied` bit(1) NOT NULL DEFAULT b'0',
  PRIMARY KEY (`id`),
  KEY `fk_supplier_invoices_po` (`purchase_order_id`),
  KEY `fk_supplier_invoices_grn` (`goods_receipt_id`),
  KEY `fk_supplier_invoices_store` (`store_id`),
  KEY `idx_supplier_invoices_supplier_status_date` (`supplier_id`,`status`,`invoice_date`),
  KEY `idx_supplier_invoices_date_id` (`invoice_date`,`id`),
  KEY `idx_supplier_invoices_due_status` (`due_date`,`status`),
  KEY `idx_supplier_invoices_due_invoice_id` (`due_date`,`invoice_date`,`id`),
  KEY `idx_supplier_invoices_created_id` (`created_at`,`id`),
  CONSTRAINT `fk_supplier_invoices_grn` FOREIGN KEY (`goods_receipt_id`) REFERENCES `goods_receipts` (`id`),
  CONSTRAINT `fk_supplier_invoices_po` FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders` (`id`),
  CONSTRAINT `fk_supplier_invoices_store` FOREIGN KEY (`store_id`) REFERENCES `stores` (`id`),
  CONSTRAINT `fk_supplier_invoices_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_invoices`
--

LOCK TABLES `supplier_invoices` WRITE;
/*!40000 ALTER TABLE `supplier_invoices` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_invoices` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_payments`
--

DROP TABLE IF EXISTS `supplier_payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_payments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `supplier_invoice_id` bigint NOT NULL,
  `amount` decimal(18,2) NOT NULL,
  `paid_at` timestamp NOT NULL,
  `reference` varchar(120) DEFAULT NULL,
  `payment_method` varchar(60) DEFAULT NULL,
  `status` varchar(40) NOT NULL,
  `notes` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_supplier_payments_paid_id` (`paid_at`,`id`),
  KEY `idx_supplier_payments_invoice_paid` (`supplier_invoice_id`,`paid_at`),
  CONSTRAINT `fk_supplier_payments_invoice` FOREIGN KEY (`supplier_invoice_id`) REFERENCES `supplier_invoices` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_payments`
--

LOCK TABLES `supplier_payments` WRITE;
/*!40000 ALTER TABLE `supplier_payments` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_payments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `suppliers`
--

DROP TABLE IF EXISTS `suppliers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `suppliers` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `email` varchar(150) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `contact_person` varchar(120) DEFAULT NULL,
  `payment_terms` varchar(120) DEFAULT NULL,
  `lead_time_days` int DEFAULT NULL,
  `tax_id` varchar(80) DEFAULT NULL,
  `default_currency` varchar(12) NOT NULL DEFAULT 'KHR',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `notes` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `suppliers`
--

LOCK TABLES `suppliers` WRITE;
/*!40000 ALTER TABLE `suppliers` DISABLE KEYS */;
/*!40000 ALTER TABLE `suppliers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `system_settings`
--

DROP TABLE IF EXISTS `system_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_settings` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `setting_key` varchar(80) NOT NULL,
  `setting_value` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_system_settings_key` (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `system_settings`
--

LOCK TABLES `system_settings` WRITE;
/*!40000 ALTER TABLE `system_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `system_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tables`
--

DROP TABLE IF EXISTS `tables`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tables` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `table_number` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `display_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'AVAILABLE',
  `capacity` int NOT NULL DEFAULT '4',
  `section` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `created_by_id` bigint DEFAULT NULL,
  `updated_by_id` bigint DEFAULT NULL,
  `qr_token` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `table_number` (`table_number`),
  UNIQUE KEY `idx_tables_qr_token` (`qr_token`),
  KEY `idx_tables_table_number` (`table_number`),
  KEY `idx_tables_status` (`status`),
  KEY `idx_tables_section` (`section`),
  KEY `idx_tables_is_active` (`is_active`),
  KEY `created_by_id` (`created_by_id`),
  KEY `updated_by_id` (`updated_by_id`),
  CONSTRAINT `tables_ibfk_1` FOREIGN KEY (`created_by_id`) REFERENCES `users` (`id`),
  CONSTRAINT `tables_ibfk_2` FOREIGN KEY (`updated_by_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tables`
--

LOCK TABLES `tables` WRITE;
/*!40000 ALTER TABLE `tables` DISABLE KEYS */;
INSERT INTO `tables` VALUES (1,'T1','Table 1','AVAILABLE',4,'INDOOR',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(2,'T2','Table 2','AVAILABLE',4,'INDOOR',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(3,'T3','Table 3','AVAILABLE',4,'INDOOR',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(4,'T4','Table 4','AVAILABLE',6,'INDOOR',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(5,'T5','Table 5','AVAILABLE',6,'INDOOR',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(6,'O1','Outdoor 1','AVAILABLE',4,'OUTDOOR',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(7,'O2','Outdoor 2','AVAILABLE',4,'OUTDOOR',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(8,'V1','VIP Table','AVAILABLE',8,'VIP',NULL,1,'2026-10-03 04:08:49',NULL,NULL,NULL,NULL),(9,'T6','Table 6','AVAILABLE',2,'INDOOR','Window seat',1,'2026-10-03 04:08:57',NULL,NULL,NULL,NULL),(10,'T7','Table 7','AVAILABLE',2,'INDOOR','Window seat',1,'2026-10-03 04:08:57',NULL,NULL,NULL,NULL),(11,'T8','Table 8','AVAILABLE',4,'INDOOR',NULL,1,'2026-10-03 04:08:57',NULL,NULL,NULL,NULL),(12,'B1','Bar 1','AVAILABLE',2,'BAR','Bar counter seat',1,'2026-10-03 04:08:57',NULL,NULL,NULL,NULL),(13,'B2','Bar 2','AVAILABLE',2,'BAR','Bar counter seat',1,'2026-10-03 04:08:57',NULL,NULL,NULL,NULL),(14,'O3','Outdoor 3','AVAILABLE',6,'OUTDOOR','Garden area',1,'2026-10-03 04:08:57',NULL,NULL,NULL,NULL),(15,'V2','VIP Room 2','AVAILABLE',10,'VIP','Large private room',1,'2026-10-03 04:08:57',NULL,NULL,NULL,NULL);
/*!40000 ALTER TABLE `tables` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ticket_operation_log`
--

DROP TABLE IF EXISTS `ticket_operation_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ticket_operation_log` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ticket_id` bigint NOT NULL,
  `action` varchar(40) NOT NULL,
  `actor_user_id` bigint DEFAULT NULL,
  `idempotency_key` varchar(120) DEFAULT NULL,
  `payload_json` longtext,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_ticket_operation_actor` (`actor_user_id`),
  KEY `idx_ticket_operation_ticket` (`ticket_id`,`created_at`),
  KEY `idx_ticket_operation_idempotency` (`action`,`idempotency_key`),
  CONSTRAINT `fk_ticket_operation_actor` FOREIGN KEY (`actor_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_ticket_operation_ticket` FOREIGN KEY (`ticket_id`) REFERENCES `sales` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ticket_operation_log`
--

LOCK TABLES `ticket_operation_log` WRITE;
/*!40000 ALTER TABLE `ticket_operation_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `ticket_operation_log` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `transactions`
--

DROP TABLE IF EXISTS `transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `transactions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `payment_id` bigint NOT NULL,
  `transaction_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `transaction_date` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `amount` decimal(18,2) NOT NULL,
  `status` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `gateway_transaction_id` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gateway_response_code` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gateway_response_message` text COLLATE utf8mb4_unicode_ci,
  `processor_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `last_four_digits` varchar(4) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `card_brand` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `auth_code` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_transactions_payment` (`payment_id`),
  KEY `idx_transactions_type` (`transaction_type`),
  KEY `idx_transactions_status` (`status`),
  KEY `idx_transactions_gateway_id` (`gateway_transaction_id`),
  KEY `idx_transactions_created_at` (`transaction_date`),
  CONSTRAINT `fk_transactions_payment` FOREIGN KEY (`payment_id`) REFERENCES `payments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_transaction_status` CHECK ((`status` in (_utf8mb4'PENDING',_utf8mb4'SUCCESS',_utf8mb4'FAILED',_utf8mb4'DECLINED',_utf8mb4'EXPIRED'))),
  CONSTRAINT `chk_transaction_type` CHECK ((`transaction_type` in (_utf8mb4'AUTHORIZATION',_utf8mb4'CAPTURE',_utf8mb4'REFUND',_utf8mb4'VOID',_utf8mb4'SETTLEMENT')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `transactions`
--

LOCK TABLES `transactions` WRITE;
/*!40000 ALTER TABLE `transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `units`
--

DROP TABLE IF EXISTS `units`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `units` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `code` varchar(40) NOT NULL,
  `name` varchar(120) NOT NULL,
  `name_en` varchar(120) NOT NULL,
  `name_km` varchar(120) NOT NULL,
  `symbol` varchar(20) NOT NULL,
  `base_unit_group` varchar(60) NOT NULL,
  `base_unit_id` bigint DEFAULT NULL,
  `is_base_unit` tinyint(1) NOT NULL DEFAULT '1',
  `conversion_factor` decimal(18,6) NOT NULL DEFAULT '1.000000',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `fk_units_base_unit` (`base_unit_id`),
  CONSTRAINT `fk_units_base_unit` FOREIGN KEY (`base_unit_id`) REFERENCES `units` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `units`
--

LOCK TABLES `units` WRITE;
/*!40000 ALTER TABLE `units` DISABLE KEYS */;
INSERT INTO `units` VALUES (1,'EACH','Each','Each','ឯកតា','ea','COUNT',NULL,1,1.000000,1),(2,'BOX','Box','Box','ប្រអប់','box','COUNT',NULL,1,1.000000,1),(3,'CASE','Case','Case','កេស','case','COUNT',NULL,1,1.000000,1),(4,'PACK','Pack','Pack','កញ្ចប់','pack','COUNT',NULL,1,1.000000,1),(5,'BOTTLE','Bottle','Bottle','ដប','btl','COUNT',NULL,1,1.000000,1),(6,'KG','Kilogram','Kilogram','គីឡូក្រាម','kg','WEIGHT',NULL,1,1.000000,1),(7,'G','Gram','Gram','ក្រាម','g','WEIGHT',6,0,0.001000,1),(8,'L','Liter','Liter','លីត្រ','l','VOLUME',NULL,1,1.000000,1),(9,'ML','Milliliter','Milliliter','មីលីលីត្រ','ml','VOLUME',8,0,0.001000,1);
/*!40000 ALTER TABLE `units` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_roles`
--

DROP TABLE IF EXISTS `user_roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_roles` (
  `user_id` bigint NOT NULL,
  `role_id` bigint NOT NULL,
  PRIMARY KEY (`user_id`,`role_id`),
  KEY `fk_user_roles_role` (`role_id`),
  CONSTRAINT `fk_user_roles_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_user_roles_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_roles`
--

LOCK TABLES `user_roles` WRITE;
/*!40000 ALTER TABLE `user_roles` DISABLE KEYS */;
INSERT INTO `user_roles` VALUES (1,1),(2,2),(3,3),(4,4),(5,5);
/*!40000 ALTER TABLE `user_roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT NULL,
  `last_login_at` timestamp NULL DEFAULT NULL,
  `last_login_terminal` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `failed_login_attempts` int NOT NULL DEFAULT '0',
  `lockout_until` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  KEY `idx_email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'owner@kaknnea.local','$2a$10$wSr0RBFuDlX17/BqATEoseZLW.j74GsTVj7KV19HK.tyiPBCymlP.','Owner User','+855 10 123 001',1,'2026-10-03 04:08:46','2026-10-03 04:21:18','2026-10-03 04:21:18',NULL,0,NULL),(2,'manager@kaknnea.local','$2a$10$wSr0RBFuDlX17/BqATEoseZLW.j74GsTVj7KV19HK.tyiPBCymlP.','Manager User','+855 10 123 002',1,'2026-10-03 04:08:46',NULL,NULL,NULL,0,NULL),(3,'cashier@kaknnea.local','$2a$10$wSr0RBFuDlX17/BqATEoseZLW.j74GsTVj7KV19HK.tyiPBCymlP.','Cashier User','+855 10 123 003',1,'2026-10-03 04:08:46',NULL,NULL,NULL,0,NULL),(4,'accountant@kaknnea.local','$2a$10$wSr0RBFuDlX17/BqATEoseZLW.j74GsTVj7KV19HK.tyiPBCymlP.','Accountant User','+855 10 123 004',1,'2026-10-03 04:08:46',NULL,NULL,NULL,0,NULL),(5,'system.admin@kaknnea.local','$2a$10$wSr0RBFuDlX17/BqATEoseZLW.j74GsTVj7KV19HK.tyiPBCymlP.','System Admin','+855 10 123 000',1,'2026-10-03 04:08:59',NULL,NULL,NULL,0,NULL);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'phannyy'
--

--
-- Dumping routines for database 'phannyy'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-10-03  4:37:14
