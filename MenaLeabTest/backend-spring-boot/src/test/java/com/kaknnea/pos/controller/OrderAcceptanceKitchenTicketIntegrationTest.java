package com.kaknnea.pos.controller;

import com.kaknnea.pos.domain.Category;
import com.kaknnea.pos.domain.KitchenTicket;
import com.kaknnea.pos.domain.KitchenTicketLine;
import com.kaknnea.pos.domain.ModifierGroup;
import com.kaknnea.pos.domain.ModifierOption;
import com.kaknnea.pos.domain.Shift;
import com.kaknnea.pos.domain.User;
import com.jayway.jsonpath.JsonPath;
import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.domain.RestaurantTable;
import com.kaknnea.pos.repository.CategoryRepository;
import com.kaknnea.pos.repository.KitchenTicketRepository;
import com.kaknnea.pos.repository.ModifierGroupRepository;
import com.kaknnea.pos.repository.ModifierOptionRepository;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.ShiftRepository;
import com.kaknnea.pos.repository.TableRepository;
import com.kaknnea.pos.repository.UserRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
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
 * End-to-end: a customer QR order (SUBMITTED) accepted by POS staff
 * (ACCEPTED) results in exactly one KitchenTicket, with table/order
 * number/items/quantities/modifiers preserved, and the existing
 * KITCHEN_TICKET_CREATED broadcast published — see SaleService#accept's
 * doc comment for the exact wiring. Modeled on
 * QrMenuControllerIntegrationTest's real-Spring-context/real-DB pattern:
 * a customer QR order is the one API surface an unauthenticated caller can
 * reach, and accepting it requires PERM_POS_SALE, so this test walks both
 * halves of the real request path rather than just the service layer.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
@TestPropertySource(locations = "classpath:application-test.properties")
class OrderAcceptanceKitchenTicketIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private TableRepository tableRepository;
    @Autowired
    private CategoryRepository categoryRepository;
    @Autowired
    private ProductRepository productRepository;
    @Autowired
    private ModifierGroupRepository modifierGroupRepository;
    @Autowired
    private ModifierOptionRepository modifierOptionRepository;
    @Autowired
    private KitchenTicketRepository kitchenTicketRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private ShiftRepository shiftRepository;

    private RestaurantTable table;
    private Product product;
    private Product secondProduct;
    private ModifierOption sizeOption;

    @BeforeEach
    void setUp() {
        table = new RestaurantTable();
        table.setTableNumber("KT-T-" + UUID.randomUUID().toString().substring(0, 8));
        table.setDisplayName("Table 9");
        table.setSection("First Floor");
        table.setStatus("AVAILABLE");
        table.setIsActive(true);
        table.setQrToken("qrtok-" + UUID.randomUUID());
        table = tableRepository.save(table);

        Category category = new Category();
        category.setNameEn("Drinks");
        category.setNameKm("ភេសជ្ជៈ");
        category.setActive(true);
        category = categoryRepository.save(category);

        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 8);
        product = new Product();
        product.setSku("KT-SKU-" + uniqueSuffix);
        product.setBarcode("KT-BC-" + uniqueSuffix);
        product.setNameEn("Kitchen Test Iced Coffee " + uniqueSuffix);
        product.setNameKm("កាហ្វេទឹកកកសាកល្បង");
        product.setPrice(new BigDecimal("7000"));
        product.setCost(new BigDecimal("3000"));
        product.setActive(true);
        product.setSellable(true);
        product.setCategory(category);

        ModifierGroup group = new ModifierGroup();
        group.setNameEn("Size");
        group.setNameKm("ទំហំ");
        group.setRequired(false);
        group.setMultiSelect(false);
        group.setActive(true);
        group = modifierGroupRepository.save(group);

        sizeOption = new ModifierOption();
        sizeOption.setGroup(group);
        sizeOption.setNameEn("Large");
        sizeOption.setNameKm("ធំ");
        sizeOption.setPriceDelta(new BigDecimal("1000"));
        sizeOption.setActive(true);
        sizeOption = modifierOptionRepository.save(sizeOption);
        // Keep the parent's in-memory collection consistent with the child
        // FK we just set — this whole test runs inside one @Transactional
        // session, so without this, QrOrderService's later
        // product.getModifierGroups() re-read within the SAME session
        // would see group.getOptions() still as the empty list it was
        // initialized with, not the row just inserted (classic Hibernate
        // first-level-cache staleness for a @OneToMany not round-tripped
        // through a fresh SELECT).
        group.getOptions().add(sizeOption);

        product.getModifierGroups().add(group);
        product = productRepository.save(product);

        secondProduct = new Product();
        secondProduct.setSku("KT-SKU-B-" + uniqueSuffix);
        secondProduct.setBarcode("KT-BC-B-" + uniqueSuffix);
        secondProduct.setNameEn("Kitchen Test Cake " + uniqueSuffix);
        secondProduct.setNameKm("នំសាកល្បង");
        secondProduct.setPrice(new BigDecimal("4000"));
        secondProduct.setCost(new BigDecimal("1500"));
        secondProduct.setActive(true);
        secondProduct.setSellable(true);
        secondProduct.setCategory(category);
        secondProduct = productRepository.save(secondProduct);
    }

    /** Submits a customer QR order with a note + a modifier selection (on [product]), returns the created saleId. */
    private long submitCustomerQrOrder() throws Exception {
        String body = """
                {
                  "tableToken": "%s",
                  "roundId": "round-kt-1",
                  "items": [ {
                    "productId": %d,
                    "quantity": 2,
                    "note": "No sugar",
                    "modifierSelections": [ { "groupId": %d, "optionId": %d } ]
                  } ]
                }
                """.formatted(table.getQrToken(), product.getId(),
                sizeOption.getGroup().getId(), sizeOption.getId());

        String response = mockMvc.perform(post("/api/public/qr/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.created", is(true)))
                .andReturn().getResponse().getContentAsString();

        return ((Number) JsonPath.read(response, "$.saleId")).longValue();
    }

    /** Submits a plain (no modifiers) customer QR order for [productId]/[quantity] under [roundId]. */
    private long submitSimpleQrOrder(String roundId, long productId, int quantity) throws Exception {
        String body = """
                {
                  "tableToken": "%s",
                  "roundId": "%s",
                  "items": [ { "productId": %d, "quantity": %d } ]
                }
                """.formatted(table.getQrToken(), roundId, productId, quantity);

        String response = mockMvc.perform(post("/api/public/qr/orders")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        return ((Number) JsonPath.read(response, "$.saleId")).longValue();
    }

    @Test
    @WithMockUser(authorities = "PERM_POS_SALE")
    void customerQrOrder_accept_createsKitchenTicketWithTableItemsAndModifiers() throws Exception {
        long saleId = submitCustomerQrOrder();

        mockMvc.perform(post("/api/pos/sales/{id}/accept", saleId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acceptanceStatus", is("ACCEPTED")));

        Optional<KitchenTicket> ticketOpt = kitchenTicketRepository.findBySaleId(saleId);
        assertTrue(ticketOpt.isPresent(), "accept() must create a kitchen ticket");
        KitchenTicket ticket = ticketOpt.get();

        // Table and order number preserved (via the sale, exactly as
        // KitchenTicketService.create already does).
        assertEquals(table.getTableNumber(), ticket.getSale().getTable().getTableNumber());
        assertNotNull(ticket.getSale().getSaleNumber());

        // Items, quantities, and modifiers preserved.
        assertEquals(1, ticket.getLines().size());
        KitchenTicketLine line = ticket.getLines().get(0);
        assertEquals(product.getId(), line.getProduct().getId());
        assertEquals(0, new BigDecimal("2").compareTo(line.getQuantity()));
        assertNotNull(line.getModifierSummary(), "modifier selection must survive to the kitchen ticket");
        assertTrue(line.getModifierSummary().contains("Large"),
                "expected the selected modifier option's name in the summary, got: "
                        + line.getModifierSummary());
        assertEquals("No sugar", line.getNote());

        assertEquals("WAITING", ticket.getStatus());
    }

    // Waiter-submitted orders go through this exact same acceptance path
    // (no orderSource branching in either SaleService.accept or
    // KitchenTicketService.create) — covered directly at the service layer
    // by SaleServiceAcceptanceTest#accept_worksForBothCustomerAndWaiterOrders,
    // since no public submission endpoint for a WAITER-sourced order exists
    // yet to drive one through this controller-level test.

    @Test
    @WithMockUser(authorities = "PERM_POS_SALE")
    void acceptTwice_neverCreatesASecondKitchenTicket() throws Exception {
        long saleId = submitCustomerQrOrder();

        mockMvc.perform(post("/api/pos/sales/{id}/accept", saleId))
                .andExpect(status().isOk());
        assertTrue(kitchenTicketRepository.existsBySaleId(saleId));

        // A second accept attempt is rejected by the SUBMITTED-only guard
        // before it could ever reach kitchen-ticket creation again.
        mockMvc.perform(post("/api/pos/sales/{id}/accept", saleId))
                .andExpect(status().isBadRequest());

        // The standalone manual endpoint is independently guarded too (the
        // duplicate-ticket check), for a caller that skips accept() entirely.
        mockMvc.perform(post("/api/pos/sales/{id}/kitchen-ticket", saleId))
                .andExpect(status().isBadRequest());

        // sale_id is a DB-level UNIQUE column (KitchenTicket.sale is
        // @OneToOne unique), so "exactly one" is structurally guaranteed
        // once any row exists at all — both retries above being rejected
        // before insert is what proves no second row was ever attempted.
        assertTrue(kitchenTicketRepository.existsBySaleId(saleId));
    }

    @Test
    @WithMockUser(authorities = "PERM_POS_SALE")
    void reject_neverCreatesAKitchenTicket() throws Exception {
        long saleId = submitCustomerQrOrder();

        mockMvc.perform(post("/api/pos/sales/{id}/reject", saleId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acceptanceStatus", is("REJECTED")));

        assertFalse(kitchenTicketRepository.existsBySaleId(saleId));
    }

    // ── Every QR order is always its own Sale now — see
    // QrOrderService#applyOrder's doc comment. These tests confirm that
    // holds regardless of whether the prior order for the table has been
    // reviewed yet. ──

    @Test
    @WithMockUser(authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void secondQrOrder_afterFirstAccepted_becomesItsOwnSaleAndKitchenTicket() throws Exception {
        long firstSaleId = submitSimpleQrOrder("round-kt-first", product.getId(), 2);
        mockMvc.perform(post("/api/pos/sales/{id}/accept", firstSaleId))
                .andExpect(status().isOk());

        // A second, later QR order for the same table, after the first was
        // already accepted (and its kitchen ticket already snapshotted).
        long secondSaleId = submitSimpleQrOrder("round-kt-second", secondProduct.getId(), 1);
        assertNotEquals(firstSaleId, secondSaleId,
                "an already-accepted order must never silently absorb a later QR order's items");

        // Both orders stay on the SAME table ticket (dining session) — the
        // fix is about which Sale an order lands on, never about creating a
        // second ticket for the table.
        String activeResponse = mockMvc.perform(get("/api/pos/dining-sessions/active")
                        .param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        List<Integer> saleIdsOnTicket = JsonPath.read(activeResponse, "$.orders[*].saleId");
        assertTrue(saleIdsOnTicket.contains((int) firstSaleId));
        assertTrue(saleIdsOnTicket.contains((int) secondSaleId));

        // Accepting the second order must create its OWN kitchen ticket —
        // proving its items actually reach the kitchen, rather than being
        // appended to (and lost inside) the first, already-frozen one.
        mockMvc.perform(post("/api/pos/sales/{id}/accept", secondSaleId))
                .andExpect(status().isOk());

        KitchenTicket firstTicket = kitchenTicketRepository.findBySaleId(firstSaleId).orElseThrow();
        KitchenTicket secondTicket = kitchenTicketRepository.findBySaleId(secondSaleId).orElseThrow();
        assertNotEquals(firstTicket.getId(), secondTicket.getId());

        assertEquals(1, firstTicket.getLines().size());
        assertEquals(product.getId(), firstTicket.getLines().get(0).getProduct().getId());

        assertEquals(1, secondTicket.getLines().size());
        assertEquals(secondProduct.getId(), secondTicket.getLines().get(0).getProduct().getId());
        assertEquals(0, new BigDecimal("1").compareTo(secondTicket.getLines().get(0).getQuantity()));
    }

    @Test
    @WithMockUser(authorities = "PERM_POS_SALE")
    void secondQrOrder_beforeFirstReviewed_stillCreatesItsOwnSale() throws Exception {
        // Every QR submission gets its own Sale now, mirroring
        // WaiterOrderService — a second round submitted before POS has
        // reviewed the first no longer merges onto it.
        long firstSaleId = submitSimpleQrOrder("round-kt-pending-1", product.getId(), 1);
        long secondSaleId = submitSimpleQrOrder("round-kt-pending-2", secondProduct.getId(), 1);

        assertNotEquals(firstSaleId, secondSaleId,
                "every QR submission must create its own Sale, even before the previous one is reviewed");
    }

    /**
     * Reproduces the "table stuck IN USE forever" bug: {@code
     * SaleService#reject} flips a Sale's acceptanceStatus to REJECTED but
     * never changes its {@code status} away from HOLD, so once every OTHER
     * order on the table has been accepted and paid — closing the dining
     * session — that lone rejected Sale must not be allowed to keep
     * counting as "still active" against the table (see {@code
     * SaleRepository#countActiveByTableIdExcluding}'s doc comment). Before
     * that query excluded REJECTED, the table would stay OCCUPIED/"IN USE"
     * with no active session and no way to notice anything was still
     * wrong short of a cashier hunting down and manually voiding the
     * orphaned rejected ticket from Held Tickets.
     */
    @Test
    @WithMockUser(username = "cashier@kaknnea.local",
            authorities = {"PERM_POS_SALE", "PERM_DINING_SESSION_VIEW"})
    void tableFreesOnce_afterRejectedOrderAndPaidOrder_bothSettled() throws Exception {
        // payDiningSessionBill (unlike accept/reject) resolves the current
        // actor into a real Shift, so — mirroring
        // DiningSessionLifecycleIntegrationTest's setup — this test needs
        // the seeded cashier and an OPEN shift for them; accept/reject
        // above tolerate the default @WithMockUser("user") fine since they
        // never look up a shift.
        User cashier = userRepository.findByEmail("cashier@kaknnea.local")
                .orElseThrow(() -> new IllegalStateException(
                        "Seeded cashier@kaknnea.local not found — is V2__seed.sql applied?"));
        Shift shift = new Shift();
        shift.setOpenedBy(cashier);
        shift.setStatus("OPEN");
        shift.setOpeningCash(BigDecimal.ZERO);
        shiftRepository.save(shift);

        long keptSaleId = submitSimpleQrOrder("round-kt-keep", product.getId(), 1);
        long rejectedSaleId = submitSimpleQrOrder("round-kt-reject", secondProduct.getId(), 1);

        mockMvc.perform(post("/api/pos/sales/{id}/accept", keptSaleId))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/pos/sales/{id}/reject", rejectedSaleId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acceptanceStatus", is("REJECTED")));

        assertEquals("OCCUPIED", tableRepository.findById(table.getId()).orElseThrow().getStatus());

        String activeResponse = mockMvc.perform(get("/api/pos/dining-sessions/active")
                        .param("tableId", String.valueOf(table.getId())))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        long sessionId = ((Number) JsonPath.read(activeResponse, "$.id")).longValue();
        String grandTotal = JsonPath.read(activeResponse, "$.openBill.grandTotal").toString();

        // Pays off the one billable (accepted, not rejected) order — the
        // rejected order was never part of openBill's total, so this fully
        // settles the session's only real charge and closes it.
        String payBody = """
                { "payments": [ { "method": "CASH", "amount": %s } ] }
                """.formatted(grandTotal);
        mockMvc.perform(post("/api/pos/dining-sessions/{id}/pay", sessionId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payBody))
                .andExpect(status().isOk());

        assertEquals("AVAILABLE", tableRepository.findById(table.getId()).orElseThrow().getStatus(),
                "the rejected order must not keep the table claimed once its only real bill is paid");
    }
}
