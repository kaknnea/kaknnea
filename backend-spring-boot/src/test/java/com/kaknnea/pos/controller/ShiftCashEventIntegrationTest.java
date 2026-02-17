package com.kaknnea.pos.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kaknnea.pos.domain.Category;
import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.repository.CategoryRepository;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@TestPropertySource(locations = "classpath:application-test.properties")
class ShiftCashEventIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private ProductRepository productRepository;

    private Product product;

    @BeforeEach
    void setUp() {
        User actor = userRepository.findByEmail("owner@kaknnea.local").orElseGet(() -> {
            User u = new User();
            u.setEmail("owner@kaknnea.local");
            u.setPasswordHash("test-hash");
            u.setFullName("Owner Test");
            u.setActive(true);
            return userRepository.save(u);
        });

        Category category = new Category();
        category.setNameEn("Cash Event Category");
        category.setNameKm("Cash Event Category");
        category.setActive(true);
        category = categoryRepository.save(category);

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        Product p = new Product();
        p.setSku("CASH-EVT-" + suffix);
        p.setBarcode("BAR-CASH-EVT-" + suffix);
        p.setNameEn("Cash Event Product");
        p.setNameKm("Cash Event Product");
        p.setPrice(new BigDecimal("10.00"));
        p.setCost(new BigDecimal("4.00"));
        p.setActive(true);
        p.setTrackInventory(false);
        p.setCategory(category);
        product = productRepository.save(p);
    }

    @Test
    @WithMockUser(username = "owner@kaknnea.local", authorities = {
            "PERM_SHIFT_MANAGE", "PERM_POS_SALE", "PERM_POS_REFUND"
    })
    void cashEvents_areRecordedForManualAndSaleFlows() throws Exception {
        // Open shift.
        MvcResult openShiftResult = mockMvc.perform(post("/api/shifts/open")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"openingCash\":200.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andReturn();

        Long shiftId = asLong(openShiftResult.getResponse().getContentAsString(), "id");

        // Manual drawer event.
        mockMvc.perform(post("/api/shifts/" + shiftId + "/cash-events")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"OPEN_DRAWER\",\"amount\":0.00,\"reason\":\"Manual open\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("OPEN_DRAWER"));

        // Create sale.
        String createSaleJson = """
                {
                  "taxRate": 0.10,
                  "invoiceDiscount": 0.00,
                  "clientRef": "cash-event-test-1",
                  "lines": [
                    {
                      "productId": %d,
                      "quantity": 1,
                      "unitPrice": 10.00,
                      "lineDiscount": 0.00
                    }
                  ]
                }
                """.formatted(product.getId());

        MvcResult createSaleResult = mockMvc.perform(post("/api/pos/sales")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createSaleJson))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andReturn();

        Long saleId = asLong(createSaleResult.getResponse().getContentAsString(), "id");

        // Pay sale with CASH, should produce SALE_CASH.
        mockMvc.perform(post("/api/pos/sales/" + saleId + "/pay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"payments\":[{\"method\":\"CASH\",\"amount\":11.00}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"));

        // Refund part with CASH, should produce REFUND_CASH.
        mockMvc.perform(post("/api/pos/sales/" + saleId + "/refund")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":5.00,\"method\":\"CASH\",\"reason\":\"Test refund\"}"))
                .andExpect(status().isOk());

        // Verify shift cash events include expected types.
        mockMvc.perform(get("/api/shifts/" + shiftId + "/cash-events"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].type", hasItem("OPEN_SHIFT")))
                .andExpect(jsonPath("$[*].type", hasItem("OPEN_DRAWER")))
                .andExpect(jsonPath("$[*].type", hasItem("SALE_CASH")))
                .andExpect(jsonPath("$[*].type", hasItem("REFUND_CASH")));
    }

    @Test
    @WithMockUser(username = "owner@kaknnea.local", authorities = {
            "PERM_SHIFT_MANAGE", "PERM_POS_SALE"
    })
    void salesList_supportsStatusShiftDateAndQueryFilters() throws Exception {
        MvcResult openShiftResult = mockMvc.perform(post("/api/shifts/open")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"openingCash\":100.00}"))
                .andExpect(status().isOk())
                .andReturn();

        Long shiftId = asLong(openShiftResult.getResponse().getContentAsString(), "id");

        String createSaleJson = """
                {
                  "taxRate": 0.10,
                  "invoiceDiscount": 0.00,
                  "clientRef": "%s",
                  "lines": [
                    {
                      "productId": %d,
                      "quantity": 1,
                      "unitPrice": 10.00,
                      "lineDiscount": 0.00
                    }
                  ]
                }
                """;

        Long paidSaleId = asLong(mockMvc.perform(post("/api/pos/sales")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createSaleJson.formatted("sales-filter-test-paid", product.getId())))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "id");

        Long openSaleId = asLong(mockMvc.perform(post("/api/pos/sales")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createSaleJson.formatted("sales-filter-test-open", product.getId())))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(), "id");

        mockMvc.perform(post("/api/pos/sales/" + paidSaleId + "/pay")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"payments\":[{\"method\":\"CASH\",\"amount\":11.00}]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"));

        String from = Instant.now().minusSeconds(3600).toString();
        String to = Instant.now().plusSeconds(3600).toString();

        mockMvc.perform(get("/api/pos/sales")
                        .param("status", "PAID")
                        .param("shiftId", shiftId.toString())
                        .param("dateFrom", from)
                        .param("dateTo", to))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].status", hasItem("PAID")))
                .andExpect(jsonPath("$[*].id", hasItem(paidSaleId.intValue())))
                .andExpect(jsonPath("$[*].id", not(hasItem(openSaleId.intValue()))));

        mockMvc.perform(get("/api/pos/sales")
                        .param("query", paidSaleId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(paidSaleId.intValue())))
                .andExpect(jsonPath("$[*].id", not(hasItem(openSaleId.intValue()))));
    }

    private Long asLong(String json, String key) throws Exception {
        JsonNode root = objectMapper.readTree(json);
        return root.get(key).asLong();
    }
}
