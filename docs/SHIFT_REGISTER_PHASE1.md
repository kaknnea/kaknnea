# Shift / Register - Phase 1 (backend)

Extends the existing shift system (`shifts`, `cash_events`, `Sale.shift_id`, `Payment.shift_id`); nothing was replaced.

```
Store 1─* Register 1─* Shift ──< CashEvent (the drawer ledger)
                          │ └── opened_by User
                          └──< Payment (Payment.shift_id = the shift that RECEIVED the money)
```

## Rules

* **Register** (`registers`, V150): belongs to one store, `UNIQUE(store_id, code)` (the same code may exist in another store).
  `GET/POST/PUT /api/registers` (read: POS_SALE/SHIFT_MANAGE; write: OWNER/MANAGER/ADMIN or SHIFT_MANAGE/SETTINGS_MANAGE).
* **One active shift per register**: `shifts.active_register_id` is a generated column (= `register_id` while the shift is
  `OPEN` or `PENDING_APPROVAL`, else NULL) with a UNIQUE index, so the database refuses a second active shift even under
  a race. `CLOSED` frees the register. A pending shift keeps it locked.
* **Opening**: `POST /api/shifts/open {openingCash, registerId?, storeId?}`. Without `registerId` the store's only active
  register is used; a store with none gets a register `MAIN` created on first use; a store with several needs an explicit
  `registerId`. The old "one shift per user and store" rule is gone: a cashier may have one shift per register.
* **Which shift does a transaction use?** `ShiftResolver`: the register named by the `X-Register-Id` header (its active
  shift must be OPEN and belong to the caller, or the caller manages shifts); with no header, the caller's only OPEN shift.
  Several open shifts and no header is refused for money movements. A shift of another store than the ticket's is never
  used. `Sale.shift_id` keeps meaning "where the ticket was created" and is **not** used for drawer ownership.
* **Payment ownership**: payments, refunds, repayments and their cash events belong to the shift that receives them
  (the payer's), never to the ticket's original shift. Unpaid waiter/QR orders keep `shift_id = NULL` until paid at POS.
* **Cash ledger**: `SALE_CASH(+)`, `CASH_REPAYMENT(+)`, `CASH_IN(+)`, `PAID_IN(+)`, `REFUND_CASH(-)`, `CASH_OUT(-)`, `PAID_OUT(-)`.
  Cash credit repayments (`/api/pos/sales/{id}/repayments`, `/api/customers/{id}/collections`, and
  `/api/customers/{id}/repayments`, which delegates to the collection path) post `CASH_REPAYMENT`; card/QR/bank do not.
  Drawer events are refused on a shift that is not OPEN.
* **Expected cash** - one calculation, `ShiftCashService`, used by shift close, the shift response and
  `/api/reports/shift-summary`: `Opening + SALE_CASH + CASH_REPAYMENT + REFUND_CASH + CASH_IN + PAID_IN + CASH_OUT + PAID_OUT`
  (outflows are stored negative). 100,000 + 500,000 + 100,000 - 50,000 + 20,000 - 30,000 = 640,000.
* **Permissions**: a cashier (POS_SALE) opens and closes **their own** shift; closing another cashier's shift needs
  OWNER/MANAGER/ADMIN or SHIFT_MANAGE (403 otherwise). Variance approval is unchanged (manager only).

## Legacy and settings

* Historical shifts keep `register_id = NULL`; they are not constrained and nothing was guessed for them.
* `require_shift_for_sales` (default ON) is unchanged. When OFF and the cashier has no open shift, a payment is still taken
  with no shift - and therefore no drawer event (there is no drawer to put it in). That legacy behaviour remains.
* The register is identified by a client-sent header, validated server-side; there is no persistent device-to-register
  binding yet (Phase 2).
* **Cart payments** (`POST /api/payments` creates a PENDING payment for a cart, `POST /api/payments/{id}/process`
  captures it) follow the same rule: `processPayment` resolves the receiving shift (caller's shift, the cart's store,
  `X-Register-Id`) *before* changing anything, sets `Payment.shift_id`, and for CASH writes exactly one `SALE_CASH`
  (card/QR/bank: shift, no drawer event). No valid shift with `require_shift_for_sales` ON is a 400
  "Open a shift before processing payments" and the payment stays PENDING. A captured payment cannot be processed
  again, so a retry creates neither a second payment nor a second event. With the setting OFF and no open shift the
  payment completes with `shift_id = NULL` and no drawer event; with an open shift it is recorded as usual.

# Phase 2A - Device ↔ Register binding (backend)

```
Store 1─* Register 1─0..1 Device ──(signed login claim / X-Terminal-Id)──► every request
                     └─* Shift ...
```

* **Schema (V151):** `devices.register_id` (nullable FK to `registers`, `UNIQUE`). A device row holds one register, so it
  can never mean two; the unique index makes a register belong to at most one device. Existing devices stay NULL - nothing
  is assigned for them. `terminal_id` and `user_id` are unchanged. Login (`AuthService.upsertDevice`) never touches
  `register_id`: binding is never a side effect of logging in.
* **Who is the device?** The terminal id sent at login is signed into the JWT as claim `tid`; `DeviceContextFilter` looks it up.
  Sessions without the claim may send `X-Terminal-Id` (transition). The claim wins; the header is then ignored. Only an
  ACTIVE device with a register produces a binding. This is a consistency control, not device attestation: the id is
  whatever the client declared, so it does not stop someone who forges another terminal's id (a cashier still can only
  use a shift they opened, unless they manage shifts).
* **Binding API** (OWNER / MANAGER / ADMIN or `PERM_SHIFT_MANAGE`; a cashier gets 403):
  `GET /api/devices`, `GET /api/devices/current` (any signed-in user), `PUT /api/devices/{id}/register {registerId, allowStoreChange?}`,
  `DELETE /api/devices/{id}/register`. The register must exist and be active; a register already bound to another device
  is refused. A device bound to a register of one store is moved to another store only with `allowStoreChange=true`.
  Every change is written to the audit log (`DEVICE_REGISTER_BIND`: device, old register, new register, actor, time).
* **No switching under a live drawer:** a device cannot be rebound or unbound while its current register has an active
  (OPEN or PENDING_APPROVAL) shift. There is no automatic switching.
* **Which register does a request use** (`ShiftResolver.effectiveRegisterId`):
  1. the device's bound register;
  2. `X-Register-Id`, only for an unbound / unknown device (Phase 1 behaviour);
  3. none: the caller's single open shift (legacy fallback); several open shifts and no context is refused, never guessed.
  A bound device that sends `X-Register-Id` for another register is rejected (400) - the header never overrides a binding,
  and a bound device whose register has no open shift does not borrow another of the caller's shifts.
* **Opening a shift:** a bound device opens on its register; an explicit `registerId` may only repeat it (a different one is
  rejected); unbound devices open as in Phase 1.
* Payments and cash events are unchanged (the receiving shift owns them); the register is derived
  `CashEvent → Shift → Register`, no register column was added to events.
