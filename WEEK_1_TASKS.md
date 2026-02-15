# Week 1 Tasks: Shopping Cart Implementation (Feb 5-11, 2026)

**Goal**: Complete shopping cart backend with full test coverage  
**Estimated Effort**: 40 hours (5 days × 8 hours)  
**Deadline**: February 11, 2026 (EOD)

---

## Task Breakdown

### Task 1: Database Schema Design & Migration (2 hours)

**Objective**: Create shopping cart database tables

**Deliverables**:

- [ ] Design ER diagram for Cart and CartItem tables
- [ ] Create V13 Flyway migration file

**Database Schema**:

```sql
-- V13__cart_system.sql

CREATE TABLE carts (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    customer_id BIGINT,
    store_id BIGINT,
    total_amount DECIMAL(10, 2) DEFAULT 0,
    item_count INT DEFAULT 0,
    status ENUM('ACTIVE', 'COMPLETED', 'ABANDONED') DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    created_by VARCHAR(255),
    updated_by VARCHAR(255),
    FOREIGN KEY (customer_id) REFERENCES customers(id),
    FOREIGN KEY (store_id) REFERENCES stores(id),
    INDEX idx_customer_id (customer_id),
    INDEX idx_store_id (store_id),
    INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cart_items (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    cart_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    quantity INT DEFAULT 1,
    unit_price DECIMAL(10, 2),
    discount_amount DECIMAL(10, 2) DEFAULT 0,
    total_price DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (cart_id) REFERENCES carts(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id),
    INDEX idx_cart_id (cart_id),
    INDEX idx_product_id (product_id),
    UNIQUE KEY unique_cart_product (cart_id, product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Indexes for performance
CREATE INDEX idx_carts_created_at ON carts(created_at DESC);
CREATE INDEX idx_cart_items_cart_updated ON cart_items(cart_id, updated_at DESC);
```

**Files to Create**:

- `backend/src/main/resources/db/migration/V13__cart_system.sql`

**Checklist**:

- [ ] Migration file created with proper naming (V13)
- [ ] All foreign keys defined correctly
- [ ] Indexes created for performance (cart_id, customer_id, status)
- [ ] Audit columns included (created_at, updated_at, created_by, updated_by)
- [ ] Unique constraint on cart_id + product_id (prevent duplicates)

---

### Task 2: Cart JPA Entity (2 hours)

**Objective**: Create Cart entity with relationships

**Deliverables**:

- [ ] Create Cart.java entity class
- [ ] Implement CartItem relationship
- [ ] Add business logic methods

**File**: `backend/src/main/java/com/kaknnea/pos/entity/Cart.java`

**Key Features**:

- Relationship to Customer (many-to-one)
- Relationship to Store (many-to-one)
- Collection of CartItems (one-to-many, cascading)
- Methods: addItem, removeItem, updateItem, getTotalPrice, getItemCount, clear
- Enum for cart status (ACTIVE, COMPLETED, ABANDONED)

**Checklist**:

- [ ] @Entity and @Table annotations
- [ ] @Id @GeneratedValue for id
- [ ] @ManyToOne for customer and store
- [ ] @OneToMany cascade for cartItems
- [ ] @JsonIgnore for circular references if needed
- [ ] Lombok @Data, @NoArgsConstructor, @AllArgsConstructor
- [ ] @EntityListeners(AuditingEntityListener.class) for audit fields
- [ ] Helper methods: addItem(), removeItem(), clear(), calculateTotal()

---

### Task 3: CartItem JPA Entity (1 hour)

**Objective**: Create CartItem entity with calculations

**Deliverables**:

- [ ] Create CartItem.java entity class
- [ ] Implement product reference
- [ ] Add price calculation

**File**: `backend/src/main/java/com/kaknnea/pos/entity/CartItem.java`

**Key Features**:

- Relationship to Cart (many-to-one)
- Relationship to Product (many-to-one)
- Quantity, unit price, discount, total price fields
- Methods: updateQuantity, calculateTotal

**Checklist**:

- [ ] @Entity and @Table annotations
- [ ] @ManyToOne for cart and product
- [ ] Quantity validation (> 0)
- [ ] @Transient calculateTotal() method
- [ ] Audit fields (created_at, updated_at)
- [ ] Lombok annotations

---

### Task 4: CartRepository Interface (1 hour)

**Objective**: Create repository for database access

**Deliverables**:

- [ ] Create CartRepository interface
- [ ] Create CartItemRepository interface
- [ ] Define custom query methods

**Files**:

- `backend/src/main/java/com/kaknnea/pos/repository/CartRepository.java`
- `backend/src/main/java/com/kaknnea/pos/repository/CartItemRepository.java`

**CartRepository Methods**:

```java
Optional<Cart> findByIdAndStatus(Long id, CartStatus status);
Optional<Cart> findActiveCartByCustomerId(Long customerId);
List<Cart> findByStatusAndCustomerId(CartStatus status, Long customerId);
```

**CartItemRepository Methods**:

```java
Optional<CartItem> findByCartIdAndProductId(Long cartId, Long productId);
List<CartItem> findByCartId(Long cartId);
void deleteByCartIdAndProductId(Long cartId, Long productId);
```

**Checklist**:

- [ ] Extends JpaRepository<Cart, Long>
- [ ] Custom @Query methods for complex queries
- [ ] Proper parameter naming (@Param)
- [ ] Return types (Optional, List)

---

### Task 5: CartService Class (5 hours)

**Objective**: Implement business logic for cart operations

**Deliverables**:

- [ ] Create CartService with all CRUD operations
- [ ] Implement add/remove/update item logic
- [ ] Implement cart calculations

**File**: `backend/src/main/java/com/kaknnea/pos/service/CartService.java`

**Key Methods**:

```java
// Create and retrieve
Cart createCart(Long customerId, Long storeId)
Cart getCart(Long cartId)
Cart getActiveCartForCustomer(Long customerId)

// Item operations
CartItem addItemToCart(Long cartId, Long productId, int quantity)
CartItem updateCartItemQuantity(Long cartId, Long productId, int quantity)
void removeItemFromCart(Long cartId, Long productId)
void clearCart(Long cartId)

// Calculations
BigDecimal calculateCartTotal(Long cartId)
int calculateItemCount(Long cartId)

// Status management
void completeCart(Long cartId)
void abandonCart(Long cartId)

// Validation
void validateCartExists(Long cartId)
void validateProductExists(Long productId)
void validateQuantity(int quantity)
void validateUniqueItem(Long cartId, Long productId)
```

**Business Logic Rules**:

- Quantity must be > 0 and < 10,000
- Product must exist and be active
- Cannot add duplicate items (update quantity instead)
- Cart total calculated as sum of all items
- Total price = (unit_price × quantity) - discount

**Error Handling**:

- CartNotFoundException
- ProductNotFoundException
- InvalidQuantityException
- DuplicateCartItemException

**Checklist**:

- [ ] @Service annotation
- [ ] @Transactional for data modifications
- [ ] Dependency injection for repositories
- [ ] Exception handling with proper HTTP status codes
- [ ] Logging at key points (add, remove, calculate)
- [ ] Unit tests covering all methods

---

### Task 6: CartController REST Endpoints (4 hours)

**Objective**: Create REST API for cart operations

**Deliverables**:

- [ ] Create CartController with all endpoints
- [ ] Add request/response DTOs
- [ ] Implement proper HTTP methods and status codes

**File**: `backend/src/main/java/com/kaknnea/pos/controller/CartController.java`

**Endpoints**:

| Method | Endpoint                           | Auth    | Description                       |
| ------ | ---------------------------------- | ------- | --------------------------------- |
| POST   | /api/carts                         | CASHIER | Create new cart                   |
| GET    | /api/carts/{cartId}                | CASHIER | Get cart with items               |
| POST   | /api/carts/{cartId}/items          | CASHIER | Add item to cart                  |
| PUT    | /api/carts/{cartId}/items/{itemId} | CASHIER | Update item quantity              |
| DELETE | /api/carts/{cartId}/items/{itemId} | CASHIER | Remove item from cart             |
| DELETE | /api/carts/{cartId}                | CASHIER | Clear entire cart                 |
| POST   | /api/carts/{cartId}/checkout       | CASHIER | Complete cart (move to COMPLETED) |

**Request/Response DTOs**:

```java
// CreateCartRequest
{
  "customerId": 1,
  "storeId": 1
}

// AddItemRequest
{
  "productId": 1,
  "quantity": 5
}

// UpdateItemRequest
{
  "quantity": 10
}

// CartResponse
{
  "id": 1,
  "customerId": 1,
  "storeId": 1,
  "status": "ACTIVE",
  "items": [
    {
      "id": 1,
      "productId": 1,
      "productName": "Khmer Coffee",
      "quantity": 5,
      "unitPrice": 2.50,
      "discountAmount": 0,
      "totalPrice": 12.50
    }
  ],
  "itemCount": 5,
  "totalAmount": 12.50,
  "createdAt": "2026-02-05T10:30:00Z",
  "updatedAt": "2026-02-05T10:35:00Z"
}
```

**Authorization**:

```java
@PreAuthorize("hasAnyRole('CASHIER', 'MANAGER', 'OWNER')")
```

**Response Codes**:

- 201 Created (POST /api/carts)
- 200 OK (GET, PUT, DELETE)
- 400 Bad Request (invalid quantity, missing required fields)
- 401 Unauthorized (missing JWT token)
- 403 Forbidden (insufficient permissions)
- 404 Not Found (cart/product not found)
- 409 Conflict (duplicate item)

**Checklist**:

- [ ] @RestController and @RequestMapping("/api/carts")
- [ ] Proper @PostMapping, @GetMapping, @PutMapping, @DeleteMapping
- [ ] @PathVariable for cartId, itemId
- [ ] @RequestBody for request data
- [ ] @PreAuthorize authorization checks
- [ ] Proper response status codes (ResponseEntity)
- [ ] Input validation (@Valid, @NotNull)
- [ ] Exception handling with proper error responses

---

### Task 7: Unit Tests for Cart Service (5 hours)

**Objective**: Test all CartService methods

**Deliverables**:

- [ ] Create CartServiceTest.java
- [ ] Mock repositories and dependencies
- [ ] Test all CRUD operations
- [ ] Test business logic and validations

**File**: `backend/src/test/java/com/kaknnea/pos/service/CartServiceTest.java`

**Test Cases**:

```java
@Test void createCart_Success() {}
@Test void createCart_CustomerNotFound() {}
@Test void getCart_Success() {}
@Test void getCart_NotFound() {}
@Test void addItemToCart_Success() {}
@Test void addItemToCart_ProductNotFound() {}
@Test void addItemToCart_InvalidQuantity() {}
@Test void addItemToCart_DuplicateItem() {}
@Test void updateItemQuantity_Success() {}
@Test void updateItemQuantity_InvalidQuantity() {}
@Test void removeItemFromCart_Success() {}
@Test void removeItemFromCart_ItemNotFound() {}
@Test void clearCart_Success() {}
@Test void calculateCartTotal_WithMultipleItems() {}
@Test void calculateCartTotal_WithDiscount() {}
@Test void completeCart_Success() {}
@Test void abandonCart_Success() {}
```

**Mocking**:

- @Mock CartRepository
- @Mock CartItemRepository
- @Mock ProductRepository
- @Mock CustomerRepository
- @InjectMocks CartService

**Checklist**:

- [ ] @ExtendWith(MockitoExtension.class)
- [ ] Mock all dependencies
- [ ] Given-When-Then structure
- [ ] Assert all expected outcomes
- [ ] Test edge cases (null, empty, invalid)
- [ ] Test exception throwing

---

### Task 8: Integration Tests for CartController (5 hours)

**Objective**: Test REST API endpoints with database

**Deliverables**:

- [ ] Create CartControllerIntegrationTest.java
- [ ] Test all endpoints with real database
- [ ] Test authorization and error scenarios

**File**: `backend/src/test/java/com/kaknnea/pos/controller/CartControllerIntegrationTest.java`

**Test Cases**:

```java
@Test void createCart_Success() {}
@Test void createCart_Unauthorized() {}
@Test void addItemToCart_Success() {}
@Test void addItemToCart_InvalidQuantity() {}
@Test void updateItemQuantity_Success() {}
@Test void removeItemFromCart_Success() {}
@Test void clearCart_Success() {}
@Test void getCart_NotFound() {}
@Test void completeCart_Success() {}
@Test void cartTotal_CalculatedCorrectly() {}
```

**Test Setup**:

- @SpringBootTest
- @AutoConfigureMockMvc
- @Transactional (rollback after each test)
- TestRestTemplate or MockMvc

**Checklist**:

- [ ] Database initialized with test data
- [ ] JWT token generated for authenticated requests
- [ ] Verify response body structure
- [ ] Verify HTTP status codes
- [ ] Verify authorization checks
- [ ] Verify database state after operations
- [ ] Cleanup after each test

---

### Task 9: E2E Tests (3 hours)

**Objective**: Add cart tests to existing E2E test suite

**Deliverables**:

- [ ] Add cart tests to scripts/e2e-tests.sh
- [ ] Test full workflow (add/remove/checkout)

**Test Scenarios**:

```bash
# 1. Add item to cart
POST /api/carts (create cart)
POST /api/carts/{id}/items (add item)
GET /api/carts/{id} (verify item added)

# 2. Update item quantity
PUT /api/carts/{id}/items/{itemId} (update quantity)
GET /api/carts/{id} (verify quantity updated)

# 3. Remove item
DELETE /api/carts/{id}/items/{itemId}
GET /api/carts/{id} (verify item removed)

# 4. Clear cart
DELETE /api/carts/{id}
GET /api/carts/{id} (verify cart empty)

# 5. Complete cart
POST /api/carts/{id}/checkout (complete)
GET /api/carts/{id} (verify status=COMPLETED)
```

**Checklist**:

- [ ] All curl requests formatted correctly
- [ ] Proper JWT token included in headers
- [ ] Response validation (status, body)
- [ ] E2E test count increased (original 9 + cart tests)
- [ ] All tests passing 100%

---

### Task 10: Documentation & Code Review (2 hours)

**Objective**: Document code and prepare for next phase

**Deliverables**:

- [ ] Add API documentation comments
- [ ] Create CART_API.md documentation
- [ ] Code review and cleanup
- [ ] Update main README.md

**Documentation**:

- Javadoc for all public methods
- DTO field descriptions
- Error response examples
- Usage examples in CART_API.md

**Code Review Checklist**:

- [ ] No unused imports
- [ ] Consistent naming conventions
- [ ] Proper error handling
- [ ] All tests passing
- [ ] Code coverage > 80%
- [ ] No security vulnerabilities
- [ ] Follows existing code patterns

---

## Testing Checklist

### Unit Test Coverage

- [ ] CartService: All methods tested
- [ ] CartRepository: Query methods verified
- [ ] Exception handling: All cases covered

### Integration Test Coverage

- [ ] Create cart endpoint: Success + failures
- [ ] Add item endpoint: Success + validations
- [ ] Update item endpoint: Success + edge cases
- [ ] Remove item endpoint: Success + not found
- [ ] Clear cart endpoint: Success
- [ ] Get cart endpoint: Success + not found
- [ ] Authorization checks: All endpoints

### E2E Test Coverage

- [ ] Complete workflow (add → update → remove → checkout)
- [ ] Error scenarios (invalid data, not found)
- [ ] Authorization (CASHIER, MANAGER, OWNER)

### Performance

- [ ] GET /api/carts/{id} < 100ms
- [ ] POST /api/carts/{id}/items < 150ms
- [ ] DELETE /api/carts/{id}/items/{itemId} < 100ms

---

## Success Criteria

✅ **MUST HAVE** (Blocking):

- [ ] Cart and CartItem entities created
- [ ] CartRepository and CartItemRepository implemented
- [ ] CartService with CRUD operations complete
- [ ] CartController with all 7 endpoints working
- [ ] All unit tests passing (CartService)
- [ ] All integration tests passing (CartController)
- [ ] Authorization checks implemented
- [ ] V13 migration runs without errors

✅ **SHOULD HAVE** (Important):

- [ ] E2E tests added and passing
- [ ] Error handling comprehensive
- [ ] Logging added to service methods
- [ ] Code follows existing patterns
- [ ] API documentation complete

⚠️ **NICE TO HAVE** (Optional):

- [ ] Performance optimizations
- [ ] Additional validation rules
- [ ] Advanced caching

---

## Files to Create/Modify

### Create New Files:

1. `backend/src/main/resources/db/migration/V13__cart_system.sql`
2. `backend/src/main/java/com/kaknnea/pos/entity/Cart.java`
3. `backend/src/main/java/com/kaknnea/pos/entity/CartItem.java`
4. `backend/src/main/java/com/kaknnea/pos/repository/CartRepository.java`
5. `backend/src/main/java/com/kaknnea/pos/repository/CartItemRepository.java`
6. `backend/src/main/java/com/kaknnea/pos/service/CartService.java`
7. `backend/src/main/java/com/kaknnea/pos/controller/CartController.java`
8. `backend/src/main/java/com/kaknnea/pos/dto/CartRequestDTO.java`
9. `backend/src/main/java/com/kaknnea/pos/dto/CartResponseDTO.java`
10. `backend/src/test/java/com/kaknnea/pos/service/CartServiceTest.java`
11. `backend/src/test/java/com/kaknnea/pos/controller/CartControllerIntegrationTest.java`
12. `docs/CART_API.md`

### Modify Existing Files:

1. `scripts/e2e-tests.sh` - Add cart workflow tests
2. `README.md` - Update with cart feature status
3. `pom.xml` - Add test dependencies if needed

---

## Daily Progress Log

### Feb 5 (Today) - Tasks 1-2

- [ ] Morning: Design schema, create migration (Task 1) - 2 hours
- [ ] Afternoon: Create Cart entity, begin CartItem (Tasks 2-3) - 4 hours
- [ ] End of day: Git commit and push

### Feb 6 - Tasks 3-4

- [ ] Morning: Complete CartItem entity, create repositories (Tasks 3-4) - 3 hours
- [ ] Afternoon: Begin CartService (Task 5) - 5 hours
- [ ] End of day: Git commit and push

### Feb 7 - Task 5

- [ ] Morning: Complete CartService (Task 5) - 5 hours
- [ ] Afternoon: Begin CartController, create DTOs (Task 6) - 3 hours
- [ ] End of day: Git commit and push

### Feb 8 - Task 6

- [ ] Full day: Complete CartController, all endpoints (Task 6) - 8 hours
- [ ] End of day: Git commit and push

### Feb 9 - Tasks 7-8

- [ ] Morning: Unit tests for CartService (Task 7) - 5 hours
- [ ] Afternoon: Integration tests for CartController (Task 8) - 3 hours
- [ ] End of day: Git commit and push

### Feb 10 - Tasks 9-10

- [ ] Morning: E2E tests, update test suite (Task 9) - 3 hours
- [ ] Afternoon: Documentation, code review (Task 10) - 2 hours
- [ ] Late afternoon: Performance testing, final fixes
- [ ] End of day: Final commit and push

### Feb 11 - Review & Polish

- [ ] Morning: Review all code, verify tests passing
- [ ] Afternoon: Prepare for Week 2 (Frontend)
- [ ] EOD: Verify 100% test pass rate

---

## Notes

- This breakdown is optimized for a single developer working 8 hours/day
- Time estimates include code writing, testing, and debugging
- Buffer time included within daily tasks (20% contingency)
- All code must follow existing project patterns
- No external API calls (mocking Stripe, PayPal for now)
- Database migrations must be tested before commit

---

## Next Phase: Week 2 (Frontend)

Once backend is complete, move to:

1. Design shopping cart state (NgRx)
2. Create cart components (display, add, remove)
3. Integrate with CartService API
4. E2E testing of full workflow

**Start Date**: February 12, 2026
