# KAKNNEA POS - Quick Reference Guide

## Daily Cashier Workflow

### Morning Setup

1. **Login**: Use your assigned email/password
2. **Open Shift**:
   - Click "Open Shift" button
   - Enter opening cash amount (riel)
   - Confirm and start sales

### Processing Sales

1. **New Sale**: Click "New Sale" or press `F2`
2. **Add Items**:
   - Search product by name/SKU/barcode
   - Enter quantity
   - Items auto-add to cart
3. **Customer** (optional):
   - Search by phone/name
   - Create new customer if needed
4. **Payment**:
   - Click "Pay" or press `F5`
   - Select payment method
   - Enter amount received
   - Print receipt

### End of Day

1. **Close Shift**:
   - Click "Close Shift"
   - Count actual cash
   - Enter closing amount
   - System shows variance
2. **Logout**: Click user menu → Logout

## Admin/Owner Daily Checklist

### Morning Review

- [ ] Login as Owner/Manager
- [ ] Check yesterday's sales summary
- [ ] Review inventory alerts
- [ ] Monitor staff attendance
- [ ] Check system status

### Staff Management

- [ ] Review cashier performance
- [ ] Approve any shift variances
- [ ] Address operational issues

### Business Oversight

- [ ] Check low stock items
- [ ] Review pending orders
- [ ] Monitor cash flow
- [ ] Update product pricing

## Keyboard Shortcuts

| Shortcut | Function  | Description           |
| -------- | --------- | --------------------- |
| `F1`     | Help      | Show help menu        |
| `F2`     | New Sale  | Start new transaction |
| `F3`     | Search    | Product search        |
| `F4`     | Customer  | Customer lookup       |
| `F5`     | Payment   | Process payment       |
| `F6`     | Void      | Cancel transaction    |
| `F7`     | Reports   | Open reports          |
| `F8`     | Settings  | System settings       |
| `F9`     | Logout    | User logout           |
| `F10`    | Emergency | Emergency stop        |

## Common Tasks

### Adding Products to Sale

1. Click product or scan barcode
2. Enter quantity (default: 1)
3. Product adds to cart automatically
4. Repeat for all items

### Applying Discounts

1. Select item in cart
2. Click "Discount" button
3. Enter discount amount/percentage
4. Requires manager approval for >10%

### Customer Credit Sales

1. Search/select customer
2. Process sale normally
3. Select "Credit" payment method
4. System tracks customer balance

### Inventory Count

1. Go to Inventory → Physical Count
2. Scan/count items
3. Enter actual quantities
4. System calculates adjustments

## Reports Quick Access

### Daily Reports

- **Sales Summary**: `/api/reports/daily?date=today`
- **Top Products**: `/api/reports/top-products?date=today`
- **Cashier Performance**: `/api/reports/cashier-performance?date=today`

### Monthly Reports

- **Sales Trends**: `/api/reports/monthly?year=current`
- **Category Analysis**: `/api/reports/category-performance`

### Export Options

- **CSV**: Add `.csv` to report URLs
- **PDF**: Use `/api/reports/daily-z-report.pdf`

## Troubleshooting Quick Fixes

### System Slow

- Clear browser cache
- Restart application
- Check internet connection

### Payment Terminal Issues

- Restart terminal
- Check network connection
- Use manual entry as backup

### Product Not Found

- Check spelling/SKU
- Verify product is active
- Contact admin to add product

### Shift Variance

- Double-check cash count
- Verify all transactions recorded
- Get manager approval for variance

## Emergency Contacts

| Role       | Contact             | Purpose            |
| ---------- | ------------------- | ------------------ |
| IT Support | it@kaknnea.com      | Technical issues   |
| Manager    | manager@kaknnea.com | Operational issues |
| Owner      | owner@kaknnea.com   | Business decisions |

## Status Indicators

| Color     | Status  | Action Required     |
| --------- | ------- | ------------------- |
| 🟢 Green  | Normal  | None                |
| 🟡 Yellow | Warning | Monitor closely     |
| 🔴 Red    | Error   | Immediate attention |

## Backup Procedures

### Daily Backup

- Automatic at 2:00 AM
- Location: `/backups/daily/`
- Retention: 30 days

### Manual Backup

```bash
# Database backup
mysqldump -u kaknnea -pkaknnea kaknnea_pos > backup.sql

# File backup
tar -czf files_backup.tar.gz /app/uploads/
```

## Security Best Practices

### Password Management

- Use strong passwords (8+ characters)
- Change every 90 days
- Never share credentials

### Access Control

- Logout when leaving station
- Lock screen for breaks
- Report suspicious activity

### Data Protection

- Never write down passwords
- Use secure networks only
- Report lost devices immediately

---

_For detailed procedures, refer to the full User Manual._
