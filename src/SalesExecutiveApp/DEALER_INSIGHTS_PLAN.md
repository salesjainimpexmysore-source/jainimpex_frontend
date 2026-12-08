# Dealer Insights Implementation Plan

## 📋 Overview
Create a comprehensive Dealer Insights system for Sales Executives to view dealer financial data, purchase history, scheme points, and product recommendations.

## 🎯 Features to Implement

### 1. **Dealer OS (Outstanding Statement)**
- Total credit limit
- Current outstanding amount
- Credit days remaining
- Alert system (Red/Yellow/Green)
- Payment collection priority

### 2. **Ageing Analysis**
- 0-30 days (Normal - Green)
- 31-60 days (Warning - Yellow)
- 61-90 days (Critical - Orange)
- 90+ days (High Risk - Red)
- Visual charts (Bar/Pie)

### 3. **Last Purchase**
- Last invoice date
- Products purchased
- Quantity & value
- Purchase frequency analysis
- Reorder suggestions

### 4. **Scheme Points Pending**
- Active schemes list
- Target vs Achieved
- Points earned
- Points to next milestone
- Redemption status
- Validity period

### 5. **Product Push Recommendations**
- AI/Manual recommendations
- Reasons (new launch, not ordered, high margin, low stock)
- Suggested actions
- Priority ranking

## 🏗️ Architecture

### **Backend (Node.js)**
1. **Models:**
   - DealerOutstanding (OS, credit limit, ageing)
   - DealerTransaction (invoices, payments)
   - SchemePoints (schemes, points, targets)
   - ProductRecommendation (products, reasons, priority)

2. **APIs:**
   - GET `/api/se/dealer-insights/:dealerId` - Complete insights
   - GET `/api/se/dealer-insights/:dealerId/os` - Outstanding only
   - GET `/api/se/dealer-insights/:dealerId/ageing` - Ageing analysis
   - GET `/api/se/dealer-insights/:dealerId/purchases` - Purchase history
   - GET `/api/se/dealer-insights/:dealerId/schemes` - Scheme points
   - GET `/api/se/dealer-insights/:dealerId/recommendations` - Product push
   - POST `/api/admin/dealer-insights/scheme` - Create/Update scheme
   - POST `/api/admin/dealer-insights/recommendation` - Add recommendation

### **Frontend Web (React)**
1. **New Component:** `DealerInsightsManagement.jsx`
   - View all dealers with insights summary
   - Detailed view modal per dealer
   - Manage schemes
   - Configure product recommendations
   - Set credit limits & ageing rules
   - Export reports

2. **Features:**
   - Search & filter dealers
   - Pagination
   - Visual charts (Chart.js/Recharts)
   - Bulk operations
   - Alert configuration

### **Mobile App (React Native)**
1. **New Screen:** `DealerInsightsScreen.jsx`
   - Accessible from dealer list or route plan
   - Dashboard view with cards:
     - OS Summary (with alert)
     - Ageing breakdown (chart)
     - Last purchase details
     - Scheme points progress
     - Product recommendations
   - Quick actions (Call, Visit, Collect Payment)

## 📊 Data Structure

```javascript
DealerInsights {
  dealer: ObjectId,
  outstanding: {
    total: Number,
    creditLimit: Number,
    creditDaysLeft: Number,
    status: 'safe' | 'warning' | 'critical'
  },
  ageing: {
    '0-30': Number,
    '31-60': Number,
    '61-90': Number,
    '90+': Number
  },
  lastPurchase: {
    date: Date,
    invoiceNo: String,
    products: [{ name, qty, value }],
    totalValue: Number
  },
  schemes: [{
    name: String,
    target: Number,
    achieved: Number,
    pointsEarned: Number,
    pointsPending: Number,
    validTill: Date,
    redeemable: Boolean
  }],
  recommendations: [{
    product: ObjectId,
    reason: String,
    priority: Number,
    action: String
  }]
}
```

## 🚀 Implementation Steps

### Phase 1: Backend Setup
1. Create models
2. Create controllers
3. Create routes
4. Add sample data

### Phase 2: Web Interface
1. Create DealerInsightsManagement component
2. Add to sidebar navigation
3. Implement CRUD operations
4. Add charts & visualizations

### Phase 3: Mobile App
1. Create DealerInsightsScreen
2. Add navigation from dealers list
3. Implement dashboard cards
4. Add charts (react-native-chart-kit)

### Phase 4: Integration
1. Link with existing dealer data
2. Connect with invoice/order system
3. Real-time updates
4. Testing

## 📱 User Flow

### Admin (Web):
1. Navigate to "Dealer Insights Management"
2. View all dealers with OS summary
3. Click dealer → See full insights
4. Manage schemes & recommendations
5. Set alerts & rules

### Sales Executive (Mobile):
1. Open dealer from route plan or dealer list
2. Click "View Insights"
3. See dashboard with all 5 sections
4. Use data to:
   - Decide if can take order
   - Follow up on payments
   - Push recommended products
   - Motivate with scheme points

## ✅ Success Criteria
- Sales executives can see dealer financial health instantly
- Payment collection becomes data-driven
- Product push increases sales
- Scheme tracking motivates dealers
- Reduces bad debts through ageing alerts
