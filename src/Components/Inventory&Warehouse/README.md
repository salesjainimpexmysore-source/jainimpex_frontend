# Inventory & Warehouse Management System

## Overview
This module provides comprehensive inventory management capabilities including stock tracking, manual adjustments, and detailed reporting.

## Components

### 1. Stock.jsx
- **Purpose**: View current stock levels across all warehouses
- **Features**:
  - Real-time stock tracking (Total, Damaged, Blocked, Net Stock)
  - Warehouse-wise filtering
  - Low stock alerts
  - Stock movement history
  - Export to Excel functionality

### 2. ManualStockAdjustment.jsx
- **Purpose**: Create manual stock adjustments for corrections, opening stock, etc.
- **Features**:
  - Add or Remove stock manually
  - Multiple adjustment reasons (Opening Stock, Damaged, Theft/Loss, etc.)
  - Product selection with search
  - Automatic stock movement creation
  - Comprehensive audit trail
  - Statistics dashboard

### 3. InventoryManagement.jsx
- **Purpose**: Main navigation component for inventory modules
- **Features**:
  - Tabbed interface for easy navigation
  - Unified header with module description

## Data Flow

### Stock Tracking Flow:
```
Purchase Order → GRN → Stock Movement (IN) → Stock Balance Update
Manual Adjustment → Stock Movement (IN/OUT) → Stock Balance Update
Sales Order → Stock Movement (OUT) → Stock Balance Update
```

### Manual Adjustment Flow:
```
1. Select Warehouse & Adjustment Type (ADD/REMOVE)
2. Choose Reason (Opening Stock, Damaged, etc.)
3. Add Products with Quantities
4. System validates stock availability (for REMOVE)
5. Creates Stock Adjustment record
6. Generates Stock Movements
7. Updates running stock balances
```

## Key Features

### 🎯 **Smart Stock Tracking**
- Warehouse-wise stock segregation
- Real-time balance calculations
- Automatic low stock alerts
- Comprehensive movement history

### 📊 **Manual Adjustments**
- Multiple adjustment types and reasons
- Product search and selection
- Quantity validation
- Automatic audit trail creation

### 🔍 **Reporting & Analytics**
- Stock movement history with pagination
- Adjustment statistics and trends
- Export capabilities
- Visual indicators for stock status

### 🛡️ **Data Integrity**
- Transaction-based operations
- Stock validation before adjustments
- Automatic balance recalculation
- Complete audit trail

## Usage Examples

### Adding Opening Stock:
1. Navigate to Manual Adjustments
2. Select warehouse and "ADD" type
3. Choose "Opening Stock" as reason
4. Add products with quantities
5. Submit to create stock movements

### Correcting Stock Discrepancies:
1. Use "Manual Correction" reason
2. Add or remove stock as needed
3. Add remarks for audit purposes
4. System automatically updates balances

### Handling Damaged Stock:
1. Select "REMOVE" type
2. Choose "Damaged Stock" reason
3. Specify damaged quantities
4. Stock is automatically reduced

## Technical Implementation

### Backend Models:
- **StockAdjustment**: Main adjustment record
- **StockMovement**: Individual stock transactions
- **Product**: Product master data
- **Warehouse**: Warehouse information

### API Endpoints:
- `POST /api/stock-adjustments` - Create adjustment
- `GET /api/stock-adjustments` - List adjustments
- `GET /api/stock-adjustments/stats` - Get statistics
- `GET /api/stock/:productId/history` - Stock history

### Key Services:
- **StockMovementService**: Handles all stock calculations
- **Stock validation**: Ensures data integrity
- **Balance calculation**: Real-time stock updates

## Benefits

1. **Accurate Inventory**: Real-time stock tracking across warehouses
2. **Complete Audit Trail**: Every stock movement is tracked and recorded
3. **Flexible Adjustments**: Handle various business scenarios
4. **Data Integrity**: Transaction-based operations ensure consistency
5. **User-Friendly**: Intuitive interface with comprehensive search and filtering
6. **Reporting**: Detailed analytics and export capabilities

## Integration Points

- **Purchase Orders**: Automatic stock updates via GRN
- **Sales Orders**: Stock reservation and dispatch tracking
- **Product Master**: Links to product information and pricing
- **Warehouse Management**: Multi-location inventory tracking
- **User Management**: Role-based access and audit logging