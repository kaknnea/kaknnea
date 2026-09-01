package com.kaknnea.pos.controller;

import com.jayway.jsonpath.JsonPath;
import com.kaknnea.pos.domain.Category;
import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.RestaurantTable;
import com.kaknnea.pos.domain.Shift;
import com.kaknnea.pos.domain.User;
import com.kaknnea.pos.repository.CategoryRepository;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.ShiftRepository;
import com.kaknnea.pos.repository.TableRepository;
import com.kaknnea.pos.repository.UserRepository;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * End-to-end: "Table 5 has Order 101, Order 102, Order 103 — these
 * accumulate into one open bill for the dining session" — the exact
 * scenario from this task. Walks the real request path (real Spring
 * context, real DB, real staff auth) rather than just the service layer,
 * since this is exactly where a wiring mistake (a controller not exposing
 * the new field, a permission gap) would actually be caught.
 *
 * Uses waiter orders (`POST /api/pos/waiter-orders`) as the order source
 * throughout — each submission is deliberately its own Sale row sharing
 * one dining session (see WaiterOrderService), which is what makes "many
 * orders, one open bill" a real scenario to test in the first place.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@TestPropertySource(locations = "classpath:application-test.properties")
class DiningSessionOpenBillIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private TableRepository tableRepository;
    @Autowired
    private CategoryRepository categoryRepository;
    @Autowired
    private ProductRepository productRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private ShiftRepository shiftRepository;

    private RestaurantTable table;
    private Product coffee;
    private Product cake;

    @BeforeEach
    void setUp() {
        table = new RestaurantTable();
        table.setTableNumber("BILL-T-" + UUID.randomUUID().toString().substring(0, 8));
        table.setDisplayName("Table 5");
        table.setStatus("AVAILABLE");
        table.setIsActive(true);
        table = tableRepository.save(table);

        Category category = new Category();
        category.setNameEn("Drinks");
        category.setNameKm("ភេសជ្ជៈ");
        category.setActive(true);
        category = categoryRepository.save(category);

        String suffix = UUID.randomUUID().toString().substring(0, 8);
        coffee = new Product();
        coffee.setSku("BILL-SKU-A-" + suffix);
        coffee.setBarcode("BILL-BC-A-" + suffix);
        coffee.setNameEn("Bill Test Coffee " + suffix);
        coffee.setNameKm("កាហ្វេសាកល្បង");
        coffee.setPrice(new BigDecimal("2.50"));
        coffee.setCost(new BigDecimal("1.00"));
        coffee.setActive(true);
        coffee.setSellable(true);
        coffee.setCategory(category);
        coffee = productRepository.save(coffee);

        cake = new Product();
        cake.setSku("BILL-SKU-B-" + suffix);
        cake.setBarcode("BILL-BC-B-" + suffix);
        cake.setNameEn("Bill Test Cake " + suffix);
        cake.setNameKm("នំសាកល្បង");
        cake.setPrice(new BigDecimal("4.00"));
        cake.setCost(new BigDecimal("1.50"));
        cake.setActive(true);
        cake.setSellable(true);
        cake.setCategory(category);
        cake = productRepository.save(cake);

        // SaleService#pay requires an OPEN shift for the acting cashier
        // (see resolveShiftForSaleProcessing) — irrelevant to every test
        // except payingAnOrder_..., but harmless to open for all of them.
        User cashier = userRepository.findByEmail("cashier@kaknnea.local")
                .orElseThrow(() -> new IllegalStateException(
                        "Seeded cashier@kaknnea.local not found — is V2__seed.sql applied?"));
        Shift shift = new Shift();
        shift.setOpenedBy(cashier);
        shift.setStatus("OPEN");
        shift.setOpeningCash(BigDecimal.ZERO);
        shiftRepository.save(shift);
    }

    private long submitWaiterOrder(Product product, int quantity, String roundId) throws Exception {
        String body = """
                { "tableId": %d, "roundId": "%s", "items": [ { "productId": %d, "quantity": %d } ] }
                """.formatted(table.getId(), roundId, product.getId(), quantity);

        String response = mockMvc.perform(post("/api/pos/waiter-orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        return ((Number) JsonPath.read(response, "$.saleId")).longValue();
    }

    private void accept(long saleId) throws Exception {
        mockMvc.perform(post("/api/pos/sales/{id}/accept", saleId))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void threeOrdersForOneTable_accumulateIntoOneOpenBill_whileStayingSeparateOrders() throws Exception {
        long order101 = submitWaiterOrder(coffee, 2, "round-101"); // 5.00
        long order102 = submitWaiterOrder(cake, 1, "round-102"); // 4.00
        long order103 = submitWaiterOrder(coffee, 1, "round-103"); // 2.50 — left SUBMITTED

        accept(order101);
        accept(order102);
        // order103 deliberately left un-accepted — must not appear on the bill.

        mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                // Individual order history preserved: all three orders listed.
                .andExpect(jsonPath("$.orders", hasSize(3)))
                .andExpect(jsonPath("$.orders[0].saleId", is((int) order101)))
                .andExpect(jsonPath("$.orders[1].saleId", is((int) order102)))
                .andExpect(jsonPath("$.orders[2].saleId", is((int) order103)))
                // Open bill: only the two accepted orders' items, combined.
                .andExpect(jsonPath("$.openBill.items", hasSize(2)))
                .andExpect(jsonPath("$.openBill.items[0].saleId", is((int) order101)))
                .andExpect(jsonPath("$.openBill.items[0].productNameEn", is(coffee.getNameEn())))
                .andExpect(jsonPath("$.openBill.items[1].saleId", is((int) order102)))
                .andExpect(jsonPath("$.openBill.items[1].productNameEn", is(cake.getNameEn())))
                .andExpect(jsonPath("$.openBill.grandTotal", is(9.00)))
                .andExpect(jsonPath("$.openBill.balanceDue", is(9.00)));

        // Accepting the third order adds it to the open bill automatically
        // — no separate "add to bill" call needed.
        accept(order103);

        mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openBill.items", hasSize(3)))
                .andExpect(jsonPath("$.openBill.grandTotal", is(11.50)));
    }

    /**
     * Reproduces the reported bug: a cashier applies a whole-cart discount
     * to a ticket (POST /api/pos/open-tickets, e.g. the POS "Hold" button
     * after tapping a discount preset), and the table's bill — both before
     * and after payment — never showed it: the ticket's total was already
     * correctly reduced (see HeldTicketServiceTest's discount test), but
     * DiningSessionService#buildOpenBill built each ticket's displayed
     * discountAmount from Sale#getDiscountAmount() alone, which for a held
     * ticket is only the sum of per-line discounts and excludes the
     * separate invoiceDiscount entirely — so the receipt's Subtotal/Total
     * pair looked like it didn't add up, with nothing explaining why.
     */
    @Test
    @WithMockUser(username = "cashier@kaknnea.local",
            authorities = {"ROLE_CASHIER", "PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void heldTicketWithInvoiceDiscount_showsTheDiscountOnTheOpenBill_andOnThePaidReceipt() throws Exception {
        String holdBody = """
                { "status": "open", "tableName": "%s",
                  "cart": [ { "qty": 2, "unitPrice": 2.50, "product": { "id": %d, "price": 2.50 } } ],
                  "invoiceDiscount": 0.50 }
                """.formatted(table.getTableNumber(), coffee.getId()); // subtotal 5.00, discount 0.50 -> 4.50

        mockMvc.perform(post("/api/pos/open-tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(holdBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.invoiceDiscount", is(0.50)))
                .andExpect(jsonPath("$.total", is(4.50)));

        mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openBill.tickets", hasSize(1)))
                .andExpect(jsonPath("$.openBill.tickets[0].subtotal", is(5.00)))
                .andExpect(jsonPath("$.openBill.tickets[0].discountAmount", is(0.50)))
                .andExpect(jsonPath("$.openBill.tickets[0].grandTotal", is(4.50)))
                .andExpect(jsonPath("$.openBill.grandTotal", is(4.50)));

        long sessionId = activeSessionId();
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{ \"payments\": [ { \"method\": \"CASH\", \"amount\": 4.50 } ] }"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.grandTotal", is(4.50)))
                .andExpect(jsonPath("$.tickets", hasSize(1)))
                .andExpect(jsonPath("$.tickets[0].discountAmount", is(0.50)));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void resubmittingTheSameOrder_neverDuplicatesItsItemsOnTheBill() throws Exception {
        // A retried submission with the same roundId (e.g. a flaky
        // connection on the waiter's device) must not double the items —
        // WaiterOrderService's idempotency-key guard returns the original
        // sale instead of appending again.
        long firstAttempt = submitWaiterOrder(coffee, 2, "round-retry");
        long secondAttempt = submitWaiterOrder(coffee, 2, "round-retry");
        assertEquals(firstAttempt, secondAttempt, "a retried submission must return the same sale, not a new one");

        accept(firstAttempt);

        mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orders", hasSize(1)))
                .andExpect(jsonPath("$.openBill.items", hasSize(1)))
                .andExpect(jsonPath("$.openBill.grandTotal", is(5.00)));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void acceptingTheSameOrderTwice_neverDuplicatesItOnTheBill() throws Exception {
        long order101 = submitWaiterOrder(coffee, 1, "round-accept-twice");
        accept(order101);

        // Rejected by SaleService#accept's SUBMITTED-only guard.
        mockMvc.perform(post("/api/pos/sales/{id}/accept", order101))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.openBill.items", hasSize(1)))
                .andExpect(jsonPath("$.openBill.grandTotal", is(2.50)));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void payingAnOrder_removesItFromTheOpenBill_butKeepsItInOrderHistory() throws Exception {
        long order101 = submitWaiterOrder(coffee, 2, "round-pay-1"); // 5.00
        long order102 = submitWaiterOrder(cake, 1, "round-pay-2"); // 4.00
        accept(order101);
        accept(order102);

        String payBody = """
                { "payments": [ { "method": "CASH", "amount": 5.00 } ] }
                """;
        mockMvc.perform(post("/api/pos/sales/{id}/pay", order101)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("PAID")));

        mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                // Still both orders in history...
                .andExpect(jsonPath("$.orders", hasSize(2)))
                // ...but only the still-unpaid one on the open bill.
                .andExpect(jsonPath("$.openBill.items", hasSize(1)))
                .andExpect(jsonPath("$.openBill.items[0].saleId", is((int) order102)))
                .andExpect(jsonPath("$.openBill.grandTotal", is(4.00)));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void rejectedOrder_neverAppearsOnTheOpenBill() throws Exception {
        long order101 = submitWaiterOrder(coffee, 1, "round-reject");

        mockMvc.perform(post("/api/pos/sales/{id}/reject", order101))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orders", hasSize(1)))
                .andExpect(jsonPath("$.openBill.items", hasSize(0)))
                .andExpect(jsonPath("$.openBill.grandTotal", is(0)));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void submittingAnOrder_neverCreatesAPaymentOrReceipt() throws Exception {
        long order101 = submitWaiterOrder(coffee, 1, "round-no-payment");

        mockMvc.perform(get("/api/pos/sales/{id}", order101))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paidAmount", is(0)))
                .andExpect(jsonPath("$.status", is("HOLD")));
    }

    // --- Whole-bill payment: POST /api/pos/dining-sessions/{id}/pay ---

    private long activeSessionId() throws Exception {
        String response = mockMvc.perform(get("/api/pos/dining-sessions/active").param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(response, "$.id")).longValue();
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void payingTheWholeBill_settlesEveryOrder_inOneReceipt_andClosesTheSession() throws Exception {
        long order101 = submitWaiterOrder(coffee, 2, "round-bill-1"); // 5.00
        long order102 = submitWaiterOrder(cake, 1, "round-bill-2"); // 4.00
        accept(order101);
        accept(order102);

        long sessionId = activeSessionId();
        String payBody = """
                { "payments": [ { "method": "CASH", "amount": 9.00 } ] }
                """;

        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sessionId", is((int) sessionId)))
                .andExpect(jsonPath("$.billNumber", notNullValue()))
                .andExpect(jsonPath("$.saleIds", containsInAnyOrder((int) order101, (int) order102)))
                .andExpect(jsonPath("$.items", hasSize(2)))
                .andExpect(jsonPath("$.grandTotal", is(9.00)))
                .andExpect(jsonPath("$.amountPaid", is(9.00)))
                .andExpect(jsonPath("$.changeAmount", is(0.00)))
                .andExpect(jsonPath("$.payments", hasSize(1)))
                .andExpect(jsonPath("$.payments[0].method", is("CASH")));

        // Every underlying order is now individually PAID — one receipt, not lost history.
        mockMvc.perform(get("/api/pos/sales/{id}", order101))
                .andExpect(jsonPath("$.status", is("PAID")));
        mockMvc.perform(get("/api/pos/sales/{id}", order102))
                .andExpect(jsonPath("$.status", is("PAID")));

        // The session itself is closed — the bill can't be paid again (see next test).
        mockMvc.perform(get("/api/pos/dining-sessions/{id}", sessionId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CLOSED")))
                .andExpect(jsonPath("$.openBill.items", hasSize(0)))
                .andExpect(jsonPath("$.openBill.balanceDue", is(0)));

        // A brand-new order for the same table opens a fresh session, not the closed one.
        long order103 = submitWaiterOrder(coffee, 1, "round-bill-3");
        long newSessionId = activeSessionId();
        assertNotEquals(sessionId, newSessionId, "a closed session must never be reused for a new order");
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void payingTheSameBillTwice_isRejected() throws Exception {
        long order101 = submitWaiterOrder(coffee, 1, "round-double-pay"); // 2.50
        accept(order101);
        long sessionId = activeSessionId();

        String payBody = """
                { "payments": [ { "method": "CASH", "amount": 2.50 } ] }
                """;
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isOk());

        // Same bill, paid again — must be rejected, not silently accepted or double-charged.
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("already")));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void payingLessThanTheBillBalance_isRejected_andLeavesTheBillOpen() throws Exception {
        long order101 = submitWaiterOrder(coffee, 2, "round-underpay"); // 5.00
        accept(order101);
        long sessionId = activeSessionId();

        String payBody = """
                { "payments": [ { "method": "CASH", "amount": 3.00 } ] }
                """;
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/pos/dining-sessions/{id}", sessionId))
                .andExpect(jsonPath("$.status", is("OPEN")))
                .andExpect(jsonPath("$.openBill.balanceDue", is(5.00)));
        mockMvc.perform(get("/api/pos/sales/{id}", order101))
                .andExpect(jsonPath("$.status", is("HOLD")))
                .andExpect(jsonPath("$.paidAmount", is(0)));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void payingTheBill_withCashOverpayment_reportsChangeWithoutOvercreditingAnyOrder() throws Exception {
        long order101 = submitWaiterOrder(coffee, 2, "round-change"); // 5.00
        accept(order101);
        long sessionId = activeSessionId();

        String payBody = """
                { "payments": [ { "method": "CASH", "amount": 10.00 } ] }
                """;
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amountPaid", is(5.00)))
                .andExpect(jsonPath("$.changeAmount", is(5.00)));

        mockMvc.perform(get("/api/pos/sales/{id}", order101))
                .andExpect(jsonPath("$.status", is("PAID")))
                .andExpect(jsonPath("$.paidAmount", is(5.00)));
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void payingTheBill_withAPendingReviewOrder_isRejectedUntilResolved() throws Exception {
        long order101 = submitWaiterOrder(coffee, 1, "round-pending-accepted");
        long order102 = submitWaiterOrder(cake, 1, "round-pending-submitted");
        accept(order101);
        // order102 deliberately left SUBMITTED — kitchen hasn't confirmed it yet.
        long sessionId = activeSessionId();

        String payBody = """
                { "payments": [ { "method": "CASH", "amount": 2.50 } ] }
                """;
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("pending")));

        accept(order102);
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "payments": [ { "method": "CASH", "amount": 6.50 } ] }
                                """))
                .andExpect(status().isOk());
    }

    @Test
    @WithMockUser(username = "cashier@kaknnea.local", authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void payingTheBill_splitAcrossMultiplePaymentMethods_stillWorks() throws Exception {
        long order101 = submitWaiterOrder(coffee, 2, "round-split-1"); // 5.00
        long order102 = submitWaiterOrder(cake, 1, "round-split-2"); // 4.00
        accept(order101);
        accept(order102);
        long sessionId = activeSessionId();

        String payBody = """
                { "payments": [ { "method": "CASH", "amount": 5.00 }, { "method": "CARD", "amount": 4.00 } ] }
                """;
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.grandTotal", is(9.00)))
                .andExpect(jsonPath("$.changeAmount", is(0.00)))
                .andExpect(jsonPath("$.payments", hasSize(2)));

        mockMvc.perform(get("/api/pos/sales/{id}", order101)).andExpect(jsonPath("$.status", is("PAID")));
        mockMvc.perform(get("/api/pos/sales/{id}", order102)).andExpect(jsonPath("$.status", is("PAID")));
    }
}
