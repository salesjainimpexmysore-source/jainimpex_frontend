# Sales Order Management - Web CRM Specification

## Purpose
Admin interface to view, approve, edit, and manage sales orders submitted by sales executives from the mobile app.

## Features

### 1. Order List View
- Grid/Table showing all orders
- Filters:
  - Status (Pending, Approved, Rejected, All)
  - Date range
  - Sales Executive
  - Dealer
  - Region
- Search by order number, dealer name
- Sort by date, amount, status

### 2. Order Details Modal
When clicking on an order, show:

**Header:**
- Order Number
- Status Badge
- Date & Time
- Sales Executive Name

**Dealer Information:**
- Name, Code
- Contact details
- Credit limit status
- Outstanding amount

**Order Items:**
Table with columns:
- Product Name & Code
- HSN
- Quantity
- Base Rate
- Dealer Rate
- Discount %
- Discount Amount
- Free Items
- GST %
- Line Total

**Calculations:**
- Subtotal
- Total Discount
- Taxable Amount
- CGST / SGST / IGST
- Grand Total
- Points Earned

**Notes:**
- Customer notes from sales executive
- Admin remarks

### 3. Admin Actions

**For Pending Orders:**
- ✅ **Approve** - Approve order as-is
- ✏️ **Edit & Approve** - Modify quantities/items then approve
- ❌ **Reject** - Reject with mandatory remarks

**For Approved Orders:**
- 📦 **Mark as Dispatched** - Update status
- 🚚 **Mark as Delivered** - Update status
- 📄 **Generate Invoice** - Create dealer invoice

### 4. Edit Order Modal
- Modify quantities
- Remove items
- Add admin notes
- Recalculate totals automatically
- Save changes

### 5. Status History
Timeline showing:
- Order created (by whom, when)
- Submitted for approval
- Approved/Rejected (by whom, when, remarks)
- Dispatched (date, tracking)
- Delivered (date, confirmation)

## API Endpoints Needed

```
GET    /api/se/sales-orders              - List all orders
GET    /api/se/sales-orders/:id          - Get order details
POST   /api/se/sales-orders              - Create order (mobile)
PUT    /api/se/sales-orders/:id          - Update order
PATCH  /api/se/sales-orders/:id/approve  - Approve order
PATCH  /api/se/sales-orders/:id/reject   - Reject order
PATCH  /api/se/sales-orders/:id/dispatch - Mark dispatched
PATCH  /api/se/sales-orders/:id/deliver  - Mark delivered
```

## Mobile App Flow

### Screen 1: Dealer Selection
- Search dealers by name/code
- Show assigned dealers only
- Display dealer info card

### Screen 2: Product List
- Search/filter products
- Show: Name, Code, Price, Stock, Schemes
- Add to cart button

### Screen 3: Cart
- List selected items
- Edit quantities
- Show running total
- Apply schemes automatically
- Proceed to review

### Screen 4: Order Review
- Final summary
- Add customer notes
- Submit button

### Screen 5: Order Confirmation
- Order number
- Status
- Track order button

## Implementation Priority

### Phase 1 (High Priority):
1. Backend: SalesOrder model
2. Backend: Basic CRUD APIs
3. Mobile: Dealer selection + Product list
4. Mobile: Cart + Submit
5. Web: Order list + Details view

### Phase 2 (Medium Priority):
1. Backend: Scheme calculation logic
2. Mobile: Auto-apply discounts
3. Web: Approve/Reject functionality
4. Notifications

### Phase 3 (Low Priority):
1. Advanced filters
2. Export to Excel
3. Analytics dashboard
4. Bulk operations

## Database Schema

### SalesOrder Collection:
```javascript
{
  orderNumber: String (auto-generated),
  salesExecutive: ObjectId (User),
  dealer: ObjectId (Dealer),
  orderDate: Date,
  items: [{
    product: ObjectId,
    productName: String,
    productCode: String,
    HSNCode: String,
    quantity: Number,
    baseRate: Number,
    dealerRate: Number,
    discountPercent: Number,
    discountAmount: Number,
    freeQuantity: Number,
    gstPercent: Number,
    gstAmount: Number,
    lineTotal: Number
  }],
  subtotal: Number,
  totalDiscount: Number,
  taxableAmount: Number,
  cgst: Number,
  sgst: Number,
  igst: Number,
  grandTotal: Number,
  pointsEarned: Number,
  status: String (Pending/Approved/Rejected/Dispatched/Delivered),
  customerNotes: String,
  adminRemarks: String,
  approvedBy: ObjectId (User),
  approvedAt: Date,
  rejectedBy: ObjectId (User),
  rejectedAt: Date,
  rejectionReason: String,
  dispatchedAt: Date,
  deliveredAt: Date,
  createdAt: Date,
  updatedAt: Date
}
```

## Next Steps
1. Review and approve this specification
2. Start with Phase 1 implementation
3. Test each phase before moving to next
4. Iterate based on feedback
