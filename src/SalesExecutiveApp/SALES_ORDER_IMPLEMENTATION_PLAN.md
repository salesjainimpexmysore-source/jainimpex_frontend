# Sales Order Entry - Implementation Plan

## Overview
Complete sales order entry system for Sales Executive mobile app with automatic scheme application, discount calculation, and admin approval workflow.

## Flow Summary
1. **Select Dealer** → Search/Select from assigned dealers
2. **Browse Products** → View products with pricing, stock, schemes
3. **Add to Cart** → Enter quantities
4. **Auto-Apply Schemes** → Discounts, free items, points calculated
5. **Review Order** → Edit, remove items, add notes
6. **Submit** → Send to admin for approval
7. **Track Status** → Pending/Approved/Rejected

## Data Requirements

### From Existing Models:
- **Dealer**: name, code, dealerType, region, creditLimit, creditDays
- **Product**: itemName, productCode, HSNCode, category, subcategory, brand, basePrice
- **DealerPricing**: dealer-specific rates
- **Stock**: available quantity per warehouse
- **DiscountMapping**: sales discounts (from dealer discount module)
- **Points**: scheme points (from purchasing points module)

### New Model Needed:
- **SalesOrder**: Order data with items, calculations, status

## Implementation Steps

### Phase 1: Backend Setup
1. Create SalesOrder model
2. Create sales order controller with:
   - Get products with pricing/stock/schemes
   - Calculate discounts and schemes
   - Create order
   - Update order status
3. Create API routes

### Phase 2: Mobile App Screens
1. **DealerSelectionScreen** - Search and select dealer
2. **ProductListScreen** - Browse products with filters
3. **CartScreen** - Review items, quantities, calculations
4. **OrderReviewScreen** - Final review before submit
5. **OrderStatusScreen** - Track order status

### Phase 3: Web CRM Integration
1. **SalesOrderManagement** - Admin view of pending orders
2. Approve/Reject/Edit functionality
3. Status tracking

## Technical Details

### Discount Calculation Logic:
```javascript
1. Get dealer-specific pricing
2. Apply quantity-based discounts
3. Apply scheme discounts
4. Calculate free items
5. Calculate points earned
6. Apply GST
7. Calculate grand total
```

### Order Status Flow:
- **Draft** → Sales executive creating order
- **Pending** → Submitted, waiting for admin review
- **Approved** → Admin approved
- **Rejected** → Admin rejected with remarks
- **Dispatched** → Order dispatched
- **Delivered** → Order delivered

## Files to Create

### Backend:
- `/models/SalesOrder.js`
- `/SalesExecutiveAppBackend/controllers/salesOrderController.js`
- `/SalesExecutiveAppBackend/routes/salesOrderRoutes.js`

### Mobile App:
- `/screens/Orders/DealerSelectionScreen.jsx`
- `/screens/Orders/ProductListScreen.jsx`
- `/screens/Orders/CartScreen.jsx`
- `/screens/Orders/OrderReviewScreen.jsx`
- `/screens/Orders/OrderStatusScreen.jsx`

### Web CRM:
- `/SalesExecutiveApp/SalesOrderManagement.jsx`

## Next Steps
1. Create backend models and APIs
2. Build mobile app screens
3. Integrate with web CRM
4. Test complete flow
