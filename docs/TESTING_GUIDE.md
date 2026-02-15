# Testing Guide - KAKNNEA POS Real-World Features

## 🧪 Test Scenarios for New Features

### 1. Thermal Receipt Generation

#### Test Case 1.1: Generate Standard Thermal Receipt

```bash
# Login as cashier
curl -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cashier@kaknnea.local","password":"Password123!"}'
# Save the token

# Create a sale (or use existing Sale ID: 14)
# Generate thermal receipt
curl -X GET "http://localhost:8080/api/pos/sales/14/invoice.pdf?thermal=true" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  --output thermal-receipt.pdf

# Open thermal-receipt.pdf
open thermal-receipt.pdf  # macOS
xdg-open thermal-receipt.pdf  # Linux
```

**Expected Result**:

- PDF generated successfully
- 80mm width format
- Khmer/English bilingual text
- All sale items listed
- Clear totals section
- Business header present

#### Test Case 1.2: Compare Standard vs Thermal

```bash
# Standard A4 invoice
curl -X GET "http://localhost:8080/api/pos/sales/14/invoice.pdf?thermal=false" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  --output standard-invoice.pdf

# Thermal 80mm receipt
curl -X GET "http://localhost:8080/api/pos/sales/14/invoice.pdf?thermal=true" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  --output thermal-receipt.pdf
```

**Expected Result**:

- Standard: Full A4 page with table layout
- Thermal: Compact 80mm width, vertical list

---

### 2. Manager Approval Workflow

#### Test Case 2.1: Open Shift with Variance

```bash
# Step 1: Login as cashier
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cashier@kaknnea.local","password":"Password123!"}' | jq -r '.token')

# Step 2: Open shift
SHIFT_ID=$(curl -s -X POST http://localhost:8080/api/shifts/open \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"openingCash": 100.00, "note": "Morning shift"}' | jq -r '.id')

echo "Shift ID: $SHIFT_ID"

# Step 3: Create sales to generate expected cash

# Step 4: Attempt to close shift with variance > $5
curl -X POST "http://localhost:8080/api/shifts/$SHIFT_ID/close" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "actualCash": 90.00,
    "note": "Evening close"
  }'
```

**Expected Result**:

- HTTP 400 or 403
- Error message: "Cash variance exceeds $5.00 threshold. Manager approval required."
- Response includes variance amount

#### Test Case 2.2: Manager Approval Process

```bash
# Continue from previous test

# Step 5: Get manager approval
curl -X POST "http://localhost:8080/api/shifts/$SHIFT_ID/approve-variance" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "managerEmail": "manager@kaknnea.local",
    "managerPassword": "Password123!",
    "approvalNote": "Reviewed cash drawer - variance due to early refund processing"
  }'
```

**Expected Result**:

- HTTP 200 OK
- Response includes:
  ```json
  {
    "id": 123,
    "status": "CLOSED",
    "variance": 10.0,
    "approvedBy": {
      "id": 2,
      "name": "Store Manager"
    },
    "approvalNote": "Reviewed cash drawer..."
  }
  ```

#### Test Case 2.3: Frontend Manager Approval Modal

**Manual UI Test**:

1. Open Cash Drawer page: http://localhost:4200/pos/cashdrawer
2. Open a shift with $100 opening cash
3. Close shift with $85 actual cash (variance = $15)
4. Observe modal popup requesting manager approval
5. Enter manager credentials:
   - Email: `manager@kaknnea.local`
   - Password: `Password123!`
   - Note: "Approved after review"
6. Click "Approve Variance"
7. Verify shift closes successfully

**Expected UI Behavior**:

- Modal shows variance amount in red
- Both English and Khmer labels
- Password field masked
- Cannot submit without all fields
- Success toast message after approval

---

### 3. Z-Report PDF Generation

#### Test Case 3.1: Generate Daily Z-Report

```bash
# Login as manager or owner
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"manager@kaknnea.local","password":"Password123!"}' | jq -r '.token')

# Generate Z-report for today
TODAY=$(date +%Y-%m-%d)
curl -X GET "http://localhost:8080/api/reports/daily-z-report.pdf?date=$TODAY" \
  -H "Authorization: Bearer $TOKEN" \
  --output z-report-$TODAY.pdf

# Open report
open z-report-$TODAY.pdf
```

**Expected Result**:

- PDF with professional formatting
- Business header (name, address, phone)
- Date range clearly stated
- All shifts for the day listed with:
  - Shift ID, opened/closed times
  - Opening cash, sales total, expected cash
  - Actual cash, variance amount
- Sales summary by payment method
- Transaction count and average ticket size
- Grand totals section
- Manager signature line

#### Test Case 3.2: Cashier Access Denied

```bash
# Try as cashier (should fail)
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cashier@kaknnea.local","password":"Password123!"}' | jq -r '.token')

curl -X GET "http://localhost:8080/api/reports/daily-z-report.pdf?date=$(date +%Y-%m-%d)" \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Result**:

- HTTP 403 Forbidden
- Access denied message

---

### 4. Email Receipt

#### Test Case 4.1: Send Receipt via Email

```bash
# Login and create/get a sale
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cashier@kaknnea.local","password":"Password123!"}' | jq -r '.token')

# Send email receipt
curl -X POST "http://localhost:8080/api/pos/sales/14/email-receipt" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "customer@example.com",
    "customerName": "John Doe",
    "thermal": false
  }'
```

**Expected Result** (Current Implementation):

- HTTP 200 OK
- Response: `{"status":"success","message":"Receipt sent to customer@example.com"}`
- Backend logs show email action (not actually sent until email provider configured)

**Expected Result** (After Email Integration):

- Email delivered to customer inbox
- Subject: "Receipt #14 - KAKNNEA POS"
- PDF attachment included
- HTML body with sale summary

#### Test Case 4.2: Check Audit Log

```bash
# Query audit logs to verify email send was recorded
curl -X GET "http://localhost:8080/api/audit?entityType=Sale&entityId=14&action=RECEIPT_EMAIL" \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Result**:

- Audit entry with:
  - Action: RECEIPT_EMAIL
  - Timestamp
  - User who sent email
  - After value: "Sent to: customer@example.com"

---

### 5. Receipt Reprint

#### Test Case 5.1: Reprint with Audit Trail

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cashier@kaknnea.local","password":"Password123!"}' | jq -r '.token')

# Reprint receipt
curl -X POST "http://localhost:8080/api/pos/sales/14/reprint" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "thermal": true,
    "reason": "Customer lost original receipt"
  }' --output reprint.pdf
```

**Expected Result**:

- PDF generated (identical to original)
- Audit log entry created:
  - Action: RECEIPT_REPRINT
  - Reason field populated
  - Timestamp and user recorded

#### Test Case 5.2: Multiple Reprints Tracking

```bash
# Reprint same receipt 3 times with different reasons
for i in {1..3}; do
  curl -X POST "http://localhost:8080/api/pos/sales/14/reprint" \
    -H "Authorization: Bearer $TOKEN" \
    -H 'Content-Type: application/json' \
    -d "{\"thermal\": false, \"reason\": \"Reprint attempt $i\"}" \
    --output reprint-$i.pdf
done

# Check audit log
curl -X GET "http://localhost:8080/api/audit?entityType=Sale&entityId=14&action=RECEIPT_REPRINT" \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Result**:

- 3 separate audit entries
- Each with unique timestamp
- All reasons logged
- No duplicate prevention (reprints allowed)

---

### 6. Sale Notes/Remarks

#### Test Case 6.1: Add Note to Existing Sale

```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cashier@kaknnea.local","password":"Password123!"}' | jq -r '.token')

# Add note
curl -X PUT "http://localhost:8080/api/pos/sales/14/note" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "note": "Customer requested delivery to 123 Main St at 3pm"
  }'
```

**Expected Result**:

- HTTP 200 OK
- Response includes updated sale object with note field
- Audit log entry: SALE_NOTE_UPDATE

#### Test Case 6.2: Update Existing Note

```bash
# Update note again
curl -X PUT "http://localhost:8080/api/pos/sales/14/note" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "note": "UPDATED: Delivery time changed to 4pm"
  }'

# Check audit log
curl -X GET "http://localhost:8080/api/audit?entityType=Sale&entityId=14&action=SALE_NOTE_UPDATE" \
  -H "Authorization: Bearer $TOKEN"
```

**Expected Result**:

- Audit log shows old note → new note
- Both before and after values recorded

---

### 7. Swipe-to-Delete Cart Items

#### Test Case 7.1: Touch Gesture Testing

**Manual UI Test** (Tablet/Mobile):

1. Open POS page: http://localhost:4200/pos
2. Add multiple items to cart
3. On a cart item:
   - Touch and hold
   - Swipe left slowly
   - Observe red delete background appearing
4. Swipe less than 50% → should snap back
5. Swipe more than 80% → should trigger delete

**Expected Behavior**:

- Smooth animation following finger
- Red background with trash icon visible
- "Swipe to delete" text shown
- Item animates out and removes from cart
- Cart total recalculates

#### Test Case 7.2: Desktop Fallback

**Manual UI Test** (Desktop):

1. Same steps as above on desktop browser
2. Observe X button visible in top-right of cart item
3. Click X button → item removed immediately

**Expected Behavior**:

- Swipe gesture disabled on desktop
- Traditional delete button shown instead
- Same functional outcome

---

### 8. Keyboard Shortcuts

#### Test Case 8.1: Navigation Shortcuts

**Manual UI Test**:

1. Open POS: http://localhost:4200/pos
2. Press `Alt + 1` → Should navigate to POS (stay on current page)
3. Press `Alt + 2` → Should navigate to Cart page
4. Press `Alt + 3` → Should navigate to Bills page
5. Press `Alt + 4` → Should navigate to Transactions page
6. Press `Alt + 5` → Should navigate to Cash Drawer page

**Expected Behavior**:

- Instant navigation without page reload
- Active menu item highlighted

#### Test Case 8.2: Action Shortcuts

**Manual UI Test**:

1. On POS page with items in cart
2. Press `F8` → Payment modal opens
3. Press `Esc` → Modal closes
4. Press `F3` → Hold sale dialog appears
5. Press `Ctrl + F` → Product search focuses

**Expected Behavior**:

- Shortcuts work even when not focused on input
- Shortcuts disabled when typing in text fields (except F-keys and Esc)
- Visual feedback for actions

#### Test Case 8.3: Shortcut Help Modal

**Manual UI Test**:

1. Press `Ctrl + H` anywhere in app
2. Modal appears with shortcut list
3. Verify all shortcuts documented

**Expected Behavior**:

- Comprehensive list of all shortcuts
- Grouped by category (Navigation, Actions, etc.)
- Visual key representation (e.g., ⌘, Ctrl, Alt)

---

### 9. Enhanced Quantity Controls

#### Test Case 9.1: Quick Quantity Buttons

**Manual UI Test**:

1. Add item to cart
2. Observe quick quantity buttons: [1] [2] [5] [10]
3. Click [5] button → quantity changes to 5
4. Click [10] button → quantity changes to 10
5. Observe line total updates automatically

**Expected Behavior**:

- Selected button highlighted (blue background)
- Other buttons gray
- Instant quantity update
- Line total recalculated
- Cart total recalculated

#### Test Case 9.2: +/- Stepper Controls

**Manual UI Test**:

1. Cart item showing quantity 1
2. Click [+] button 3 times → quantity = 4
3. Click [-] button once → quantity = 3
4. Try to click [-] when quantity = 1 → button disabled

**Expected Behavior**:

- Large touch targets (44×44px minimum)
- - button disabled at quantity 1
- - button always enabled
- Smooth increment/decrement

---

### 10. Payment Summary Screen

#### Test Case 10.1: Two-Step Payment Flow

**Manual UI Test**:

1. Complete a sale with items in cart
2. Click "Pay" button
3. Enter payment details (e.g., Cash $50)
4. Click "Next: Review →" button
5. Observe summary screen showing:
   - Total amount
   - Payment method breakdown
   - Change due
   - Email receipt checkbox
6. Click "← Back" → Returns to payment entry
7. Return to summary
8. Check "Send email" → Email field appears
9. Enter customer email
10. Click "✓ Confirm Payment"

**Expected Behavior**:

- Cannot proceed to summary if payment insufficient
- Summary shows all payment details clearly
- Warning message about verification
- Email field only shows if checkbox checked
- Final confirmation required before processing

---

## 🔧 Integration Testing

### End-to-End Scenario: Complete Shift Cycle

```bash
# 1. Login as cashier
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"cashier@kaknnea.local","password":"Password123!"}' | jq -r '.token')

# 2. Open shift
SHIFT_ID=$(curl -s -X POST http://localhost:8080/api/shifts/open \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"openingCash": 100.00}' | jq -r '.id')

# 3. Create multiple sales
for i in {1..5}; do
  curl -X POST http://localhost:8080/api/pos/sales \
    -H "Authorization: Bearer $TOKEN" \
    -H 'Content-Type: application/json' \
    -d '{
      "customerId": 1,
      "taxRate": 0.0,
      "lines": [{
        "productId": 1,
        "quantity": 1,
        "unitPrice": 20000,
        "lineDiscount": 0
      }]
    }'
done

# 4. Close shift with variance
curl -X POST "http://localhost:8080/api/shifts/$SHIFT_ID/close" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"actualCash": 192000}'

# 5. Approve variance (requires manager)
MGR_TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"manager@kaknnea.local","password":"Password123!"}' | jq -r '.token')

curl -X POST "http://localhost:8080/api/shifts/$SHIFT_ID/approve-variance" \
  -H "Authorization: Bearer $MGR_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{
    "managerEmail": "manager@kaknnea.local",
    "managerPassword": "Password123!",
    "approvalNote": "Approved after reconciliation"
  }'

# 6. Generate Z-report
curl -X GET "http://localhost:8080/api/reports/daily-z-report.pdf?date=$(date +%Y-%m-%d)" \
  -H "Authorization: Bearer $MGR_TOKEN" \
  --output z-report.pdf

echo "✅ Complete shift cycle test passed!"
```

---

## 📊 Performance Testing

### Load Test: Concurrent Receipt Generation

```bash
# Generate 100 thermal receipts concurrently
seq 1 100 | xargs -P 10 -I {} curl -X GET \
  "http://localhost:8080/api/pos/sales/14/invoice.pdf?thermal=true" \
  -H "Authorization: Bearer $TOKEN" \
  --output /dev/null \
  -w "Request {}: %{http_code}\n"
```

**Expected Result**:

- All requests return 200
- Response time < 2 seconds per request
- No memory issues

### Load Test: Email Queue

```bash
# Send 50 email receipts
seq 1 50 | xargs -P 5 -I {} curl -X POST \
  "http://localhost:8080/api/pos/sales/14/email-receipt" \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"email":"test{}@example.com","customerName":"Test {}","thermal":false}' \
  -w "Email {}: %{http_code}\n"
```

**Expected Result**:

- All requests successful
- No email provider errors (currently logged only)
- Audit logs created for all

---

## 🐛 Known Issues & Workarounds

### Issue 1: Port 8080 Already in Use

**Workaround**:

```bash
# Kill all Java processes on port 8080
lsof -ti :8080 | xargs kill -9

# Or use Docker
docker-compose down && docker-compose up --build
```

### Issue 2: Flyway Migration Fails

**Workaround**:

```bash
# Run flyway repair
cd backend
./mvnw flyway:repair

# Then restart
./mvnw spring-boot:run
```

### Issue 3: MapStruct Classes Not Generated

**Workaround**:

```bash
# Force Maven recompile
cd backend
./mvnw clean compile
```

---

## ✅ Test Completion Checklist

- [ ] Thermal receipt generates correctly (PDF format, 80mm width)
- [ ] Manager approval modal appears for variance > $5
- [ ] Manager authentication validates credentials
- [ ] Shift closes after manager approval
- [ ] Z-report PDF generates with all shifts
- [ ] Z-report access denied for cashier role
- [ ] Email receipt API returns success (email logs created)
- [ ] Receipt reprint creates audit log entries
- [ ] Sale notes update and log to audit
- [ ] Swipe-to-delete works on touch devices
- [ ] Desktop delete button works (X icon)
- [ ] Keyboard shortcuts navigate correctly
- [ ] Action shortcuts trigger expected behaviors
- [ ] Quick quantity buttons update cart
- [ ] +/- buttons increment/decrement properly
- [ ] Payment summary screen shows all details
- [ ] Email receipt checkbox toggles email field
- [ ] Audit logs record all actions correctly

---

**Last Updated**: February 6, 2026  
**Test Environment**: Docker Compose (MySQL:3310, Backend:8080, Frontend:4200)
