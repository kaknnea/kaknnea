package com.kaknnea.pos.service;

import com.kaknnea.pos.domain.RestaurantTable;
import com.kaknnea.pos.domain.Sale;
import com.kaknnea.pos.domain.SaleLine;
import com.kaknnea.pos.domain.Product;
import com.kaknnea.pos.dto.HeldTicketDtos;
import com.kaknnea.pos.exception.ApiException;
import com.kaknnea.pos.repository.CurrencySettingRepository;
import com.kaknnea.pos.repository.PredefinedTicketRepository;
import com.kaknnea.pos.repository.CustomerRepository;
import com.kaknnea.pos.repository.ProductRepository;
import com.kaknnea.pos.repository.SaleRepository;
import com.kaknnea.pos.repository.ShiftRepository;
import com.kaknnea.pos.repository.TableRepository;
import com.kaknnea.pos.repository.TicketOperationLogRepository;
import com.kaknnea.pos.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HeldTicketServiceTest {

    @Mock
    private SaleRepository saleRepository;

    @Mock
    private ProductRepository productRepository;

    @Mock
    private CustomerRepository customerRepository;

    @Mock
    private ShiftRepository shiftRepository;

    @Mock
    private TableRepository tableRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PredefinedTicketRepository predefinedTicketRepository;

    @Mock
    private TicketOperationLogRepository ticketOperationLogRepository;

    @Mock
    private DiningSessionService diningSessionService;

    @Mock
    private CurrencySettingRepository currencySettingRepository;

    @Mock
    private SaleService saleService;

    private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private HeldTicketService heldTicketService;

    @BeforeEach
    void setUp() {
        // Inject the ObjectMapper into the HeldTicketService
        heldTicketService.setObjectMapper(objectMapper);
    }

    @Test
    void list_includesTableNameInResponse() {
        // Arrange: create a sale with an associated table
        RestaurantTable table = new RestaurantTable();
        table.setTableNumber("A1");
        Sale sale = new Sale();
        sale.setId(100L);
        sale.setStatus("HOLD");
        sale.setTable(table);

        when(saleRepository.findOpenTickets(any()))
                .thenReturn(List.of(sale));

        // Act
        List<HeldTicketDtos.HeldTicketResponse> rs = heldTicketService.list(null, null, null);

        // Assert
        assertEquals(1, rs.size());
        assertEquals("A1", rs.get(0).getTableName());
    }

    @Test
    void list_returnsCartAliasForLegacyClients() {
        Product product = new Product();
        product.setId(7L);
        product.setSku("SKU-7");
        product.setNameEn("Coffee");
        product.setNameKm("កាហ្វេ");
        product.setBarcode("BC7");

        SaleLine line = new SaleLine();
        line.setId(10L);
        line.setProduct(product);
        line.setQuantity(BigDecimal.valueOf(2));
        line.setUnitPrice(BigDecimal.valueOf(1.5));
        line.setLineDiscount(BigDecimal.ZERO);

        Sale sale = new Sale();
        sale.setId(101L);
        sale.setStatus("HOLD");
        sale.setLines(List.of(line));

        when(saleRepository.findOpenTickets(any())).thenReturn(List.of(sale));

        List<HeldTicketDtos.HeldTicketResponse> rs = heldTicketService.list(null, null, null);

        assertEquals(1, rs.size());
        assertNotNull(rs.get(0).getItems());
        assertNotNull(rs.get(0).getCart());
        assertEquals(rs.get(0).getItems().size(), rs.get(0).getCart().size());
        assertEquals("Coffee", rs.get(0).getCart().get(0).getProduct().getNameEn());
    }

    @Test
    void upsert_setsTable_onRequestWithTableName() {
        // Arrange
        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("HOLD");
        req.setTableName("B2");
        // provide a cashier id to bypass current actor lookup
        req.setCashierId(99L);
        // also supply a shift id so we don't call getCurrentActor for shifts
        req.setShiftId(123L);
        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        // empty item list required by validator
        req.setItems(List.of());

        RestaurantTable table = new RestaurantTable();
        table.setTableNumber("B2");
        when(tableRepository.findByTableNumber("B2"))
                .thenReturn(Optional.of(table));
        // stub cashier lookup
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));

        when(saleRepository.save(any(Sale.class)))
                .thenAnswer(invocation -> {
                    Sale s = invocation.getArgument(0);
                    s.setId(55L);
                    return s;
                });

        // Act
        HeldTicketDtos.HeldTicketResponse resp;
        // security util is static; mock username and stub repository lookup so
        // logOperation does not fail
        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername)
                    .thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));

            // ensure logOperation doesn't NPE
            when(ticketOperationLogRepository.save(any()))
                    .thenAnswer(invocation -> {
                        com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                        log.setId(1L);
                        return log;
                    });
            resp = heldTicketService.upsert(req, null);
        }

        // Assert
        assertNotNull(resp);
        assertEquals("B2", resp.getTableName());
        verify(saleRepository, atLeastOnce()).save(any(Sale.class));
    }

    /**
     * Reproduces the reported bug: a ticket held/paid through the normal
     * POS product-grid "Hold" flow (this method, POST
     * /api/pos/open-tickets) never got Sale.exchangeRateKhr set at all —
     * SaleService#create/#createEstimate already froze it for their own
     * creation paths, but this one, used for the vast majority of real POS
     * sales, was missed. Its printed/previewed receipt then silently never
     * showed an exchange-rate line, however Settings was configured.
     */
    @Test
    void upsert_freezesTheCurrentKhrRate_onlyWhenCreatingABrandNewTicket() {
        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("HOLD");
        req.setCashierId(99L);
        req.setShiftId(123L);
        req.setItems(List.of());
        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));

        com.kaknnea.pos.domain.CurrencySetting khr = new com.kaknnea.pos.domain.CurrencySetting();
        khr.setCode("KHR");
        khr.setExchangeRate(new BigDecimal("4100"));
        when(currencySettingRepository.findByCode("KHR")).thenReturn(Optional.of(khr));

        when(saleRepository.save(any(Sale.class))).thenAnswer(invocation -> {
            Sale s = invocation.getArgument(0);
            s.setId(200L);
            return s;
        });

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
            when(ticketOperationLogRepository.save(any())).thenAnswer(invocation -> {
                com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                log.setId(1L);
                return log;
            });

            // First save (idOverride null, brand-new ticket) — must freeze the rate.
            heldTicketService.upsert(req, null);
            org.mockito.ArgumentCaptor<Sale> firstSave = org.mockito.ArgumentCaptor.forClass(Sale.class);
            verify(saleRepository, atLeastOnce()).save(firstSave.capture());
            assertEquals(new BigDecimal("4100"), firstSave.getValue().getExchangeRateKhr());

            // Second save of the SAME already-persisted ticket (idOverride set) —
            // must NOT re-freeze it even if Settings' rate has since changed.
            Sale existing = new Sale();
            existing.setId(200L);
            existing.setStatus("HOLD");
            existing.setExchangeRateKhr(new BigDecimal("4100"));
            when(saleRepository.findById(200L)).thenReturn(Optional.of(existing));
            khr.setExchangeRate(new BigDecimal("4200"));

            heldTicketService.upsert(req, 200L);
            assertEquals(new BigDecimal("4100"), existing.getExchangeRateKhr(),
                    "an update to an already-created ticket must never overwrite its frozen rate");
        }
    }

    @Test
    void upsert_acceptsLegacyCartPayload() {
        HeldTicketDtos.ProductPayload product = new HeldTicketDtos.ProductPayload();
        product.setId(5L);
        product.setPrice(BigDecimal.valueOf(2.25));

        HeldTicketDtos.LineRequest line = new HeldTicketDtos.LineRequest();
        line.setQty(BigDecimal.ONE);
        line.setProduct(product);

        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("open");
        req.setCashierId(99L);
        req.setShiftId(123L);
        req.setCart(List.of(line));

        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
        when(productRepository.findById(5L)).thenReturn(Optional.of(new Product()));
        when(saleRepository.save(any(Sale.class)))
                .thenAnswer(invocation -> {
                    Sale s = invocation.getArgument(0);
                    s.setId(77L);
                    return s;
                });

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
            when(ticketOperationLogRepository.save(any()))
                    .thenAnswer(invocation -> {
                        com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                        log.setId(1L);
                        return log;
                    });

            HeldTicketDtos.HeldTicketResponse resp = heldTicketService.upsert(req, null);

            assertNotNull(resp);
            assertEquals("HOLD", resp.getStatus());
            assertNotNull(resp.getCart());
            assertEquals(1, resp.getCart().size());
        }
    }

    /**
     * Reproduces the reported bug: applying a cart-level "10% off" discount
     * to a held ticket, then holding it (POST /api/pos/open-tickets), lost
     * the discount entirely — upsert() never read or persisted anything
     * about it, only per-line discounts survived. Verifies the resolved
     * discount amount round-trips through the response (so a re-fetch —
     * the actual Resume flow — can restore it into the cart) and is
     * correctly subtracted from the grand total, the same way
     * SaleService#create/update already do for a regular (non-held) sale.
     */
    @Test
    void upsert_persistsInvoiceDiscount_andFoldsItIntoGrandTotal() {
        HeldTicketDtos.ProductPayload product = new HeldTicketDtos.ProductPayload();
        product.setId(5L);
        product.setPrice(BigDecimal.valueOf(2.25));

        HeldTicketDtos.LineRequest line = new HeldTicketDtos.LineRequest();
        line.setQty(BigDecimal.ONE);
        line.setProduct(product);

        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("open");
        req.setCashierId(99L);
        req.setShiftId(123L);
        req.setCart(List.of(line));
        req.setInvoiceDiscount(BigDecimal.valueOf(0.25));

        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
        when(productRepository.findById(5L)).thenReturn(Optional.of(new Product()));
        when(saleRepository.save(any(Sale.class)))
                .thenAnswer(invocation -> {
                    Sale s = invocation.getArgument(0);
                    s.setId(78L);
                    return s;
                });

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
            when(ticketOperationLogRepository.save(any()))
                    .thenAnswer(invocation -> {
                        com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                        log.setId(1L);
                        return log;
                    });

            HeldTicketDtos.HeldTicketResponse resp = heldTicketService.upsert(req, null);

            assertNotNull(resp);
            assertEquals(0, BigDecimal.valueOf(0.25).compareTo(resp.getInvoiceDiscount()),
                    "the resolved discount amount must round-trip in the response");
            assertEquals(0, BigDecimal.valueOf(2.00).compareTo(resp.getTotal()),
                    "grand total must be subtotal (2.25) minus the invoice discount (0.25)");
        }
    }

    /**
     * Reproduces the reported bug: a table could order more of a tracked
     * product than was actually available, the kitchen would prepare and
     * serve it, and only then — at final payment/credit — would the
     * register discover the stock shortfall and refuse to let the bill be
     * closed at all. The fix moves the check to hold/edit time: upsert()
     * now asks SaleService whether the ticket's lines are actually coverable
     * (see SaleService#validateStockAvailableConsideringOpenOrders) and
     * must reject the whole request — nothing saved — the same way a
     * genuinely insufficient-stock walk-in sale already gets rejected.
     */
    @Test
    void upsert_rejectsTicket_whenStockCannotCoverIt() {
        HeldTicketDtos.ProductPayload product = new HeldTicketDtos.ProductPayload();
        product.setId(5L);
        product.setPrice(BigDecimal.valueOf(2.25));

        HeldTicketDtos.LineRequest line = new HeldTicketDtos.LineRequest();
        line.setQty(BigDecimal.valueOf(2));
        line.setProduct(product);

        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("HOLD");
        req.setCashierId(99L);
        req.setShiftId(123L);
        req.setItems(List.of(line));

        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
        when(productRepository.findById(5L)).thenReturn(Optional.of(new Product()));
        doThrow(new ApiException("Insufficient stock for Grilled Meat. Available: 1, requested: 2"))
                .when(saleService).validateStockAvailableConsideringOpenOrders(any(Sale.class));

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));

            ApiException ex = assertThrows(ApiException.class, () -> heldTicketService.upsert(req, null));
            assertTrue(ex.getMessage().contains("Insufficient stock"));
        }
        verify(saleRepository, never()).save(any(Sale.class));
    }

    /** Happy-path counterpart to {@link #upsert_rejectsTicket_whenStockCannotCoverIt} — confirms the stock check actually runs (not just that a rejection propagates) and a coverable ticket still saves normally. */
    @Test
    void upsert_checksStockThenSaves_whenStockCoversIt() {
        HeldTicketDtos.ProductPayload product = new HeldTicketDtos.ProductPayload();
        product.setId(5L);
        product.setPrice(BigDecimal.valueOf(2.25));

        HeldTicketDtos.LineRequest line = new HeldTicketDtos.LineRequest();
        line.setQty(BigDecimal.ONE);
        line.setProduct(product);

        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("HOLD");
        req.setCashierId(99L);
        req.setShiftId(123L);
        req.setItems(List.of(line));

        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
        when(productRepository.findById(5L)).thenReturn(Optional.of(new Product()));
        when(saleRepository.save(any(Sale.class))).thenAnswer(invocation -> {
            Sale s = invocation.getArgument(0);
            s.setId(88L);
            return s;
        });

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
            when(ticketOperationLogRepository.save(any())).thenAnswer(invocation -> {
                com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                log.setId(1L);
                return log;
            });

            HeldTicketDtos.HeldTicketResponse resp = heldTicketService.upsert(req, null);
            assertNotNull(resp);
        }

        org.mockito.ArgumentCaptor<Sale> checked = org.mockito.ArgumentCaptor.forClass(Sale.class);
        verify(saleService).validateStockAvailableConsideringOpenOrders(checked.capture());
        assertEquals(1, checked.getValue().getLines().size(),
                "the check must run against the ticket's synced lines, not an empty/stale set");
        verify(saleRepository, atLeastOnce()).save(any(Sale.class));
    }

    /**
     * Reproduces the reported bug: the POS "+ New Order" session-card action
     * (see DiningSessionTicketCard on the Flutter side) attaches an
     * already-occupied table to the cart and lets the cashier Hold a
     * brand-new ticket for it — intentionally joining that table's existing
     * open dining session as another order, exactly like a second
     * waiter-submitted order would. Before the fix, this always failed with
     * 409 "Table is already in use by another open ticket" because
     * assertTableAvailable ran unconditionally whenever the table changed,
     * with no awareness that an open dining session makes a second ticket
     * expected rather than conflicting.
     */
    @Test
    void upsert_joinsExistingSessionInstead_whenTableAlreadyHasOneOpen() {
        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("HOLD");
        req.setTableName("T3");
        req.setCashierId(99L);
        req.setShiftId(123L);
        req.setItems(List.of());

        RestaurantTable table = new RestaurantTable();
        table.setId(3L);
        table.setTableNumber("T3");
        when(tableRepository.findByTableNumber("T3")).thenReturn(Optional.of(table));
        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));

        // The table already has an open dining session — countActiveByTableIdExcluding
        // is deliberately never stubbed here: the fix means it must never be
        // called at all in this case (verified below), so a stray call
        // would surface as an Answer-not-found Mockito failure instead of
        // silently returning 0.
        com.kaknnea.pos.domain.DiningSession existingSession =
                new com.kaknnea.pos.domain.DiningSession();
        existingSession.setId(500L);
        when(diningSessionService.findActiveSession(3L)).thenReturn(Optional.of(existingSession));
        when(diningSessionService.getOrOpenActiveSession(eq(table), any()))
                .thenReturn(existingSession);

        when(saleRepository.save(any(Sale.class))).thenAnswer(invocation -> {
            Sale s = invocation.getArgument(0);
            s.setId(56L);
            return s;
        });

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
            when(ticketOperationLogRepository.save(any())).thenAnswer(invocation -> {
                com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                log.setId(1L);
                return log;
            });

            HeldTicketDtos.HeldTicketResponse resp = heldTicketService.upsert(req, null);

            assertNotNull(resp);
            assertEquals("T3", resp.getTableName());
            verify(saleRepository, never()).countActiveByTableIdExcluding(any(), any());
        }
    }

    /** A table with no open dining session yet must still be protected — see the test above's doc comment for the contrast. */
    @Test
    void upsert_stillRejects_whenTableHasNoOpenSessionButIsOtherwiseOccupied() {
        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("HOLD");
        req.setTableName("T4");
        req.setCashierId(99L);
        req.setShiftId(123L);
        req.setItems(List.of());

        RestaurantTable table = new RestaurantTable();
        table.setId(4L);
        table.setTableNumber("T4");
        when(tableRepository.findByTableNumber("T4")).thenReturn(Optional.of(table));
        when(shiftRepository.findById(123L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.Shift()));
        when(userRepository.findById(99L)).thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));

        when(saleRepository.countActiveByTableIdExcluding(eq(4L), any())).thenReturn(1L);
        when(diningSessionService.findActiveSession(4L)).thenReturn(Optional.empty());

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));

            var ex = assertThrows(
                    org.springframework.web.server.ResponseStatusException.class,
                    () -> heldTicketService.upsert(req, null));
            assertEquals(org.springframework.http.HttpStatus.CONFLICT, ex.getStatusCode());
        }
    }

    /**
     * Reproduces the reported bug: a ticket restored from VOID (see
     * SaleService#restore) always starts at zero lines — nothing adds
     * items back. The very first save after resuming it (the frontend's
     * "mark in_progress" call) sends that same empty snapshot before the
     * cashier has added anything, which used to hit the exact same
     * "every line was removed" branch below and immediately re-void the
     * ticket, before the cashier ever got a chance to put anything back on
     * it — their next Hold would then fail with "Only open tickets can be
     * updated". A ticket that already had zero lines when the save started
     * must stay open.
     */
    @Test
    void upsert_doesNotAutoVoid_aTicketThatAlreadyHadZeroLines() {
        Sale existing = new Sale();
        existing.setId(173L);
        existing.setStatus("HOLD");
        // Already empty — e.g. just restored from VOID, or freshly
        // resumed with nothing added back yet.
        assertTrue(existing.getLines().isEmpty());
        when(saleRepository.findById(173L)).thenReturn(Optional.of(existing));

        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("in_progress");
        req.setItems(List.of());

        when(saleRepository.save(any(Sale.class))).thenAnswer(invocation -> invocation.getArgument(0));

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
            when(ticketOperationLogRepository.save(any())).thenAnswer(invocation -> {
                com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                log.setId(1L);
                return log;
            });

            HeldTicketDtos.HeldTicketResponse resp = heldTicketService.upsert(req, 173L);

            assertEquals("IN_PROGRESS", resp.getStatus());
        }
        verify(saleRepository, never()).save(argThat(s -> "VOID".equals(s.getStatus())));
    }

    /**
     * Regression guard for the original auto-void fix (commit
     * "fix(pos): auto-void a held ticket when its last line item is
     * deleted"): a ticket that DID have lines when the save started must
     * still auto-void when this save clears them all out — only the
     * already-empty case above is exempt.
     */
    @Test
    void upsert_stillAutoVoids_whenAnExistingTicketsLastLineIsRemoved() {
        Sale existing = new Sale();
        existing.setId(174L);
        existing.setStatus("HOLD");
        SaleLine line = new SaleLine();
        line.setLineTotal(BigDecimal.TEN);
        existing.getLines().add(line);
        when(saleRepository.findById(174L)).thenReturn(Optional.of(existing));

        HeldTicketDtos.UpsertRequest req = new HeldTicketDtos.UpsertRequest();
        req.setStatus("HOLD");
        req.setItems(List.of());

        when(saleRepository.save(any(Sale.class))).thenAnswer(invocation -> invocation.getArgument(0));

        try (var sec = org.mockito.Mockito.mockStatic(com.kaknnea.pos.util.SecurityUtil.class)) {
            sec.when(com.kaknnea.pos.util.SecurityUtil::currentUsername).thenReturn("dummyUser");
            when(userRepository.findByEmail("dummyUser"))
                    .thenReturn(Optional.of(new com.kaknnea.pos.domain.User()));
            when(ticketOperationLogRepository.save(any())).thenAnswer(invocation -> {
                com.kaknnea.pos.domain.TicketOperationLog log = invocation.getArgument(0);
                log.setId(1L);
                return log;
            });

            HeldTicketDtos.HeldTicketResponse resp = heldTicketService.upsert(req, 174L);

            assertEquals("VOID", resp.getStatus());
        }
    }
}
