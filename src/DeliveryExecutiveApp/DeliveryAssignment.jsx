import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  TextField,
  IconButton,
  Tooltip,
  Autocomplete,
} from '@mui/material';
import {
  ClipboardList,
  Package,
  Users,
  Truck,
  MapPin,
  Map as MapIcon,
  Search,
  HelpCircle,
  ExternalLink,
  CalendarDays,
  IndianRupee,
  Pencil,
  Route,
  X,
} from 'lucide-react';
import apiService from '../services/api';
import RouteOptimization from './RouteOptimization';
import { MAPS_URLS, mapsHelpers } from '../config/maps.config';
import useSelectedCompany from './hooks/useSelectedCompany';
import {
  DePageHeader,
  DeStatCard,
  DeAlert,
  DeButton,
  DeFilterPanel,
  DePagination,
  DeStatusBadge,
  DeEmptyState,
  DeLoading,
  fmtAmt,
  fmtDate,
} from './components/de-ui';

// Single source of truth for the coordinate help text — rendered once in the
// address dialog instead of being duplicated as an alert and an info box.
const COORDINATE_HELP_STEPS = [
  'Open Google Maps (button above)',
  'Search for the exact address',
  'Right-click on the location on the map',
  'Click the coordinates that appear (e.g. "13.07686664936044, 77.53846522690012")',
  'Copy both numbers together',
  'Paste into either the Latitude or Longitude field — both fill automatically',
];

const fieldLabelCls = 'mb-1 block text-xs font-semibold text-slate-600';
const fieldBoxCls =
  'flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/50 px-3 transition focus-within:border-orange-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-orange-100';
const fieldInputCls =
  'w-full min-w-0 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400';

// Fixed column widths need a matching header background, otherwise stickyHeader
// lets the rows show through while scrolling.
const HEAD_CELL_SX = (width) => ({
  width,
  fontWeight: 700,
  bgcolor: '#f8fafc',
  whiteSpace: 'nowrap',
});

const DeliveryAssignment = () => {
  const { company, companyName, withCompany } = useSelectedCompany();
  const [confirmedOrders, setConfirmedOrders] = useState([]);
  const [deliveryExecutives, setDeliveryExecutives] = useState([]);
  const [selectedOrders, setSelectedOrders] = useState([]);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedExecutive, setSelectedExecutive] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState({ show: false, message: '', severity: 'success' });
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
    hasNextPage: false,
    hasPrevPage: false
  });

  // Address editing state
  const [addressEditDialogOpen, setAddressEditDialogOpen] = useState(false);
  const [orderToEditAddress, setOrderToEditAddress] = useState(null);
  const [editedAddress, setEditedAddress] = useState({
    address: '',
    city: '',
    area: '',
    pinCode: '',
    latitude: '',
    longitude: ''
  });
  const [savingAddress, setSavingAddress] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Filter states
  const [showFilters, setShowFilters] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDealerFilter, setSelectedDealerFilter] = useState('');
  const [dateRangeFilter, setDateRangeFilter] = useState({ startDate: '', endDate: '' });
  const [showAssignedOrders, setShowAssignedOrders] = useState(false);
  const [amountRangeFilter, setAmountRangeFilter] = useState({ min: '', max: '' });

  // UI-only state (does not affect any request payload)
  const [routePanelOpen, setRoutePanelOpen] = useState(true);
  const [showCoordHelp, setShowCoordHelp] = useState(false);

  // Manual refetch trigger. The deferred filters (search / dealer / dates / amount) are NOT
  // effect dependencies, so Apply and Clear must commit state first and then bump this token —
  // otherwise the fetch would run against the pre-change closure values.
  const [reloadToken, setReloadToken] = useState(0);

  // Signature of the filter values that produced the current list, so the Apply button can
  // show an honest pending state without altering when fetches happen.
  const filterSignature = () =>
    JSON.stringify({
      search: searchTerm,
      dealer: selectedDealerFilter,
      startDate: dateRangeFilter.startDate,
      endDate: dateRangeFilter.endDate,
      minAmount: amountRangeFilter.min,
      maxAmount: amountRangeFilter.max,
    });
  const appliedFiltersRef = useRef(filterSignature());
  const filtersDirty = filterSignature() !== appliedFiltersRef.current;

  // Fetch confirmed orders when page, items per page, or showAssigned changes
  useEffect(() => {
    fetchConfirmedOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, itemsPerPage, showAssignedOrders, company, reloadToken]);

  // Fetch delivery executives only once on mount
  useEffect(() => {
    fetchDeliveryExecutives();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchConfirmedOrders = async () => {
    try {
      setLoading(true);
      console.log('🔍 Fetching confirmed orders...', { 
        page: currentPage, 
        limit: itemsPerPage,
        showAssigned: showAssignedOrders,
        search: searchTerm,
        dealer: selectedDealerFilter,
        startDate: dateRangeFilter.startDate,
        endDate: dateRangeFilter.endDate,
        minAmount: amountRangeFilter.min,
        maxAmount: amountRangeFilter.max
      });
      const response = await apiService.axios.get('/de/assignments/confirmed-orders', {
        params: withCompany({
          page: currentPage,
          limit: itemsPerPage,
          showAssigned: showAssignedOrders,
          search: searchTerm || undefined,
          dealer: selectedDealerFilter || undefined,
          startDate: dateRangeFilter.startDate || undefined,
          endDate: dateRangeFilter.endDate || undefined,
          minAmount: amountRangeFilter.min || undefined,
          maxAmount: amountRangeFilter.max || undefined,
        }),
      });
      console.log('📦 Response:', response);
      
      // The API interceptor returns response.data directly, so response is the actual data object
      // Backend returns: { success: true, data: [...], pagination: {...} }
      // Interceptor returns: { success: true, data: [...], pagination: {...} } (response.data from axios)
      let orders = [];
      let paginationData = null;
      
      if (response?.success && Array.isArray(response.data)) {
        orders = response.data;
        paginationData = response.pagination;
        console.log(`✅ Loaded ${orders.length} confirmed orders (page ${paginationData?.currentPage || currentPage})`);
      } else if (Array.isArray(response)) {
        // Fallback: if response is directly an array (no pagination)
        orders = response;
        console.log(`✅ Loaded ${orders.length} confirmed orders (direct array, no pagination)`);
      } else {
        console.warn('⚠️ Unexpected response format:', response);
        orders = [];
      }
      
      setConfirmedOrders(orders);
      appliedFiltersRef.current = filterSignature();
      
      if (paginationData) {
        setPagination(paginationData);
      }
      
      // Empty results are surfaced by DeEmptyState inside the table shell, not as a toast.
    } catch (error) {
      console.error('❌ Error fetching orders:', error);
      console.error('Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      setConfirmedOrders([]);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to fetch confirmed orders';
      showAlert(errorMessage, 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchDeliveryExecutives = async () => {
    try {
      console.log('🔍 Fetching delivery executives...');
      const response = await apiService.axios.get('/de/assignments/executives');
      console.log('👥 Executives response:', response);
      
      // The API interceptor returns response.data directly, so response is the actual data object
      // Backend returns: { success: true, data: [...] }
      // Interceptor returns: { success: true, data: [...] } (response.data from axios)
      let executives = [];
      
      if (response?.success && Array.isArray(response.data)) {
        executives = response.data;
        console.log(`✅ Loaded ${executives.length} delivery executives`);
      } else if (Array.isArray(response)) {
        // Fallback: if response is directly an array
        executives = response;
        console.log(`✅ Loaded ${executives.length} delivery executives (direct array)`);
      } else {
        console.warn('⚠️ Unexpected response format:', response);
        executives = [];
      }
      
      setDeliveryExecutives(executives);
      
      if (executives.length === 0) {
        showAlert('No delivery executives found. Please create delivery executive users first.', 'warning');
      }
    } catch (error) {
      console.error('❌ Error fetching delivery executives:', error);
      console.error('Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      setDeliveryExecutives([]);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to fetch delivery executives';
      showAlert(errorMessage, 'error');
    }
  };

  const handleSelectOrder = (orderId) => {
    const order = confirmedOrders.find(o => o._id === orderId);
    // Don't allow selecting already assigned orders
    if (order?.isAssigned) {
      showAlert('This order is already assigned. Uncheck "Show Assigned Orders" to see only unassigned orders.', 'warning');
      return;
    }
    
    setSelectedOrders(prev => {
      if (prev.includes(orderId)) {
        return prev.filter(id => id !== orderId);
      }
      return [...prev, orderId];
    });
  };

  const handleEditAddress = (order) => {
    setOrderToEditAddress(order);
    // Load saved delivery address if available, otherwise use current address
    setEditedAddress({
      address: order.dealerAddress || '',
      city: order.dealerCity || '',
      area: order.dealerArea || '',
      pinCode: order.dealerPinCode || '',
      latitude: order.latitude ? String(order.latitude) : '',
      longitude: order.longitude ? String(order.longitude) : ''
    });
    setSearchQuery(''); // Reset search query
    setAddressEditDialogOpen(true);
  };

  const handleOpenGoogleMaps = () => {
    // Create a search query from current address or dealer name
    const query = searchQuery || 
                  editedAddress.address || 
                  `${orderToEditAddress?.dealerName || ''} ${editedAddress.city || ''} ${editedAddress.pinCode || ''}`.trim() ||
                  'Bangalore, India';
    
    // Open Google Maps in a new tab with search using config
    const mapsUrl = MAPS_URLS.getPlaceSearchUrl(query);
    window.open(mapsUrl, '_blank');
    
    // Show instructions
    showAlert('Google Maps opened in a new tab. Find the correct address, then copy the coordinates from the URL or right-click on the location.', 'info');
  };

  // The step-by-step guidance now lives in the collapsible "How to get coordinates" panel
  // (COORDINATE_HELP_STEPS) instead of a blocking native alert.
  const handlePasteCoordinates = (e, field) => {
    // Get pasted text immediately
    const pastedText = e.clipboardData?.getData('text') || '';
    
    // Check if pasted text contains both coordinates in format: "lat, lng" or "lat,lng"
    // This handles formats like: "13.07686664936044, 77.53846522690012" or "13.07686664936044,77.53846522690012"
    const coordMatch = pastedText.match(/(-?\d+\.?\d+)\s*[,，]\s*(-?\d+\.?\d+)/);
    
    if (coordMatch) {
      // Prevent default paste behavior
      e.preventDefault();
      
      const lat = coordMatch[1].trim();
      const lng = coordMatch[2].trim();
      
      // Validate coordinates are in valid ranges
      const latNum = parseFloat(lat);
      const lngNum = parseFloat(lng);
      
      if (isNaN(latNum) || isNaN(lngNum)) {
        showAlert('Invalid coordinates format. Please paste in format: "latitude, longitude"', 'error');
        return;
      }
      
      if (latNum < -90 || latNum > 90) {
        showAlert('Invalid latitude. Must be between -90 and 90.', 'error');
        return;
      }
      
      if (lngNum < -180 || lngNum > 180) {
        showAlert('Invalid longitude. Must be between -180 and 180.', 'error');
        return;
      }
      
      // Update both fields
      setEditedAddress(prev => ({
        ...prev,
        latitude: lat,
        longitude: lng
      }));
      
      showAlert(`✅ Coordinates pasted successfully: ${lat}, ${lng}`, 'success');
    } else {
      // If no match, allow normal paste behavior
      // But check if it's a single number that might be part of coordinates
      const singleNumber = pastedText.trim().match(/^-?\d+\.?\d+$/);
      if (singleNumber && (field === 'latitude' || field === 'longitude')) {
        // Allow normal paste for single numbers
        // Don't prevent default
      }
    }
  };

  const handleExtractFromAddress = () => {
    // Try to extract pin code from address
    const addressText = editedAddress.address;
    const pinCodeMatch = addressText.match(/\b\d{6}\b/);
    if (pinCodeMatch && !editedAddress.pinCode) {
      setEditedAddress(prev => ({ ...prev, pinCode: pinCodeMatch[0] }));
      showAlert(`Pin code ${pinCodeMatch[0]} extracted from address`, 'success');
    }
  };

  const handleGeocodeAddress = async () => {
    if (!editedAddress.address) {
      showAlert('Please enter an address first', 'warning');
      return;
    }

    try {
      setSavingAddress(true);
      showAlert('Geocoding address...', 'info');
      
      const fullAddress = `${editedAddress.address}, ${editedAddress.city || ''}, ${editedAddress.pinCode || ''}, India`.trim();
      const result = await mapsHelpers.geocodeAddress(fullAddress);
      
      if (result) {
        setEditedAddress(prev => ({
          ...prev,
          latitude: result.lat.toString(),
          longitude: result.lng.toString(),
          address: result.formattedAddress || prev.address,
        }));
        showAlert(`✅ GPS coordinates found: ${result.lat}, ${result.lng}`, 'success');
      } else {
        showAlert('Could not find GPS coordinates for this address. Please enter manually.', 'warning');
      }
    } catch (error) {
      console.error('Geocoding error:', error);
      showAlert('Failed to geocode address. Please enter coordinates manually.', 'error');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSaveAddress = async () => {
    if (!orderToEditAddress) return;

    try {
      setSavingAddress(true);
      
      // Update the sales order in the database with corrected address
      try {
        const updateData = {
          deliveryAddress: editedAddress.address || null,
          deliveryCity: editedAddress.city || null,
          deliveryArea: editedAddress.area || null,
          deliveryPinCode: editedAddress.pinCode || null,
        };
        
        // Only add coordinates if both are provided and valid
        if (editedAddress.latitude && editedAddress.longitude) {
          const lat = parseFloat(editedAddress.latitude);
          const lng = parseFloat(editedAddress.longitude);
          
          // Validate coordinates are in valid range
          if (isNaN(lat) || isNaN(lng)) {
            throw new Error('Invalid GPS coordinates. Please enter valid numbers.');
          }
          if (lat < -90 || lat > 90) {
            throw new Error('Latitude must be between -90 and 90');
          }
          if (lng < -180 || lng > 180) {
            throw new Error('Longitude must be between -180 and 180');
          }
          
          updateData.deliveryLatitude = lat;
          updateData.deliveryLongitude = lng;
          console.log('📍 Saving GPS coordinates:', { latitude: lat, longitude: lng });
        }
        
        console.log('💾 Saving address to database:', updateData);
        const response = await apiService.axios.put(`/sales-orders/${orderToEditAddress._id}`, updateData);
        console.log('✅ Address saved successfully:', response);
        
        // Verify coordinates were saved
        if (updateData.deliveryLatitude && updateData.deliveryLongitude) {
          console.log('✅ GPS coordinates verified in response:', {
            lat: response?.data?.data?.deliveryLatitude || response?.data?.deliveryLatitude,
            lng: response?.data?.data?.deliveryLongitude || response?.data?.deliveryLongitude
          });
        }
      } catch (updateError) {
        console.error('❌ Error updating sales order address:', updateError);
        console.error('Error details:', {
          message: updateError.message,
          response: updateError.response?.data,
          status: updateError.response?.status
        });
        // Show error but continue - we'll store it in the assignment
        showAlert('Warning: Could not save address to database, but it will be saved when assigning', 'warning');
      }
      
      // Update the order in the local state with corrected address
      setConfirmedOrders(prev => prev.map(order => {
        if (order._id === orderToEditAddress._id) {
          return {
            ...order,
            dealerAddress: editedAddress.address,
            dealerCity: editedAddress.city,
            dealerArea: editedAddress.area,
            dealerPinCode: editedAddress.pinCode,
            latitude: editedAddress.latitude || null,
            longitude: editedAddress.longitude || null
          };
        }
        return order;
      }));

      const hasCoordinates = editedAddress.latitude && editedAddress.longitude;
      const message = hasCoordinates 
        ? `Address and GPS coordinates saved successfully! (${editedAddress.latitude}, ${editedAddress.longitude})`
        : 'Address saved successfully!';
      showAlert(message, 'success');
      
      // Refresh orders to show updated address
      fetchConfirmedOrders();
      
      setAddressEditDialogOpen(false);
      setOrderToEditAddress(null);
      setSearchQuery('');
    } catch (error) {
      console.error('Error saving address:', error);
      showAlert('Failed to save address', 'error');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSelectAll = () => {
    // Select all unassigned orders on current page only
    const unassignedOrdersOnPage = confirmedOrders.filter(order => !order.isAssigned);
    const currentPageOrderIds = unassignedOrdersOnPage.map(order => order._id);
    const allCurrentPageSelected = currentPageOrderIds.length > 0 && 
      currentPageOrderIds.every(id => selectedOrders.includes(id));
    
    if (allCurrentPageSelected) {
      // Deselect all orders from current page
      setSelectedOrders(prev => prev.filter(id => !currentPageOrderIds.includes(id)));
    } else {
      // Select all unassigned orders from current page (merge with existing selections)
      setSelectedOrders(prev => {
        const newSelections = [...prev];
        currentPageOrderIds.forEach(id => {
          if (!newSelections.includes(id)) {
            newSelections.push(id);
          }
        });
        return newSelections;
      });
    }
  };

  // Compose existing handlers only: ensure this order is selected, then open the assign dialog.
  const handleQuickAssign = (orderId) => {
    const order = confirmedOrders.find((o) => o._id === orderId);
    if (order?.isAssigned) {
      showAlert(
        'This order is already assigned. Uncheck "Show Assigned Orders" to see only unassigned orders.',
        'warning',
      );
      return;
    }
    setSelectedOrders((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]));
    setAssignDialogOpen(true);
  };

  // Commit the deferred filters, reset to page 1, then refetch. Both updates are batched into a
  // single render, so the effect fires once and reads the committed values.
  const handleApplyFilters = () => {
    setCurrentPage(1);
    setReloadToken((t) => t + 1);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setSelectedDealerFilter('');
    setDateRangeFilter({ startDate: '', endDate: '' });
    setAmountRangeFilter({ min: '', max: '' });
    setCurrentPage(1);
    setReloadToken((t) => t + 1);
  };

  const handleToggleCoordHelp = () => setShowCoordHelp((v) => !v);

  const activeFilterCount = [
    searchTerm,
    selectedDealerFilter,
    dateRangeFilter.startDate,
    dateRangeFilter.endDate,
    amountRangeFilter.min,
    amountRangeFilter.max,
  ].filter((v) => v !== '' && v != null).length;

  const selectedDealerCount = new Set(
    selectedOrders
      .map((id) => confirmedOrders.find((o) => o._id === id)?.dealerName)
      .filter(Boolean),
  ).size;

  const handleAssignOrders = async () => {
    if (!selectedExecutive) {
      showAlert('Please select a delivery executive', 'warning');
      return;
    }

    if (selectedOrders.length === 0) {
      showAlert('Please select at least one order', 'warning');
      return;
    }

    try {
      setLoading(true);
      
      // Collect corrected addresses for selected orders
      // Include all addresses - they will be stored in the assignment
      const correctedAddresses = {};
      selectedOrders.forEach(orderId => {
        const order = confirmedOrders.find(o => o._id === orderId);
        if (order) {
          // Always include address if available (edited or original)
          if (order.dealerAddress || order.dealerCity || order.dealerPinCode) {
            correctedAddresses[orderId] = {
              address: order.dealerAddress || '',
              city: order.dealerCity || '',
              area: order.dealerArea || '',
              pinCode: order.dealerPinCode || '',
              latitude: order.latitude ? String(order.latitude) : '',
              longitude: order.longitude ? String(order.longitude) : ''
            };
          }
        }
      });

      const response = await apiService.axios.post(
        '/de/assignments/assign',
        withCompany({
          executiveId: selectedExecutive,
          orderIds: selectedOrders,
          scheduledDate: deliveryDate,
          correctedAddresses:
            Object.keys(correctedAddresses).length > 0 ? correctedAddresses : undefined,
        }),
      );

      console.log('📦 Assignment response:', response);
      console.log('📦 Response type:', typeof response);
      console.log('📦 Response keys:', Object.keys(response || {}));

      // Handle response - API interceptor returns response.data directly
      // So response is already { success: true, message: ..., data: ... }
      const responseData = response;

      console.log('📦 Parsed responseData:', responseData);
      console.log('📦 responseData.success:', responseData?.success);
      console.log('📦 responseData.message:', responseData?.message);

      // Check for success - handle both explicit true and truthy values
      const isSuccess = responseData && (responseData.success === true || responseData.success === 'true');
      
      if (isSuccess) {
        console.log('✅ Assignment successful!');
        const executiveName = deliveryExecutives.find(e => e._id === selectedExecutive)?.name || 'Executive';
        const dateStr = new Date(deliveryDate).toLocaleDateString('en-IN', { 
          weekday: 'short', 
          year: 'numeric', 
          month: 'short', 
          day: 'numeric' 
        });
        const successMessage = `✅ ${selectedOrders.length} ${selectedOrders.length === 1 ? 'delivery' : 'deliveries'} assigned to ${executiveName} for ${dateStr}. Notification sent to mobile app.`;
        showAlert(successMessage, 'success');
        
        // Close modal immediately
        setAssignDialogOpen(false);
        
        // Clear selections first
        const assignedOrderIds = selectedOrders;
        setSelectedOrders([]);
        setSelectedExecutive('');
        
        // Immediately remove assigned orders from local state
        setConfirmedOrders(prev => prev.filter(order => !assignedOrderIds.includes(order._id)));
        
        // Update pagination if needed
        const remainingCount = confirmedOrders.length - assignedOrderIds.length;
        if (remainingCount <= 0 && currentPage > 1) {
          setCurrentPage(1);
        }
        
        // Always refresh orders to ensure backend state is synced
        // Small delay to ensure backend has saved the assignment
        setTimeout(() => {
          fetchConfirmedOrders();
        }, 300);
      } else {
        console.warn('⚠️ Assignment response indicates failure:', responseData);
        console.warn('⚠️ Full response object:', JSON.stringify(responseData, null, 2));
        
        // Check if response is actually an array (unexpected format)
        if (Array.isArray(responseData) && responseData.length > 0) {
          console.log('⚠️ Response is an array, treating as success');
          // If we got an array of assignments, it likely succeeded
          showAlert(`Successfully assigned ${selectedOrders.length} orders`, 'success');
          setAssignDialogOpen(false);
          setSelectedOrders([]);
          setSelectedExecutive('');
          setTimeout(() => {
            fetchConfirmedOrders();
          }, 300);
        } else {
          const errorMsg = responseData?.message || 'Failed to assign orders';
          showAlert(errorMsg, 'error');
          
          // If some orders are already assigned, refresh to get updated list
          if (errorMsg.includes('already assigned')) {
            setTimeout(() => {
              fetchConfirmedOrders();
            }, 500);
          }
        }
      }
    } catch (error) {
      console.error('❌ Error assigning orders:', error);
      console.error('❌ Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      
      // Check if assignment actually succeeded despite the error
      // Sometimes network errors occur after successful assignment
      const errorMessage = error.response?.data?.message || error.message || 'Failed to assign orders';
      
      // If it's a network error but assignment might have succeeded, refresh and close modal
      if (error.message.includes('Network') || error.message.includes('timeout')) {
        console.log('⚠️ Network error detected, but assignment may have succeeded. Refreshing...');
        setAssignDialogOpen(false);
        setSelectedOrders([]);
        setSelectedExecutive('');
        setTimeout(() => {
          fetchConfirmedOrders();
        }, 500);
        showAlert('Assignment may have succeeded. Please refresh to verify.', 'warning');
      } else {
        showAlert(errorMessage, 'error');
        
        // If some orders are already assigned, refresh to get updated list
        if (errorMessage.includes('already assigned')) {
          setTimeout(() => {
            fetchConfirmedOrders();
          }, 500);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const showAlert = (message, severity) => {
    setAlert({ show: true, message, severity });
    setTimeout(() => setAlert({ show: false, message: '', severity: 'success' }), 5000);
  };

  const getTotalAmount = () => {
    return selectedOrders.reduce((total, orderId) => {
      const order = confirmedOrders.find(o => o._id === orderId);
      return total + (order?.totalAmount || 0);
    }, 0);
  };

  const assignedCount = confirmedOrders.filter((o) => o.isAssigned).length;
  const unassignedCount = confirmedOrders.length - assignedCount;

  return (
    <div className="w-full">
      <DePageHeader
        title="Delivery Assignment"
        subtitle="Assign confirmed sales orders to delivery executives"
        icon={ClipboardList}
        onRefresh={fetchConfirmedOrders}
        loading={loading}
        actions={
          <DeButton
            variant="primary"
            disabled={selectedOrders.length === 0}
            title={
              selectedOrders.length === 0
                ? 'Select at least one order from the table below'
                : undefined
            }
            onClick={() => setAssignDialogOpen(true)}
          >
            Assign selected ({selectedOrders.length})
          </DeButton>
        }
      />

      {/* KPI strip — one row, one place per fact */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DeStatCard
          label="Awaiting assignment"
          value={unassignedCount}
          sub={`of ${pagination.totalItems || confirmedOrders.length} matching filters`}
          icon={Package}
          tone="orange"
        />
        <DeStatCard
          label="Already assigned"
          value={assignedCount}
          sub={showAssignedOrders ? 'included in this list' : 'hidden by filter'}
          tone="green"
        />
        <DeStatCard
          label="Executives available"
          value={deliveryExecutives.length}
          sub={
            deliveryExecutives.length
              ? 'available for assignment'
              : 'create an executive user first'
          }
          icon={Users}
          tone="violet"
        />
        <DeStatCard
          label="Selected value"
          value={fmtAmt(getTotalAmount())}
          sub={`${selectedOrders.length} ${selectedOrders.length === 1 ? 'order' : 'orders'} selected`}
          tone="blue"
        />
      </div>

      {/* Toasts render out of flow so actions never shift the layout */}
      <div className="pointer-events-none fixed right-4 top-20 z-[1500] w-full max-w-sm">
        {alert.show && (
          <div className="pointer-events-auto">
            <DeAlert
              type={
                alert.severity === 'error'
                  ? 'error'
                  : alert.severity === 'warning'
                    ? 'warning'
                    : alert.severity === 'success'
                      ? 'success'
                      : 'info'
              }
              message={alert.message}
              onClose={() => setAlert({ ...alert, show: false })}
            />
          </div>
        )}
      </div>

      {/* Filters — deferred fields inside, immediately-applied toggle in the header */}
      <DeFilterPanel
        onClear={handleClearFilters}
        onApply={handleApplyFilters}
        onApplyLabel="Apply filters"
        applyDisabled={!filtersDirty}
        applyPending={filtersDirty}
        activeCount={activeFilterCount}
        layout="flex flex-wrap items-center gap-3"
        headerExtra={
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={showAssignedOrders}
              onChange={(e) => {
                setShowAssignedOrders(e.target.checked);
                setCurrentPage(1);
              }}
              className="h-4 w-4 cursor-pointer accent-orange-500"
            />
            Show assigned orders
          </label>
        }
      >
        <div className={fieldBoxCls} style={{ flex: '1 1 220px', minWidth: 200 }}>
          <Search size={15} className="shrink-0 text-slate-400" />
          <input
            aria-label="Search orders"
            className={fieldInputCls}
            placeholder="Search order number, dealer or address"
            value={searchTerm}
            onChange={(e) => {
              // Deferred: committed by Apply filters (which resets the page).
              setSearchTerm(e.target.value);
            }}
          />
        </div>

        <div className="w-full sm:w-[220px]">
          <Autocomplete
            fullWidth
            freeSolo
            options={Array.from(new Set(confirmedOrders.map((o) => o.dealerName).filter(Boolean)))}
            value={selectedDealerFilter}
            onChange={(e, newValue) => {
              setSelectedDealerFilter(newValue || '');
            }}
            onInputChange={(e, newValue) => {
              setSelectedDealerFilter(newValue || '');
            }}
            ListboxProps={{ style: { maxHeight: 250 } }}
            slotProps={{
              popper: { style: { minWidth: 280 } },
              paper: { sx: { mt: 0.5, boxShadow: 3, borderRadius: 2 } },
            }}
            renderInput={(params) => (
              <TextField {...params} size="small" label="Dealer" placeholder="Type to search" />
            )}
            renderOption={(props, option) => (
              <li
                {...props}
                style={{ padding: '10px 16px', fontSize: '14px', borderBottom: '1px solid #f1f5f9' }}
              >
                {option}
              </li>
            )}
          />
        </div>

        <div className={fieldBoxCls} style={{ width: '100%', maxWidth: 340 }}>
          <CalendarDays size={15} className="shrink-0 text-slate-400" />
          <input
            type="date"
            aria-label="Start date"
            className={`${fieldInputCls} [color-scheme:light]`}
            value={dateRangeFilter.startDate}
            onChange={(e) => {
              setDateRangeFilter((prev) => ({ ...prev, startDate: e.target.value }));
            }}
          />
          <span className="shrink-0 text-slate-300">–</span>
          <input
            type="date"
            aria-label="End date"
            className={`${fieldInputCls} [color-scheme:light]`}
            value={dateRangeFilter.endDate}
            onChange={(e) => {
              setDateRangeFilter((prev) => ({ ...prev, endDate: e.target.value }));
            }}
          />
        </div>

        <div className={fieldBoxCls} style={{ width: '100%', maxWidth: 230 }}>
          <IndianRupee size={15} className="shrink-0 text-slate-400" />
          <input
            type="number"
            aria-label="Minimum amount"
            placeholder="Min"
            className={fieldInputCls}
            value={amountRangeFilter.min}
            onChange={(e) => {
              setAmountRangeFilter((prev) => ({ ...prev, min: e.target.value }));
            }}
          />
          <span className="shrink-0 text-slate-300">–</span>
          <input
            type="number"
            aria-label="Maximum amount"
            placeholder="Max"
            className={fieldInputCls}
            value={amountRangeFilter.max}
            onChange={(e) => {
              setAmountRangeFilter((prev) => ({ ...prev, max: e.target.value }));
            }}
          />
        </div>
      </DeFilterPanel>

      {/* Selection bar — sticky, and the only place the selection is summarised */}
      {selectedOrders.length > 0 && (
        <>
          <div className="sticky top-2 z-20 mb-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-sm font-bold text-orange-900">
                  {selectedOrders.length} {selectedOrders.length === 1 ? 'order' : 'orders'} selected
                </span>
                <span className="text-sm font-semibold text-orange-700">{fmtAmt(getTotalAmount())}</span>
                <span className="text-xs font-semibold text-orange-700">
                  {selectedDealerCount} {selectedDealerCount === 1 ? 'dealer' : 'dealers'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <DeButton variant="secondary" icon={Route} onClick={() => setRoutePanelOpen((o) => !o)}>
                  {routePanelOpen ? 'Hide route plan' : 'Optimize route'}
                </DeButton>
                <DeButton variant="primary" onClick={() => setAssignDialogOpen(true)}>
                  Assign to executive
                </DeButton>
                <DeButton variant="ghost" icon={X} onClick={() => setSelectedOrders([])}>
                  Clear
                </DeButton>
              </div>
            </div>
          </div>

          {routePanelOpen && (
            <div className="mb-4">
              <RouteOptimization
                selectedOrders={selectedOrders}
                onRouteOptimized={(route) => {
                  // Route optimized callback
                  console.log('Route optimized:', route);
                }}
              />
            </div>
          )}
        </>
      )}

      {/* Orders table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && confirmedOrders.length === 0 ? (
          <DeLoading label="Loading confirmed orders..." />
        ) : confirmedOrders.length === 0 ? (
          <div className="p-4">
            <DeEmptyState
              icon={ClipboardList}
              title={showAssignedOrders ? 'No orders match your filters' : 'No confirmed orders to assign'}
              subtitle={
                showAssignedOrders
                  ? 'Try clearing a filter or widening the date range.'
                  : 'Confirmed sales orders appear here as soon as they are ready for delivery.'
              }
              action={
                activeFilterCount > 0 ? (
                  <DeButton variant="secondary" onClick={handleClearFilters}>
                    Clear filters
                  </DeButton>
                ) : null
              }
            />
          </div>
        ) : (
          <>
            <TableContainer>
              <Table
                size="small"
                stickyHeader={itemsPerPage > 25}
                sx={{ tableLayout: 'fixed', minWidth: 1150 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox" sx={{ width: 48, bgcolor: '#f8fafc' }}>
                      <input
                        type="checkbox"
                        checked={
                          confirmedOrders.filter((o) => !o.isAssigned).length > 0 &&
                          confirmedOrders
                            .filter((o) => !o.isAssigned)
                            .every((order) => selectedOrders.includes(order._id))
                        }
                        onChange={handleSelectAll}
                        className="h-4 w-4 cursor-pointer accent-orange-500"
                        title="Select all unassigned orders on this page"
                      />
                    </TableCell>
                    <TableCell sx={HEAD_CELL_SX(135)}>Order</TableCell>
                    <TableCell sx={HEAD_CELL_SX(165)}>Dealer</TableCell>
                    {/* No width: this column absorbs the slack, so extra viewport width
                        goes to the address rather than padding out the narrow columns. */}
                    <TableCell sx={HEAD_CELL_SX(undefined)}>Delivery address</TableCell>
                    <TableCell sx={{ ...HEAD_CELL_SX(120), textAlign: 'right' }}>Amount</TableCell>
                    <TableCell sx={HEAD_CELL_SX(135)}>Scheduled</TableCell>
                    <TableCell sx={HEAD_CELL_SX(175)}>Assigned to</TableCell>
                    <TableCell sx={HEAD_CELL_SX(150)}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {confirmedOrders.map((order) => (
                    <TableRow
                      key={order._id}
                      hover
                      selected={selectedOrders.includes(order._id)}
                      onClick={() => {
                        // Mirrors the checkbox guard: assigned rows are not selectable.
                        if (!order.isAssigned) handleSelectOrder(order._id);
                      }}
                      sx={{
                        cursor: order.isAssigned ? 'default' : 'pointer',
                        '&.Mui-selected': { bgcolor: '#FFF7ED' },
                        '&.Mui-selected:hover': { bgcolor: '#FFEDD5' },
                      }}
                    >
                      <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedOrders.includes(order._id)}
                          onChange={() => handleSelectOrder(order._id)}
                          disabled={order.isAssigned}
                          className="h-4 w-4 cursor-pointer accent-orange-500 disabled:cursor-not-allowed disabled:opacity-40"
                          title={order.isAssigned ? 'Order already assigned' : 'Select order'}
                        />
                      </TableCell>
                      <TableCell>
                        <p className="truncate text-[13px] font-semibold text-slate-800">
                          #{order.orderNumber}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {order.itemCount ?? 0} {(order.itemCount ?? 0) === 1 ? 'item' : 'items'}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="truncate text-[13px] text-slate-800">{order.dealerName}</p>
                        <p className="truncate text-xs text-slate-500">{order.dealerPhone}</p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <Tooltip
                              title={order.dealerAddress || ''}
                              placement="top"
                              disableHoverListener={!order.dealerAddress}
                            >
                              <p className="truncate text-[13px] text-slate-700">
                                {order.dealerAddress || order.dealerCity || 'Address not available'}
                              </p>
                            </Tooltip>
                            <p className="truncate text-xs text-slate-500">
                              {[order.dealerCity, order.dealerArea, order.dealerPinCode]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditAddress(order);
                            }}
                            title="Edit delivery address"
                            className="shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-orange-50 hover:text-orange-600"
                          >
                            <Pencil size={15} />
                          </button>
                        </div>
                      </TableCell>
                      <TableCell align="right">
                        <p className="text-[13px] font-semibold text-slate-800">
                          {fmtAmt(order.totalAmount)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="truncate text-[13px] text-slate-700">
                          {order.scheduledDate || order.deliveryDate ? (
                            fmtDate(order.scheduledDate || order.deliveryDate)
                          ) : (
                            <span className="text-slate-400">Not scheduled</span>
                          )}
                        </p>
                      </TableCell>
                      <TableCell>
                        {order.isAssigned ? (
                          <>
                            <p className="truncate text-[13px] font-semibold text-slate-800">
                              {order.assignedExecutive?.name || 'Unknown'}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {order.assignedExecutive?.phone || ''}
                            </p>
                            {order.scheduledDate && (
                              <p className="truncate text-xs text-slate-500">
                                Scheduled {fmtDate(order.scheduledDate)}
                              </p>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleQuickAssign(order._id);
                            }}
                            className="rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 transition hover:bg-orange-100"
                          >
                            Assign
                          </button>
                        )}
                      </TableCell>
                      <TableCell>
                        <DeStatusBadge
                          status={order.isAssigned ? order.assignmentStatus || 'assigned' : 'confirmed'}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            {pagination.totalItems > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-3 py-2">
                <p className="text-xs text-slate-500">
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to{' '}
                  {Math.min(currentPage * itemsPerPage, pagination.totalItems)} of{' '}
                  {pagination.totalItems} orders
                </p>
                <DePagination
                  page={currentPage}
                  pages={pagination.totalPages}
                  pageSize={itemsPerPage}
                  onPageSizeChange={(newItemsPerPage) => {
                    console.log('Changing items per page from', itemsPerPage, 'to', newItemsPerPage);
                    if (newItemsPerPage !== itemsPerPage) {
                      setItemsPerPage(newItemsPerPage);
                      setCurrentPage(1);
                    }
                  }}
                  onPageChange={(value) => {
                    console.log('Changing page to', value);
                    setCurrentPage(value);
                    setSelectedOrders([]); // Clear selection when changing pages
                  }}
                  showSummary={false}
                  className=""
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Assignment Dialog */}
      <Dialog
        open={assignDialogOpen}
        onClose={() => setAssignDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ bgcolor: '#EF7F1B', color: 'white' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Truck size={20} />
            <Typography variant="h6">Assign Delivery</Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-800">
            Assigning {selectedOrders.length} {selectedOrders.length === 1 ? 'order' : 'orders'} with a
            total value of {fmtAmt(getTotalAmount())}
          </div>
          <div className="space-y-4">
            <FormControl fullWidth>
              <InputLabel>Select Delivery Executive</InputLabel>
              <Select
                value={selectedExecutive}
                onChange={(e) => setSelectedExecutive(e.target.value)}
                label="Select Delivery Executive"
              >
                {deliveryExecutives.map((executive) => (
                  <MenuItem key={executive._id} value={executive._id}>
                    <Box>
                      <Typography variant="body1">{executive.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {executive.phone} • {executive.assignedOrders || 0} active orders
                      </Typography>
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              fullWidth
              type="date"
              label="Delivery Date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <DeButton
            variant="secondary"
            onClick={() => setAssignDialogOpen(false)}
            disabled={loading}
          >
            Cancel
          </DeButton>
          <DeButton
            variant="primary"
            onClick={handleAssignOrders}
            disabled={loading || !selectedExecutive}
          >
            {loading ? 'Assigning...' : 'Assign Orders'}
          </DeButton>
        </DialogActions>
      </Dialog>

      {/* Address Edit Dialog — address on the left, locate + coordinates on the right */}
      <Dialog
        open={addressEditDialogOpen}
        onClose={() => setAddressEditDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ bgcolor: '#EF7F1B', color: 'white' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MapPin size={20} />
            <Typography variant="h6">Edit Delivery Address</Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          {orderToEditAddress && (
            <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-xl bg-slate-50 px-4 py-3 text-sm">
              <span className="text-slate-600">
                Order <strong className="text-slate-900">#{orderToEditAddress.orderNumber}</strong>
              </span>
              <span className="text-slate-600">
                Dealer <strong className="text-slate-900">{orderToEditAddress.dealerName}</strong>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="space-y-4">
              <TextField
                fullWidth
                label="Address"
                value={editedAddress.address}
                onChange={(e) => {
                  setEditedAddress((prev) => ({ ...prev, address: e.target.value }));
                  // Auto-extract pin code when address changes
                  setTimeout(handleExtractFromAddress, 500);
                }}
                onBlur={handleExtractFromAddress}
                multiline
                rows={4}
                placeholder="Enter complete delivery address (or paste from Google Maps)"
                required
                helperText="Paste the full address from Google Maps here"
              />
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  fullWidth
                  label="City"
                  value={editedAddress.city}
                  onChange={(e) => setEditedAddress((prev) => ({ ...prev, city: e.target.value }))}
                  placeholder="City"
                />
                <TextField
                  fullWidth
                  label="Area / Locality"
                  value={editedAddress.area}
                  onChange={(e) => setEditedAddress((prev) => ({ ...prev, area: e.target.value }))}
                  placeholder="Area or Locality"
                />
              </div>
              <TextField
                fullWidth
                label="Pin Code"
                value={editedAddress.pinCode}
                onChange={(e) => setEditedAddress((prev) => ({ ...prev, pinCode: e.target.value }))}
                placeholder="Pin Code"
              />
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-3">
                <p className={fieldLabelCls}>Locate on map</p>
                <div className="flex flex-wrap gap-2">
                  <DeButton variant="secondary" icon={MapIcon} onClick={handleOpenGoogleMaps}>
                    Open in Google Maps
                  </DeButton>
                  <DeButton
                    variant="success"
                    icon={MapPin}
                    onClick={handleGeocodeAddress}
                    disabled={!editedAddress.address || savingAddress}
                  >
                    {savingAddress ? 'Finding GPS...' : 'Auto-get GPS'}
                  </DeButton>
                </div>
                <TextField
                  fullWidth
                  size="small"
                  label="Search location (optional)"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Location name to search"
                  sx={{ mt: 2 }}
                  InputProps={{
                    endAdornment: (
                      <IconButton
                        size="small"
                        onClick={handleOpenGoogleMaps}
                        sx={{ color: '#EF7F1B' }}
                      >
                        <Search size={16} />
                      </IconButton>
                    ),
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <TextField
                  fullWidth
                  label="Latitude"
                  type="number"
                  step="any"
                  value={editedAddress.latitude}
                  onChange={(e) => setEditedAddress((prev) => ({ ...prev, latitude: e.target.value }))}
                  onPaste={(e) => handlePasteCoordinates(e, 'latitude')}
                  placeholder="13.076866"
                  error={
                    editedAddress.latitude &&
                    (isNaN(parseFloat(editedAddress.latitude)) ||
                      parseFloat(editedAddress.latitude) < -90 ||
                      parseFloat(editedAddress.latitude) > 90)
                  }
                />
                <TextField
                  fullWidth
                  label="Longitude"
                  type="number"
                  step="any"
                  value={editedAddress.longitude}
                  onChange={(e) => setEditedAddress((prev) => ({ ...prev, longitude: e.target.value }))}
                  onPaste={(e) => handlePasteCoordinates(e, 'longitude')}
                  placeholder="77.538465"
                  error={
                    editedAddress.longitude &&
                    (isNaN(parseFloat(editedAddress.longitude)) ||
                      parseFloat(editedAddress.longitude) < -180 ||
                      parseFloat(editedAddress.longitude) > 180)
                  }
                />
              </div>
              <p className="text-xs text-slate-500">
                Paste <span className="font-semibold">lat, lng</span> into either field — both fill
                automatically.
              </p>

              <div>
                <button
                  type="button"
                  onClick={handleToggleCoordHelp}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:text-orange-700"
                >
                  <HelpCircle size={14} />
                  How to get coordinates from Google Maps
                </button>
                {showCoordHelp && (
                  <ol className="mt-2 list-decimal space-y-1 rounded-xl border border-slate-200 bg-slate-50 py-3 pl-7 pr-4 text-xs text-slate-600">
                    {COORDINATE_HELP_STEPS.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                )}
              </div>

              <DeButton
                variant="secondary"
                icon={ExternalLink}
                onClick={() => {
                  // Test coordinates - open in Google Maps
                  if (editedAddress.latitude && editedAddress.longitude) {
                    const mapsUrl = `https://www.google.com/maps?q=${editedAddress.latitude},${editedAddress.longitude}`;
                    window.open(mapsUrl, '_blank');
                  } else {
                    showAlert('Please enter both latitude and longitude first', 'warning');
                  }
                }}
                disabled={!editedAddress.latitude || !editedAddress.longitude}
              >
                Verify location on map
              </DeButton>
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <DeButton
            variant="secondary"
            onClick={() => setAddressEditDialogOpen(false)}
            disabled={savingAddress}
          >
            Cancel
          </DeButton>
          <DeButton
            variant="primary"
            onClick={handleSaveAddress}
            disabled={savingAddress || !editedAddress.address}
          >
            {savingAddress ? 'Saving...' : 'Save Address'}
          </DeButton>
        </DialogActions>
      </Dialog>
    </div>
  );
};

export default DeliveryAssignment;
