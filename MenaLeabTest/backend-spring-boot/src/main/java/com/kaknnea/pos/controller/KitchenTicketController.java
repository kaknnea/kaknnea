package com.kaknnea.pos.controller;

import com.kaknnea.pos.dto.KitchenTicketDtos;
import com.kaknnea.pos.service.KitchenTicketService;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Kitchen ticket status flow (WAITING -> COOKING -> FINISHED, or
 * WAITING/COOKING -> CANCELLED) — see KitchenTicketService. Ticket
 * *creation* stays on SaleController (POST /api/pos/sales/{id}/kitchen-
 * ticket), since it's inherently an action on a specific sale; these
 * status actions address the ticket by its own id instead, since once it
 * exists it's this controller's resource.
 *
 * Reuses PERM_POS_SALE (no dedicated kitchen permission/role exists yet —
 * a future Waiter app will need its own role/permission wiring when that
 * app is actually built, which is out of scope here per "do not build the
 * Kitchen/Waiter Flutter app yet"). Any authenticated POS user with this
 * permission can already GET /{id} to retrieve current kitchen status,
 * which is what satisfies "POS and future Waiter app must be able to
 * retrieve the current kitchen status" for now — the retrieval mechanism
 * (a REST GET) doesn't care which app calls it.
 */
@RestController
@RequestMapping("/api/pos/kitchen-tickets")
public class KitchenTicketController {
    private final KitchenTicketService kitchenTicketService;

    public KitchenTicketController(KitchenTicketService kitchenTicketService) {
        this.kitchenTicketService = kitchenTicketService;
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('PERM_POS_SALE')")
    public KitchenTicketDtos.KitchenTicketResponse getById(@PathVariable Long id) {
        return kitchenTicketService.getById(id);
    }

    /**
     * Lists tickets across the given statuses, oldest first — feeds the
     * Waiter app's order-ticket list. Defaults to every non-cancelled status
     * (WAITING, COOKING, FINISHED, CUSTOMER_RECEIVED) when {@code status} is
     * omitted. The Kitchen Display never calls this — its board is built
     * purely from the live WebSocket feed.
     */
    @GetMapping
    @PreAuthorize("hasAuthority('PERM_POS_SALE')")
    public List<KitchenTicketDtos.KitchenTicketResponse> list(
            @RequestParam(required = false) List<String> status,
            @RequestParam(required = false) Integer page,
            @RequestParam(required = false) Integer size) {
        // No page/size → every match (unchanged); with either → one page.
        return kitchenTicketService.list(status, page, size);
    }

    @PostMapping("/{id}/start-cooking")
    @PreAuthorize("hasAuthority('PERM_POS_SALE')")
    public KitchenTicketDtos.KitchenTicketResponse startCooking(@PathVariable Long id) {
        return kitchenTicketService.startCooking(id);
    }

    @PostMapping("/{id}/finish")
    @PreAuthorize("hasAuthority('PERM_POS_SALE')")
    public KitchenTicketDtos.KitchenTicketResponse finish(@PathVariable Long id) {
        return kitchenTicketService.finish(id);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('PERM_POS_SALE')")
    public KitchenTicketDtos.KitchenTicketResponse cancel(@PathVariable Long id) {
        return kitchenTicketService.cancel(id);
    }

    /**
     * Waiter-only in practice (no dedicated permission exists yet, so this
     * reuses PERM_POS_SALE like every other action here): FINISHED -&gt;
     * CUSTOMER_RECEIVED, confirming the food has been delivered to the
     * customer. The kitchen never calls this.
     */
    @PostMapping("/{id}/customer-received")
    @PreAuthorize("hasAuthority('PERM_POS_SALE')")
    public KitchenTicketDtos.KitchenTicketResponse markCustomerReceived(@PathVariable Long id) {
        return kitchenTicketService.markCustomerReceived(id);
    }
}
