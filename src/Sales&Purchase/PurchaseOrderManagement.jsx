import React, { useState, useEffect, useMemo, useCallback, useRef, Fragment } from "react";
import { useDebounce } from "use-debounce";
import { useLocation } from "react-router-dom";
import { jsPDF } from "jspdf";
import apiService from "../services/api";
import { useAuth } from "../Context/AuthContext";
import { logDownload } from "../utils/downloadLogger";
import { matchesProductSearch } from "../utils/productSearch.js";
import QuickAddProductModal from "../Components/MasterManagement/QuickAddProductModal";
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  Download,
  Send,
  FileText,
  Check,
  Clock,
  CalendarClock,
  AlertCircle,
  CheckCircle2,
  X,
  XCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
} from "lucide-react";

// Simple debounce function for floating discount input
const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

const productIdentity = (productOrId) => {
  const value = productOrId?._id || productOrId?.id || productOrId;
  return value?.toString?.() || String(value || '');
};

const PO_EXPIRATION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const getEffectivePurchaseOrderExpiration = (po) => {
  if (!po) return null;

  const explicitExpiration = po.expirationDate ? new Date(po.expirationDate) : null;
  if (explicitExpiration && Number.isFinite(explicitExpiration.getTime())) {
    return explicitExpiration;
  }

  const fallbackApprovalValue = po.approvedAt || po.updatedAt || po.orderDate || po.createdAt;
  const fallbackApprovalDate = fallbackApprovalValue ? new Date(fallbackApprovalValue) : null;
  return fallbackApprovalDate && Number.isFinite(fallbackApprovalDate.getTime())
    ? new Date(fallbackApprovalDate.getTime() + PO_EXPIRATION_WINDOW_MS)
    : null;
};

const isPurchaseOrderExpired = (po, now = Date.now()) => {
  if (!po) return false;
  if (String(po.status || '').toLowerCase() === 'expired') return true;
  if (String(po.status || '').toLowerCase() !== 'approved') return false;

  const expirationTime = getEffectivePurchaseOrderExpiration(po)?.getTime();
  return Number.isFinite(expirationTime) && expirationTime <= now;
};

const canEditPurchaseOrder = (po, now = Date.now()) => (
  String(po?.status || '').toLowerCase() === 'draft' && !isPurchaseOrderExpired(po, now)
);

const canExtendPurchaseOrderExpiration = (po) => {
  const status = String(po?.status || '').toLowerCase();
  return ['approved', 'expired'].includes(status) && !po?.convertedToGRNId;
};

const toDateInputValue = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Keyboard Shortcut Helper Component
const KeyboardShortcut = ({ keys, className = "" }) => {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {keys.map((key, index) => (
        <Fragment key={index}>
          {index > 0 && <span className="text-gray-400">+</span>}
          <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-gray-100 border border-gray-300 rounded shadow-sm">
            {key}
          </kbd>
        </Fragment>
      ))}
    </span>
  );
};

const PurchaseOrderManagement = () => {
  // Auth context
  const { isSuperAdmin, hasPermission } = useAuth();
  const canQuickAddProduct = isSuperAdmin
    || hasPermission('product.master')
    || hasPermission('po.management');
  const canManagePOExpiration = isSuperAdmin || hasPermission('po.management');
  
  // Get location state for pre-selected products from Stock page
  const location = useLocation();
  const preSelectedProducts = location.state?.preSelectedProducts || null;
  const fromStock = location.state?.fromStock || false;
  
  // Ref to track if pre-selected products have been used (to prevent re-opening modal)
  const preSelectedProductsUsedRef = useRef(false);
  
  // State management
  const [activeTab, setActiveTab] = useState("dashboard");
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [filteredPOs, setFilteredPOs] = useState([]);
  
  // Keyboard shortcuts states
  const [selectedPOIndex, setSelectedPOIndex] = useState(-1);
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  // Ref for child form to register shortcut handlers
  const formShortcutRef = useRef(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingPO, setEditingPO] = useState(null);
  const [viewingPO, setViewingPO] = useState(null);
  const [expirationClock, setExpirationClock] = useState(Date.now());
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [currentEmailPO, setCurrentEmailPO] = useState(null);
  const [expirationExtensionPO, setExpirationExtensionPO] = useState(null);
  const [extensionDate, setExtensionDate] = useState('');
  const [extensionReason, setExtensionReason] = useState('');
  const [extendingExpiration, setExtendingExpiration] = useState(false);
  const [dateFilter, setDateFilter] = useState({
    from: "",
    to: "",
  });
  const [sortBy, setSortBy] = useState("dateDesc");

  // Pagination state
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
    hasNextPage: false,
    hasPrevPage: false,
    limit: 10
  });

  // Dynamic data states
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Purchase discount states
  const [purchaseDiscounts, setPurchaseDiscounts] = useState([]);
  const [productDiscounts, setProductDiscounts] = useState({}); // Cache for product-specific discounts

  // Completely isolated Floating Discount Input Component
  const FloatingDiscountInput = React.memo(({ lineIndex, discountRange, value, onChange }) => {
    const inputRef = useRef(null);
    const [localValue, setLocalValue] = useState(value || 0);
    const [error, setError] = useState('');
    const isUpdatingRef = useRef(false);
    
    // Sync local value with prop value only when not updating internally
    useEffect(() => {
      if (!isUpdatingRef.current) {
        setLocalValue(value || 0);
        setError('');
      }
    }, [value]);

    const validateValue = useCallback((inputValue) => {
      const numValue = Number(inputValue);
      
      if (isNaN(numValue)) {
        return { isValid: false, error: 'Please enter a valid number' };
      }
      
      if (numValue < discountRange.min) {
        return { isValid: false, error: `Minimum allowed: ${discountRange.min}%` };
      }
      
      if (numValue > discountRange.max) {
        return { isValid: false, error: `Maximum allowed: ${discountRange.max}%` };
      }
      
      return { isValid: true, error: '' };
    }, [discountRange]);

    const debouncedOnChange = useCallback(
      debounce((lineIdx, val) => {
        isUpdatingRef.current = true;
        onChange(lineIdx, val);
        setTimeout(() => {
          isUpdatingRef.current = false;
        }, 100);
      }, 300),
      [onChange]
    );

    const handleInputChange = useCallback((e) => {
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
      
      const newValue = e.target.value;
      setLocalValue(newValue);

      // Show error feedback while typing but never block input
      const numValue = Number(newValue);
      if (newValue !== '' && !isNaN(numValue)) {
        if (numValue < discountRange.min) {
          setError(`Minimum allowed: ${discountRange.min}%`);
        } else if (numValue > discountRange.max) {
          setError(`Maximum allowed: ${discountRange.max}%`);
        } else {
          setError('');
          // Only propagate valid values while typing
          debouncedOnChange(lineIndex, newValue);
        }
      } else {
        setError('');
      }
    }, [lineIndex, discountRange, debouncedOnChange]);

    const handleKeyDown = useCallback((e) => {
      // Prevent any event bubbling
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
      
      // Only prevent form submission on Enter key
      if (e.key === 'Enter') {
        e.preventDefault();
        e.target.blur();
      }
    }, []);

    const handleBlur = useCallback((e) => {
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
      
      // On blur, clamp to range and commit the final value
      const numValue = Number(localValue);
      if (!isNaN(numValue) && localValue !== '') {
        const clampedValue = Math.max(discountRange.min, Math.min(discountRange.max, numValue));
        setLocalValue(clampedValue);
        setError('');
        // Always fire onChange on blur so the parent gets the final value
        debouncedOnChange.cancel?.();
        onChange(lineIndex, clampedValue);
      } else {
        // Empty — reset to min
        setLocalValue(discountRange.min);
        setError('');
        onChange(lineIndex, discountRange.min);
      }
    }, [localValue, discountRange, lineIndex, onChange, debouncedOnChange]);

    const handleFocus = useCallback((e) => {
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
    }, []);

    // Prevent any mouse events from bubbling
    const handleMouseEvents = useCallback((e) => {
      e.stopPropagation();
      e.nativeEvent?.stopImmediatePropagation?.();
    }, []);

    return (
      <div 
        className="flex flex-col items-start gap-1"
        onMouseDown={handleMouseEvents}
        onMouseUp={handleMouseEvents}
        onClick={handleMouseEvents}
      >
        <div className="flex items-center gap-1">
          <input
            ref={inputRef}
            type="number"
            min={discountRange.min}
            max={discountRange.max}
            step="0.1"
            value={localValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onMouseDown={handleMouseEvents}
            onMouseUp={handleMouseEvents}
            onClick={handleMouseEvents}
            className={`w-16 px-1 py-0.5 text-xs border rounded focus:ring-1 ${
              error ? 'border-red-500 focus:ring-red-500' : 'border-gray-300 focus:ring-blue-500'
            } floating-discount`}
            placeholder="0"
            autoComplete="off"
            form="" // Explicitly remove from any form
            data-floating-discount="true"
            title={`Enter value between ${discountRange.min}% and ${discountRange.max}%`}
          />
          <span className="text-xs text-blue-600">% Float</span>
        </div>
        {error && (
          <div className="text-xs text-red-600 font-medium">
            {error}
          </div>
        )}
        <div className="text-xs text-gray-500">
          Range: {discountRange.min}% - {discountRange.max}%
        </div>
      </div>
    );
  });

  // Use debounce for search term
  const [debouncedSearchTerm] = useDebounce(searchTerm, 300);

  // Ref for search input to maintain focus
  const searchInputRef = useRef(null);

  // Memoize search handler to prevent re-renders
  const handleSearchChange = useCallback((e) => {
    setSearchTerm(e.target.value);
  }, []);

  // Stable onClose function for CreatePOForm to prevent unnecessary re-renders
  const handleCreatePOFormClose = useCallback(() => {
    setShowCreateForm(false);
    setEditingPO(null);
    // Reset the pre-selected products used flag when modal is closed
    // This ensures that if user navigates away and comes back, it won't auto-open again
    // But the ref will remain true for the current session to prevent re-opening on re-render
  }, []);

  // Separate Search Input Component to prevent re-renders
  const SearchInputComponent = React.memo(({ value, onChange, placeholder }) => (
    <div className="flex-1 relative">
      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
      <input
        ref={searchInputRef}
        type="text"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        autoComplete="off"
      />
    </div>
  ));

  // Utility functions
  const formatMoney = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
    }).format(amount);
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString("en-IN");
  };

  const getSupplierById = useCallback((id) => {
    if (!id) return null;
    
    // Handle case where id is an object (extract the actual ID)
    const actualId = typeof id === 'object' ? id._id || id.id : id;
    
    const supplier = suppliers.find((s) => s._id === actualId);
    return supplier;
  }, [suppliers]);

  const getProductById = useCallback((id) => {
    if (!id) return null;
    
    // Handle case where id is an object (extract the actual ID)
    const actualId = typeof id === 'object' ? id._id || id.id : id;
    
    const product = products.find((p) => p._id === actualId);
    return product;
  }, [products]);

  const getWarehouseById = useCallback((id) => {
    if (!id) return null;
    
    // Handle case where id is an object (extract the actual ID)
    const actualId = typeof id === 'object' ? id._id || id.id : id;
    
    const warehouse = warehouses.find((w) => w._id === actualId);
    return warehouse;
  }, [warehouses]);

  // Fetch dynamic data. The filter-driven effect below owns the initial PO list request.
  useEffect(() => {
    fetchDynamicData();
  }, []);

  // Handle pre-selected products from Stock page
  useEffect(() => {
    // Only process if we have pre-selected products AND they haven't been used yet
    if (fromStock && preSelectedProducts && preSelectedProducts.length > 0 && !preSelectedProductsUsedRef.current) {
      
      // Mark as used immediately to prevent re-opening
      preSelectedProductsUsedRef.current = true;
      
      // Wait for dynamic data to load before opening the form
      const checkDataLoaded = setInterval(() => {
        if (suppliers.length > 0 && warehouses.length > 0 && products.length > 0) {
          clearInterval(checkDataLoaded);
          
          // Open the create form
          setShowCreateForm(true);
          setActiveTab('create');
          
          
          // Clear the location state after using it to prevent re-opening
          window.history.replaceState({}, document.title);
        }
      }, 100);
      
      // Cleanup interval after 5 seconds to prevent infinite loop
      setTimeout(() => clearInterval(checkDataLoaded), 5000);
      
      return () => clearInterval(checkDataLoaded);
    }
  }, [fromStock, preSelectedProducts, suppliers, warehouses, products]);

  const fetchDynamicData = async () => {
    try {
      setLoading(true);

      // Fetch suppliers
      const suppliersResponse = await apiService.getSuppliers();
      if (suppliersResponse.success) {
        setSuppliers(suppliersResponse.data || []);
      }

      // Fetch warehouses
      const warehousesResponse = await apiService.getWarehouses();
      if (warehousesResponse.success) {
        setWarehouses(warehousesResponse.data || []);
      }

      // Keep stockInfo for the picker, but omit unused audit/heavy product fields.
      const productsResponse = await apiService.getProducts({
        limit: 1000,
        status: 'active',
        compact: true
      });
      if (productsResponse.success) {
        const productsList = (productsResponse.products || []).filter(
          product => String(product.status || 'active').toLowerCase() === 'active'
        );
        setProducts(productsList);
      }

      // Fetch approved purchase discounts
      await fetchPurchaseDiscounts();
    } catch (error) {
      console.error("âŒ Error fetching dynamic data:", error);
      alert("Error loading data. Please check your connection.");
    } finally {
      setLoading(false);
    }
  };

  // Fetch approved purchase discounts
  const fetchPurchaseDiscounts = async () => {
    try {
      const response = await apiService.getPurchaseDiscounts({ 
        status: 'Approved',
        isActive: true,
        limit: 1000 // Get all approved discounts
      });
      
      if (response.success) {
        setPurchaseDiscounts(response.data || []);
      } else {
      }
    } catch (error) {
      console.error('âŒ Error fetching purchase discounts:', error);
      // Don't show error to user, just log it
    }
  };

  // Get applicable purchase discounts for a product
  const getApplicablePurchaseDiscounts = useCallback((productId, productOverride = null) => {
    if (!productId || !purchaseDiscounts.length) return [];

    const product = productOverride || getProductById(productId);
    if (!product) return [];

    const applicableDiscounts = purchaseDiscounts.filter(discount => {
      // Check if discount is currently valid
      const now = new Date();
      const validFrom = new Date(discount.validFrom);
      const validTo = discount.validTo ? new Date(discount.validTo) : null;
      
      if (now < validFrom || (validTo && now > validTo)) {
        return false;
      }

      // Check if discount is approved and active
      if (discount.status !== 'Approved' || !discount.isActive) {
        return false;
      }

      // Hierarchical matching logic (same as sales discounts)
      // If discount has specific hierarchy fields set, product must match
      
      // Brand matching - if discount has brand set, product must have same brand
      if (discount.brand) {
        const discountBrandId = discount.brand._id || discount.brand;
        const productBrandId = product.brand?._id || product.brand;
        if (discountBrandId !== productBrandId) {
          return false;
        }
      }
      
      // Category matching - if discount has category set, product must have same category
      if (discount.category) {
        const discountCategoryId = discount.category._id || discount.category;
        const productCategoryId = product.category?._id || product.category;
        if (discountCategoryId !== productCategoryId) {
          return false;
        }
      }
      
      // Subcategory matching - if discount has subcategory set, product must have same subcategory
      if (discount.subcategory) {
        const discountSubcategoryId = discount.subcategory._id || discount.subcategory;
        const productSubcategoryId = product.subcategory?._id || product.subcategory;
        if (discountSubcategoryId !== productSubcategoryId) {
          return false;
        }
      }
      
      // Extended subcategory matching
      if (discount.extendedSubcategory) {
        const discountExtendedId = discount.extendedSubcategory._id || discount.extendedSubcategory;
        const productExtendedId = product.extendedSubcategory?._id || product.extendedSubcategory;
        if (discountExtendedId !== productExtendedId) {
          return false;
        }
      }
      
      // If no hierarchy fields are set, it's a global discount (applies to all products)
      if (!discount.brand && !discount.category && !discount.subcategory && !discount.extendedSubcategory) {
        return true;
      }
      
      // If we reach here, all hierarchy conditions matched
      return true;
    });

    return applicableDiscounts;
  }, [purchaseDiscounts, getProductById]);

  // Calculate total discount for a product (DISPLAY ONLY - NOT APPLIED)
  const calculatePurchaseDiscount = useCallback((productId, basePrice, productOverride = null) => {
    const applicableDiscounts = getApplicablePurchaseDiscounts(productId, productOverride);
    
    if (!applicableDiscounts.length) {
      return {
        hasDiscount: false,
        directDiscount: 0,
        floatingDiscountRange: null,
        totalDirectDiscount: 0,
        potentialDiscountedPrice: basePrice,
        originalPrice: basePrice,
        applicableDiscounts: []
      };
    }

    // Get all direct discount percentages for sequential application
    const directDiscounts = applicableDiscounts
      .filter(d => (d.directDiscountPercentage || 0) > 0)
      .map(d => d.directDiscountPercentage);

    // Calculate total direct discount (for display as sum)
    const totalDirectDiscount = directDiscounts.reduce((sum, pct) => sum + pct, 0);

    // Get floating discount info
    const floatingDiscount = applicableDiscounts.find(d => 
      d.floatingDiscountEnabled === true && 
      d.floatingDiscountMin !== undefined && 
      d.floatingDiscountMax !== undefined
    );
    
    const floatingDiscountRange = floatingDiscount ? {
      min: floatingDiscount.floatingDiscountMin || 0,
      max: floatingDiscount.floatingDiscountMax || 0,
      enabled: true
    } : null;

    // Calculate potential discounted price SEQUENTIALLY (not flat additive)
    let currentAmount = basePrice;
    
    // 1. Apply each direct discount sequentially
    for (const pct of directDiscounts) {
      currentAmount = currentAmount * (1 - pct / 100);
    }
    
    // 2. Apply floating discount (use max for potential savings display)
    if (floatingDiscountRange && floatingDiscountRange.max > 0) {
      currentAmount = currentAmount * (1 - floatingDiscountRange.max / 100);
    }

    const potentialDiscountedPrice = Math.round(currentAmount * 100) / 100;

    return {
      hasDiscount: true,
      directDiscount: totalDirectDiscount,
      floatingDiscountRange,
      totalDirectDiscount,
      potentialDiscountedPrice,
      originalPrice: basePrice,
      applicableDiscounts
    };
  }, [getApplicablePurchaseDiscounts]);

  const fetchPurchaseOrders = async (page = 1, limit = 10) => {
    try {
      setLoading(true);

      const params = {
        page, 
        limit,
        ...(searchTerm && { search: searchTerm }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(dateFilter.from && { startDate: dateFilter.from }),
        ...(dateFilter.to && { endDate: dateFilter.to })
      };


      const response = await apiService.getPurchaseOrders(params);

      if (response.success) {
        
        setPurchaseOrders(response.data || []);
        setFilteredPOs(response.data || []);
        setPagination(response.pagination || {
          currentPage: 1,
          totalPages: 1,
          totalRecords: 0,
          hasNextPage: false,
          hasPrevPage: false,
          limit: 10
        });
      } else {
        console.error('âŒ API returned success: false', response);
        setPurchaseOrders([]);
        setFilteredPOs([]);
      }
    } catch (error) {
      console.error("âŒ Error fetching purchase orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const openExpirationExtension = (po, event) => {
    event?.stopPropagation();
    if (!canExtendPurchaseOrderExpiration(po)) {
      alert('Only unused Approved or Expired purchase orders can be extended.');
      return;
    }

    const now = new Date();
    const effectiveExpiration = getEffectivePurchaseOrderExpiration(po);
    const baseDate = effectiveExpiration && effectiveExpiration.getTime() > now.getTime()
      ? effectiveExpiration
      : now;
    const defaultDate = new Date(baseDate.getTime() + PO_EXPIRATION_WINDOW_MS);

    setExpirationExtensionPO(po);
    setExtensionDate(toDateInputValue(defaultDate));
    setExtensionReason('');
  };

  const closeExpirationExtension = () => {
    if (extendingExpiration) return;
    setExpirationExtensionPO(null);
    setExtensionDate('');
    setExtensionReason('');
  };

  const handleExpirationExtension = async (event) => {
    event.preventDefault();
    if (!expirationExtensionPO?._id || extendingExpiration) return;

    const selectedDate = extensionDate
      ? new Date(`${extensionDate}T23:59:59.999`)
      : null;
    if (!selectedDate || !Number.isFinite(selectedDate.getTime()) || selectedDate.getTime() <= Date.now()) {
      alert('Please select a valid future expiration date.');
      return;
    }

    const poId = expirationExtensionPO._id;
    try {
      setExtendingExpiration(true);
      const response = await apiService.extendPOExpiration(poId, {
        newExpirationDate: selectedDate.toISOString(),
        reason: extensionReason.trim(),
      });

      if (!response?.success) {
        alert(response?.message || 'Failed to extend purchase order expiration.');
        return;
      }

      alert(response.message || 'Purchase order expiration extended successfully.');
      setExpirationExtensionPO(null);
      setExtensionDate('');
      setExtensionReason('');
      setExpirationClock(Date.now());

      await fetchPurchaseOrders(pagination.currentPage, pagination.limit);
      if (viewingPO?._id === poId) {
        const latestResponse = await apiService.getPurchaseOrder(poId);
        if (latestResponse?.success && latestResponse.data) {
          setViewingPO(latestResponse.data);
        }
      }
    } catch (error) {
      console.error('Error extending purchase order expiration:', error);
      alert(error?.response?.data?.message || error?.message || 'Failed to extend purchase order expiration.');
    } finally {
      setExtendingExpiration(false);
    }
  };

  // Re-render at the next visible Approved deadline so the GRN-conversion
  // countdown changes exactly when a PO expires while this screen is open.
  useEffect(() => {
    const now = Date.now();
    const nextExpiration = [...purchaseOrders, viewingPO]
      .filter(Boolean)
      .filter(po => String(po.status || '').toLowerCase() === 'approved')
      .map(po => getEffectivePurchaseOrderExpiration(po)?.getTime())
      .filter(time => Number.isFinite(time) && time > now)
      .reduce((soonest, time) => Math.min(soonest, time), Number.POSITIVE_INFINITY);

    if (!Number.isFinite(nextExpiration)) return undefined;

    const delay = Math.min(Math.max(nextExpiration - now + 25, 25), 2147483647);
    const timeoutId = setTimeout(() => setExpirationClock(Date.now()), delay);
    return () => clearTimeout(timeoutId);
  }, [purchaseOrders, viewingPO, expirationClock]);

  const handleEditPurchaseOrder = async (po, event) => {
    event?.stopPropagation();
    if (!po?._id) return;

    if (!canEditPurchaseOrder(po)) {
      alert(isPurchaseOrderExpired(po)
        ? `Purchase order ${po.poNumber || ''} has expired and cannot be edited.`
        : 'Only active Draft purchase orders can be edited.');
      return;
    }

    try {
      // Re-read before opening the form so a stale list cannot bypass an expiration/status change.
      const response = await apiService.getPurchaseOrder(po._id);
      const currentPO = response?.data;
      if (!response?.success || !currentPO) {
        alert(response?.message || 'Unable to load the latest purchase order details.');
        return;
      }

      if (!canEditPurchaseOrder(currentPO)) {
        alert(isPurchaseOrderExpired(currentPO)
          ? `Purchase order ${currentPO.poNumber || po.poNumber || ''} has expired and cannot be edited.`
          : 'This purchase order is no longer an active Draft and cannot be edited.');
        setViewingPO(currentPO);
        await fetchPurchaseOrders(pagination.currentPage, pagination.limit);
        return;
      }

      setEditingPO(currentPO);
      setViewingPO(null);
      setShowCreateForm(true);
    } catch (error) {
      console.error('Error checking purchase order before edit:', error);
      alert(error.message || 'Unable to verify whether this purchase order can be edited.');
    }
  };

  // All filtering is now handled server-side in fetchPurchaseOrders
  // Just set the filtered POs to match the purchase orders from the server
  useEffect(() => {
    setFilteredPOs(purchaseOrders);
  }, [purchaseOrders]);

  // Update data when filters change
  useEffect(() => {
    fetchPurchaseOrders(1, pagination.limit);
  }, [debouncedSearchTerm, statusFilter, dateFilter]);

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Check if user is typing in input/textarea/select
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(
        document.activeElement.tagName
      );
      
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const modKey = isMac ? e.metaKey : e.ctrlKey;
      
      // Alt + N - Add New PO (avoiding Ctrl+N browser conflict)
      if (e.altKey && e.key === 'n' && !isTyping) {
        e.preventDefault();
        setShowCreateForm(true);
        setActiveTab('create');
        return;
      }
      
      // Ctrl/Cmd + R - Refresh
      if (modKey && e.key === 'r') {
        e.preventDefault();
        fetchPurchaseOrders(pagination.currentPage, pagination.limit);
        return;
      }
      
      // Ctrl/Cmd + S - Save PO (when create form is open)
      if (modKey && e.key === 's' && showCreateForm) {
        e.preventDefault();
        // Trigger the submit button click
        const submitBtn = document.querySelector('button[data-po-submit]');
        if (submitBtn && !submitBtn.disabled) {
          submitBtn.click();
        }
        return;
      }

      // Alt + A - Open Product Selection Modal (Tally-style: Add items)
      if (e.altKey && e.key === 'a' && showCreateForm && !isTyping) {
        e.preventDefault();
        if (formShortcutRef.current?.openProductSelection) {
          formShortcutRef.current.openProductSelection();
        }
        return;
      }

      // Alt + C - Quick Add Product (Tally-style: Create new master)
      if (e.altKey && e.key === 'c' && showCreateForm && !isTyping) {
        e.preventDefault();
        if (formShortcutRef.current?.openQuickAdd) {
          formShortcutRef.current.openQuickAdd();
        }
        return;
      }

      // Alt + D - Delete last product line
      if (e.altKey && e.key === 'd' && showCreateForm && !isTyping) {
        e.preventDefault();
        if (formShortcutRef.current?.deleteLastLine) {
          formShortcutRef.current.deleteLastLine();
        }
        return;
      }
      
      // Ctrl/Cmd + F - Focus Search
      if (modKey && e.key === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      
      // Escape - Close Modal/Form
      if (e.key === 'Escape') {
        if (showCreateForm) {
          setShowCreateForm(false);
          setEditingPO(null);
        } else if (viewingPO) {
          setViewingPO(null);
        } else if (showShortcutsHelp) {
          setShowShortcutsHelp(false);
        } else if (emailModalOpen) {
          setEmailModalOpen(false);
        }
        return;
      }
      
      // ? - Show Shortcuts Help
      if (e.key === '?' && !isTyping) {
        e.preventDefault();
        setShowShortcutsHelp(true);
        return;
      }
      
      // Alt + Number - Quick Filter
      if (e.altKey && !isTyping) {
        const num = parseInt(e.key);
        if (num >= 1 && num <= 6) {
          e.preventDefault();
          const filters = ['all', 'Draft', 'Submitted', 'Approved', 'Rejected', 'Completed', 'Expired'];
          const filterName = filters[num - 1];
          if (filterName) {
            setStatusFilter(filterName);
          }
          return;
        }
      }
      
      // Arrow Keys - Navigate POs (only when not typing and on dashboard)
      if (!isTyping && activeTab === 'dashboard' && !showCreateForm && !viewingPO) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedPOIndex(prev => 
            prev < filteredPOs.length - 1 ? prev + 1 : prev
          );
          return;
        }
        
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedPOIndex(prev => prev > 0 ? prev - 1 : 0);
          return;
        }
        
        // Enter - View Selected PO
        if (e.key === 'Enter' && selectedPOIndex >= 0) {
          e.preventDefault();
          // Get the PO from filteredPOs directly
          const po = filteredPOs[selectedPOIndex];
          if (po) {
            setViewingPO(po);
          }
          return;
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreateForm, viewingPO, showShortcutsHelp, emailModalOpen, selectedPOIndex, filteredPOs, activeTab, pagination, fetchPurchaseOrders]);

  // Auto-scroll to selected PO
  useEffect(() => {
    if (selectedPOIndex >= 0) {
      const element = document.getElementById(`po-row-${selectedPOIndex}`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedPOIndex]);

  // Restore focus to search input after re-renders
  useEffect(() => {
    if (searchInputRef.current && searchTerm && document.activeElement !== searchInputRef.current) {
      // Small delay to ensure the component has finished re-rendering
      const timeoutId = setTimeout(() => {
        if (searchInputRef.current && searchTerm) {
          searchInputRef.current.focus();
          // Set cursor position to end of text
          const length = searchInputRef.current.value.length;
          searchInputRef.current.setSelectionRange(length, length);
        }
      }, 50);
      
      return () => clearTimeout(timeoutId);
    }
  }, [purchaseOrders, searchTerm]);

  const sortedPOs = useMemo(() => {
    const sorted = [...filteredPOs];

    switch (sortBy) {
      case "dateDesc":
        return sorted.sort(
          (a, b) => new Date(b.orderDate) - new Date(a.orderDate)
        );
      case "dateAsc":
        return sorted.sort(
          (a, b) => new Date(a.orderDate) - new Date(b.orderDate)
        );
      case "amountDesc":
        return sorted.sort((a, b) => b.total - a.total);
      case "amountAsc":
        return sorted.sort((a, b) => a.total - b.total);
      default:
        return sorted;
    }
  }, [filteredPOs, sortBy]);

  const getStatusColor = (status) => {
    const colors = {
      Draft: "bg-gray-100 text-gray-800",
      Submitted: "bg-yellow-100 text-yellow-800",
      Approved: "bg-blue-100 text-blue-800",
      Rejected: "bg-red-100 text-red-800",
      Completed: "bg-green-100 text-green-800",
      Expired: "bg-red-50 text-red-600 border border-red-200",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getStatusIcon = (status) => {
    const icons = {
      Draft: <Edit className="w-4 h-4" />,
      Submitted: <Clock className="w-4 h-4" />,
      Approved: <CheckCircle2 className="w-4 h-4" />,
      Rejected: <XCircle className="w-4 h-4" />,
      Completed: <Check className="w-4 h-4" />,
    };
    return icons[status] || <Clock className="w-4 h-4" />;
  };

  // Pagination handlers
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= pagination.totalPages) {
      fetchPurchaseOrders(newPage, pagination.limit);
    }
  };

  const handleLimitChange = (newLimit) => {
    fetchPurchaseOrders(1, newLimit);
  };

  // Handle approve/reject actions
  const handleStatusUpdate = async (poId, newStatus) => {
    try {
      // Convert to proper case for backend (capitalize first letter)
      const statusForBackend = newStatus.charAt(0).toUpperCase() + newStatus.slice(1).toLowerCase();
      
      const response = await apiService.updatePurchaseOrderStatus(poId, statusForBackend);
      if (response.success) {
        // Update the purchase order in the local state
        setPurchaseOrders(prev => 
          prev.map(po => 
            po._id === poId 
              ? { ...po, status: statusForBackend }
              : po
          )
        );
        alert(`Purchase Order ${newStatus.toLowerCase()} successfully!`);
        fetchPurchaseOrders(pagination.currentPage, pagination.limit);
      } else {
        alert(`Failed to ${newStatus.toLowerCase()} purchase order: ${response.message}`);
      }
    } catch (error) {
      console.error(`Error ${newStatus.toLowerCase()}ing purchase order:`, error);
      alert(error.message || `Error ${newStatus.toLowerCase()}ing purchase order. Please try again.`);
      if (error.status === 409) {
        await fetchPurchaseOrders(pagination.currentPage, pagination.limit);
      }
    }
  };

  // Pagination Component
  const PaginationComponent = () => (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 p-4 bg-white rounded-lg border">
      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-700">
          Showing {((pagination.currentPage - 1) * pagination.limit) + 1} to {Math.min(pagination.currentPage * pagination.limit, pagination.totalRecords)} of {pagination.totalRecords} entries
        </span>
        
        {/* Items per page selector */}
        <select
          value={pagination.limit}
          onChange={(e) => handleLimitChange(Number(e.target.value))}
          className="border rounded px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="5">5 per page</option>
          <option value="10">10 per page</option>
          <option value="20">20 per page</option>
          <option value="50">50 per page</option>
        </select>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => handlePageChange(1)}
          disabled={!pagination.hasPrevPage}
          className="p-2 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          title="First Page"
        >
          <ChevronsLeft className="w-4 h-4" />
        </button>
        
        <button
          onClick={() => handlePageChange(pagination.currentPage - 1)}
          disabled={!pagination.hasPrevPage}
          className="p-2 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          title="Previous Page"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1">
          {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
            let pageNum;
            if (pagination.totalPages <= 5) {
              pageNum = i + 1;
            } else if (pagination.currentPage <= 3) {
              pageNum = i + 1;
            } else if (pagination.currentPage >= pagination.totalPages - 2) {
              pageNum = pagination.totalPages - 4 + i;
            } else {
              pageNum = pagination.currentPage - 2 + i;
            }

            return (
              <button
                key={pageNum}
                onClick={() => handlePageChange(pageNum)}
                className={`px-3 py-1 border rounded text-sm ${
                  pagination.currentPage === pageNum
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'hover:bg-gray-50'
                }`}
              >
                {pageNum}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => handlePageChange(pagination.currentPage + 1)}
          disabled={!pagination.hasNextPage}
          className="p-2 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          title="Next Page"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        
        <button
          onClick={() => handlePageChange(pagination.totalPages)}
          disabled={!pagination.hasNextPage}
          className="p-2 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          title="Last Page"
        >
          <ChevronsRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  // Component: Create/Edit PO Form
  const CreatePOForm = React.memo(({ onClose, editData = null, shortcutRef = null }) => {
    
    // Floating discount state managed within the form component
    const [floatingDiscounts, setFloatingDiscounts] = useState({});
    
    // Add error boundary to catch any errors
    useEffect(() => {
      const handleError = (error) => {
        console.error('âŒ Error in CreatePOForm:', error);
      };
      
      window.addEventListener('error', handleError);
      return () => window.removeEventListener('error', handleError);
    }, []);
    
    // Initialize form data with pre-selected products if available
    const getInitialLines = () => {
      // If editing existing PO, use its lines
      if (editData?.lines) {
        return editData.lines.map((line, index) => {
          // Backend returns lines.productId as a populated object (has itemName, productCode etc.).
          // Stash it in productData so the row renders correctly even when the product falls
          // outside the 1,000-item products[] snapshot loaded for the picker.
          const populatedProduct = line.productId && typeof line.productId === 'object' && line.productId.itemName
            ? line.productId
            : null;
          return {
            ...line,
            // Normalize productId to a plain string for form state comparisons.
            productId: line.productId?._id?.toString() || line.productId?.toString() || line.productId,
            // Preserve the full populated object so the row name/code display never goes blank.
            productData: line.productData || populatedProduct || null,
            id: line.id || `line_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`
          };
        });
      }
      
      // If pre-selected products from Stock page AND they haven't been used yet, create lines for them
      if (preSelectedProducts && preSelectedProducts.length > 0 && !preSelectedProductsUsedRef.current) {
        return preSelectedProducts.map((product, index) => ({
          id: `line_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
          productId: product.productId,
          quantity: "", // Blank so the user must enter quantity explicitly
          price: parseFloat((product.mrp || product.totalAmount || product.basePrice || 0).toFixed(2)),
          gst: product.gst || 0,
          lastPrice: 0,
          currentPrice: parseFloat((product.mrp || product.totalAmount || product.basePrice || 0).toFixed(2)),
          last30DayPurchaseQuantity: 0,
        }));
      }
      
      // Default: single empty line (quantity blank so the user must enter it explicitly)
      return [{
        id: `line_${Date.now()}_0_${Math.random().toString(36).substr(2, 9)}`,
        productId: "",
        quantity: "",
        price: 0,
        gst: 0,
        lastPrice: 0,
        currentPrice: 0,
        last30DayPurchaseQuantity: 0,
      }];
    };
    
    const [formData, setFormData] = useState({
      // Backend populates supplierId and warehouseId as full objects — extract the plain _id string
      supplierId: editData?.supplierId?._id?.toString() || editData?.supplierId?.toString() || editData?.supplierId || "",
      warehouseId: editData?.warehouseId?._id?.toString() || editData?.warehouseId?.toString() || (preSelectedProducts && preSelectedProducts.length > 0 && !preSelectedProductsUsedRef.current ? preSelectedProducts[0].warehouseId : "") || "",
      status: editData?.status || "Draft",
      expectedDate: editData?.expectedDate
        ? new Date(editData.expectedDate).toISOString().split("T")[0]
        : "",
      paymentTermsDays: editData?.paymentTermsDays || 30,
      billingAddress: editData?.billingAddress || "",
      shippingAddress: editData?.shippingAddress || "",
      notes: editData?.notes || "",
      lines: getInitialLines(),
      // Wishlist tracking for auto-removal
      loadedWishlistId: null,
      loadedWishlistName: null,
    });

    // Map of line-id -> quantity <input> element, plus the id of a line whose
    // quantity field should receive focus after the next render (e.g. right
    // after a product is picked from the selection modal).
    const quantityInputRefs = useRef(new Map());
    const pendingQuantityFocusIdRef = useRef(null);

    useEffect(() => {
      const targetId = pendingQuantityFocusIdRef.current;
      if (!targetId) return;
      const input = quantityInputRefs.current.get(targetId);
      if (input) {
        input.focus();
        input.select();
      }
      pendingQuantityFocusIdRef.current = null;
    }, [formData.lines]);
    
    const [productSelectionModal, setProductSelectionModal] = useState({
      open: false,
      lineIndex: null,
    });
    // Keep a picker draft above the remountable ProductSelectionModal. A ref
    // preserves large selections without forcing CreatePOForm to rerender on
    // every product toggle (which would itself remount this nested component).
    const pendingProductSelectionsRef = useRef([]);
    const quickAddedProductsRef = useRef(new Map());
    const [productSearchTerm, setProductSearchTerm] = useState("");

    const getFormProductById = useCallback((id) => {
      const actualId = typeof id === 'object' ? id?._id || id?.id : id;
      const normalizedId = actualId?.toString?.() || String(actualId || '');
      if (!normalizedId) return null;
      return quickAddedProductsRef.current.get(normalizedId) || getProductById(normalizedId);
    }, [getProductById]);

    const openProductSelectionModal = useCallback((lineIndex) => {
      pendingProductSelectionsRef.current = [];
      setProductSelectionModal({ open: true, lineIndex });
    }, []);

    const closeProductSelectionModal = useCallback(() => {
      setProductSelectionModal({ open: false, lineIndex: null });
      pendingProductSelectionsRef.current = [];
    }, []);

    // Auto-select warehouse if only one exists
    useEffect(() => {
      if (warehouses.length === 1 && !formData.warehouseId) {
        setFormData(prev => ({ ...prev, warehouseId: warehouses[0]._id }));
      }
    }, [warehouses]);

    // Register shortcut handlers with parent so keyboard shortcuts work
    useEffect(() => {
      if (!shortcutRef) return;
      shortcutRef.current = {
        openProductSelection: () => {
          openProductSelectionModal(formData.lines.length - 1);
        },
        openQuickAdd: () => {
          // Open product selection which has the Quick Add button inside
          openProductSelectionModal(formData.lines.length - 1);
        },
        deleteLastLine: () => {
          setFormData(prev => {
            if (prev.lines.length > 1) {
              return { ...prev, lines: prev.lines.slice(0, -1) };
            }
            return prev;
          });
        },
      };
      return () => { if (shortcutRef) shortcutRef.current = null; };
    }, [shortcutRef, formData.lines.length, openProductSelectionModal]);
    
    // Wishlist integration states
    const [wishlistModal, setWishlistModal] = useState({
      open: false,
    });
    const [availableWishlists, setAvailableWishlists] = useState([]);
    const [loadingWishlists, setLoadingWishlists] = useState(false);

    // Handle floating discount change within the form component
    const handleFloatingDiscountChange = useCallback((lineIndex, value) => {
      
      const numValue = Number(value) || 0;
      
      setFloatingDiscounts(prev => {
        const updated = {
          ...prev,
          [lineIndex]: numValue
        };
        return updated;
      });
    }, []);

    // Get floating discount for a line
    const getFloatingDiscount = useCallback((lineIndex) => {
      return floatingDiscounts[lineIndex] || 0;
    }, [floatingDiscounts]);

    // When editing: recalculate purchaseDiscountInfo for all existing lines
    // (editData lines don't have purchaseDiscountInfo populated â€” recalc once products+discounts are ready)
    useEffect(() => {
      if (!editData?.lines || !purchaseDiscounts.length || !products.length) return;

      setFormData(prev => ({
        ...prev,
        lines: prev.lines.map(line => {
          if (!line.productId) return line;
          const discountInfo = calculatePurchaseDiscount(line.productId, line.price || 0);
          return { ...line, purchaseDiscountInfo: discountInfo };
        })
      }));

      // Also restore saved floating discounts from each line's purchaseDiscount data
      const savedFloating = {};
      editData.lines.forEach((line, idx) => {
        const ref = line.purchaseDiscount?.referenceFloatingDiscount;
        if (ref && Number(ref) > 0) {
          savedFloating[idx] = Number(ref);
        }
      });
      if (Object.keys(savedFloating).length > 0) {
        setFloatingDiscounts(savedFloating);
      }

      // Fetch 6-month sales qty for all existing lines on edit
      editData.lines.forEach((line, idx) => {
        const pid = line.productId?._id?.toString() || line.productId?.toString();
        if (!pid) return;
        apiService.get6MonthSalesQty(pid).then(res => {
          setFormData(prev => {
            const updatedLines = [...prev.lines];
            if (updatedLines[idx]) {
              updatedLines[idx].sales6MonthQty = res?.data?.totalQuantity ?? 0;
            }
            return { ...prev, lines: updatedLines };
          });
        }).catch(() => {});
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editData, purchaseDiscounts.length, products.length]);

    // Load available wishlists
    const loadWishlists = useCallback(async () => {
      try {
        setLoadingWishlists(true);
        const response = await apiService.getPurchaseWishlists();
        if (response.success) {
          setAvailableWishlists(response.data);
        } else {
          console.error('Failed to load wishlists:', response.message);
        }
      } catch (error) {
        console.error('Error loading wishlists:', error);
      } finally {
        setLoadingWishlists(false);
      }
    }, []);

    // Load wishlist items into form
    const loadFromWishlist = useCallback(async (wishlist) => {
      
      const wishlistLines = await Promise.all(wishlist.items.map(async (item, index) => {
        const product = item.product || item.productId;
        const currentPrice = parseFloat((product.mrp || product.totalAmount || product.rateSlabs?.[0]?.rate || product.basePrice || product.currentPrice || 0).toFixed(2));
        
        // Calculate purchase discount information for each wishlist item
        const discountInfo = calculatePurchaseDiscount(product._id || product, currentPrice);
        
        // Create the base line item
        const lineItem = {
          id: `wishlist_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`,
          productId: product._id || product,
          quantity: item.requestedQuantity || 1,
          price: currentPrice,
          gst: product.gst || 0,
          lastPrice: 0,
          currentPrice: currentPrice,
          last30DayPurchaseQuantity: 0,
          purchaseDiscountInfo: discountInfo, // Add discount information
        };

        // Fetch last purchase price for this product (same as normal selection)
        try {
          const lastPriceResponse = await apiService.getLastPurchasePrice(product._id, formData.supplierId);
          
          if (lastPriceResponse.success && lastPriceResponse.data) {
            const lastPriceData = lastPriceResponse.data;
            
            // Update the line with last purchase information
            lineItem.lastPrice = lastPriceData.lastPrice || 0;
            lineItem.last30DayPurchaseQuantity = lastPriceData.last30DayQuantity || 0;
            
            if (lastPriceData.lastPrice > 0) {
            }
          }
        } catch (error) {
          console.error('âŒ Error fetching last purchase price for wishlist item:', error);
          // Continue with default values
        }

        return lineItem;
      }));

      // Replace existing lines with wishlist items and track the loaded wishlist
      setFormData(prev => ({
        ...prev,
        lines: wishlistLines.length > 0 ? wishlistLines : [{
          id: `line_${Date.now()}_0_${Math.random().toString(36).substr(2, 9)}`,
          productId: "",
          quantity: 1,
          price: 0,
          gst: 0,
          lastPrice: 0,
          currentPrice: 0,
          last30DayPurchaseQuantity: 0,
        }],
        // Track the loaded wishlist for auto-removal after successful PO creation
        loadedWishlistId: wishlist._id,
        loadedWishlistName: wishlist.name
      }));

      // Close wishlist modal
      setWishlistModal({ open: false });
      
    }, [calculatePurchaseDiscount, formData.supplierId]);

    // Open wishlist modal and load wishlists
    const handleLoadFromWishlist = useCallback(() => {
      setWishlistModal({ open: true });
      loadWishlists();
    }, [loadWishlists]);

    const selectedSupplier = getSupplierById(formData.supplierId);

    // Total uses MRP (GST inclusive) â€” no need to add GST separately
    const total = formData.lines.reduce((sum, line) => {
      const subTotal = line.quantity * line.price;
      return sum + subTotal;
    }, 0);

    // Filter products based on search term
    const filteredProducts = useMemo(() => {
      if (!productSearchTerm) return products;
      return products.filter((product) =>
        matchesProductSearch(product, productSearchTerm)
      );
    }, [productSearchTerm]);

    // Component: Product Selection Modal (Multi-Select with Pagination)
    const ProductSelectionModal = ({ open, onClose, onSelect }) => {
      const [selectedProducts, setSelectedProductsState] = useState(
        () => pendingProductSelectionsRef.current
      );
      const setSelectedProducts = useCallback((updater) => {
        setSelectedProductsState(previous => {
          const next = typeof updater === 'function' ? updater(previous) : updater;
          pendingProductSelectionsRef.current = next;
          return next;
        });
      }, []);
      const [quickAddProductOpen, setQuickAddProductOpen] = useState(false);
      
      // Pagination states
      const [modalPage, setModalPage] = useState(1);
      const [modalLimit] = useState(20); // 20 products per page
      const [modalTotalPages, setModalTotalPages] = useState(1);
      const [modalTotalItems, setModalTotalItems] = useState(0);
      const [modalProducts, setModalProducts] = useState([]);
      const [modalLoading, setModalLoading] = useState(false);
      const modalFetchRequestRef = useRef(0);
      
      // Filter states
      const [productModalSearchTerm, setProductModalSearchTerm] = useState("");
      const [selectedModalBrand, setSelectedModalBrand] = useState("");
      const [selectedModalCategory, setSelectedModalCategory] = useState("");
      const [selectedModalSubcategory, setSelectedModalSubcategory] = useState("");
      
      // Debounced search term
      const [debouncedModalSearch] = useDebounce(productModalSearchTerm, 500);
      
      // Filter data states
      const [modalBrands, setModalBrands] = useState([]);
      const [modalCategories, setModalCategories] = useState([]);
      const [modalSubcategories, setModalSubcategories] = useState([]);
      
      // Get already selected product IDs from form lines
      const alreadySelectedProductIds = useMemo(() => {
        return formData.lines
          .filter(line => line.productId)
          .map(line => {
            // productId may be a plain string, an ObjectId string, or a populated object
            const id = line.productId?._id || line.productId;
            return id?.toString() || '';
          })
          .filter(Boolean);
      }, [formData.lines]);
      
      // Load filter data when modal opens. The selection draft is owned by
      // CreatePOForm and is reset only by an intentional picker open/close.
      useEffect(() => {
        if (open) {
          setModalPage(1); // Reset to first page
          loadModalFilterData();
        }
      }, [open]);
      
      // Fetch products when filters or page changes
      useEffect(() => {
        if (open) {
          fetchModalProducts();
        }
      }, [open, modalPage, debouncedModalSearch, selectedModalBrand, selectedModalCategory, selectedModalSubcategory]);
      
      const loadModalFilterData = async () => {
        try {
          // Load brands with active status
          const brandsResponse = await apiService.getBrands({ status: 'active', limit: 10000 });
          if (brandsResponse.success) {
            setModalBrands(brandsResponse.data || brandsResponse.brands || []);
          }
          
          // Load categories with active status (include brand field)
          const categoriesResponse = await apiService.getCategories({ status: 'active', limit: 10000 });
          if (categoriesResponse.success) {
            setModalCategories(categoriesResponse.data || categoriesResponse.categories || []);
          }
          
          // Load subcategories with active status (include category field)
          const subcategoriesResponse = await apiService.getSubcategories({ status: 'active', limit: 10000 });
          if (subcategoriesResponse.success) {
            setModalSubcategories(subcategoriesResponse.data || subcategoriesResponse.subcategories || []);
          }
        } catch (error) {
          console.error('âŒ Error loading filter data:', error);
        }
      };
      
      const fetchModalProducts = async () => {
        const requestId = ++modalFetchRequestRef.current;
        try {
          setModalLoading(true);
          
          const params = {
            page: modalPage,
            limit: modalLimit,
            status: 'active',
            ...(debouncedModalSearch && { search: debouncedModalSearch }),
            ...(selectedModalBrand && { brand: selectedModalBrand }),
            ...(selectedModalCategory && { category: selectedModalCategory }),
            ...(selectedModalSubcategory && { subcategory: selectedModalSubcategory }),
          };
          
          
          const response = await apiService.getProducts(params);

          // Search/filter/page changes can overlap; only the newest request may update the picker.
          if (requestId !== modalFetchRequestRef.current) return;

          if (response.success) {
            // Filter out already selected products
            const availableProducts = response.products.filter(
              product => String(product.status || 'active').toLowerCase() === 'active'
                && !alreadySelectedProductIds.includes(product._id.toString())
            );
            
            setModalProducts(availableProducts);
            setModalTotalPages(response.pagination?.totalPages || 1);
            setModalTotalItems(response.pagination?.totalItems || 0);
            
          }
        } catch (error) {
          console.error('âŒ Error fetching modal products:', error);
        } finally {
          if (requestId === modalFetchRequestRef.current) setModalLoading(false);
        }
      };
      
      // Toggle product selection
      const toggleProductSelection = (product) => {
        const selectedId = productIdentity(product);
        setSelectedProducts(prev => {
          const isSelected = prev.some(item => productIdentity(item) === selectedId);
          if (isSelected) {
            return prev.filter(item => productIdentity(item) !== selectedId);
          }
          return [...prev, product];
        });
      };
      
      // Select all filtered products on current page
      const selectAllFiltered = () => {
        setSelectedProducts(prev => {
          const selectedIds = new Set(prev.map(productIdentity));
          const newSelections = modalProducts.filter(
            product => !selectedIds.has(productIdentity(product))
          );
          return [...prev, ...newSelections];
        });
      };
      
      // Clear all selections
      const clearAllSelections = () => {
        setSelectedProducts([]);
      };
      
      // Handle page change
      const handleModalPageChange = (newPage) => {
        if (newPage >= 1 && newPage <= modalTotalPages) {
          setModalPage(newPage);
        }
      };
      
      // Clear filters
      const clearFilters = () => {
        setProductModalSearchTerm("");
        setSelectedModalBrand("");
        setSelectedModalCategory("");
        setSelectedModalSubcategory("");
        setModalPage(1);
      };
      
      // Get stock badge color
      const getStockBadgeColor = (stockInfo) => {
        if (!stockInfo) return 'bg-gray-100 text-gray-800';
        if (stockInfo.availableStock <= 0) return 'bg-red-100 text-red-800';
        if (stockInfo.isLowStock) return 'bg-yellow-100 text-yellow-800';
        return 'bg-green-100 text-green-800';
      };

      if (!open) return null;

      return (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
        >
          <div 
            className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex justify-between items-start p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-2xl">
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <div className="bg-blue-600 p-2 rounded-lg">
                    <Search className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-800">Select Products</h3>
                    <p className="text-sm text-gray-600 mt-0.5">
                      {selectedProducts.length > 0 
                        ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-blue-100 text-blue-700 rounded-full font-medium">
                            <Check className="w-3.5 h-3.5" />
                            {selectedProducts.length} selected
                          </span>
                        )
                        : 'Click on products to select multiple items'}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {canQuickAddProduct && (
                  <button
                    onClick={() => setQuickAddProductOpen(true)}
                    className="flex items-center gap-2 px-3 py-2 bg-green-100 text-green-700 hover:bg-green-200 rounded-lg transition-colors text-sm font-medium"
                    title="Quick Add Product"
                  >
                    <Plus className="w-4 h-4" />
                    Quick Add
                  </button>
                )}
                <button
                  onClick={async (e) => {
                    e.stopPropagation(); // Prevent event bubbling
                    try {
                      setModalLoading(true);
                      // Only refresh modal products, not the main products list
                      // This prevents the parent component from re-rendering and closing the modal
                      await fetchModalProducts();
                    } catch (error) {
                      console.error('Error refreshing products:', error);
                      console.error('âŒ Failed to refresh products');
                    } finally {
                      setModalLoading(false);
                    }
                  }}
                  className="flex items-center gap-2 px-3 py-2 bg-blue-100 text-blue-700 hover:bg-blue-200 rounded-lg transition-colors text-sm font-medium"
                  title="Refresh product list"
                >
                  <RefreshCw className={`w-4 h-4 ${modalLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
                <button
                  onClick={onClose}
                  className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-2 rounded-lg transition-colors"
                  title="Close"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            {/* Search and Filters */}
            <div className="p-4 space-y-3 border-b border-gray-200 bg-gray-50">
              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search products by name, code, or HSN..."
                  value={productModalSearchTerm}
                  onChange={(e) => setProductModalSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                />
              </div>
              
              {/* Filter Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* Brand Filter */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Brand</label>
                  <select
                    value={selectedModalBrand}
                    onChange={(e) => setSelectedModalBrand(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition-all"
                  >
                    <option value="">All Brands</option>
                    {modalBrands.map((brand) => (
                      <option key={brand._id} value={brand._id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                {/* Category Filter */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Category</label>
                  <select
                    value={selectedModalCategory}
                    onChange={(e) => { setSelectedModalCategory(e.target.value); setSelectedModalSubcategory(''); }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition-all"
                  >
                    <option value="">All Categories</option>
                    {modalCategories
                      .filter((category) => {
                        if (!selectedModalBrand) return true;
                        const catBrand = category.brand?._id || category.brand;
                        return catBrand && catBrand.toString() === selectedModalBrand.toString();
                      })
                      .map((category) => (
                      <option key={category._id} value={category._id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
                
                {/* Subcategory Filter */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5 uppercase tracking-wide">Subcategory</label>
                  <select
                    value={selectedModalSubcategory}
                    onChange={(e) => setSelectedModalSubcategory(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white transition-all"
                  >
                    <option value="">All Subcategories</option>
                    {modalSubcategories
                      .filter((sub) => {
                        if (!selectedModalCategory) return true;
                        const subCat = sub.category?._id || sub.category;
                        return subCat && subCat.toString() === selectedModalCategory.toString();
                      })
                      .map((subcategory) => (
                      <option key={subcategory._id} value={subcategory._id}>
                        {subcategory.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              {/* Results Count and Action Buttons */}
              <div className="flex flex-wrap justify-between items-center gap-2 pt-1">
                <div className="text-sm text-gray-600 font-medium">
                  {modalLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-blue-600 border-t-transparent"></div>
                      Loading...
                    </span>
                  ) : (
                    <span>
                      <span className="font-bold text-gray-800">{modalProducts.length}</span> products 
                      {/* <span className="text-gray-400 mx-1"></span> */}
                      Page <span className="font-bold text-gray-800">{modalPage}/{modalTotalPages}</span>
                      {alreadySelectedProductIds.length > 0 && (
                        <>
                          {/* <span className="text-gray-400 mx-1">â€¢</span> */}
                          <span className="text-blue-600 font-semibold">{alreadySelectedProductIds.length} in PO</span>
                        </>
                      )}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {selectedProducts.length > 0 && (
                    <button
                      onClick={clearAllSelections}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Clear ({selectedProducts.length})
                    </button>
                  )}
                  {modalProducts.length > 0 && (
                    <button
                      onClick={selectAllFiltered}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-green-600 hover:text-green-700 hover:bg-green-50 rounded-lg transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Select all ({modalProducts.length})
                    </button>
                  )}
                  {(selectedModalBrand || selectedModalCategory || selectedModalSubcategory || productModalSearchTerm) && (
                    <button
                      onClick={clearFilters}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      Clear filters
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Products Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {modalLoading ? (
                  <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-500">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mb-4"></div>
                    <div className="text-lg font-medium">Loading products...</div>
                  </div>
                ) : modalProducts.length === 0 ? (
                  <div className="col-span-full flex flex-col items-center justify-center py-16 text-gray-500">
                    <div className="bg-gray-100 p-4 rounded-full mb-4">
                      <Search className="w-12 h-12 text-gray-400" />
                    </div>
                    <div className="text-lg font-medium mb-2">No products found</div>
                    <div className="text-sm text-center max-w-md mb-4">
                      {alreadySelectedProductIds.length > 0 
                        ? 'All products on this page are already in your PO. Try another page or adjust filters.'
                        : 'Try adjusting your search or filters to find products'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuickAddProductOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#EF7F1B] text-white rounded-lg font-semibold hover:bg-orange-600 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Create New Product
                    </button>
                  </div>
                ) : (
                  modalProducts.map((product) => {
                    const isSelected = selectedProducts.some(
                      item => productIdentity(item) === productIdentity(product)
                    );
                    const stockInfo = product.stockInfo;
                    
                    return (
                      <div
                        key={product._id}
                        className={`group relative border-2 rounded-lg p-3 cursor-pointer transition-all duration-200 ${
                          isSelected
                            ? "border-blue-500 bg-gradient-to-br from-blue-50 to-indigo-50 shadow-md"
                            : "border-gray-200 hover:border-blue-300 hover:shadow-md bg-white"
                        }`}
                        onClick={() => toggleProductSelection(product)}
                      >
                        {/* Selection Indicator */}
                        {isSelected && (
                          <div className="absolute -top-2 -right-2 bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-full p-1 shadow-lg">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                        
                        {/* Product Content */}
                        <div className="space-y-2">
                          <h4 className="font-semibold text-sm text-gray-800 pr-6 line-clamp-2 group-hover:text-blue-600 transition-colors">
                            {product.itemName}
                          </h4>
                          
                          <div className="flex items-center gap-1.5 text-xs flex-wrap">
                            <span className="inline-flex items-center px-1.5 py-0.5 bg-gray-100 text-gray-700 rounded font-mono text-xs">
                              {product.productCode}
                            </span>
                            {product.HSNCode && (
                              <span className="inline-flex items-center px-1.5 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">
                                HSN: {product.HSNCode}
                              </span>
                            )}
                          </div>
                          
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-base font-bold text-gray-900">
                              {formatMoney(product.mrp || product.totalAmount || product.rateSlabs?.[0]?.rate || product.basePrice || 0)}
                            </span>
                            <span className="text-xs text-gray-500">
                              incl. {product.gst}% GST
                            </span>
                          </div>
                          
                          {/* Stock Information */}
                          {stockInfo && (
                            <div className="pt-2 border-t border-gray-200">
                              <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold ${getStockBadgeColor(stockInfo)}`}>
                                {stockInfo.availableStock > 0 ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Stock: {stockInfo.availableStock}</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3 h-3" />
                                    <span>Out of Stock</span>
                                  </>
                                )}
                              </div>
                              {stockInfo.isLowStock && stockInfo.availableStock > 0 && (
                                <p className="text-xs text-yellow-700 mt-1 flex items-center gap-0.5">
                                  <AlertCircle className="w-3 h-3" />
                                  Low Stock
                                </p>
                              )}
                            </div>
                          )}
                          
                          {/* Additional Info */}
                          {(product.brand?.name || product.category?.name) && (
                            <div className="pt-1.5 space-y-0.5 text-xs text-gray-600">
                              {product.brand?.name && (
                                <p className="truncate">
                                  <span className="font-medium">Brand:</span> {product.brand.name}
                                </p>
                              )}
                              {product.category?.name && (
                                <p className="truncate">
                                  <span className="font-medium">Category:</span> {product.category.name}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
            
            {/* Pagination Controls */}
            {!modalLoading && modalTotalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-t border-gray-200 bg-gray-50">
                <div className="text-sm text-gray-700 font-medium">
                  Page <span className="font-bold text-gray-900">{modalPage}</span> of <span className="font-bold text-gray-900">{modalTotalPages}</span>
                  <span className="mx-2 text-gray-400" aria-hidden="true">•</span>
                  <span className="font-bold text-gray-900">{modalTotalItems}</span> products total
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleModalPageChange(1)}
                    disabled={modalPage === 1}
                    className="p-2 border border-gray-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white hover:border-blue-400 hover:text-blue-600 transition-all"
                    title="First Page"
                  >
                    <ChevronsLeft className="w-4 h-4" />
                  </button>
                  
                  <button
                    onClick={() => handleModalPageChange(modalPage - 1)}
                    disabled={modalPage === 1}
                    className="p-2 border border-gray-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white hover:border-blue-400 hover:text-blue-600 transition-all"
                    title="Previous Page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, modalTotalPages) }, (_, i) => {
                      let pageNum;
                      if (modalTotalPages <= 5) {
                        pageNum = i + 1;
                      } else if (modalPage <= 3) {
                        pageNum = i + 1;
                      } else if (modalPage >= modalTotalPages - 2) {
                        pageNum = modalTotalPages - 4 + i;
                      } else {
                        pageNum = modalPage - 2 + i;
                      }

                      return (
                        <button
                          key={pageNum}
                          onClick={() => handleModalPageChange(pageNum)}
                          className={`min-w-[2.5rem] px-3 py-2 border rounded-lg text-sm font-medium transition-all ${
                            modalPage === pageNum
                              ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-blue-600 shadow-md'
                              : 'border-gray-300 hover:bg-white hover:border-blue-400 hover:text-blue-600'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => handleModalPageChange(modalPage + 1)}
                    disabled={modalPage === modalTotalPages}
                    className="p-2 border border-gray-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white hover:border-blue-400 hover:text-blue-600 transition-all"
                    title="Next Page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  
                  <button
                    onClick={() => handleModalPageChange(modalTotalPages)}
                    disabled={modalPage === modalTotalPages}
                    className="p-2 border rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                    title="Last Page"
                  >
                    <ChevronsRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-white rounded-b-2xl">
              <button
                onClick={onClose}
                className="px-6 py-2.5 text-gray-700 font-medium border-2 border-gray-300 rounded-lg hover:bg-gray-50 hover:border-gray-400 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (selectedProducts.length > 0) {
                    // Pass all selected products to the handler
                    onSelect(selectedProducts);
                    onClose();
                  }
                }}
                disabled={selectedProducts.length === 0}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed disabled:from-gray-400 disabled:to-gray-400 flex items-center gap-2 shadow-lg hover:shadow-xl transition-all"
              >
                <Plus className="w-5 h-5" />
                {selectedProducts.length > 0 
                  ? `Add ${selectedProducts.length} Product${selectedProducts.length > 1 ? 's' : ''} to PO`
                  : 'Add Products to PO'}
              </button>
            </div>
          </div>

          {/* Quick Add Product Modal */}
          {quickAddProductOpen && canQuickAddProduct && (
            <QuickAddProductModal
              open={quickAddProductOpen}
              onClose={() => setQuickAddProductOpen(false)}
              onProductCreated={async (newProduct) => {
                setQuickAddProductOpen(false);

                let productToSelect = newProduct;
                if (newProduct?._id) {
                  try {
                    const fullRes = await apiService.getProduct(newProduct._id);
                    productToSelect = fullRes.product || fullRes.data || newProduct;
                  } catch {
                    productToSelect = newProduct;
                  }
                }

                if (String(productToSelect?.status || 'active').toLowerCase() !== 'active') {
                  await fetchModalProducts();
                  alert('The product was created as inactive and cannot be added to this purchase order.');
                  return;
                }

                const newProductId = productIdentity(productToSelect);
                if (newProductId) {
                  // Keep newly created data available to the active PO form
                  // without setProducts(), which would remount this nested form.
                  quickAddedProductsRef.current.set(newProductId, productToSelect);
                  setSelectedProducts(prev => (
                    prev.some(product => productIdentity(product) === newProductId)
                      ? prev.map(product => (
                        productIdentity(product) === newProductId ? productToSelect : product
                      ))
                      : [...prev, productToSelect]
                  ));
                } else if (productToSelect) {
                  setSelectedProducts(prev => [...prev, productToSelect]);
                }

                // Refresh only this picker's results. Updating the outer
                // products state here would remount the form and erase drafts.
                await fetchModalProducts();
              }}
            />
          )}
        </div>
      );
    };

    // Component: Full Product Creation Modal - imported from external file
    // (see import at top: QuickAddProductModal from '../../Components/MasterManagement/QuickAddProductModal')

    const WishlistSelectionModal = ({ open, onClose, onSelect }) => {
      if (!open) return null;

      return (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <div 
            className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-semibold">Load from Purchase Wishlist</h3>
              <button
                onClick={onClose}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {loadingWishlists ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-2 text-gray-600">Loading wishlists...</span>
              </div>
            ) : availableWishlists.length === 0 ? (
              <div className="text-center py-8">
                <div className="text-gray-500 mb-4">
                  <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  No wishlists found
                </div>
                <p className="text-sm text-gray-600">
                  Create wishlists from the Stock page to use them here.
                </p>
              </div>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {availableWishlists.map((wishlist) => (
                  <div
                    key={wishlist._id}
                    className="border rounded-lg p-4 hover:border-blue-300 hover:bg-blue-50 cursor-pointer transition-colors"
                    onClick={() => onSelect(wishlist)}
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium text-lg">{wishlist.name}</h4>
                      <span className="text-sm text-gray-500">
                        {wishlist.items?.length || 0} items
                      </span>
                    </div>
                    
                    {wishlist.description && (
                      <p className="text-sm text-gray-600 mb-3">{wishlist.description}</p>
                    )}
                    
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span>
                        Created: {new Date(wishlist.createdAt).toLocaleDateString()}
                      </span>
                      <span>
                        Est. Cost: {formatMoney(wishlist.totalEstimatedCost || 0)}
                      </span>
                    </div>
                    
                    {wishlist.items && wishlist.items.length > 0 && (
                      <div className="mt-3 pt-3 border-t">
                        <p className="text-xs text-gray-500 mb-2">Preview items:</p>
                        <div className="flex flex-wrap gap-1">
                          {wishlist.items.slice(0, 3).map((item, index) => (
                            <span
                              key={index}
                              className="inline-block px-2 py-1 bg-gray-100 text-xs rounded"
                            >
                              {item.product?.itemName || item.productId?.itemName || 'Unknown Product'} 
                              ({item.requestedQuantity})
                            </span>
                          ))}
                          {wishlist.items.length > 3 && (
                            <span className="inline-block px-2 py-1 bg-gray-200 text-xs rounded">
                              +{wishlist.items.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-4 mt-6">
              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-600 border rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      );
    };

    const handleSupplierChange = (supplierId) => {
      const supplier = getSupplierById(supplierId);
      if (supplier) {
        setFormData({
          ...formData,
          supplierId,
          billingAddress: supplier.address || "",
          shippingAddress: supplier.address || "",
          paymentTermsDays: supplier.creditDays || 30, // Use supplier's creditDays instead of paymentTermId.days
        });
      }
    };

    const handleWarehouseChange = (warehouseId) => {
      const warehouse = getWarehouseById(warehouseId);
      if (warehouse) {
        const address = `${warehouse.address?.street || ""}, ${
          warehouse.address?.city || ""
        }, ${warehouse.address?.state || ""} - ${
          warehouse.address?.pincode || ""
        }`;
        setFormData({
          ...formData,
          warehouseId,
          billingAddress: address,
          shippingAddress: address,
        });
      }
    };

    const addLine = () => {
      setFormData({
        ...formData,
        lines: [
          ...formData.lines,
          {
            id: `line_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, // Unique identifier
            productId: "",
            quantity: "",
            price: 0,
            gst: 0,
            lastPrice: 0,
            currentPrice: 0,
            last30DayPurchaseQuantity: 0,
          },
        ],
        // Clear wishlist tracking when manually adding products
        loadedWishlistId: null,
        loadedWishlistName: null,
      });
    };

    const updateLine = (index, field, value) => {
      const newLines = [...formData.lines];
      
      // Enhanced safeguard: Never allow productId to be cleared unless explicitly set to empty string
      if (field === 'productId') {
        if (!value && newLines[index].productId) {
          return; // Don't update if trying to clear productId
        }
      }
      
      // Additional safeguard: Ensure we don't accidentally clear critical fields
      if ((field === 'quantity' || field === 'price') && (value === null || value === undefined)) {
        return;
      }
      
      newLines[index][field] = value;
      setFormData({ ...formData, lines: newLines });
    };

    const handleProductSelect = async (index, productsOrProduct) => {
      // Handle both single product (legacy) and multiple products (new multi-select)
      const productsArray = Array.isArray(productsOrProduct) ? productsOrProduct : [productsOrProduct];
      
      
      const newLines = [...formData.lines];
      
      // Process each selected product
      for (let i = 0; i < productsArray.length; i++) {
        const product = productsArray[i];
        // Use MRP (GST inclusive) as the price
        const currentPrice = parseFloat((product.mrp || product.totalAmount || ((product.rateSlabs?.[0]?.rate || 0) * (1 + (product.gst || 0) / 100))).toFixed(2));
        
        // For the first product, update the existing line at the given index
        // For subsequent products, add new lines
        const targetIndex = i === 0 ? index : newLines.length;
        
        if (i === 0) {
          // Update existing line - store full product object to preserve stockInfo
          newLines[targetIndex].productId = product._id;
          newLines[targetIndex].productData = product; // Store full product with stockInfo
          newLines[targetIndex].price = currentPrice;
          newLines[targetIndex].gst = product.gst || 0;
          newLines[targetIndex].lastPrice = 0;
          newLines[targetIndex].currentPrice = currentPrice;
          newLines[targetIndex].last30DayPurchaseQuantity = 0;
        } else {
          // Add new line for additional products (quantity blank so the user must enter it)
          newLines.push({
            id: `line_${Date.now()}_${targetIndex}_${Math.random().toString(36).substr(2, 9)}`,
            productId: product._id,
            productData: product, // Store full product with stockInfo
            quantity: "",
            price: currentPrice,
            gst: product.gst || 0,
            lastPrice: 0,
            currentPrice: currentPrice,
            last30DayPurchaseQuantity: 0,
          });
        }
        
        // Calculate purchase discount information (FOR DISPLAY ONLY)
        const discountInfo = calculatePurchaseDiscount(product._id, currentPrice, product);
        newLines[targetIndex].purchaseDiscountInfo = discountInfo;
        // Initialize 6-month sales qty as null (loading) until async fetch completes
        newLines[targetIndex].sales6MonthQty = null;
        
        
        // Fetch last purchase price AND 6-month sales qty for this product (async, don't wait)
        (async (productId, lineIdx) => {
          try {
            const lastPriceResponse = await apiService.getLastPurchasePrice(productId, formData.supplierId);
            
            if (lastPriceResponse.success && lastPriceResponse.data) {
              const lastPriceData = lastPriceResponse.data;
              
              // Update the line with last purchase information
              setFormData(prev => {
                const updatedLines = [...prev.lines];
                if (updatedLines[lineIdx]) {
                  updatedLines[lineIdx].lastPrice = lastPriceData.lastPrice || 0;
                  updatedLines[lineIdx].last30DayPurchaseQuantity = lastPriceData.last30DayQuantity || 0;
                }
                return { ...prev, lines: updatedLines };
              });
              
              if (lastPriceData.lastPrice > 0) {
              }
            } else {
            }
          } catch (error) {
            console.error('âŒ Error fetching last purchase price:', error);
          }
        })(product._id, targetIndex);

        // Fetch 6-month invoice sales quantity (async, don't wait)
        (async (productId, lineIdx) => {
          try {
            const salesRes = await apiService.get6MonthSalesQty(productId);
            setFormData(prev => {
              const updatedLines = [...prev.lines];
              if (updatedLines[lineIdx]) {
                updatedLines[lineIdx].sales6MonthQty = salesRes?.data?.totalQuantity ?? 0;
              }
              return { ...prev, lines: updatedLines };
            });
          } catch (error) {
            console.error('âŒ Error fetching 6-month sales qty:', error);
            setFormData(prev => {
              const updatedLines = [...prev.lines];
              if (updatedLines[lineIdx]) {
                updatedLines[lineIdx].sales6MonthQty = 0;
              }
              return { ...prev, lines: updatedLines };
            });
          }
        })(product._id, targetIndex);
      }

      // Focus the quantity input of the first product just added, so the user
      // can type the quantity immediately without reaching for the mouse.
      const focusLine = newLines[index];
      if (focusLine?.id) {
        pendingQuantityFocusIdRef.current = focusLine.id;
      }

      setFormData({ 
        ...formData, 
        lines: newLines,
        // Clear wishlist tracking when manually selecting products
        loadedWishlistId: null,
        loadedWishlistName: null,
      });
      setProductSearchTerm("");
    };

    const removeLine = (index) => {
      const newLines = formData.lines.filter((_, i) => i !== index);
      setFormData({ 
        ...formData, 
        lines: newLines,
        // Clear wishlist tracking when manually removing products
        loadedWishlistId: null,
        loadedWishlistName: null,
      });
    };

    const handleSubmit = async () => {
      // Validate form data
      if (!formData.supplierId) {
        alert("Please select a supplier.");
        return;
      }
      if (!formData.warehouseId) {
        alert("Please select a warehouse.");
        return;
      }
      if (!formData.expectedDate) {
        alert("Please select an expected delivery date.");
        return;
      }
      if (formData.lines.length === 0) {
        alert("Please add at least one product to the purchase order.");
        return;
      }
      // Specifically flag missing/invalid quantity so users who left it blank get a clear message.
      const missingQtyLine = formData.lines.find(
        (line) => line.productId && (line.quantity === "" || Number(line.quantity) <= 0)
      );
      if (missingQtyLine) {
        const product = missingQtyLine.productData || getFormProductById(missingQtyLine.productId);
        const productName = product?.itemName || "a selected product";
        alert(`Please enter a quantity greater than 0 for ${productName}.`);
        const input = quantityInputRefs.current.get(missingQtyLine.id);
        if (input) {
          input.focus();
          input.select();
        }
        return;
      }
      if (
        formData.lines.some(
          (line) =>
            !line.productId ||
            line.quantity <= 0 ||
            line.price <= 0 ||
            line.gst < 0
        )
      ) {
        alert(
          "Please ensure all products have valid product selection, quantity, and price."
        );
        return;
      }

      try {
        setSubmitting(true);

        // Auto-sort lines by brand → category → subcategory (family grouping)
        const sortedLines = [...formData.lines].sort((a, b) => {
          const pA = a.productData || getFormProductById(a.productId);
          const pB = b.productData || getFormProductById(b.productId);
          const brandA = (pA?.brand?.name || '').toLowerCase();
          const brandB = (pB?.brand?.name || '').toLowerCase();
          if (brandA !== brandB) return brandA.localeCompare(brandB);
          const catA = (pA?.category?.name || '').toLowerCase();
          const catB = (pB?.category?.name || '').toLowerCase();
          if (catA !== catB) return catA.localeCompare(catB);
          const subA = (pA?.subcategory?.name || '').toLowerCase();
          const subB = (pB?.subcategory?.name || '').toLowerCase();
          return subA.localeCompare(subB);
        });

        const poData = {
          supplierId: formData.supplierId,
          warehouseId: formData.warehouseId,
          expectedDate: formData.expectedDate,
          paymentTermsDays: formData.paymentTermsDays,
          billingAddress: formData.billingAddress,
          shippingAddress: formData.shippingAddress,
          notes: formData.notes,
          lines: sortedLines.map((line) => {
            const quantity = Number(line.quantity);
            const price = Number(line.price);
            const gstRate = Number(line.gst);
            const subtotal = quantity * price;
            // MRP already includes GST â€” reverse-calculate for display
            const gstAmount = gstRate > 0 ? subtotal - subtotal / (1 + gstRate / 100) : 0;
            const total = subtotal; // No GST addition needed
            
            // Calculate purchase discount information (FOR REFERENCE ONLY)
            const discountInfo = calculatePurchaseDiscount(
              line.productId,
              price,
              line.productData || getFormProductById(line.productId)
            );
            const floatingDiscount = getFloatingDiscount(formData.lines.indexOf(line));
            
            return {
              productId: line.productId,
              quantity,
              price, // Keep original price - no discount applied
              gst: gstRate,
              total, // Total based on original price
              lastPrice: Number(line.lastPrice),
              currentPrice: Number(line.currentPrice),
              last30DayPurchaseQuantity: Number(line.last30DayPurchaseQuantity),
              // Purchase discount information (for reference only)
              purchaseDiscount: {
                hasDiscount: discountInfo.hasDiscount,
                directDiscountPercentage: discountInfo.directDiscount,
                floatingDiscountRange: discountInfo.floatingDiscountRange,
                referenceFloatingDiscount: floatingDiscount, // User-entered floating discount for reference
                potentialDiscountedPrice: discountInfo.potentialDiscountedPrice, // What price could be after discount
                originalPrice: discountInfo.originalPrice, // Original price
                applicableDiscounts: discountInfo.applicableDiscounts.map(d => ({
                  id: d._id,
                  name: d.discountName,
                  directDiscountPercentage: d.directDiscountPercentage,
                  floatingDiscountEnabled: d.floatingDiscountEnabled,
                  floatingDiscountMin: d.floatingDiscountMin,
                  floatingDiscountMax: d.floatingDiscountMax
                }))
              }
            };
          }),
        };

        let response;
        if (editData) {
          response = await apiService.updatePurchaseOrder(editData._id, poData);
        } else {
          response = await apiService.createPurchaseOrder(poData);
        }

        if (response.success) {
          // Auto-remove wishlist if it was loaded from wishlist
          if (formData.loadedWishlistId) {
            try {
              const deleteResponse = await apiService.deletePurchaseWishlist(formData.loadedWishlistId);
              if (deleteResponse.success) {
              } else {
              }
            } catch (error) {
              console.error('âŒ Error auto-removing wishlist:', error);
              // Don't fail the PO creation if wishlist removal fails
            }
          }

          alert(
            `Purchase Order ${editData ? "updated" : "created"} successfully!`
          );
          await fetchPurchaseOrders(pagination.currentPage, pagination.limit); // Refresh the list
          onClose();
        } else {
          alert(response.message || "Error creating purchase order");
        }
      } catch (error) {
        console.error("Error submitting purchase order:", error);
        alert(error.message || "Error submitting purchase order. Please try again.");
        if (error.status === 409 && editData) {
          await fetchPurchaseOrders(pagination.currentPage, pagination.limit);
          onClose();
        }
      } finally {
        setSubmitting(false);
      }
    };

    const calculatePaymentDue = () => {
      if (!formData.expectedDate) return "N/A";
      const dueDate = new Date(formData.expectedDate);
      dueDate.setDate(dueDate.getDate() + formData.paymentTermsDays);
      return formatDate(dueDate);
    };

    return (
      <div 
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
        onClick={(e) => {
          // Close modal only if clicking on backdrop, not on modal content
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <div 
          className="bg-white rounded-lg p-6 w-full max-w-[95vw] max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()} // Prevent backdrop click when clicking inside modal
        >
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold">
              {editData ? "Edit" : "Create"} Purchase Order
            </h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {selectedSupplier && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
              <div className="bg-white p-6 rounded-lg shadow-sm border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      GST Number
                    </p>
                    <p className="text-2xl font-bold text-gray-900">
                      {selectedSupplier.gstin || "N/A"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      Supplier Credit Days
                    </p>
                    <p className="text-2xl font-bold text-gray-900">
                      {formData.paymentTermsDays} days
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      From supplier settings
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      Payment Due
                    </p>
                    <p className="text-2xl font-bold text-gray-900">
                      {calculatePaymentDue()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg shadow-sm border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">
                      Contact Person
                    </p>
                    <p className="text-2xl font-bold text-gray-900">
                      {selectedSupplier.contactPerson || "N/A"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Supplier Extra Discounts Display */}
          {selectedSupplier && selectedSupplier.extraDiscounts && selectedSupplier.extraDiscounts.length > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="bg-blue-100 p-2 rounded-full">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-blue-900">Supplier Extra Discounts Available</h3>
                  <p className="text-sm text-blue-700">These discounts will be applied during supplier invoice creation</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {selectedSupplier.extraDiscounts.map((discount, index) => (
                  <div 
                    key={discount.id || discount._id || index}
                    className="bg-white border border-blue-200 rounded-lg p-4"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                        discount.targetType === 'brand' ? 'bg-purple-100 text-purple-800' :
                        discount.targetType === 'category' ? 'bg-blue-100 text-blue-800' :
                        discount.targetType === 'subcategory' ? 'bg-green-100 text-green-800' :
                        discount.targetType === 'extendedSubcategory' ? 'bg-orange-100 text-orange-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {discount.targetType.toUpperCase()}
                      </span>
                      <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-bold">
                        {discount.discountPercentage}% OFF
                      </span>
                    </div>
                    <div className="font-medium text-gray-900 mb-1">{discount.targetName}</div>
                    {discount.description && (
                      <p className="text-sm text-gray-600">{discount.description}</p>
                    )}
                  </div>
                ))}
              </div>
              
              <div className="mt-4 p-3 bg-blue-100 rounded-lg">
                <div className="text-sm text-blue-800">
                  <strong>Note:</strong> These extra discounts are for display only in Purchase Orders. 
                  They will be automatically applied when creating Supplier Invoices.
                  <div className="mt-2 flex gap-4 flex-wrap">
                    <span>Total Discounts: {selectedSupplier.extraDiscounts.length}</span>
                    <span>Average Discount: {
                      selectedSupplier.extraDiscounts.length > 0 ? 
                      (selectedSupplier.extraDiscounts.reduce((sum, d) => sum + (d.discountPercentage || 0), 0) / selectedSupplier.extraDiscounts.length).toFixed(2) 
                      : 0
                    }%</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-6">
            {/* Supplier and Warehouse Selection */}
            <div className="bg-white rounded-lg border p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Supplier *
                  </label>
                  <select
                    value={formData.supplierId}
                    onChange={(e) => handleSupplierChange(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  >
                    <option value="">Select supplier</option>
                    {suppliers.map((supplier) => (
                      <option key={supplier._id} value={supplier._id}>
                        {supplier.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Warehouse *
                  </label>
                  <select
                    value={formData.warehouseId}
                    onChange={(e) => handleWarehouseChange(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  >
                    <option value="">Select warehouse</option>
                    {warehouses.map((warehouse) => (
                      <option key={warehouse._id} value={warehouse._id}>
                        {warehouse.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Expected Delivery *
                  </label>
                  <input
                    type="date"
                    value={formData.expectedDate}
                    onChange={(e) =>
                      setFormData({ ...formData, expectedDate: e.target.value })
                    }
                    className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Billing Address
                  </label>
                  <textarea
                    value={formData.billingAddress}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        billingAddress: e.target.value,
                      })
                    }
                    rows={3}
                    className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Shipping Address
                  </label>
                  <textarea
                    value={formData.shippingAddress}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        shippingAddress: e.target.value,
                      })
                    }
                    rows={3}
                    className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium mb-1">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData({ ...formData, notes: e.target.value })
                  }
                  rows={2}
                  className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Additional notes..."
                />
              </div>
            </div>

            {/* Product Lines */}
            <div className="bg-white rounded-lg border p-6">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold">Products *</h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleLoadFromWishlist}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    Load from Wishlist
                  </button>
                  <button
                    type="button"
                    onClick={addLine}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Add Product
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onReset={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                >
                <table className="w-full border-collapse border border-gray-300 table-auto">
                  <thead>
                    <tr className="bg-gray-50 min-h-[48px]">
                      <th className="border border-gray-300 px-4 py-3 text-left font-semibold align-middle">
                        Product Name
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-left font-semibold align-middle">
                        Product Code
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-left font-semibold align-middle">
                        HSN Code
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-left font-semibold align-middle">
                        Description
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        Quantity
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        MRP
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        Purchase Discount
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        GST
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        Total Price
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        Last Price
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        Current Price
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        6M Sales Qty
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-right font-semibold align-middle">
                        Last 30 Day Qty
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-center font-semibold align-middle">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.lines.map((line, index) => {
                      const product = line.productData || getFormProductById(line.productId) || (typeof line.productId === 'object' ? line.productId : null);
                      const subTotal = line.quantity * line.price;
                      // MRP already includes GST â€” lineTotal = subTotal (no GST addition)
                      const gstRate = line.gst || 0;
                      const gstAmount = gstRate > 0 ? subTotal - subTotal / (1 + gstRate / 100) : 0;
                      const lineTotal = subTotal;
                      return (
                        <tr key={line.id || `line-${index}`} className="min-h-[56px]">
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            <button
                              type="button"
                              onClick={() => openProductSelectionModal(index)}
                              className="w-full border border-gray-300 rounded px-4 py-3 text-left focus:ring-2 focus:ring-blue-500 focus:border-blue-500 flex items-center justify-between bg-white hover:bg-gray-50"
                            >
                              <div className="flex flex-col flex-1 truncate">
                                <span className="truncate">
                                  {product?.itemName || "Click to select product"}
                                </span>
                                {(() => {
                                  // Use productData if available (has fresh stockInfo), otherwise use product from getProductById
                                  const productWithStock = line.productData || product;
                                  if (productWithStock && productWithStock.stockInfo) {
                                    return (
                                      <span className={`text-xs mt-1 ${
                                        productWithStock.stockInfo.availableStock > 0 ? 'text-green-600' : 'text-red-600'
                                      }`}>
                                        Current Stock: {productWithStock.stockInfo.availableStock || 0}
                                      </span>
                                    );
                                  }
                                  return null;
                                })()}
                              </div>
                              <Search className="w-5 h-5 ml-2 flex-shrink-0 text-gray-400" />
                            </button>
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            {product?.productCode || "-"}
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            {product?.HSNCode || "-"}
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            {product?.description || "-"}
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            <input
                              type="number"
                              ref={(el) => {
                                if (el) quantityInputRefs.current.set(line.id, el);
                                else quantityInputRefs.current.delete(line.id);
                              }}
                              value={line.quantity}
                              onChange={(e) =>
                                updateLine(
                                  index,
                                  "quantity",
                                  e.target.value
                                )
                              }
                              className="w-20 border rounded px-2 py-1.5 text-right focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              min="1"
                              placeholder="Qty"
                            />
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            <input
                              type="number"
                              step="0.01"
                              value={line.price}
                              onChange={(e) =>
                                updateLine(
                                  index,
                                  "price",
                                  Number(e.target.value)
                                )
                              }
                              className="w-24 border rounded px-2 py-1.5 text-right focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              min="0"
                            />
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            {line.purchaseDiscountInfo?.hasDiscount ? (
                              <div className="text-sm space-y-2">
                                {/* Direct Discount Display */}
                                {line.purchaseDiscountInfo.directDiscount > 0 && (
                                  <div className="text-blue-600 font-medium">
                                    {line.purchaseDiscountInfo.directDiscount}% Direct
                                  </div>
                                )}
                                
                                {/* Floating Discount Section - Only show if enabled */}
                                {line.purchaseDiscountInfo.floatingDiscountRange && 
                                 line.purchaseDiscountInfo.floatingDiscountRange.enabled && (
                                  <div className="space-y-1">
                                    <div className="text-blue-600 text-xs">
                                      Float Range: {line.purchaseDiscountInfo.floatingDiscountRange.min}-{line.purchaseDiscountInfo.floatingDiscountRange.max}%
                                    </div>
                                    <FloatingDiscountInput
                                      lineIndex={index}
                                      discountRange={line.purchaseDiscountInfo.floatingDiscountRange}
                                      value={getFloatingDiscount(index)}
                                      onChange={handleFloatingDiscountChange}
                                    />
                                    {/* Subcategory suggestion - show what was entered for same subcategory above */}
                                    {(() => {
                                      const currentProduct = line.productData || getFormProductById(line.productId);
                                      const currentSubcat = currentProduct?.subcategory?._id || currentProduct?.subcategory;
                                      if (!currentSubcat) return null;
                                      for (let i = 0; i < index; i++) {
                                        const prevLine = formData.lines[i];
                                        const prevProduct = prevLine.productData || getFormProductById(prevLine.productId);
                                        const prevSubcat = prevProduct?.subcategory?._id || prevProduct?.subcategory;
                                        const prevFloat = getFloatingDiscount(i);
                                        if (prevSubcat && String(prevSubcat) === String(currentSubcat) && prevFloat > 0) {
                                          return (
                                            <div
                                              className="text-[10px] text-purple-600 cursor-pointer hover:text-purple-800 hover:underline"
                                              title="Click to apply same floating discount"
                                              onClick={() => handleFloatingDiscountChange(index, prevFloat)}
                                            >
                                              ↑ Same subcategory: {prevFloat}%
                                            </div>
                                          );
                                        }
                                      }
                                      return null;
                                    })()}
                                  </div>
                                )}
                                
                                {/* Potential Savings Display */}
                                <div className="text-blue-700 text-xs font-medium">
                                  Potential Save: {formatMoney((product?.rateSlabs?.[0]?.rate || line.price) - line.purchaseDiscountInfo.potentialDiscountedPrice)}
                                </div>
                                
                                {/* Additional Floating Discount Savings */}
                                {getFloatingDiscount(index) > 0 && (
                                  <div className="text-green-700 text-xs font-medium">
                                    + Float Save: {formatMoney((line.purchaseDiscountInfo.potentialDiscountedPrice * getFloatingDiscount(index)) / 100)}
                                  </div>
                                )}
                                
                                <div className="text-xs text-gray-500 italic">
                                  (Applied in invoice)
                                </div>
                              </div>
                            ) : (
                              <span className="text-gray-400 text-sm">No discount</span>
                            )}
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle text-right">
                            {line.gst}%
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle text-right font-medium">
                            {formatMoney(lineTotal)}
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            <input
                              type="number"
                              step="0.01"
                              value={line.lastPrice}
                              onChange={(e) =>
                                updateLine(
                                  index,
                                  "lastPrice",
                                  Number(e.target.value)
                                )
                              }
                              className="w-24 border rounded px-2 py-1.5 text-right focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              min="0"
                            />
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle">
                            <input
                              type="number"
                              step="0.01"
                              value={line.currentPrice}
                              onChange={(e) =>
                                updateLine(
                                  index,
                                  "currentPrice",
                                  Number(e.target.value)
                                )
                              }
                              className="w-24 border rounded px-2 py-1.5 text-right focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                              min="0"
                            />
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle text-right">
                            <span className={`text-sm font-medium ${line.sales6MonthQty == null ? 'text-gray-400' : line.sales6MonthQty > 0 ? 'text-green-700' : 'text-gray-500'}`}>
                              {line.sales6MonthQty == null ? '...' : line.sales6MonthQty}
                            </span>
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle text-right">
                            <span className="text-sm font-medium text-gray-700">
                              {line.last30DayPurchaseQuantity || 0}
                            </span>
                          </td>
                          <td className="border border-gray-300 px-4 py-3 align-middle text-center min-w-[120px]">
                            <button
                              onClick={() => removeLine(index)}
                              className="p-2 bg-red-100 text-red-600 hover:bg-red-200 hover:text-red-800 rounded-full"
                            >
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </form>
              </div>

              {/* Add Product below the table too — convenient when the list is long */}
              {formData.lines.length > 1 && (
                <div className="flex justify-start mt-4">
                  <button
                    type="button"
                    onClick={addLine}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    Add Product
                  </button>
                </div>
              )}

              <div className="flex justify-end mt-4">
                <div className="text-right">
                  {/* Calculate potential discount savings */}
                  {(() => {
                    const potentialSavings = formData.lines.reduce((savings, line) => {
                      if (line.purchaseDiscountInfo?.hasDiscount) {
                        const product = line.productData || getFormProductById(line.productId);
                        const originalPrice = product?.rateSlabs?.[0]?.rate || line.price;
                        const potentialDiscountedPrice = line.purchaseDiscountInfo.potentialDiscountedPrice;
                        const lineSavings = (originalPrice - potentialDiscountedPrice) * line.quantity;
                        return savings + lineSavings;
                      }
                      return savings;
                    }, 0);

                    return potentialSavings > 0 ? (
                      <div className="mb-2">
                        <div className="text-blue-600 font-medium">
                          Potential Purchase Discount Savings: {formatMoney(potentialSavings)}
                        </div>
                        <div className="text-sm text-gray-600 italic">
                          * Savings will be applied during supplier invoice creation
                        </div>
                      </div>
                    ) : null;
                  })()}
                  <div className="text-xl font-bold">
                    Total: {formatMoney(total)}
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSubmit();
                }}
                disabled={submitting}
                data-po-submit
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {submitting
                  ? "Processing..."
                  : (editData ? "Update" : "Create") + " Purchase Order"}
              </button>
            </div>
          </div>
        </div>

        {/* Product Selection Modal */}
        {productSelectionModal.open && (
          <ProductSelectionModal
            open={productSelectionModal.open}
            onClose={closeProductSelectionModal}
            onSelect={(product) =>
              handleProductSelect(productSelectionModal.lineIndex, product)
            }
          />
        )}

        {/* Wishlist Selection Modal */}
        {wishlistModal.open && (
          <WishlistSelectionModal
            open={wishlistModal.open}
            onClose={() => setWishlistModal({ open: false })}
            onSelect={loadFromWishlist}
          />
        )}
      </div>
    );
  }, (prevProps, nextProps) => {
    // Only re-render if editData changes (deep comparison for object)
    const editDataEqual = JSON.stringify(prevProps.editData) === JSON.stringify(nextProps.editData);
    const onCloseEqual = prevProps.onClose === nextProps.onClose;
    
    return editDataEqual && onCloseEqual;
  });

  // Component: PO Details Modal
  const PODetailsModal = ({ po, onClose }) => {
    const supplier = getSupplierById(po.supplierId);
    const warehouse = getWarehouseById(po.warehouseId);

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6 w-full max-w-[90vw] max-h-[90vh] overflow-y-auto">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold">Purchase Order Details</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border rounded-lg p-4">
                <h3 className="font-semibold mb-3">Supplier Information</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <strong>Company:</strong> {supplier?.name}
                  </div>
                  <div>
                    <strong>Email:</strong> {supplier?.email || "N/A"}
                  </div>
                  <div>
                    <strong>GST Number:</strong> {supplier?.gstin || "N/A"}
                  </div>
                  <div>
                    <strong>Credit Days:</strong> {po.paymentTermsDays} days
                  </div>
                </div>
              </div>

              <div className="bg-white border rounded-lg p-4">
                <h3 className="font-semibold mb-3">Warehouse Information</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <strong>Warehouse:</strong> {warehouse?.name}
                  </div>
                  <div>
                    <strong>Address:</strong>{" "}
                    {warehouse?.address
                      ? `${warehouse.address.street}, ${warehouse.address.city}, ${warehouse.address.state} - ${warehouse.address.pincode}`
                      : "N/A"}
                  </div>
                  <div>
                    <strong>Contact:</strong>{" "}
                    {warehouse?.contact?.phone || "N/A"}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border rounded-lg p-4">
                <h3 className="font-semibold mb-3">Order Information</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <strong>PO Number:</strong> {po.poNumber}
                  </div>
                  <div>
                    <strong>Order Date:</strong> {formatDate(po.orderDate)}
                  </div>
                  <div>
                    <strong>Expected Date:</strong>{" "}
                    {formatDate(po.expectedDate)}
                  </div>
                  <div className="flex items-center gap-2">
                    <strong>Status:</strong>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                        po.status
                      )}`}
                    >
                      {getStatusIcon(po.status)}
                      {po.status}
                    </span>
                  </div>
                  <div>
                    <strong>Created By:</strong>{" "}
                    {po.createdBy?.name || po.createdBy?.email || "N/A"}
                  </div>
                  {po.approvedBy && (
                    <div>
                      <strong>Approved By:</strong>{" "}
                      {po.approvedBy?.name || po.approvedBy?.email || "N/A"}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white border rounded-lg p-4">
                <h3 className="font-semibold mb-3">Address Information</h3>
                <div className="space-y-2 text-sm">
                  <div>
                    <strong>Billing Address:</strong>
                    <p className="whitespace-pre-line">{po.billingAddress}</p>
                  </div>
                  <div>
                    <strong>Shipping Address:</strong>
                    <p className="whitespace-pre-line">{po.shippingAddress}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border rounded-lg p-4">
              <h3 className="font-semibold mb-3">Order Lines</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border border-gray-300 px-4 py-2 text-left">
                        Product
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-left">
                        Product Code
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-left">
                        HSN Code
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-left">
                        Description
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        Quantity
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        MRP
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        Direct Discount
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        Floating Discount
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        GST
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        Total Price
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        Last Price
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        Current Price
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        6M Sales Qty
                      </th>
                      <th className="border border-gray-300 px-4 py-2 text-right">
                        Last 30 Day Qty
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {po.lines.map((line, index) => {
                      // Handle both populated and non-populated product data
                      const product =
                        typeof line.productId === "object"
                          ? line.productId
                          : getProductById(line.productId);

                      const subTotal = line.quantity * line.price;
                      // MRP already includes GST
                      const gstRate = line.gst || 0;
                      const gstAmount = gstRate > 0 ? subTotal - subTotal / (1 + gstRate / 100) : 0;
                      const lineTotal = subTotal;
                      return (
                        <tr key={index}>
                          <td className="border border-gray-300 px-4 py-2">
                            {product?.itemName || "Unknown Product"}
                          </td>
                          <td className="border border-gray-300 px-4 py-2">
                            {product?.productCode || "-"}
                          </td>
                          <td className="border border-gray-300 px-4 py-2">
                            {product?.HSNCode || "-"}
                          </td>
                          <td className="border border-gray-300 px-4 py-2">
                            {product?.description || "-"}
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {line.quantity}
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {formatMoney(line.price)}
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {line.purchaseDiscount?.directDiscountPercentage ? 
                              `${line.purchaseDiscount.directDiscountPercentage}%` : 
                              "-"
                            }
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {line.purchaseDiscount?.referenceFloatingDiscount ? 
                              `${line.purchaseDiscount.referenceFloatingDiscount}%` : 
                              "-"
                            }
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {line.gst}%
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {formatMoney(lineTotal)}
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {formatMoney(line.lastPrice || 0)}
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {formatMoney(line.currentPrice || 0)}
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            <span className={line.last6MonthSalesQty > 0 ? 'text-green-700 font-medium' : 'text-gray-500'}>
                              {line.last6MonthSalesQty ?? '-'}
                            </span>
                          </td>
                          <td className="border border-gray-300 px-4 py-2 text-right">
                            {line.last30DayPurchaseQuantity || 0}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 font-semibold">
                      <td
                        colSpan="10"
                        className="border border-gray-300 px-4 py-2 text-right"
                      >
                        Total:
                      </td>
                      <td className="border border-gray-300 px-4 py-2 text-right">
                        {formatMoney(po.lines?.reduce((sum, line) => sum + (line.quantity * line.price), 0) || po.total)}
                      </td>
                      <td
                        colSpan="4"
                        className="border border-gray-300 px-4 py-2"
                      ></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Discount Summary Section */}
            {po.lines.some(line => line.purchaseDiscount?.hasDiscount) && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h3 className="font-semibold mb-3 text-blue-900">Purchase Discount Summary (Reference Only)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-medium text-blue-800 mb-2">Direct Discounts Available:</h4>
                    <div className="space-y-1 text-sm">
                      {po.lines.filter(line => line.purchaseDiscount?.directDiscountPercentage > 0).map((line, index) => {
                        const product = typeof line.productId === "object" ? line.productId : getProductById(line.productId);
                        return (
                          <div key={index} className="flex justify-between">
                            <span>{product?.itemName || "Unknown Product"}</span>
                            <span className="font-medium text-blue-700">{line.purchaseDiscount.directDiscountPercentage}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <h4 className="font-medium text-blue-800 mb-2">Floating Discounts (Reference):</h4>
                    <div className="space-y-1 text-sm">
                      {po.lines.filter(line => line.purchaseDiscount?.referenceFloatingDiscount > 0).map((line, index) => {
                        const product = typeof line.productId === "object" ? line.productId : getProductById(line.productId);
                        return (
                          <div key={index} className="flex justify-between">
                            <span>{product?.itemName || "Unknown Product"}</span>
                            <span className="font-medium text-green-700">{line.purchaseDiscount.referenceFloatingDiscount}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <div className="mt-3 p-3 bg-blue-100 rounded-lg">
                  <p className="text-sm text-blue-800">
                    <strong>Note:</strong> These discounts are for reference only and will be applied during supplier invoice creation. 
                    The purchase order amounts shown above are based on original prices without discounts.
                  </p>
                </div>
              </div>
            )}

            {/* Supplier Extra Discounts Display */}
            {po.supplierId && typeof po.supplierId === 'object' && po.supplierId.extraDiscounts && po.supplierId.extraDiscounts.length > 0 && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <h3 className="font-semibold mb-3 text-green-900">ðŸŽ¯ Supplier Extra Discounts Available</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {po.supplierId.extraDiscounts.map((discount, index) => (
                    <div key={index} className="bg-white border border-green-200 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                          discount.targetType === 'brand' ? 'bg-purple-100 text-purple-800' :
                          discount.targetType === 'category' ? 'bg-blue-100 text-blue-800' :
                          discount.targetType === 'subcategory' ? 'bg-green-100 text-green-800' :
                          discount.targetType === 'extendedSubcategory' ? 'bg-orange-100 text-orange-800' :
                          'bg-red-100 text-red-800'
                        }`}>
                          {discount.targetType.toUpperCase()}
                        </span>
                        <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-bold">
                          {discount.discountPercentage}% OFF
                        </span>
                      </div>
                      <div className="font-medium text-gray-900 text-sm">{discount.targetName}</div>
                      {discount.description && (
                        <p className="text-xs text-gray-600 mt-1">{discount.description}</p>
                      )}
                    </div>
                  ))}
                </div>
                <div className="mt-3 p-3 bg-green-100 rounded-lg">
                  <p className="text-sm text-green-800">
                    <strong>Note:</strong> These extra discounts will be automatically applied during supplier invoice creation based on product hierarchy matching.
                  </p>
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end items-center pt-4 border-t gap-2">
              <button
                onClick={() => generatePDF(po, "view")}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                <FileText className="w-4 h-4" />
                View PDF
              </button>
              <button
                onClick={() => generatePDF(po, "download")}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </button>
              <button
                onClick={() => generatePDF(po, "print")}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
              >
                <FileText className="w-4 h-4" />
                Print with Discounts
              </button>
              <button
                onClick={() => {
                  setCurrentEmailPO({ ...po, supplier });
                  setEmailModalOpen(true);
                }}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Send className="w-4 h-4" />
                Send to Supplier
              </button>

              {canManagePOExpiration && canExtendPurchaseOrderExpiration(po) && (
                <button
                  onClick={(event) => openExpirationExtension(po, event)}
                  className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700"
                >
                  <CalendarClock className="w-4 h-4" />
                  {String(po.status).toLowerCase() === 'expired' ? 'Reactivate & Extend' : 'Extend Date'}
                </button>
              )}

              {canEditPurchaseOrder(po, expirationClock) && (
                <button
                  onClick={(event) => handleEditPurchaseOrder(po, event)}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  <Edit className="w-4 h-4" />
                  Edit
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // PDF Generation Function
  const generatePDF = async (po, action = "view") => {
    const supplier = getSupplierById(po.supplierId);

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = 210;
    const margin = 10;
    const contentWidth = pageWidth - margin * 2;
    let y = 15;

    // â”€â”€ HEADER: Logo + Company Info â”€â”€
    try {
      const logoUrl = `${window.location.origin}/logo.jpeg`;
      doc.addImage(logoUrl, "JPEG", margin, y, 25, 12);
    } catch (_) {}

    doc.setFontSize(14);
    doc.setFont("Helvetica", "bold");
    doc.text("JAIN IMPEX", margin + 28, y + 5);
    doc.setFontSize(8);
    doc.setFont("Helvetica", "normal");
    doc.text("125/1, Bannur Rd, next to Kia Service, near Devegowda Circle,", margin + 28, y + 10);
    doc.text("Naranahalli, Alanahalli, Mysuru, Karnataka 570028", margin + 28, y + 14);
    doc.text("Ph: +91 7204525999 | info@jainimpexmysuru.com", margin + 28, y + 18);

    y += 25;

    // â”€â”€ TITLE â”€â”€
    doc.setDrawColor(0);
    doc.setLineWidth(0.5);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    doc.setFontSize(13);
    doc.setFont("Helvetica", "bold");
    doc.text("PURCHASE ORDER", pageWidth / 2, y, { align: "center" });
    y += 4;
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;

    // â”€â”€ TO + PO DETAILS (two columns) â”€â”€
    doc.setFontSize(9);
    doc.setFont("Helvetica", "bold");
    doc.text("To:", margin, y);
    doc.setFont("Helvetica", "normal");
    doc.text(`M/s ${supplier?.name || "N/A"}`, margin, y + 5);
    const addrLines = doc.splitTextToSize(po.billingAddress || "N/A", 80);
    doc.text(addrLines, margin, y + 10);

    // Right side: PO details
    const rightX = 130;
    doc.setFont("Helvetica", "bold");
    doc.text("PO No:", rightX, y);
    doc.text("Date:", rightX, y + 5);
    doc.text("Expected:", rightX, y + 10);
    doc.setFont("Helvetica", "normal");
    doc.text(po.poNumber || "N/A", rightX + 25, y);
    doc.text(formatDate(po.orderDate), rightX + 25, y + 5);
    doc.text(formatDate(po.expectedDate), rightX + 25, y + 10);

    y += Math.max(20, addrLines.length * 4 + 15);

    // â”€â”€ PRODUCTS TABLE with borders â”€â”€
    doc.setLineWidth(0.3);
    
    // Table border top
    const tableTop = y;
    doc.rect(margin, y - 2, contentWidth, 8); // Header row box
    y += 1;

    // Table headers
    doc.setFontSize(7);
    doc.setFont("Helvetica", "bold");
    const cols = [
      { label: "Sl.", x: margin + 1, w: 7 },
      { label: "Particulars", x: margin + 9, w: 42 },
      { label: "HSN", x: margin + 52, w: 18 },
      { label: "Qty", x: margin + 71, w: 10 },
      { label: "Rate", x: margin + 82, w: 18 },
      { label: "Direct", x: margin + 101, w: 12 },
      { label: "Float", x: margin + 114, w: 12 },
      { label: "Extra", x: margin + 127, w: 12 },
      { label: "Amount", x: margin + 140, w: 22 },
      { label: "After Disc.", x: margin + 163, w: 27 },
    ];
    cols.forEach(col => doc.text(col.label, col.x, y + 3));
    y += 8;

    // Table rows
    doc.setFont("Helvetica", "normal");
    let subTotal = 0;

    po.lines.forEach((line, index) => {
      const product = getProductById(line.productId);
      const lineAmount = line.quantity * line.price;
      
      // Get discount percentages
      const directPct = line.purchaseDiscount?.directDiscountPercentage || 0;
      const floatingPct = line.purchaseDiscount?.referenceFloatingDiscount || 0;
      
      // Calculate supplier extra discount from supplier data
      let extraPct = 0;
      if (supplier?.extraDiscounts && supplier.extraDiscounts.length > 0) {
        const applicableExtra = supplier.extraDiscounts.filter(ed => {
          if (ed.targetType === 'brand' && product?.brand) return String(product.brand._id || product.brand) === String(ed.targetId || ed.brand);
          if (ed.targetType === 'category' && product?.category) return String(product.category._id || product.category) === String(ed.targetId || ed.category);
          if (ed.targetType === 'subcategory' && product?.subcategory) return String(product.subcategory._id || product.subcategory) === String(ed.targetId || ed.subcategory);
          return false;
        });
        extraPct = applicableExtra.reduce((sum, d) => sum + (d.discountPercentage || 0), 0);
      }
      
      // Sequential discount calculation
      let currentAmt = lineAmount;
      if (directPct > 0) currentAmt *= (1 - directPct / 100);
      if (extraPct > 0) currentAmt *= (1 - extraPct / 100);
      if (floatingPct > 0) currentAmt *= (1 - floatingPct / 100);
      currentAmt = Math.round(currentAmt * 100) / 100;
      
      subTotal += currentAmt;

      doc.setFontSize(7);
      doc.rect(margin, y - 4, contentWidth, 7); // Row border
      doc.text(String(index + 1), cols[0].x, y);
      doc.text((product?.itemName || line.productName || "N/A").substring(0, 24), cols[1].x, y);
      doc.text(product?.HSNCode || "", cols[2].x, y);
      doc.text(String(line.quantity), cols[3].x, y);
      doc.text(line.price.toFixed(2), cols[4].x, y);
      doc.text(directPct > 0 ? `${directPct}%` : "-", cols[5].x, y);
      doc.text(floatingPct > 0 ? `${floatingPct}%` : "-", cols[6].x, y);
      doc.text(extraPct > 0 ? `${extraPct}%` : "-", cols[7].x, y);
      doc.text(lineAmount.toFixed(2), cols[8].x, y);
      doc.setFont("Helvetica", "bold");
      doc.text(currentAmt.toFixed(2), cols[9].x, y);
      doc.setFont("Helvetica", "normal");
      y += 7;

      if (y > 260) { doc.addPage(); y = 20; }
    });

    // Sub Total row
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
    doc.setFont("Helvetica", "bold");
    doc.text("Sub Total", cols[3].x, y);
    doc.text(subTotal.toFixed(2), cols[7].x, y);
    y += 8;

    // â”€â”€ GST BREAKDOWN â”€â”€
    const gstRate = po.lines[0]?.gst || 18;
    // Reverse-calculate GST from MRP-inclusive subtotal
    const gstAmount = gstRate > 0 ? subTotal - subTotal / (1 + gstRate / 100) : 0;
    const taxableValue = subTotal - gstAmount;

    doc.setFontSize(8);
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
    doc.setFont("Helvetica", "bold");
    doc.text("HSN Code", margin, y);
    doc.text("GST Rate", margin + 25, y);
    doc.text("Taxable Value", margin + 50, y);
    doc.text(`CGST @${gstRate/2}%`, margin + 80, y);
    doc.text(`SGST @${gstRate/2}%`, margin + 110, y);
    doc.text("Net Amt", margin + 145, y);
    y += 4;
    doc.line(margin, y, pageWidth - margin, y);
    y += 5;
    doc.setFont("Helvetica", "normal");
    doc.text(po.lines[0]?.productId?.HSNCode || "N/A", margin, y);
    doc.text(`${gstRate}%`, margin + 25, y);
    doc.text(taxableValue.toFixed(2), margin + 50, y);
    doc.text((gstAmount / 2).toFixed(2), margin + 80, y);
    doc.text((gstAmount / 2).toFixed(2), margin + 110, y);
    doc.text(subTotal.toFixed(2), margin + 145, y);
    y += 8;

    // â”€â”€ TOTALS â”€â”€
    doc.line(margin + 120, y, pageWidth - margin, y);
    y += 5;
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(10);
    doc.text("Net Amount:", margin + 120, y);
    doc.text(`₹${subTotal.toFixed(2)}`, pageWidth - margin, y, { align: "right" });
    y += 8;

    // â”€â”€ FOOTER â”€â”€
    doc.setFontSize(8);
    doc.setFont("Helvetica", "normal");
    doc.text("* Prices are MRP inclusive of GST. Discounts applied sequentially.", margin, y);

    // Action
    if (action === "view") {
      const pdfOutput = doc.output("bloburl");
      const pdfWindow = window.open(pdfOutput, "_blank");
      if (!pdfWindow) alert("Please allow pop-ups to view the PDF.");
    } else if (action === "download") {
      doc.save(`PurchaseOrder_${po.poNumber}.pdf`);
    } else if (action === "print") {
      const pdfOutput = doc.output("bloburl");
      const pdfWindow = window.open(pdfOutput, "_blank");
      if (pdfWindow) { pdfWindow.onload = function() { pdfWindow.print(); }; }
      else alert("Please allow pop-ups to print the PDF.");
    }
  };

  // Component: Email Modal
  const EmailModal = ({ open, onClose, defaultTo = "" }) => {
    const [to, setTo] = useState(defaultTo);
    const [subject, setSubject] = useState("Purchase Order");
    const [body, setBody] = useState(
      "Hello,\n\nPlease find the attached Purchase Order.\n\nBest regards,"
    );

    if (!open) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg p-6 w-full max-w-lg">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold">Send to Supplier</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">To</label>
              <input
                type="email"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="supplier@company.com"
                className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Message</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={6}
                className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                alert("Email sent successfully!");
                onClose();
              }}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Component: Dashboard
  const Dashboard = () => {
    const approvedCount = filteredPOs.filter(
      (po) => po.status === "Approved"
    ).length;
    const rejectedCount = filteredPOs.filter(
      (po) => po.status === "Rejected"
    ).length;
    const totalValue = filteredPOs.reduce((sum, po) => sum + (po.lines?.reduce((s, l) => s + (l.quantity * l.price), 0) || po.total), 0);

    const downloadExcelReport = async () => {
      const date = new Date();
      const timestamp = `${date.getFullYear()}${(date.getMonth() + 1)
        .toString()
        .padStart(2, "0")}${date.getDate().toString().padStart(2, "0")}_${date
        .getHours()
        .toString()
        .padStart(2, "0")}${date.getMinutes().toString().padStart(2, "0")}`;

      let csvContent =
        "PO Number,Supplier,Warehouse,Order Date,Expected Date,Status,Amount\n";

      sortedPOs.forEach((po) => {
        const supplier = getSupplierById(po.supplierId);
        const warehouse = getWarehouseById(po.warehouseId);
        csvContent += `"${po.poNumber}","${supplier?.name || "N/A"}","${
          warehouse?.name || "N/A"
        }","${formatDate(po.orderDate)}","${formatDate(po.expectedDate)}","${
          po.status
        }","${po.total}"\n`;
      });

      const encodedUri = encodeURI("data:text/csv;charset=utf-8," + csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", `purchase_orders_report_${timestamp}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Log the download
      try {
        await logDownload(
          "Purchase Order Management",
          `Purchase Orders Report ${timestamp}`,
          "CSV",
          csvContent.length,
          {
            filters: {
              status: statusFilter,
              search: searchTerm,
              sortBy: sortBy,
              dateFrom: dateFilter.from,
              dateTo: dateFilter.to
            },
            recordCount: sortedPOs.length,
            totalRecords: pagination.totalRecords
          }
        );
      } catch (error) {
        console.error('âŒ Failed to log download:', error);
        // Don't show error to user, just log it
      }
    };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total POs</p>
                <p className="text-2xl font-bold text-gray-900">
                  {pagination.totalRecords}
                </p>
              </div>
              <div className="p-2 bg-blue-100 rounded-lg">
                <Plus className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Rejected</p>
                <p className="text-2xl font-bold text-red-600">
                  {rejectedCount}
                </p>
              </div>
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Approved</p>
                <p className="text-2xl font-bold text-blue-600">
                  {approvedCount}
                </p>
              </div>
              <div className="p-2 bg-blue-100 rounded-lg">
                <Check className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Value</p>
                <p className="text-2xl font-bold text-green-600">
                  {formatMoney(totalValue)}
                </p>
              </div>
              <div className="p-2 bg-green-100 rounded-lg">
                <Download className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Filter and Sort Controls */}
        <div className="bg-white p-4 rounded-lg shadow-sm border">
          <div className="flex flex-col sm:flex-row gap-4 items-end">
            <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={dateFilter.from}
                  onChange={(e) =>
                    setDateFilter({ ...dateFilter, from: e.target.value })
                  }
                  className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={dateFilter.to}
                  onChange={(e) =>
                    setDateFilter({ ...dateFilter, to: e.target.value })
                  }
                  className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">
                  Sort By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="dateDesc">Date (Newest First)</option>
                  <option value="dateAsc">Date (Oldest First)</option>
                  <option value="amountDesc">Amount (High to Low)</option>
                  <option value="amountAsc">Amount (Low to High)</option>
                </select>
              </div>
            </div>
            <button
              onClick={downloadExcelReport}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              <Download className="w-4 h-4" />
              Export Excel
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border">
          <div className="p-6 border-b flex justify-between items-center">
            <h2 className="text-lg font-semibold">Purchase Orders</h2>
            <span className="text-sm text-gray-500">
              Showing {Math.min(sortedPOs.length, pagination.limit)} of {pagination.totalRecords}{" "}
              orders
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-4">PO Number</th>
                  <th className="text-left p-4">Supplier</th>
                  <th className="text-left p-4">Warehouse</th>
                  <th className="text-left p-4">Date</th>
                  <th className="text-left p-4">Status</th>
                  <th className="text-right p-4">Amount</th>
                  <th className="text-right p-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedPOs.slice(0, pagination.limit).map((po) => {
                  const supplier = getSupplierById(po.supplierId);
                  const warehouse = getWarehouseById(po.warehouseId);
                  return (
                    <tr key={po._id} className="border-b hover:bg-gray-50">
                      <td className="p-4">
                        <div className="font-medium">{po.poNumber}</div>
                        {(po.isAutoCreated || po.notes?.includes('Auto-created')) && (
                          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold mt-0.5 ${
                            (po.autoCreatedReason === 'excess' || po.notes?.includes('excess')) ? 'bg-green-100 text-green-700 border border-green-200' : 'bg-orange-100 text-orange-700 border border-orange-200'
                          }`}>
                            {(po.autoCreatedReason === 'excess' || po.notes?.includes('excess')) ? '↑ Auto-Excess' : '↓ Auto-Shortage'}
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        {supplier?.name || (
                          <span className="text-gray-400 italic">
                            {po.supplierId ? 
                              `ID: ${typeof po.supplierId === 'object' ? (po.supplierId._id || po.supplierId.id || 'Unknown') : po.supplierId}` : 
                              "Not selected"
                            }
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        {warehouse?.name || (
                          <span className="text-gray-400 italic">
                            {po.warehouseId ? 
                              `ID: ${typeof po.warehouseId === 'object' ? (po.warehouseId._id || po.warehouseId.id || 'Unknown') : po.warehouseId}` : 
                              "Not selected"
                            }
                          </span>
                        )}
                      </td>
                      <td className="p-4">{formatDate(po.orderDate)}</td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                            po.status
                          )}`}
                        >
                          {getStatusIcon(po.status)}
                          {po.status}
                        </span>
                        {po.status === 'Approved' && (() => {
                          const effectiveExpirationDate = getEffectivePurchaseOrderExpiration(po);
                          if (!effectiveExpirationDate) return null;

                          const daysLeft = Math.ceil((effectiveExpirationDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                          return (
                            <div className="mt-1">
                              {daysLeft <= 0
                                ? <span className="text-[10px] text-red-600 font-medium">⚠ Expired</span>
                                : daysLeft <= 3
                                  ? <span className="text-[10px] text-red-600 font-medium">⏰ {daysLeft}d to create GRN</span>
                                  : daysLeft <= 7
                                    ? <span className="text-[10px] text-orange-600 font-medium">⏰ {daysLeft}d to create GRN</span>
                                    : <span className="text-[10px] text-gray-500">Create GRN by: {effectiveExpirationDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>}
                            </div>
                          );
                        })()}
                        {po.status === 'Expired' && (
                          <div className="text-[10px] text-red-500 mt-0.5">Expired: no GRN within 30 days</div>
                        )}
                      </td>
                      <td className="p-4 text-right font-medium">
                        {formatMoney(po.lines?.reduce((sum, line) => sum + (line.quantity * line.price), 0) || po.total)}
                      </td>
                      <td className="p-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setViewingPO(po)}
                            className="p-1 text-gray-600 hover:text-blue-600"
                            title="View"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canManagePOExpiration && canExtendPurchaseOrderExpiration(po) && (
                            <button
                              onClick={(event) => openExpirationExtension(po, event)}
                              className="p-1 text-amber-600 hover:text-amber-700"
                              title={String(po.status).toLowerCase() === 'expired' ? 'Reactivate & Extend' : 'Extend Date'}
                            >
                              <CalendarClock className="w-4 h-4" />
                            </button>
                          )}
                          {canEditPurchaseOrder(po, expirationClock) && (
                            <button
                              onClick={(event) => handleEditPurchaseOrder(po, event)}
                              className="p-1 text-gray-600 hover:text-green-600"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => generatePDF(po, "download")}
                            className="p-1 text-gray-600 hover:text-red-600"
                            title="Download PDF"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => generatePDF(po, "print")}
                            className="p-1 text-gray-600 hover:text-purple-600"
                            title="Print with Discounts"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          {/* Approve/Reject buttons for super admin only */}
                          {isSuperAdmin && canEditPurchaseOrder(po, expirationClock) && (
                            <>
                              <button
                                onClick={() => handleStatusUpdate(po._id, "approved")}
                                className="p-1 text-green-600 hover:text-green-700"
                                title="Approve"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleStatusUpdate(po._id, "rejected")}
                                className="p-1 text-red-600 hover:text-red-700"
                                title="Reject"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Add Pagination to Dashboard */}
          <PaginationComponent />

          {sortedPOs.length === 0 && (
            <div className="p-8 text-center text-gray-500">
              <div className="mb-4">
                <Search className="w-12 h-12 mx-auto text-gray-300" />
              </div>
              <p>No purchase orders found</p>
              <p className="text-sm">Try adjusting your search or filters</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Component: PO List
  const POList = () => (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold">All Purchase Orders</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setShowShortcutsHelp(true)}
            className="flex items-center gap-2 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200"
            title="Keyboard Shortcuts (?)"
          >
            
            Shortcuts
          </button>
          <button
            onClick={() => setShowCreateForm(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            title="Create PO (Alt+N)"
          >
            <Plus className="w-4 h-4" />
            Create PO
            <KeyboardShortcut keys={['Alt', 'N']} className="ml-2 opacity-70" />
          </button>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border">
        <div className="p-4 border-b">
          <div className="flex flex-col sm:flex-row gap-4">
            <SearchInputComponent
              value={searchTerm}
              onChange={handleSearchChange}
              placeholder="Search by PO number or supplier..."
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="all">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Submitted">Submitted</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Completed">Completed</option>
              <option value="Expired">Expired</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="text-left p-4">PO Number</th>
                <th className="text-left p-4">Supplier</th>
                <th className="text-left p-4">Warehouse</th>
                <th className="text-left p-4">Order Date</th>
                <th className="text-left p-4">Expected Date</th>
                <th className="text-left p-4">Status</th>
                <th className="text-right p-4">Amount</th>
                <th className="text-right p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedPOs.map((po, index) => {
                const supplier = getSupplierById(po.supplierId);
                const warehouse = getWarehouseById(po.warehouseId);
                return (
                  <tr 
                    key={po._id} 
                    id={`po-row-${index}`}
                    className={`border-b hover:bg-gray-50 cursor-pointer transition-colors ${
                      selectedPOIndex === index ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
                    }`}
                    onClick={() => {
                      setSelectedPOIndex(index);
                      setViewingPO(po);
                    }}
                  >
                    <td className="p-4 font-medium text-blue-600">
                      {po.poNumber}
                    </td>
                    <td className="p-4">
                      {supplier?.name || (
                        <span className="text-gray-400 italic">
                          {po.supplierId ? 
                            `ID: ${typeof po.supplierId === 'object' ? (po.supplierId._id || po.supplierId.id || 'Unknown') : po.supplierId}` : 
                            "Not selected"
                          }
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      {warehouse?.name || (
                        <span className="text-gray-400 italic">
                          {po.warehouseId ? 
                            `ID: ${typeof po.warehouseId === 'object' ? (po.warehouseId._id || po.warehouseId.id || 'Unknown') : po.warehouseId}` : 
                            "Not selected"
                          }
                        </span>
                      )}
                    </td>
                    <td className="p-4">{formatDate(po.orderDate)}</td>
                    <td className="p-4">{formatDate(po.expectedDate)}</td>
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                          po.status
                        )}`}
                      >
                        {getStatusIcon(po.status)}
                        {po.status}
                      </span>
                    </td>
                    <td className="p-4 text-right font-medium">
                      {formatMoney(po.lines?.reduce((sum, line) => sum + (line.quantity * line.price), 0) || po.total)}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setViewingPO(po)}
                          className="p-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canManagePOExpiration && canExtendPurchaseOrderExpiration(po) && (
                          <button
                            onClick={(event) => openExpirationExtension(po, event)}
                            className="p-2 text-amber-600 hover:text-amber-700 hover:bg-amber-50 rounded"
                            title={String(po.status).toLowerCase() === 'expired' ? 'Reactivate & Extend' : 'Extend Date'}
                          >
                            <CalendarClock className="w-4 h-4" />
                          </button>
                        )}
                        {canEditPurchaseOrder(po, expirationClock) && (
                          <button
                            onClick={(event) => handleEditPurchaseOrder(po, event)}
                            className="p-2 text-gray-600 hover:text-green-600 hover:bg-green-50 rounded"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={async () => {
                            if (
                              confirm(
                                "Are you sure you want to delete this purchase order?"
                              )
                            ) {
                              try {
                                const response =
                                  await apiService.deletePurchaseOrder(po._id);
                                if (response.success) {
                                  alert("Purchase order deleted successfully!");
                                  await fetchPurchaseOrders(pagination.currentPage, pagination.limit);
                                } else {
                                  alert(
                                    response.message ||
                                      "Error deleting purchase order"
                                  );
                                }
                              } catch (error) {
                                console.error(
                                  "Error deleting purchase order:",
                                  error
                                );
                                alert("Error deleting purchase order");
                              }
                            }
                          }}
                          className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        {/* Approve/Reject buttons for super admin only */}
                        {isSuperAdmin && canEditPurchaseOrder(po, expirationClock) && (
                          <>
                            <button
                              onClick={() => handleStatusUpdate(po._id, "approved")}
                              className="p-2 text-green-600 hover:text-green-700 hover:bg-green-50 rounded"
                              title="Approve"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleStatusUpdate(po._id, "rejected")}
                              className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded"
                              title="Reject"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Add Pagination */}
        <PaginationComponent />

        {sortedPOs.length === 0 && (
          <div className="p-8 text-center text-gray-500">
            <div className="mb-4">
              <Search className="w-12 h-12 mx-auto text-gray-300" />
            </div>
            <p>No purchase orders found</p>
            <p className="text-sm">Try adjusting your search or filters</p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white shadow-sm border-b">
        <div className="w-full px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <h1 className="text-xl font-semibold text-gray-900">
              Purchase Order Management
            </h1>
            <nav className="flex space-x-8">
              <button
                onClick={() => setActiveTab("dashboard")}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === "dashboard"
                    ? "bg-blue-100 text-blue-700"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab("list")}
                className={`px-3 py-2 text-sm font-medium rounded-md ${
                  activeTab === "list"
                    ? "bg-blue-100 text-blue-700"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                All Purchase Orders
              </button>
            </nav>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        ) : activeTab === "dashboard" ? (
          <Dashboard />
        ) : (
          <POList />
        )}
      </div>

      {/* Modals */}
      {showCreateForm && (
        <CreatePOForm
          onClose={handleCreatePOFormClose}
          editData={editingPO}
          shortcutRef={formShortcutRef}
        />
      )}

      {viewingPO && (
        <PODetailsModal po={viewingPO} onClose={() => setViewingPO(null)} />
      )}

      {expirationExtensionPO && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black bg-opacity-50 p-4">
          <form
            onSubmit={handleExpirationExtension}
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900">
                  <CalendarClock className="h-5 w-5 text-amber-600" />
                  {String(expirationExtensionPO.status).toLowerCase() === 'expired'
                    ? 'Reactivate & Extend PO'
                    : 'Extend PO Expiration'}
                </h2>
                <p className="mt-1 text-sm text-gray-500">{expirationExtensionPO.poNumber}</p>
              </div>
              <button
                type="button"
                onClick={closeExpirationExtension}
                disabled={extendingExpiration}
                className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-50"
                aria-label="Close expiration extension dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <div>
                  <strong>Current expiry:</strong>{' '}
                  {getEffectivePurchaseOrderExpiration(expirationExtensionPO)?.toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  }) || 'Not available'}
                </div>
                {String(expirationExtensionPO.status).toLowerCase() === 'expired' && (
                  <p className="mt-1">Saving a future date will reactivate this PO to Approved.</p>
                )}
              </div>

              <div>
                <label htmlFor="po-extension-date" className="mb-1 block text-sm font-medium text-gray-700">
                  New expiration date <span className="text-red-500">*</span>
                </label>
                <input
                  id="po-extension-date"
                  type="date"
                  required
                  min={toDateInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000))}
                  value={extensionDate}
                  onChange={(event) => setExtensionDate(event.target.value)}
                  disabled={extendingExpiration}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200 disabled:bg-gray-100"
                />
              </div>

              <div>
                <label htmlFor="po-extension-reason" className="mb-1 block text-sm font-medium text-gray-700">
                  Reason (optional)
                </label>
                <textarea
                  id="po-extension-reason"
                  rows="3"
                  maxLength="500"
                  value={extensionReason}
                  onChange={(event) => setExtensionReason(event.target.value)}
                  disabled={extendingExpiration}
                  placeholder="Why is more time needed?"
                  className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200 disabled:bg-gray-100"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeExpirationExtension}
                disabled={extendingExpiration}
                className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={extendingExpiration || !extensionDate}
                className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {extendingExpiration && <RefreshCw className="h-4 w-4 animate-spin" />}
                {extendingExpiration
                  ? 'Saving...'
                  : String(expirationExtensionPO.status).toLowerCase() === 'expired'
                    ? 'Reactivate & Extend'
                    : 'Extend Date'}
              </button>
            </div>
          </form>
        </div>
      )}

      {emailModalOpen && (
        <EmailModal
          open={emailModalOpen}
          onClose={() => setEmailModalOpen(false)}
          defaultTo={currentEmailPO?.supplier?.email || ""}
        />
      )}

      {/* Keyboard Shortcuts Help Modal */}
      {showShortcutsHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900"> Keyboard Shortcuts</h2>
              <button
                onClick={() => setShowShortcutsHelp(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              {/* Common Actions */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Common Actions</h3>
                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Create New PO</span>
                    <KeyboardShortcut keys={['Alt', 'N']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Refresh POs</span>
                    <KeyboardShortcut keys={['Ctrl', 'R']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Focus Search</span>
                    <KeyboardShortcut keys={['Ctrl', 'F']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Save PO (in form)</span>
                    <KeyboardShortcut keys={['Ctrl', 'S']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Add Products (in form)</span>
                    <KeyboardShortcut keys={['Alt', 'A']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Quick Add New Product</span>
                    <KeyboardShortcut keys={['Alt', 'C']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Delete Last Line</span>
                    <KeyboardShortcut keys={['Alt', 'D']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Close Modal</span>
                    <KeyboardShortcut keys={['Esc']} />
                  </div>
                </div>
              </div>
              
              {/* Navigation */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Navigation</h3>
                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Previous PO</span>
                    <KeyboardShortcut keys={['â†‘']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Next PO</span>
                    <KeyboardShortcut keys={['â†“']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">View PO Details</span>
                    <KeyboardShortcut keys={['Enter']} />
                  </div>
                </div>
              </div>
              
              {/* Quick Filters */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Quick Filters</h3>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">All POs</span>
                    <KeyboardShortcut keys={['Alt', '1']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Draft</span>
                    <KeyboardShortcut keys={['Alt', '2']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Submitted</span>
                    <KeyboardShortcut keys={['Alt', '3']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Approved</span>
                    <KeyboardShortcut keys={['Alt', '4']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Rejected</span>
                    <KeyboardShortcut keys={['Alt', '5']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Completed</span>
                    <KeyboardShortcut keys={['Alt', '6']} />
                  </div>
                </div>
              </div>
              
              {/* Help */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Help</h3>
                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Show This Help</span>
                    <KeyboardShortcut keys={['?']} />
                  </div>
                </div>
              </div>
              
              <div className="pt-4 border-t">
                <p className="text-sm text-gray-500">
                  Tip: On Mac, use Cmd (or) instead of Ctrl
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


export default PurchaseOrderManagement;