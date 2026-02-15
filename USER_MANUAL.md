# KAKNNEA POS - User Manual

## Table of Contents

1. [System Overview](#system-overview)
2. [Getting Started](#getting-started)
3. [User Roles & Permissions](#user-roles--permissions)
4. [Cashier Daily Workflow](#cashier-daily-workflow)
5. [Admin/Owner Operations](#adminowner-operations)
6. [Reports & Analytics](#reports--analytics)
7. [Inventory Management](#inventory-management)
8. [User Management](#user-management)
9. [Troubleshooting](#troubleshooting)
10. [API Reference](#api-reference)
11. [Best Practices](#best-practices)

---

## System Overview

KAKNNEA POS is a comprehensive Point of Sale system designed for retail businesses in Cambodia. The system provides:

- **Multi-user support** with role-based access control
- **Real-time sales processing** with inventory tracking
- **Comprehensive reporting** for business intelligence
- **Offline-first architecture** for reliability
- **Mobile-responsive design** optimized for tablets
- **Multi-language support** (English/Khmer)

### Key Features

- ✅ Cashier POS interface with cart management
- ✅ Shift management with cash reconciliation
- ✅ Product catalog with categories and modifiers
- ✅ Customer management and credit accounts
- ✅ Inventory tracking and stock movements
- ✅ Daily/monthly reporting and analytics
- ✅ User management and role-based permissions
- ✅ Tax calculation and compliance reporting
- ✅ Payment processing (Cash, Card, Credit)
- ✅ Receipt printing and digital receipts

---

## Getting Started

### System Requirements

- **Operating System**: macOS, Windows, or Linux
- **Browser**: Modern web browser (Chrome, Firefox, Safari, Edge)
- **Hardware**: Tablet or desktop computer
- **Network**: Internet connection for online operations

### Installation & Setup

#### Docker Deployment (Recommended)

```bash
# Clone the repository
git clone <repository-url>
cd kaknnea-pos

# Start the development environment
./scripts/dev-up.sh

# Access the application
# Frontend: http://localhost:4200
# Backend API: http://localhost:8080
# Database: localhost:3310
```

#### Manual Setup

1. **Backend Setup**:

   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```

2. **Frontend Setup**:

   ```bash
   cd frontend
   npm install
   npm start
   ```

3. **Database Setup**:
   - MySQL 8.0 on port 3310
   - Database: `kaknnea_pos`
   - User: `kaknnea`, Password: `kaknnea`

### Initial Configuration

1. Access the application at `http://localhost:4200`
2. Login with default admin credentials
3. Configure store settings, tax rates, and payment methods
4. Set up product categories and initial inventory
5. Create user accounts for staff

---

## User Roles & Permissions

### Available Roles

#### 👑 **Owner**

- Full system access
- User management
- Financial reporting
- System configuration
- All permissions

#### 👨‍💼 **Manager**

- Daily operations oversight
- Staff performance monitoring
- Inventory management
- Sales reporting
- Shift approval

#### 💰 **Cashier**

- POS sales processing
- Customer management
- Basic inventory viewing
- Shift management

#### 👨‍💻 **Accountant** (Future)

- Financial reporting access
- Tax compliance
- Audit trail review

### Default Users

| Email                   | Password       | Role    | Permissions               |
| ----------------------- | -------------- | ------- | ------------------------- |
| `owner@kaknnea.local`   | `Password123!` | Owner   | Full Access               |
| `manager@kaknnea.local` | `Password123!` | Manager | Reports, Users, Inventory |
| `cashier@kaknnea.local` | `Password123!` | Cashier | POS, Customers            |

---

## Cashier Daily Workflow

### Morning Setup

1. **Login** to the system
2. **Open Shift**:
   - Enter opening cash amount
   - System validates and creates shift record
3. **Verify System Status**:
   - Check printer connectivity
   - Verify payment terminals

### Sales Processing

1. **Start New Sale**:
   - Click "New Sale" or press keyboard shortcut
   - System creates shopping cart

2. **Add Products**:
   - Search by name, SKU, or barcode
   - Select product from catalog
   - Enter quantity
   - Apply discounts if authorized

3. **Customer Management**:
   - Search existing customers
   - Create new customer accounts
   - Apply customer-specific pricing

4. **Payment Processing**:
   - Select payment method (Cash/Card/Credit)
   - Enter payment amount
   - System calculates change
   - Print receipt

### End of Day

1. **Close Shift**:
   - Count actual cash in register
   - Enter closing cash amount
   - System calculates variance
   - Generate shift summary report

2. **Review Daily Performance**:
   - View sales totals
   - Check transaction count
   - Review any variances

---

## Admin/Owner Operations

### Daily Management

1. **Morning Business Review**:
   - Login as Owner/Manager
   - Review previous day's sales summary
   - Check inventory levels
   - Monitor staff attendance

2. **Staff Management**:
   - Review cashier performance reports
   - Approve shift variances if needed
   - Address any operational issues

3. **Inventory Oversight**:
   - Review low stock alerts
   - Approve inventory adjustments
   - Monitor stock movements

### Weekly/Monthly Tasks

1. **Financial Reporting**:
   - Generate monthly sales reports
   - Review profit/loss statements
   - Export data for accounting software

2. **Performance Analysis**:
   - Analyze top-selling products
   - Review category performance
   - Identify sales trends

3. **Compliance & Tax**:
   - Generate tax reports
   - Maintain audit trails
   - Prepare financial statements

### System Administration

1. **User Management**:
   - Create new staff accounts
   - Update user permissions
   - Deactivate terminated employees

2. **Product Catalog**:
   - Add new products
   - Update pricing and descriptions
   - Manage product categories

3. **System Configuration**:
   - Update business settings
   - Configure tax rates
   - Set up payment methods

---

## Reports & Analytics

### Daily Reports

- **Sales Summary**: Gross sales, net sales, transaction count
- **Top Products**: Best-selling items by quantity and revenue
- **Cashier Performance**: Individual staff sales metrics
- **Shift Reports**: Cash reconciliation and variance analysis

### Monthly Reports

- **Sales Trends**: Month-over-month comparisons
- **Category Performance**: Product category analysis
- **Tax Reports**: Tax collected and payable amounts
- **Inventory Valuation**: Current stock value calculations

### Export Options

- **CSV Export**: For spreadsheet analysis
- **PDF Reports**: Professional formatted documents
- **Real-time Dashboard**: Live sales monitoring

---

## Inventory Management

### Product Catalog

1. **Product Information**:
   - SKU and barcode
   - Name (English/Khmer)
   - Price and cost
   - Category classification

2. **Inventory Tracking**:
   - Current stock levels
   - Low stock alerts
   - Stock movement history

### Stock Operations

1. **Stock In** (Receiving):
   - Record supplier deliveries
   - Update inventory quantities
   - Track cost changes

2. **Stock Out** (Sales):
   - Automatic deduction on sales
   - Real-time inventory updates

3. **Adjustments**:
   - Physical count corrections
   - Damaged goods write-offs
   - Audit trail maintenance

---

## User Management

### Creating Users

1. **Access User Management** (Owner/Manager only)
2. **Create New Account**:
   - Enter email address
   - Set full name
   - Assign role (Cashier/Manager)
   - Set initial password

3. **Configure Permissions**:
   - POS access
   - Reporting access
   - Inventory management
   - User administration

### User Maintenance

1. **Update User Information**:
   - Change contact details
   - Update permissions
   - Reset passwords

2. **Account Management**:
   - Activate/deactivate accounts
   - Role changes
   - Access audit logs

---

## Troubleshooting

### Common Issues

#### Login Problems

- **Issue**: Cannot login with correct credentials
- **Solution**: Check user status (may be deactivated)
- **Prevention**: Ensure accounts are active

#### POS Freezing

- **Issue**: System becomes unresponsive during sales
- **Solution**: Clear browser cache, restart application
- **Prevention**: Regular system maintenance

#### Payment Failures

- **Issue**: Payment terminal not responding
- **Solution**: Check network connectivity, restart terminal
- **Prevention**: Regular hardware checks

#### Inventory Discrepancies

- **Issue**: Stock levels don't match physical count
- **Solution**: Perform inventory adjustment
- **Prevention**: Regular physical counts

### System Maintenance

1. **Daily Checks**:
   - Verify backup completion
   - Check disk space
   - Monitor system performance

2. **Weekly Tasks**:
   - Clear temporary files
   - Update browser cache
   - Review system logs

3. **Monthly Maintenance**:
   - Database optimization
   - Security updates
   - Performance monitoring

### Support Resources

- **System Logs**: Located in `/logs` directory
- **API Documentation**: Available at `/swagger-ui.html`
- **Database Access**: Direct MySQL access for advanced troubleshooting

---

## API Reference

### Authentication

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@kaknnea.local",
  "password": "password"
}
```

### POS Operations

```http
# Create Sale
POST /api/pos/sales
Authorization: Bearer {token}

# Cart Management
POST /api/carts
GET /api/carts/{id}
POST /api/carts/{id}/items
```

### Reports

```http
# Daily Report
GET /api/reports/daily?date=2026-02-07

# Monthly Report
GET /api/reports/monthly?year=2026

# Export CSV
GET /api/reports/daily.csv?date=2026-02-07
```

### Administration

```http
# User Management
GET /api/users
POST /api/users
PUT /api/users/{id}/status

# Product Management
GET /api/products
POST /api/products
PUT /api/products/{id}
DELETE /api/products/{id}
```

---

## Best Practices

### Operational Excellence

1. **Shift Management**:
   - Always open/close shifts properly
   - Count cash accurately
   - Report discrepancies immediately

2. **Sales Processing**:
   - Verify customer identity for credit sales
   - Double-check large transactions
   - Maintain transaction records

3. **Inventory Control**:
   - Regular physical counts
   - Immediate stock adjustments
   - Monitor expiration dates

### Security Practices

1. **Access Control**:
   - Use strong passwords
   - Regular password changes
   - Limit access to sensitive functions

2. **Data Protection**:
   - Regular backups
   - Secure data transmission
   - Audit trail maintenance

### Performance Optimization

1. **System Maintenance**:
   - Regular cleanup of old data
   - Monitor system resources
   - Update software regularly

2. **User Training**:
   - Comprehensive staff training
   - Regular refresher sessions
   - Clear procedure documentation

### Business Continuity

1. **Backup Strategy**:
   - Daily automated backups
   - Offsite backup storage
   - Regular backup testing

2. **Disaster Recovery**:
   - Emergency procedures documented
   - Contact lists maintained
   - Alternative operation methods

---

## Quick Reference Guide

### Keyboard Shortcuts

- `F1`: Help
- `F2`: New Sale
- `F3`: Search Products
- `F4`: Customer Search
- `F5`: Payment
- `F6`: Void Transaction
- `F7`: Reports
- `F8`: Settings
- `F9`: Logout
- `F10`: Emergency Stop

### Status Indicators

- 🟢 **Green**: System operational
- 🟡 **Yellow**: Warning (low stock, shift variance)
- 🔴 **Red**: Error (system offline, payment failure)

### Emergency Procedures

1. **System Crash**: Use manual paper receipts
2. **Payment Failure**: Accept cash only
3. **Network Down**: Continue with offline mode
4. **Contact Support**: Use emergency contact numbers

---

_This user manual is for KAKNNEA POS Version 1.0.0. For technical support, please contact the system administrator or refer to the API documentation._
