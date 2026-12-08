# Dealer Insights - Existing System Analysis

## 📊 Current Database Structure

### **1. Dealer Model** ✅
**File:** `models/Dealer.js`

**Existing Fields:**
- Basic: code, name, contactPerson, phone, email, address
- Business: dealerType, dealerCategory, regionId, salesExecutiveId
- **Financial:** 
  - ✅ `creditLimit` - Maximum credit allowed
  - ✅ `creditDays` - Payment terms
  - ✅ `salesTarget` - Target amount
- Legal: GST, PAN, Aadhar
- Stats: totalOrders, totalValue

**What We Have:** Credit limit and credit days already exist!

---

### **2. DealerLedger Model** ✅
**File:** `models/DealerLedger.js`

**Existing Fields:**
- Transaction tracking: transactionType, entryDate
- Invoice reference: invoice, invoiceNumber, invoiceValue
- Payment tracking: paymentReceived, paymentMethod
- **Financial:**
  - ✅ `debitAmount` - Money owed
  - ✅ `creditAmount` - Money paid
  - ✅ `runningBalance` - Current outstanding
  - ✅ `dueDate` - Payment due date
  - ✅ `agingDays` - How old the debt is
- **Points:**
  - ✅ `pointsEarned` - Points from purchases
  - ✅ `pointsRedeemed` - Points used
  - ✅ `schemeAmount` - Scheme benefits
- Status: Active, Settled, Overdue, Cancelled

**What We Have:** Complete ledger system with aging, points, and schemes!

---

### **3. DealerInvoice Model** ✅
**File:** `models/DealerInvoice.js`

**Existing Fields:**
- Invoice details: invoiceNumber, invoiceDate, dueDate
- Items with:
  - ✅ `appliedDiscounts` - Discount details
  - ✅ `pointsEarned` - Points per item
  - ✅ `discountAmount` - Discount value
- Financial: subtotal, totalDiscount, totalGst, totalAmount
- **Points:** 
  - ✅ `totalPoints` - Total points earned
- Payment: paymentStatus, paidAmount, paymentDate
- Status: Draft, Pending, Approved, Dispatched, Delivered

**What We Have:** Complete invoice system with discounts and points!

---

### **4. SalesOrder Model** ✅
**File:** `models/SalesOrder.js`

**Existing Fields:**
- Order details: orderNumber, orderDate, deliveryDate
- Products with quantities and prices
- Financial: grossAmount, totalGst, discountAmount, totalAmount
- Status: Pending, Confirmed, Processing, Delivered, Cancelled

**What We Have:** Complete order tracking!

---

### **5. DiscountMapping Model** ✅
**File:** `models/DiscountMapping.js`

**Existing Fields:**
- Discount levels by dealer type
- Brand/Category/Subcategory mapping
- Validity period: validFrom, validTo
- Status: Pending, Approved, Rejected

**What We Have:** Complete discount management system!

---

### **6. Product Model** ✅
**File:** `models/Product.js`

**Existing Fields:**
- Product details: productCode, itemName, HSNCode
- Pricing: rateSlabs (quantity-based pricing)
- Category: brand, category, subcategory
- Stock: minStockLevel
- Status: active, inactive

**What We Have:** Complete product catalog!

---

## 🎯 What We Need to Build

### **NEW: DealerInsights Model**
Aggregate and cache data from existing models for fast access.

```javascript
DealerInsights {
  dealer: ObjectId,
  lastUpdated: Date,
  
  // 1. Outstanding Summary (from DealerLedger)
  outstanding: {
    total: Number,              // Sum of runningBalance
    creditLimit: Number,        // From Dealer model
    creditDaysLeft: Number,     // Calculated
    utilizationPercent: Number, // (outstanding/creditLimit)*100
    status: 'safe'|'warning'|'critical'
  },
  
  // 2. Ageing Analysis (from DealerLedger)
  ageing: {
    '0-30': Number,    // Sum of amounts 0-30 days old
    '31-60': Number,   // Sum of amounts 31-60 days old
    '61-90': Number,   // Sum of amounts 61-90 days old
    '90+': Number      // Sum of amounts 90+ days old
  },
  
  // 3. Last Purchase (from DealerInvoice)
  lastPurchase: {
    date: Date,
    invoiceNumber: String,
    products: [{
      name: String,
      quantity: Number,
      value: Number
    }],
    totalValue: Number,
    daysSinceLastPurchase: Number
  },
  
  // 4. Purchase Pattern
  purchaseHistory: {
    last30Days: Number,
    last60Days: Number,
    last90Days: Number,
    averageOrderValue: Number,
    totalOrders: Number
  },
  
  // 5. Scheme Points (from DealerLedger)
  schemes: [{
    name: String,
    target: Number,
    achieved: Number,
    pointsEarned: Number,
    pointsPending: Number,
    validTill: Date,
    progress: Number  // (achieved/target)*100
  }],
  
  // 6. Product Recommendations
  recommendations: [{
    product: ObjectId,
    productName: String,
    reason: String,  // 'not_ordered_60days', 'new_launch', 'high_margin', 'low_stock'
    priority: Number,
    suggestedAction: String,
    lastOrderedDate: Date
  }]
}
```

---

## 🔧 Implementation Strategy

### **Phase 1: Backend APIs** (Use Existing Data)

1. **GET `/api/se/dealer-insights/:dealerId`**
   - Query DealerLedger for outstanding & aging
   - Query DealerInvoice for last purchase
   - Query Dealer for credit limit
   - Calculate and return aggregated data
   - **No new model needed initially!**

2. **GET `/api/se/dealer-insights/:dealerId/ageing-chart`**
   - Group DealerLedger entries by aging buckets
   - Return data for charts

3. **GET `/api/se/dealer-insights/:dealerId/purchase-history`**
   - Query DealerInvoice for last 6 months
   - Return timeline data

4. **POST `/api/admin/dealer-insights/scheme`**
   - Create/Update scheme targets
   - Store in new SchemeTarget model

5. **POST `/api/admin/dealer-insights/recommendation`**
   - Add product recommendations
   - Store in new ProductRecommendation model

### **Phase 2: Web Interface**

Create `DealerInsightsManagement.jsx`:
- View all dealers with OS summary
- Click dealer → See full insights modal
- Manage schemes
- Configure recommendations
- Set alerts

### **Phase 3: Mobile App**

Create `DealerInsightsScreen.jsx`:
- Show 5 cards (OS, Aging, Last Purchase, Schemes, Recommendations)
- Charts for aging
- Quick actions

---

## 📈 Data Calculations

### **1. Outstanding Amount**
```javascript
// Sum all DealerLedger entries where runningBalance > 0
const outstanding = await DealerLedger.aggregate([
  { $match: { dealer: dealerId, runningBalance: { $gt: 0 } } },
  { $group: { _id: null, total: { $sum: '$runningBalance' } } }
]);
```

### **2. Aging Buckets**
```javascript
// Group by agingDays
const aging = await DealerLedger.aggregate([
  { $match: { dealer: dealerId, runningBalance: { $gt: 0 } } },
  {
    $bucket: {
      groupBy: '$agingDays',
      boundaries: [0, 31, 61, 91, 999],
      default: '90+',
      output: { amount: { $sum: '$runningBalance' } }
    }
  }
]);
```

### **3. Last Purchase**
```javascript
// Get most recent invoice
const lastInvoice = await DealerInvoice.findOne({ dealer: dealerId })
  .sort({ invoiceDate: -1 })
  .populate('items.product');
```

### **4. Scheme Points**
```javascript
// Sum points from DealerLedger
const points = await DealerLedger.aggregate([
  { $match: { dealer: dealerId } },
  {
    $group: {
      _id: null,
      earned: { $sum: '$pointsEarned' },
      redeemed: { $sum: '$pointsRedeemed' }
    }
  }
]);
```

---

## ✅ Advantages of Using Existing Models

1. **No Data Migration** - All data already exists
2. **Real-time** - Always up-to-date
3. **Consistent** - Single source of truth
4. **Less Code** - Reuse existing models
5. **Faster Development** - Just create APIs and UI

---

## 🚀 Next Steps

1. Create backend APIs using existing models
2. Create web interface for management
3. Create mobile screen for viewing
4. Add caching layer (optional) for performance
5. Add charts and visualizations

**Ready to start implementation!** 🎉
