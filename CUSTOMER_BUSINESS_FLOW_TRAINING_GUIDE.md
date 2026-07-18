# Customer Business Flow Training Guide

This guide is for teaching the business team how customer money flows through the system from daily sales to collection, corrections, returns, and account history.

## 1. Simple Rule

Customer balance answers one question:

**How much does this customer still owe the business?**

Use this rule:

| Business event | What happens to cash | What happens to customer balance |
|---|---:|---:|
| Cash sale / paid sale | Cash increases | No balance remains |
| Invoice / credit sale | No cash yet | Balance increases |
| Partial payment | Cash increases | Balance decreases |
| Full payment | Cash increases | Balance becomes zero for that invoice |
| Opening balance | No cash yet | Balance increases |
| Debit note | No cash yet | Balance increases |
| Credit note | No cash moves | Balance decreases |
| Refund | Cash decreases | Customer receives money back |
| Write-off | No cash received | Balance decreases as business loss |

## 1.1. Transaction Types In The System

Use these names every day so the team does not mix cash sales with customer debt.

| Type | When to use | Cash flow | Customer balance |
|---|---|---:|---:|
| Sale Receipt | Customer buys and pays now in POS | Cash in now | No balance remains |
| Sale Invoice | Customer buys now and pays later | No cash yet, or partial cash | Balance increases or remains |
| Customer Payment | Customer pays an old invoice or old balance | Cash in now | Balance decreases |
| Refund | Business gives money back to customer | Cash out now | May reverse sale or reduce paid amount |
| Credit Note | Business reduces what customer owes | No cash movement | Balance decreases |
| Debit Note | Business adds an extra amount owed | No cash movement | Balance increases |
| Opening Balance | Old debt before using this system | No cash movement | Balance increases |
| Void | Cancel wrong draft or sale before it should count | No final cash movement | Should not affect balance |

Menu rule:

- `New Sale (POS)` creates a sale receipt when paid now.
- `Sale Receipts` lists paid-at-sale receipts.
- `New Sale Invoice` creates a customer invoice.
- `Invoices` lists invoices and open balances, not normal paid POS receipts.
- `Customer Payments` shows invoices that received later payment.
- `Refunds` shows money returned to customers.
- `All Sales Activity` is for audit and searching across all types.

## 2. Customer Detail Tabs

### Overview

Use this tab for a quick customer summary.

It shows:

- Current balance
- Total sales
- Payments received
- Credit available
- Contact information
- Aging summary

Use it when a manager asks: **What is this customer’s situation today?**

### Sales Receipts

Use this tab for sales that were paid at sale time.

Sales receipts mean:

- Customer bought goods or service.
- Customer paid already.
- Cash increased.
- No customer balance should remain for that sale.

Use it when staff asks: **Which sales were already paid?**

### Invoices

Use this tab for customer bills.

An invoice means:

- Customer received goods or service.
- Customer has not fully paid yet.
- Customer balance increases until payment is collected.

Use it when staff asks: **Which invoices are unpaid, partial, paid, or overdue?**

### Customer Payments

Use this tab to see money received from the customer after an invoice or old balance exists.

Examples:

- Partial payment on invoice
- Full payment on invoice
- Payment for opening balance
- Payment for multiple old balances

Use it when staff asks: **Did the customer pay later?**

### Refunds

Use this tab when money goes back to the customer.

Refund means:

- Customer returned goods, or sale needed to be reversed.
- Cash decreases.
- Customer receives money back.

Use it when staff asks: **Did we give money back to the customer?**

### Adjustments

Use this tab for old balance and balance corrections.

Opening Balance:

- Old customer debt before using this system.
- Customer balance increases.

Debit Note:

- Customer owes more.
- Customer balance increases.

Credit Note:

- Customer owes less.
- Customer balance decreases.

Use it when staff asks: **Why did we manually change this customer balance?**

### Open Balance

Use this tab every day for collection work.

It shows only items that still affect customer balance today.

Examples:

- Opening Balance
- Credit Sale / Invoice
- Debit Note
- Credit Note

Use it when staff asks: **What should we collect from this customer now?**

### Account History / Ledger

Use this tab for audit and explanation.

It shows every business activity in order:

- Balance increase
- Payment
- Credit
- Refund
- Balance after each transaction

Use it when staff asks: **Why is the customer balance this amount?**

### Notes

Use this tab for internal follow-up information.

Examples:

- Customer promised to pay Friday
- Call again tomorrow
- Credit approved by manager
- Customer prefers ABA payment

Use it when staff asks: **What should we remember about this customer?**

## 3. Day-To-Day Workflow

### Morning Collection Review

Goal: know who owes money and who needs follow-up.

Steps:

1. Open Customers.
2. Open the customer or balance invoice list.
3. Check Open Balance.
4. Review overdue or high-balance customers.
5. Call or message customers.
6. Add a note after follow-up.

Example note:

`Customer promised to pay ៛200,000 on Friday.`

### During A Sale

Ask this first:

**Is the customer paying now or later?**

If paying now:

`New Sale -> Take Payment -> Receipt`

If paying later:

`Invoice / Credit Sale -> Open Balance`

If paying part now:

`Invoice -> Deposit / Partial Payment -> Remaining Balance`

### When Customer Pays

Steps:

1. Open customer detail.
2. Go to Open Balance.
3. Click Collect Payment.
4. Select the invoice or old balance.
5. Enter amount.
6. Choose payment method.
7. Save.
8. Check Current Balance.

### End Of Day

Steps:

1. Review Payments tab.
2. Match cash, ABA, KHQR, card, and bank transfer.
3. Review Open Balance.
4. Check customers who still owe money.
5. Print/export statement if needed.
6. Add follow-up notes.

## 4. Business Cases And Examples

### Case 1: Cash Sale

Customer buys goods and pays immediately.

Example:

- Sale total: `៛100,000`
- Customer pays cash: `៛100,000`

System flow:

`New Sale -> Pay Cash -> Receipt`

Result:

- Cash increases `៛100,000`
- Customer balance stays `៛0`

What to tell staff:

This customer already paid. Nothing to collect later.

### Case 2: Credit Sale / Invoice

Customer buys now and pays later.

Example:

- Invoice total: `៛100,000`
- Paid now: `៛0`

System flow:

`Invoice / Credit Sale -> Open Balance`

Result:

- Cash does not increase today
- Customer balance increases `៛100,000`

What to tell staff:

This customer owes us money. It appears in Open Balance.

### Case 3: Partial Payment

Customer pays only part of invoice.

Example:

- Invoice total: `៛100,000`
- Customer pays: `៛40,000`
- Remaining: `៛60,000`

System flow:

`Invoice -> Collect Payment -> Enter ៛40,000`

Result:

- Cash increases `៛40,000`
- Customer balance decreases by `៛40,000`
- Invoice remains partial with `៛60,000` due

What to tell staff:

The invoice is not finished. Customer still owes the remaining amount.

### Case 4: Full Payment

Customer pays the remaining balance.
p
Example:

- Customer owes: ew`៛60,000`
- Customer pays: `៛60,000`

System flow:

`Open Balance -> Collect Payment -> Full Amount`

Result:

- Cash increases `៛60,000`
- Customer balance becomes `៛0` for that invoice

What to tell staff:

This invoice is settled.

### Case 5: Deposit / Prepayment

Customer pays before the final sale is complete.

Example:

- Order total: `៛100,000`
- Deposit: `៛30,000`
- Remaining: `៛70,000`

System flow:

`Sales Order / Invoice -> Deposit -> Final Payment Later`

Result:

- Cash increases `៛30,000`
- Customer still needs to pay `៛70,000`

What to tell staff:

The customer already paid part. Collect only the remaining balance later.

### Case 6: Opening Balance

Customer owed money before the business started using this system.

Example:

- Old book balance: `៛500,000`

System flow:

`Customer -> More Options -> Opening Balance -> Enter ៛500,000`

Result:

- No cash received today
- Customer balance increases `៛500,000`

What to tell staff:

This is old debt from before using the system. It is not today’s sale.

### Case 7: Payment For Opening Balance

Customer pays old debt.

Example:

- Old balance: `៛500,000`
- Customer pays: `៛200,000`
- Remaining old balance: `៛300,000`

System flow:

`Open Balance -> Collect Payment`

Result:

- Cash increases `៛200,000`
- Customer balance decreases `៛200,000`

What to tell staff:

This payment is for old debt, not a new sale.

### Case 8: Debit Note

Use Debit Note when customer owes extra money.

Example:

- Extra delivery fee: `៛20,000`

System flow:

`Customer -> More Options -> Debit Note -> Enter ៛20,000`

Result:

- No cash received now
- Customer balance increases `៛20,000`

What to tell staff:

Debit Note adds money the customer owes.

### Case 9: Credit Note

Use Credit Note when customer should owe less.

Example:

- Discount or correction: `៛15,000`

System flow:

`Customer -> More Options -> Credit Note -> Enter ៛15,000`

Result:

- No cash leaves the business
- Customer balance decreases `៛15,000`

What to tell staff:

Credit Note reduces what customer owes. It is not a cash refund.

### Case 10: Return Without Refund

Customer returns goods, but money is not paid back immediately.

Example:

- Returned goods: `៛50,000`
- Customer still has other unpaid invoices

System flow:

`Sale / Invoice -> Return Items -> Credit Note`

Result:

- Customer balance decreases
- No cash leaves business

What to tell staff:

The return reduces what customer owes.

### Case 11: Refund

Business gives money back to customer.

Example:

- Refund amount: `៛50,000`

System flow:

`Return / Sale -> Refund`

Result:

- Cash decreases `៛50,000`
- Customer receives money back

What to tell staff:

Refund means money leaves the business.

### Case 12: Overpayment

Customer pays more than they owe.

Example:

- Customer owes: `៛100,000`
- Customer pays: `៛120,000`
- Overpayment: `៛20,000`

System flow:

`Collect Payment -> Record Overpayment / Customer Credit`

Result:

- Cash increases `៛120,000`
- Invoice is paid
- Customer has credit `៛20,000`

What to tell staff:

The extra money belongs to the customer. It can be used for the next invoice or refunded.

### Case 13: Apply Customer Credit

Customer has credit and uses it to pay a new invoice.

Example:

- Customer credit: `៛20,000`
- New invoice: `៛100,000`
- Remaining due after credit: `៛80,000`

System flow:

`Invoice -> Apply Credit`

Result:

- No new cash received for the credit part
- Customer balance decreases by credit amount

What to tell staff:

We are using money or credit already held for this customer.

### Case 14: Bad Debt / Write-Off

Customer will not pay and manager decides to clear the balance.

Example:

- Customer owes: `៛100,000`
- Business writes off: `៛100,000`

System flow:

`Customer -> Credit Note / Write-Off`

Result:

- No cash received
- Customer balance decreases
- Business records a loss

What to tell staff:

Write-off clears debt we cannot collect. Manager approval should be required.

## 5. QuickBooks Transaction Names Compared To POS Terms

| QuickBooks term | Simple meaning | POS/system term |
|---|---|---|
| Estimate | Quote before sale | Estimate / Quote |
| Invoice | Customer owes money | Invoice / Credit Sale |
| Statement Charge | Extra amount owed | Debit Note |
| Sales Receipt | Paid sale | Sale Receipt |
| Received Payment | Customer paid debt | Customer Payment |
| Credit Memo | Reduce amount owed | Credit Note |
| Refund | Give money back | Refund |

## 6. Which Action Should Staff Choose?

| Situation | Use this |
|---|---|
| Customer pays now | Sale Receipt |
| Customer pays later | Sale Invoice |
| Customer pays part | Partial Payment |
| Customer pays before final sale | Deposit / Prepayment |
| Old debt before system | Opening Balance |
| Add extra debt | Debit Note |
| Reduce debt | Credit Note |
| Customer returns goods | Return |
| Give cash back | Refund |
| Customer paid too much | Overpayment / Customer Credit |
| Use customer credit for invoice | Apply Credit |
| Customer will not pay | Write-Off |

## 7. Teaching Script For Team

Use this simple script during training:

1. If customer pays now, record a paid sale.
2. If customer pays later, create an invoice or credit sale.
3. If customer pays part, record payment and leave the remaining balance.
4. If customer owed money before the system, enter Opening Balance once.
5. If customer owes more later, use Debit Note.
6. If customer should owe less, use Credit Note.
7. If money comes back to customer, use Refund.
8. If you do not understand the balance, open Account History.

## 8. Common Mistakes To Avoid

Do not use Opening Balance many times for the same customer.

Use Opening Balance only for old debt before system start.

Do not use Credit Note when you actually give cash back.

Use Refund when money leaves the business.

Do not delete customer debt without approval.

Use Credit Note or Write-Off with a clear reason.

Do not record a payment without selecting the correct customer or invoice.

Always check balance after saving payment.

## 9. End-To-End Example

Customer: Lucky Mart

Day 1:

- Old debt before system: `៛500,000`
- Enter Opening Balance `៛500,000`
- Customer balance: `៛500,000`

Day 2:

- Customer buys goods: `៛300,000`
- Pays now: `៛100,000`
- Remaining from this invoice: `៛200,000`
- Customer balance: `៛700,000`

Day 3:

- Extra delivery fee: `៛20,000`
- Enter Debit Note
- Customer balance: `៛720,000`

Day 4:

- Manager gives discount: `៛50,000`
- Enter Credit Note
- Customer balance: `៛670,000`

Day 5:

- Customer pays: `៛400,000`
- Collect Payment
- Customer balance: `៛270,000`

To explain the final balance:

`Opening Balance 500,000 + Invoice Balance 200,000 + Debit Note 20,000 - Credit Note 50,000 - Payment 400,000 = 270,000`

Open Account History to show each step and the running balance.
