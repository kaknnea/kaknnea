package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.Category;
import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.ProductImage;
import com.kaknnea.pos.dto.ProductDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.mapper.ProductMapper;
import com.kaknnea.pos.repository.CategoryRepository;
import com.kaknnea.pos.repository.ProductImageRepository;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.kaknnea.pos.util.SecurityUtil;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class ProductService {
        private final ProductRepository productRepository;
        private final CategoryRepository categoryRepository;
        // Removed unused field: productImageRepository
        private final ProductMapper productMapper;
        private final AuditService auditService;
        private final UserRepository userRepository;

        @PersistenceContext
        private EntityManager entityManager;

        public ProductService(ProductRepository productRepository, CategoryRepository categoryRepository,
                        ProductImageRepository productImageRepository, ProductMapper productMapper,
                        AuditService auditService, UserRepository userRepository) {
                this.productRepository = productRepository;
                this.categoryRepository = categoryRepository;
                // Removed assignment for unused productImageRepository
                this.productMapper = productMapper;
                this.auditService = auditService;
                this.userRepository = userRepository;
        }

        public Page<ProductDtos.ProductResponse> search(String q, Long categoryId, Pageable pageable) {
                Page<Product> page;
                if (categoryId != null) {
                        page = productRepository
                                        .findByCategoryIdAndNameEnContainingIgnoreCaseOrCategoryIdAndNameKmContainingIgnoreCase(
                                                        categoryId, q, categoryId, q, pageable);
                } else {
                        page = productRepository.findByNameEnContainingIgnoreCaseOrNameKmContainingIgnoreCase(q, q,
                                        pageable);
                }
                return page.map(productMapper::toResponse);
        }

        @Transactional
        public ProductDtos.ProductResponse create(ProductDtos.ProductRequest request) {
                Product product = new Product();
                apply(product, request);
                Product saved = productRepository.save(product);
                var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
                auditService.log(actor, "PRODUCT_CREATE", "Product", String.valueOf(saved.getId()), null, saved);
                return productMapper.toResponse(saved);
        }

        @Transactional
        public ProductDtos.ProductResponse update(Long id, ProductDtos.ProductRequest request) {
                Product product = productRepository.findById(id)
                                .orElseThrow(() -> new ApiException("Product not found"));
                Product before = new Product();
                before.setId(product.getId());
                before.setSku(product.getSku());
                before.setBarcode(product.getBarcode());
                before.setNameEn(product.getNameEn());
                before.setNameKm(product.getNameKm());
                before.setImageUrl(product.getImageUrl());
                before.setCost(product.getCost());
                before.setPrice(product.getPrice());
                before.setActive(product.isActive());
                before.setTrackInventory(product.isTrackInventory());
                apply(product, request);
                Product saved = productRepository.save(product);
                var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
                auditService.log(actor, "PRODUCT_UPDATE", "Product", String.valueOf(saved.getId()), before, saved);
                return productMapper.toResponse(saved);
        }

        @Transactional
        public void delete(Long id) {
                Product product = productRepository.findById(id)
                                .orElseThrow(() -> new ApiException("Product not found"));
                var actor = userRepository.findByEmail(SecurityUtil.currentUsername()).orElse(null);
                auditService.log(actor, "PRODUCT_DELETE", "Product", String.valueOf(product.getId()), product, null);
                productRepository.delete(product);
        }

        @Transactional
        public ProductDtos.SampleSeedResponse seedSampleProducts(ProductDtos.SampleSeedRequest request) {
                String businessType = request != null && request.getBusinessType() != null
                                ? request.getBusinessType().trim().toUpperCase(Locale.ROOT)
                                : "";
                if (businessType.isBlank()) {
                        throw new ApiException("Business type is required");
                }

                if (request != null && Boolean.TRUE.equals(request.getResetAll())) {
                        resetAllCommerceData();
                }

                SeedPlan plan = buildSeedPlan(businessType);
                if (plan == null) {
                        throw new ApiException("Unsupported business type");
                }

                AtomicInteger categoriesCreated = new AtomicInteger(0);
                AtomicInteger productsCreated = new AtomicInteger(0);
                Map<String, Category> categoryMap = new HashMap<>();

                for (String categoryNameEn : plan.categories) {
                        Category category = categoryRepository.findFirstByNameEnIgnoreCase(categoryNameEn)
                                        .orElseGet(() -> {
                                                Category created = new Category();
                                                created.setNameEn(categoryNameEn);
                                                created.setNameKm(plan.categoryKmNames.getOrDefault(categoryNameEn,
                                                                categoryNameEn));
                                                created.setActive(true);
                                                categoriesCreated.incrementAndGet();
                                                return categoryRepository.save(created);
                                        });
                        categoryMap.put(categoryNameEn, category);
                }

                for (SeedProduct item : plan.products) {
                        if (productRepository.findFirstBySku(item.sku).isPresent()) {
                                continue;
                        }
                        Category category = categoryMap.get(item.categoryNameEn);
                        if (category == null) {
                                continue;
                        }
                        Product product = new Product();
                        product.setSku(item.sku);
                        product.setBarcode(item.barcode);
                        product.setNameEn(item.nameEn);
                        product.setNameKm(item.nameKm);
                        product.setCost(item.cost);
                        product.setPrice(item.price);
                        product.setActive(true);
                        product.setCategory(category);
                        productRepository.save(product);
                        productsCreated.incrementAndGet();
                }

                ProductDtos.SampleSeedResponse response = new ProductDtos.SampleSeedResponse();
                response.setBusinessType(businessType);
                response.setCategoriesCreated(categoriesCreated.get());
                response.setProductsCreated(productsCreated.get());
                return response;
        }

        private void resetAllCommerceData() {
                entityManager.createNativeQuery("SET FOREIGN_KEY_CHECKS=0").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM payment_audit_log").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM transactions").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM payments").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM sale_discounts").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM sale_lines").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM sale_items").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM sales").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM cart_items").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM carts").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM stock_movements").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM stock_items").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM stocks").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM product_images").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM product_modifier_groups").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM products").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM categories").executeUpdate();
                entityManager.createNativeQuery("DELETE FROM customer_credit_accounts").executeUpdate();
                entityManager.createNativeQuery("UPDATE customers SET credit_balance = 0").executeUpdate();
                entityManager.createNativeQuery("SET FOREIGN_KEY_CHECKS=1").executeUpdate();
        }

        private SeedPlan buildSeedPlan(String businessType) {
                switch (businessType) {
                        case "COFFEE_SHOP":
                                return SeedPlan.coffeeShop();
                        case "RESTAURANT":
                                return SeedPlan.restaurant();
                        case "MART":
                                return SeedPlan.mart();
                        default:
                                return null;
                }
        }

        private void apply(Product product, ProductDtos.ProductRequest request) {
                product.setSku(request.getSku());
                product.setBarcode(request.getBarcode());
                product.setNameEn(request.getNameEn());
                product.setNameKm(request.getNameKm());
                product.setImageUrl(request.getImageUrl());
                product.setCost(request.getCost());
                product.setPrice(request.getPrice());
                product.setActive(request.isActive());
                product.setTrackInventory(request.isTrackInventory());
                if (request.getCategoryId() == null) {
                        throw new ApiException("Category is required");
                }
                Category category = categoryRepository.findById(request.getCategoryId())
                                .orElseThrow(() -> new ApiException("Category not found"));
                product.setCategory(category);
                applyImages(product, request);
        }

        private static final class SeedPlan {
                private final List<String> categories;
                private final Map<String, String> categoryKmNames;
                private final List<SeedProduct> products;

                private SeedPlan(List<String> categories, Map<String, String> categoryKmNames,
                                List<SeedProduct> products) {
                        this.categories = categories;
                        this.categoryKmNames = categoryKmNames;
                        this.products = products;
                }

                private static SeedPlan coffeeShop() {
                        Map<String, String> categoryKm = new HashMap<>();
                        categoryKm.put("Coffee", "កាហ្វេ");
                        categoryKm.put("Tea", "តែ");
                        categoryKm.put("Bakery", "នំ");
                        categoryKm.put("Snacks", "អាហារសម្រន់");
                        List<String> categories = List.of("Coffee", "Tea", "Bakery", "Snacks");
                        List<SeedProduct> products = new ArrayList<>();
                        products.add(new SeedProduct("CS-COF-001", "880000001", "Americano (Hot)", "អាមេរិកាណូ ក្តៅ",
                                        "Coffee",
                                        new BigDecimal("5000"), new BigDecimal("9000")));
                        products.add(new SeedProduct("CS-COF-002", "880000002", "Americano (Iced)",
                                        "អាមេរិកាណូ ត្រជាក់", "Coffee",
                                        new BigDecimal("5500"), new BigDecimal("10000")));
                        products.add(new SeedProduct("CS-COF-003", "880000003", "Latte (Hot)", "ឡាតេ ក្តៅ", "Coffee",
                                        new BigDecimal("7000"), new BigDecimal("12000")));
                        products.add(new SeedProduct("CS-COF-004", "880000004", "Latte (Iced)", "ឡាតេ ត្រជាក់",
                                        "Coffee",
                                        new BigDecimal("7500"), new BigDecimal("13000")));
                        products.add(new SeedProduct("CS-COF-005", "880000005", "Cappuccino (Hot)", "កាពូជីណូ ក្តៅ",
                                        "Coffee",
                                        new BigDecimal("7000"), new BigDecimal("12000")));
                        products.add(new SeedProduct("CS-COF-006", "880000006", "Cappuccino (Iced)", "កាពូជីណូ ត្រជាក់",
                                        "Coffee",
                                        new BigDecimal("7500"), new BigDecimal("13000")));
                        products.add(new SeedProduct("CS-COF-007", "880000007", "Mocha (Hot)", "ម៉ូកា ក្តៅ", "Coffee",
                                        new BigDecimal("7500"), new BigDecimal("13000")));
                        products.add(new SeedProduct("CS-COF-008", "880000008", "Mocha (Iced)", "ម៉ូកា ត្រជាក់",
                                        "Coffee",
                                        new BigDecimal("8000"), new BigDecimal("14000")));
                        products.add(
                                        new SeedProduct("CS-COF-009", "880000009", "Espresso (Single)",
                                                        "អេសប្រេសសូ (ស៊ីងគល)", "Coffee",
                                                        new BigDecimal("3500"), new BigDecimal("6000")));
                        products.add(new SeedProduct("CS-COF-010", "880000010", "Espresso (Double)", "អេសប្រេសសូ (ដបល)",
                                        "Coffee",
                                        new BigDecimal("4500"), new BigDecimal("8000")));
                        products.add(new SeedProduct("CS-COF-011", "880000011", "Caramel Macchiato (Hot)",
                                        "ម៉ាគ្យាតូការ៉ាមែល ក្តៅ",
                                        "Coffee",
                                        new BigDecimal("8000"), new BigDecimal("13000")));
                        products.add(new SeedProduct("CS-COF-012", "880000012", "Caramel Macchiato (Iced)",
                                        "ម៉ាគ្យាតូការ៉ាមែល ត្រជាក់", "Coffee",
                                        new BigDecimal("8500"), new BigDecimal("14000")));
                        products.add(new SeedProduct("CS-TEA-001", "880000013", "Milk Tea", "តែដោះគោ", "Tea",
                                        new BigDecimal("6000"), new BigDecimal("10000")));
                        products.add(new SeedProduct("CS-TEA-002", "880000014", "Lemon Tea", "តែលេមុន", "Tea",
                                        new BigDecimal("5000"), new BigDecimal("8000")));
                        products.add(new SeedProduct("CS-BAK-001", "880000015", "Croissant", "នំក្រូសង់", "Bakery",
                                        new BigDecimal("4000"), new BigDecimal("7000")));
                        products.add(new SeedProduct("CS-BAK-002", "880000016", "Chocolate Muffin", "នំម៉ាហ្វាំងសូកូឡា",
                                        "Bakery",
                                        new BigDecimal("4500"), new BigDecimal("8000")));
                        products.add(new SeedProduct("CS-SNK-001", "880000017", "French Fries", "ដំឡូងបំពង", "Snacks",
                                        new BigDecimal("5000"), new BigDecimal("9000")));
                        return new SeedPlan(categories, categoryKm, products);
                }

                private static SeedPlan restaurant() {
                        Map<String, String> categoryKm = new HashMap<>();
                        categoryKm.put("Appetizers", "មុខម្ហូបចាប់ផ្តើម");
                        categoryKm.put("Main Dishes", "មុខម្ហូបចម្បង");
                        categoryKm.put("Drinks", "ភេសជ្ជៈ");
                        categoryKm.put("Desserts", "បង្អែម");
                        List<String> categories = List.of("Appetizers", "Main Dishes", "Drinks", "Desserts");
                        List<SeedProduct> products = new ArrayList<>();
                        products.add(new SeedProduct("RS-APP-001", "881000001", "Spring Rolls", "នំប៉ាវចៀន",
                                        "Appetizers",
                                        new BigDecimal("7000"), new BigDecimal("12000")));
                        products.add(new SeedProduct("RS-APP-002", "881000002", "Papaya Salad", "សាឡាត់ប៉ាពាយ",
                                        "Appetizers",
                                        new BigDecimal("6000"), new BigDecimal("10000")));
                        products.add(new SeedProduct("RS-MAIN-001", "881000003", "Beef Lok Lak", "ឡុកឡាក់សាច់គោ",
                                        "Main Dishes",
                                        new BigDecimal("17000"), new BigDecimal("28000")));
                        products.add(new SeedProduct("RS-MAIN-002", "881000004", "Fried Rice", "បាយឆា", "Main Dishes",
                                        new BigDecimal("9000"), new BigDecimal("15000")));
                        products.add(new SeedProduct("RS-DRK-001", "881000005", "Iced Coffee", "កាហ្វេទឹកកក", "Drinks",
                                        new BigDecimal("4000"), new BigDecimal("8000")));
                        products.add(new SeedProduct("RS-DRK-002", "881000006", "Fresh Coconut", "ទឹកដូងស្រស់",
                                        "Drinks",
                                        new BigDecimal("5000"), new BigDecimal("9000")));
                        products.add(new SeedProduct("RS-DES-001", "881000007", "Sticky Rice with Mango",
                                        "បាយដំណើរជាមួយស្វាយ",
                                        "Desserts",
                                        new BigDecimal("8000"), new BigDecimal("14000")));
                        products.add(new SeedProduct("RS-DES-002", "881000008", "Fried Banana", "ចេកបំពង", "Desserts",
                                        new BigDecimal("4500"), new BigDecimal("8000")));
                        return new SeedPlan(categories, categoryKm, products);
                }

                private static SeedPlan mart() {
                        Map<String, String> categoryKm = new HashMap<>();
                        categoryKm.put("Grocery", "អំណាចផ្សារ");
                        categoryKm.put("Drinks", "ភេសជ្ជៈ");
                        categoryKm.put("Household", "សម្ភារៈផ្ទះ");
                        categoryKm.put("Snacks", "អាហារសម្រន់");
                        List<String> categories = List.of("Grocery", "Drinks", "Household", "Snacks");
                        List<SeedProduct> products = new ArrayList<>();
                        products.add(new SeedProduct("MT-GRC-001", "882000001", "Jasmine Rice 5kg",
                                        "អង្ករផ្កាម្លិះ ៥គក", "Grocery",
                                        new BigDecimal("12000"), new BigDecimal("17000")));
                        products.add(new SeedProduct("MT-GRC-002", "882000002", "Fish Sauce 750ml", "ទឹកត្រី ៧៥០មល",
                                        "Grocery",
                                        new BigDecimal("4500"), new BigDecimal("7000")));
                        products.add(new SeedProduct("MT-DRK-001", "882000003", "Bottled Water 1.5L", "ទឹកសុទ្ធ ១.៥ល",
                                        "Drinks",
                                        new BigDecimal("1200"), new BigDecimal("2500")));
                        products.add(new SeedProduct("MT-DRK-002", "882000004", "Soft Drink 330ml",
                                        "ភេសជ្ជៈកាណុង ៣៣០មល", "Drinks",
                                        new BigDecimal("2000"), new BigDecimal("4000")));
                        products.add(new SeedProduct("MT-HOM-001", "882000005", "Dish Soap 750ml", "ទឹកលាងចាន ៧៥០មល",
                                        "Household",
                                        new BigDecimal("5000"), new BigDecimal("8000")));
                        products.add(
                                        new SeedProduct("MT-HOM-002", "882000006", "Laundry Detergent 1kg",
                                                        "សាប៊ូបោក ១គក", "Household",
                                                        new BigDecimal("7500"), new BigDecimal("12000")));
                        products.add(new SeedProduct("MT-SNK-001", "882000007", "Potato Chips", "ស្នាក់ដំឡូងកប់",
                                        "Snacks",
                                        new BigDecimal("2500"), new BigDecimal("5000")));
                        products.add(new SeedProduct("MT-SNK-002", "882000008", "Chocolate Bar", "សូកូឡា", "Snacks",
                                        new BigDecimal("2000"), new BigDecimal("4000")));
                        return new SeedPlan(categories, categoryKm, products);
                }
        }

        private static final class SeedProduct {
                private final String sku;
                private final String barcode;
                private final String nameEn;
                private final String nameKm;
                private final String categoryNameEn;
                private final BigDecimal cost;
                private final BigDecimal price;

                private SeedProduct(String sku, String barcode, String nameEn, String nameKm, String categoryNameEn,
                                BigDecimal cost, BigDecimal price) {
                        this.sku = sku;
                        this.barcode = barcode;
                        this.nameEn = nameEn;
                        this.nameKm = nameKm;
                        this.categoryNameEn = categoryNameEn;
                        this.cost = cost;
                        this.price = price;
                }
        }

        private void applyImages(Product product, ProductDtos.ProductRequest request) {
                product.getImages().clear();
                if (request.getImages() != null && !request.getImages().isEmpty()) {
                        for (ProductDtos.ProductImageRequest imageReq : request.getImages()) {
                                if (imageReq.getUrl() == null || imageReq.getUrl().isBlank())
                                        continue;
                                ProductImage image = new ProductImage();
                                image.setProduct(product);
                                image.setUrl(imageReq.getUrl());
                                image.setPrimaryImage(imageReq.isPrimary());
                                product.getImages().add(image);
                                if (imageReq.isPrimary()) {
                                        product.setImageUrl(imageReq.getUrl());
                                }
                        }
                        return;
                }

                if (request.getImageUrl() != null && !request.getImageUrl().isBlank()) {
                        ProductImage image = new ProductImage();
                        image.setProduct(product);
                        image.setUrl(request.getImageUrl());
                        image.setPrimaryImage(true);
                        product.getImages().add(image);
                }
        }
}
