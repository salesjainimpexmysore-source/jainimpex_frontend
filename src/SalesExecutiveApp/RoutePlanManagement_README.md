# Route Plan Management - Implementation Summary

## Overview
Route Plan Management system for Sales Executive App - allows admins to create and manage daily route plans for sales executives based on their assigned regions.

## Features Implemented

### Backend (Node.js + Express)

#### 1. Route Plan Model (`RoutePlan.js`)
- Sales executive assignment
- Date-based planning
- Dealer list with visit order
- Start/End location tracking (GeoJSON format)
- Status tracking (draft, active, completed, cancelled)
- Distance tracking
- Timestamps

#### 2. Route Plan Controller (`routePlanController.js`)
**Admin APIs (Web CRM):**
- `GET /api/se/route-plan/admin/all` - Get all route plans with filters
- `POST /api/se/route-plan/admin/create` - Create new route plan
- `PUT /api/se/route-plan/admin/:id` - Update route plan
- `DELETE /api/se/route-plan/admin/:id` - Delete route plan

**Mobile App APIs:**
- `GET /api/se/route-plan/today` - Get today's route plan
- `POST /api/se/route-plan/start` - Start route with GPS
- `POST /api/se/route-plan/end` - End route with GPS
- `GET /api/se/route-plan/history` - Get route history
- `GET /api/se/route-plan/dealers` - Get assigned dealers by region

#### 3. Key Features:
- **Region-based dealer filtering**: Only dealers in SE's assigned regions can be added
- **Duplicate prevention**: Cannot create multiple plans for same SE on same date
- **Status management**: Draft plans can be edited/deleted, active/completed cannot
- **GPS tracking**: Start and end locations captured
- **Distance calculation**: Total distance tracked

### Frontend (React - Web CRM)

#### Route Plan Management Component (`RoutePlanManagement.jsx`)

**Features:**
1. **List View**
   - Table showing all route plans
   - Columns: Date, Sales Executive, Dealers count, Status, Distance
   - Color-coded status badges

2. **Filters**
   - Sales Executive dropdown
   - Status filter (Draft/Active/Completed/Cancelled)
   - Date range filter (Start Date - End Date)

3. **Create/Edit Modal**
   - Sales Executive selection
   - Date picker
   - Dealer multi-select (filtered by SE's region)
   - Remarks field
   - Validation: Cannot save without selecting dealers

4. **Actions**
   - Create new route plan
   - Edit existing plan
   - Delete draft plans only
   - Cannot edit/delete active or completed plans

5. **Auto-sync with Regions**
   - When SE is selected, only dealers from their assigned regions are shown
   - Prevents assigning dealers from wrong regions
   - Shows message if no dealers available

### Integration Points

#### 1. User Management
- Sales executives must have `assignedRegions` field populated
- Regions are assigned in User Management module
- Format: Array of region IDs

#### 2. Dealer Master
- Dealers have `regionId` field
- Used to match with SE's assigned regions
- Only active dealers are shown

#### 3. Navigation
- Added to sidebar under "Sales Executive App" section
- Route: `/se-app/route-plan`
- Permission: `se.route.plan`

## Database Schema

```javascript
{
  salesExecutive: ObjectId (ref: User),
  date: Date,
  startTime: Date,
  endTime: Date,
  startLocation: {
    type: 'Point',
    coordinates: [longitude, latitude],
    address: String
  },
  endLocation: {
    type: 'Point',
    coordinates: [longitude, latitude],
    address: String
  },
  dealers: [{
    dealer: ObjectId (ref: Dealer),
    plannedVisitTime: Date,
    actualVisitTime: Date,
    status: 'pending' | 'visited' | 'skipped',
    visitOrder: Number,
    remarks: String
  }],
  totalDistance: Number,
  status: 'draft' | 'active' | 'completed' | 'cancelled',
  remarks: String,
  timestamps: true
}
```

## API Usage Examples

### Create Route Plan
```javascript
POST /api/se/route-plan/admin/create
{
  "salesExecutive": "65abc123...",
  "date": "2025-11-14",
  "dealers": [
    { "dealer": "65def456...", "plannedVisitTime": "2025-11-14T10:00:00Z" },
    { "dealer": "65ghi789...", "plannedVisitTime": "2025-11-14T14:00:00Z" }
  ],
  "remarks": "Focus on new product launch"
}
```

### Get Today's Route (Mobile App)
```javascript
GET /api/se/route-plan/today
Headers: { Authorization: "Bearer <token>" }

Response:
{
  "success": true,
  "routePlan": {
    "_id": "...",
    "date": "2025-11-14",
    "dealers": [...],
    "status": "draft"
  }
}
```

### Start Route (Mobile App)
```javascript
POST /api/se/route-plan/start
{
  "routePlanId": "65abc123...",
  "location": {
    "latitude": 28.6139,
    "longitude": 77.2090,
    "address": "New Delhi, India"
  }
}
```

## Permissions Required

### Web CRM
- `sales.executive.app` - Access to SE App section
- `se.route.plan` - Route Plan Management access

### Mobile App
- Authenticated sales executive user
- JWT token with userId

## Testing Checklist

- [ ] Create route plan for SE with assigned regions
- [ ] Verify only dealers from SE's regions are shown
- [ ] Try creating duplicate plan for same date (should fail)
- [ ] Edit draft plan
- [ ] Try editing active plan (should fail)
- [ ] Delete draft plan
- [ ] Try deleting active plan (should fail)
- [ ] Filter by SE, status, date range
- [ ] Mobile: Get today's route plan
- [ ] Mobile: Start route with GPS
- [ ] Mobile: End route with GPS
- [ ] Mobile: View route history

## Next Steps

1. **Mobile App Implementation**
   - Route Plan Screen
   - Dealer list with map view
   - Start/End route buttons
   - GPS tracking integration
   - Visit checklist per dealer

2. **Dealer Visit Module**
   - Mark dealer as visited
   - Add visit remarks
   - Upload photos
   - Record visit time
   - Update route plan status

3. **Analytics**
   - Route completion rate
   - Average visits per day
   - Distance traveled reports
   - Dealer visit frequency

## Files Modified/Created

### Backend
- ✅ `JainInpexCRMBackend/crm_backend/SalesExecutiveAppBackend/models/RoutePlan.js`
- ✅ `JainInpexCRMBackend/crm_backend/SalesExecutiveAppBackend/controllers/routePlanController.js`
- ✅ `JainInpexCRMBackend/crm_backend/SalesExecutiveAppBackend/routes/routePlanRoutes.js`
- ✅ `JainInpexCRMBackend/crm_backend/server.js` (added route registration)

### Frontend
- ✅ `JainInpexCRM/src/SalesExecutiveApp/RoutePlanManagement.jsx`
- ✅ `JainInpexCRM/src/App.jsx` (added routes)
- ✅ `JainInpexCRM/src/Components/CRMSidebar.jsx` (added menu items)

## Notes

- Route plans are region-aware - dealers are automatically filtered
- Status workflow: draft → active → completed
- Cannot modify completed plans
- GPS coordinates stored in GeoJSON format for future map features
- Distance calculation can be enhanced with actual route tracking
