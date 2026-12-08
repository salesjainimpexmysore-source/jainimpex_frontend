# Sales Executive App - Web Attendance Viewer

## Overview
This module provides a web interface for viewing Sales Executive attendance records with selfies and GPS locations.

## Features
- View attendance records by date
- Search employees by name or phone
- Filter by check-in/check-out status
- View selfie images (check-in and check-out)
- View GPS locations on Google Maps
- Real-time statistics dashboard

## Setup

### Backend Requirements
The backend API endpoint is already integrated at:
```
GET /api/se-app/attendance/all
```

### Frontend Integration
The component is already added to:
- **Route**: `/sales-executive/attendance`
- **Component**: `JainInpexCRM/src/SalesExecutiveApp/AttendanceViewer.jsx`
- **Sidebar**: Added under "Sales Executive App" menu

### Permissions
Users need the `se.attendance.view` permission to access this module.

## Usage

1. **Access the Module**
   - Login to CRM web interface
   - Navigate to "Sales Executive App" → "Attendance Viewer" in sidebar

2. **View Attendance**
   - Select a date to view records
   - Search for specific employees
   - Filter by check-in/check-out status
   - Click on selfies to view full size
   - Click on location buttons to view on Google Maps

3. **Data Displayed**
   - Employee name and phone
   - Check-in time and location
   - Check-out time and location
   - Selfie images for both check-in and check-out
   - GPS coordinates with map links

## API Endpoint Details

### Get All Attendance Records
```
GET /api/se-app/attendance/all
```

**Query Parameters:**
- `date` (optional): Filter by specific date (YYYY-MM-DD format)
- `userId` (optional): Filter by specific user ID
- `page` (optional): Page number for pagination (default: 1)
- `limit` (optional): Records per page (default: 100)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "...",
      "user": {
        "name": "John Doe",
        "phone": "1234567890",
        "email": "john@example.com"
      },
      "date": "2025-11-12T00:00:00.000Z",
      "checkInTime": "2025-11-12T09:15:00.000Z",
      "checkInLocation": {
        "type": "Point",
        "coordinates": [77.5946, 12.9716],
        "address": "Office Location"
      },
      "checkInSelfie": "/uploads/selfies/checkin-123.jpg",
      "checkOutTime": "2025-11-12T18:30:00.000Z",
      "checkOutLocation": {
        "type": "Point",
        "coordinates": [77.5946, 12.9716],
        "address": "Office Location"
      },
      "checkOutSelfie": "/uploads/selfies/checkout-123.jpg",
      "status": "present"
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 1,
    "totalItems": 10,
    "itemsPerPage": 100
  }
}
```

## Database Schema

The attendance records use the following schema:

```javascript
{
  user: ObjectId (ref: 'User'),
  date: Date,
  checkInTime: Date,
  checkOutTime: Date,
  checkInLocation: {
    type: 'Point',
    coordinates: [longitude, latitude],
    address: String
  },
  checkOutLocation: {
    type: 'Point',
    coordinates: [longitude, latitude],
    address: String
  },
  checkInSelfie: String,
  checkOutSelfie: String,
  status: String (present/absent/half_day/late)
}
```

## Troubleshooting

### Images Not Loading
- Ensure the backend server is serving static files from `/uploads/selfies/`
- Check that the image paths are correct in the database
- Verify the API base URL is correctly configured

### Location Not Showing
- Verify GPS coordinates are stored in [longitude, latitude] format
- Check that coordinates are valid numbers
- Ensure Google Maps links are not blocked by browser

### No Data Showing
- Verify the backend server is running
- Check that attendance records exist in the database
- Ensure the user has proper permissions
- Check browser console for API errors

## Future Enhancements
- Export attendance reports to Excel/PDF
- Bulk attendance approval/rejection
- Attendance analytics and charts
- Late arrival notifications
- Geofencing validation
- Face recognition verification
