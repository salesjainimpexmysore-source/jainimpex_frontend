import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Search, FileText, Download, AlertTriangle, Eye, ChevronLeft, ChevronRight, Plus, TrendingUp, ShoppingCart, BarChart3, CheckSquare, Square, X, BookmarkPlus, Bookmark, Edit3, Trash2, Save, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import apiService from "../../services/api";
import ManualStockAdjustment from "./ManualStockAdjustment";
import { useTallyShortcuts } from "../../hooks/useTallyShortcuts.js";

// Move SearchableDropdown outside to prevent recreation on every render
const SearchableDropdown = React.memo(({ 
  placeholder, 
  searchValue, 
  onSearchChange, 
  selectedValue, 
  onSelect, 
  onClear, 
  options, 
  showDropdown, 
  setShowDropdown,
  getFilteredOptions,
  dropdownRef,
  loading = false
}) => {
  const filteredOptions = useMemo(() => getFilteredOptions(), [getFilteredOptions]);
  
  const handleInputChange = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    onSearchChange(e.target.value);
  }, [onSearchChange]);

  const handleInputFocus = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDropdown(true);
  }, [setShowDropdown]);

  const handleDropdownToggle = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowDropdown(!showDropdown);
  }, [showDropdown, setShowDropdown]);

  const handleOptionSelect = useCallback((option) => {
    onSelect(option);
  }, [onSelect]);

  const handleClearClick = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    onClear();
  }, [onClear]);
  
  return (
    <div className="relative" ref={dropdownRef}>
      <div className="flex">
        <input
          type="text"
          placeholder={placeholder}
          value={searchValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-l-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          disabled={loading}
          autoComplete="off"
          spellCheck="false"
        />
        {selectedValue && (
          <button
            onClick={handleClearClick}
            className="px-3 py-2 bg-red-500 text-white rounded-r-md hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50"
            title="Clear filter"
            disabled={loading}
            type="button"
          >
            ✕
          </button>
        )}
        {!selectedValue && (
          <button
            onClick={handleDropdownToggle}
            className="px-3 py-2 bg-gray-200 text-gray-600 rounded-r-md hover:bg-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            disabled={loading}
            type="button"
          >
            {loading ? '⟳' : '▼'}
          </button>
        )}
      </div>
      
      {showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
          {loading ? (
            <div className="px-4 py-2 text-gray-500 text-center">
              <div className="flex items-center justify-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                Loading...
              </div>
            </div>
          ) : options.length === 0 ? (
            <div className="px-4 py-2 text-gray-500 text-center">
              <div className="text-sm">No data available</div>
              <div className="text-xs text-gray-400 mt-1">
                Please check your login status or contact support
              </div>
            </div>
          ) : filteredOptions.length === 0 ? (
            <div className="px-4 py-2 text-gray-500">No options found for "{searchValue}"</div>
          ) : (
            filteredOptions.map((option) => (
              <div
                key={option._id}
                onClick={() => handleOptionSelect(option)}
                className="px-4 py-2 hover:bg-blue-50 cursor-pointer border-b border-gray-100 last:border-b-0"
              >
                <div className="font-medium">{option.name}</div>
                {option.description && (
                  <div className="text-sm text-gray-500">{option.description}</div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
});

// Pending Order Card Component - Shows one sales order with modal for product details
const PendingOrderCard = React.memo(({ orderGroup, onAddToWishlist, onAddOrderToWishlist, onViewDetails }) => {
  const totalQuantity = orderGroup.products.reduce((sum, p) => sum + p.quantity, 0);
  
  return (
    <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
      <div className="flex items-start justify-between mb-2">
        <div className="flex-1">
          <div className="font-semibold text-orange-900 text-base">
            {orderGroup.orderNumber}
          </div>
          <div className="text-xs text-orange-700 mt-1">
            Dealer: {orderGroup.dealerName || 'N/A'}
          </div>
          <div className="text-xs text-orange-600 mt-1">
            Products: {orderGroup.products.length} | Total Qty: {totalQuantity}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onViewDetails(orderGroup)}
            className="p-1.5 text-orange-700 hover:text-orange-900 hover:bg-orange-100 rounded transition-colors"
            title="View products"
          >
            <Eye size={18} />
          </button>
          <button
            onClick={() => onAddOrderToWishlist(orderGroup)}
            className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
            title="Add all products from this order to wishlist"
          >
            <BookmarkPlus size={18} />
          </button>
        </div>
      </div>
    </div>
  );
});

const Stock = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      loadStockData();
    },
    onEscape: () => {
      if (viewModal) setViewModal(false);
    },
  });
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [selectedWarehouse, setSelectedWarehouse] = useState("");
  const [warehouses, setWarehouses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stockData, setStockData] = useState([]);
  const [viewModal, setViewModal] = useState(false);
  const [selectedStock, setSelectedStock] = useState(null);
  const [stockHistory, setStockHistory] = useState([]);
  const [stockAdjustments, setStockAdjustments] = useState([]);
  const [activeDetailsTab, setActiveDetailsTab] = useState("history"); // "history" or "adjustments"
  
  // Add state for manual adjustment modal
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  
  // Sales Analytics States
  const [salesData, setSalesData] = useState({});
  const [showSalesModal, setShowSalesModal] = useState(false);
  const [selectedProductForSales, setSelectedProductForSales] = useState(null);
  const [salesAnalytics, setSalesAnalytics] = useState({});
  const [salesLoading, setSalesLoading] = useState(false);
  const [salesPeriod, setSalesPeriod] = useState('30days'); // New state for period selection
  const [salesDateRange, setSalesDateRange] = useState({ // New state for custom date range
    startDate: '',
    endDate: ''
  });
  
  // Bulk Purchase States
  const [selectedProducts, setSelectedProducts] = useState(new Set());
  const [showBulkActions, setShowBulkActions] = useState(false);
  
  // Purchase Wishlist States
  const [wishlists, setWishlists] = useState([]);
  const [showWishlistModal, setShowWishlistModal] = useState(false);
  const [selectedWishlist, setSelectedWishlist] = useState(null);
  const [wishlistName, setWishlistName] = useState("");
  const [wishlistDescription, setWishlistDescription] = useState("");
  const [wishlistLoading, setWishlistLoading] = useState(false);
  const [showCreateWishlistModal, setShowCreateWishlistModal] = useState(false);
  const [editingWishlist, setEditingWishlist] = useState(null);
  
  // Pending Quantities States (for out-of-stock orders)
  const [pendingQuantities, setPendingQuantities] = useState({});
  const [pendingQuantitiesLoading, setPendingQuantitiesLoading] = useState(false);
  const [pendingQuantitiesDetails, setPendingQuantitiesDetails] = useState({});
  const [showOrderDetailsModal, setShowOrderDetailsModal] = useState(false);
  const [selectedOrderGroup, setSelectedOrderGroup] = useState(null);
  
  // Hierarchical filter states
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedSubcategory, setSelectedSubcategory] = useState("");
  const [selectedExtendedSubcategory, setSelectedExtendedSubcategory] = useState("");
  const [selectedLevel2, setSelectedLevel2] = useState("");
  
  // Hierarchical data states
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [extendedSubcategories, setExtendedSubcategories] = useState([]);
  const [level2Options, setLevel2Options] = useState([]);
  
  // Loading states for hierarchical data
  const [hierarchicalDataLoading, setHierarchicalDataLoading] = useState(false);
  const [hierarchicalDataError, setHierarchicalDataError] = useState(null);
  
  // Search states for hierarchical filters
  const [brandSearch, setBrandSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [subcategorySearch, setSubcategorySearch] = useState("");
  const [extendedSubcategorySearch, setExtendedSubcategorySearch] = useState("");
  const [level2Search, setLevel2Search] = useState("");
  
  // Dropdown visibility states
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showSubcategoryDropdown, setShowSubcategoryDropdown] = useState(false);
  const [showExtendedSubcategoryDropdown, setShowExtendedSubcategoryDropdown] = useState(false);
  const [showLevel2Dropdown, setShowLevel2Dropdown] = useState(false);
  
  // Refs for click outside detection
  const brandDropdownRef = useRef(null);
  const categoryDropdownRef = useRef(null);
  const subcategoryDropdownRef = useRef(null);
  const extendedSubcategoryDropdownRef = useRef(null);
  const level2DropdownRef = useRef(null);
  const stockRequestIdRef = useRef(0);
  const salesDataRequestIdRef = useRef(0);
  
  // Stock history pagination and filtering states
  const [historyCurrentPage, setHistoryCurrentPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyTotalRecords, setHistoryTotalRecords] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedWarehouseForHistory, setSelectedWarehouseForHistory] = useState('');
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [limit, setLimit] = useState(10);

  // Stats states
  const [stats, setStats] = useState({
    totalProducts: 0,
    totalQuantity: 0,
    damagedQuantity: 0,
    netStock: 0,
    lowStockItems: 0
  });

  // Debounce search term to avoid excessive API calls
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setCurrentPage(1); // Reset page when search changes
    }, 500); // Wait 500ms after user stops typing

    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Load pending quantities function
  const loadPendingQuantities = async () => {
    try {
      setPendingQuantitiesLoading(true);
      const response = await apiService.getPendingQuantities();
      if (response.success) {
        // Store both the map for table lookup and the detailed data for the pending section
        const pendingMap = {};
        const pendingDetails = {};
        
        response.pendingQuantities.forEach(item => {
          // Extract warehouse ID properly - handle both object and string formats
          const warehouseIdStr = item.warehouseId?._id || item.warehouseId || 'null';
          const key = `${item.productId}-${warehouseIdStr}`;
          pendingMap[key] = item.totalPendingQuantity;
          pendingDetails[key] = item; // Store full item details
        });
        
        setPendingQuantities(pendingMap);
        setPendingQuantitiesDetails(pendingDetails);
        
        console.log('✅ Loaded pending quantities:', Object.keys(pendingMap).length, 'products');
        console.log('📋 Pending quantities map keys:', Object.keys(pendingMap));
      } else {
        console.error('Failed to load pending quantities:', response.message);
        setPendingQuantities({});
        setPendingQuantitiesDetails({});
      }
    } catch (error) {
      console.error('Error loading pending quantities:', error);
      setPendingQuantities({});
      setPendingQuantitiesDetails({});
    } finally {
      setPendingQuantitiesLoading(false);
    }
  };

  // Load warehouses once on mount
  useEffect(() => {
    loadWarehouses();
    loadHierarchicalData();
    loadWishlists();
    loadPendingQuantities();
  }, []);

  // Reset to page 1 when warehouse filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedWarehouse, selectedBrand, selectedCategory, selectedSubcategory, selectedExtendedSubcategory, selectedLevel2]);

  // Load immediately, then schedule the next poll only after the current request settles.
  // Dependency changes invalidate stale responses and start a fresh request.
  useEffect(() => {
    let refreshTimeout;
    let cancelled = false;

    const refreshStock = async () => {
      await loadStockData();
      if (!cancelled) {
        refreshTimeout = setTimeout(() => {
          console.log('🔄 Auto-refreshing stock data...');
          refreshStock();
        }, 30000);
      }
    };

    refreshStock();

    return () => {
      cancelled = true;
      clearTimeout(refreshTimeout);
      stockRequestIdRef.current += 1;
      salesDataRequestIdRef.current += 1;
    };
  }, [currentPage, limit, debouncedSearchTerm, selectedWarehouse, selectedBrand, selectedCategory, selectedSubcategory, selectedExtendedSubcategory, selectedLevel2]);

  // Click outside handler for dropdowns
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (brandDropdownRef.current && !brandDropdownRef.current.contains(event.target)) {
        setShowBrandDropdown(false);
      }
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
        setShowCategoryDropdown(false);
      }
      if (subcategoryDropdownRef.current && !subcategoryDropdownRef.current.contains(event.target)) {
        setShowSubcategoryDropdown(false);
      }
      if (extendedSubcategoryDropdownRef.current && !extendedSubcategoryDropdownRef.current.contains(event.target)) {
        setShowExtendedSubcategoryDropdown(false);
      }
      if (level2DropdownRef.current && !level2DropdownRef.current.contains(event.target)) {
        setShowLevel2Dropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadWarehouses = async () => {
    try {
      const response = await apiService.getWarehouses();
      if (response.success) {
        setWarehouses(response.data || []);
      }
    } catch (error) {
      console.error('Error loading warehouses:', error);
    }
  };

  // Load hierarchical data for filters
  const loadHierarchicalData = async () => {
    setHierarchicalDataLoading(true);
    setHierarchicalDataError(null);
    
    try {
      console.log('🔄 Loading hierarchical filter data...');
      
      // Load brands
      try {
        const brandsResponse = await apiService.getBrands({ limit: 10000 });
        console.log('🔍 Brands Response:', brandsResponse);
        if (brandsResponse.success) {
          // Handle different response structures
          const brandsData = brandsResponse.brands || brandsResponse.data || [];
          setBrands(brandsData);
          console.log('✅ Loaded brands:', brandsData.length, 'Sample:', brandsData[0]);
        } else {
          console.error('❌ Brands API error:', brandsResponse.message);
          setBrands([]);
        }
      } catch (error) {
        console.error('❌ Error loading brands:', error);
        setBrands([]);
      }

      // Load categories
      try {
        const categoriesResponse = await apiService.getCategories({ limit: 10000 });
        console.log('🔍 Categories Response:', categoriesResponse);
        if (categoriesResponse.success) {
          // Handle different response structures
          const categoriesData = categoriesResponse.categories || categoriesResponse.data || [];
          setCategories(categoriesData);
          console.log('✅ Loaded categories:', categoriesData.length, 'Sample:', categoriesData[0]);
        } else {
          console.error('❌ Categories API error:', categoriesResponse.message);
          setCategories([]);
        }
      } catch (error) {
        console.error('❌ Error loading categories:', error);
        setCategories([]);
      }

      // Load subcategories
      try {
        const subcategoriesResponse = await apiService.getSubcategories({ limit: 10000 });
        if (subcategoriesResponse.success) {
          // Handle different response structures
          const subcategoriesData = subcategoriesResponse.subcategories || subcategoriesResponse.data || [];
          setSubcategories(subcategoriesData);
          console.log('✅ Loaded subcategories:', subcategoriesData.length);
        } else {
          console.error('❌ Subcategories API error:', subcategoriesResponse.message);
          setSubcategories([]);
        }
      } catch (error) {
        console.error('❌ Error loading subcategories:', error);
        setSubcategories([]);
      }

      // Load extended subcategories with better error handling
      try {
        console.log('🔄 Loading extended subcategories...');
        const extendedResponse = await apiService.getExtendedSubcategories({ limit: 1000 });
        console.log('🔍 Extended Response:', extendedResponse);
        if (extendedResponse.success) {
          // Handle different response structures and filter for level 1 only
          const allExtendedData = extendedResponse.items || extendedResponse.data || [];
          console.log('📊 All extended data:', allExtendedData.length, 'items');
          allExtendedData.forEach(item => {
            console.log(`   - ${item.name} (Level ${item.level})`);
          });
          
          const level1Data = allExtendedData.filter(item => item.level === 1);
          setExtendedSubcategories(level1Data);
          console.log('✅ Loaded extended subcategories (Level 1 only):', level1Data.length);
        } else {
          console.error('❌ Extended subcategories API error:', extendedResponse.message);
          setExtendedSubcategories([]);
        }
      } catch (error) {
        console.error('❌ Error loading extended subcategories:', error);
        console.error('❌ Error details:', error.response?.data || error.message);
        setExtendedSubcategories([]);
      }

      // Load level 2 options with better error handling
      try {
        console.log('🔄 Loading level 2 options...');
        const level2Response = await apiService.getLevel2Options({ limit: 1000 });
        console.log('🔍 Level 2 Response:', level2Response);
        if (level2Response.success) {
          // Handle different response structures
          const level2Data = level2Response.items || level2Response.data || [];
          setLevel2Options(level2Data);
          console.log('✅ Loaded level 2 options:', level2Data.length);
        } else {
          console.error('❌ Level 2 options API error:', level2Response.message);
          setLevel2Options([]);
        }
      } catch (error) {
        // Level 2 might not be implemented yet, ignore error
        console.log('ℹ️ Level 2 options not available:', error.response?.data?.message || error.message);
        setLevel2Options([]);
      }
      
      console.log('✅ Hierarchical data loading completed');
    } catch (error) {
      console.error('❌ Error loading hierarchical data:', error);
      setHierarchicalDataError(error.message);
    } finally {
      setHierarchicalDataLoading(false);
    }
  };

  const loadStockData = async () => {
    const requestId = ++stockRequestIdRef.current;
    // Any analytics response for the previous stock page is now stale.
    salesDataRequestIdRef.current += 1;

    try {
      setLoading(true);
      const response = await apiService.getStock({
        page: currentPage,
        limit,
        search: debouncedSearchTerm,
        warehouseId: selectedWarehouse || undefined,
        brandId: selectedBrand || undefined,
        categoryId: selectedCategory || undefined,
        subcategoryId: selectedSubcategory || undefined,
        extendedSubcategoryId: selectedExtendedSubcategory || undefined,
        level2Id: selectedLevel2 || undefined
      });

      if (requestId !== stockRequestIdRef.current) return;
      
      if (response.success) {
        const stockItems = response.data || [];
        setStockData(stockItems);
        setTotalPages(response.pagination?.totalPages || 1);
        setTotalRecords(response.pagination?.totalRecords || 0);
        // Use backend-provided global totals for the stat cards so they always
        // reflect the true total across all pages, not just the current 10.
        calculateStats(stockItems, response.aggregateStats);

        // Sales analytics is advisory; do not keep authoritative stock loading open for it.
        void load30DaySalesData(stockItems);
      } else {
        console.error('API Error:', response.message);
        alert(response.message || 'Failed to load stock data');
        setStockData([]);
        setTotalPages(1);
        setTotalRecords(0);
        calculateStats([]);
      }
    } catch (error) {
      if (requestId !== stockRequestIdRef.current) return;
      console.error('Error loading stock data:', error);
      alert('Failed to load stock data. Please try again.');
      setStockData([]);
      setTotalPages(1);
      setTotalRecords(0);
      calculateStats([]);
    } finally {
      if (requestId === stockRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  // Load 30-day sales data for products
  // NOTE: Only counts sales orders with "Delivered" status (as per backend logic)
  const load30DaySalesData = async (stockItems) => {
    const requestId = ++salesDataRequestIdRef.current;
    try {
      const productIds = [...new Set(
        stockItems
          .map(item => item.productId?._id || item.productId)
          .filter(Boolean)
          .map(String)
      )];
      if (productIds.length === 0) return;

      const salesResponse = await apiService.getProductSalesAnalytics({
        productIds,
        period: '30days'
      });

      if (requestId !== salesDataRequestIdRef.current) return;
      if (salesResponse.success) {
        const salesMap = {};
        salesResponse.data.forEach(item => {
          salesMap[item.productId] = item.totalQuantity || 0;
        });
        setSalesData(salesMap);
      }
    } catch (error) {
      if (requestId !== salesDataRequestIdRef.current) return;
      console.error('Error loading sales data:', error);
      // Don't show error to user, just log it
      setSalesData({});
    }
  };

  // Helper function to calculate stock status
  const getStockStatus = (stock) => {
    const netStock = stock.netStock || 0;
    const minStock = stock.minStockLevel || 0;
    
    if (netStock <= 0) {
      return { status: 'out', color: 'bg-red-100 text-red-800', label: 'Out of Stock' };
    } else if (netStock <= minStock * 0.5) {
      return { status: 'critical', color: 'bg-red-100 text-red-800', label: 'Critical' };
    } else if (netStock <= minStock) {
      return { status: 'low', color: 'bg-yellow-100 text-yellow-800', label: 'Low Stock' };
    } else if (netStock <= minStock * 1.5) {
      return { status: 'moderate', color: 'bg-blue-100 text-blue-800', label: 'Moderate' };
    } else {
      return { status: 'good', color: 'bg-green-100 text-green-800', label: 'Good' };
    }
  };

  // Helper function to calculate suggested order quantity
  const calculateSuggestedOrder = (stock) => {
    const netStock = stock.netStock || 0;
    const minStock = stock.minStockLevel || 0;
    const productIdStr = getProductIdString(stock.productId);
    const monthlySales = salesData[productIdStr] || 0;
    const dailySales = monthlySales / 30;
    
    // If no minimum stock level set, suggest based on sales velocity
    const effectiveMinStock = minStock > 0 ? minStock : Math.ceil(dailySales * 7); // 1 week buffer
    
    // Lead time buffer (assume 7 days lead time)
    const leadTimeBuffer = Math.ceil(dailySales * 7);
    
    // Calculate suggested quantity
    const targetStock = effectiveMinStock + leadTimeBuffer;
    const suggestedQty = Math.max(0, targetStock - netStock);
    
    // Priority based on urgency
    let priority = 'normal';
    if (netStock <= 0) priority = 'urgent';
    else if (netStock <= effectiveMinStock * 0.5) priority = 'high';
    else if (netStock <= effectiveMinStock) priority = 'medium';
    
    // Days until stockout (if sales continue at current rate)
    const daysUntilStockout = dailySales > 0 ? Math.floor(netStock / dailySales) : 999;
    
    return {
      quantity: suggestedQty,
      priority,
      daysUntilStockout,
      targetStock,
      dailySales: dailySales.toFixed(1)
    };
  };

  const calculateStats = (data, aggregateStats) => {
    // Use backend global totals when available; fall back to current-page sums.
    const totalProducts = (aggregateStats?.totalProducts > 0)
      ? aggregateStats.totalProducts
      : data.length;

    const totalQuantity = (aggregateStats?.totalQuantity != null)
      ? Math.max(0, aggregateStats.totalQuantity)
      : data.reduce((sum, stock) => sum + (stock.totalQty || 0), 0);

    const damagedQuantity = (aggregateStats?.damagedQuantity != null)
      ? Math.max(0, aggregateStats.damagedQuantity)
      : data.reduce((sum, stock) => sum + (stock.damagedQty || 0), 0);

    const netStock = (aggregateStats?.netStock != null)
      ? Math.max(0, aggregateStats.netStock)
      : data.reduce((sum, stock) => sum + (stock.netStock || 0), 0);

    const lowStockItems = (aggregateStats?.lowStockItems != null)
      ? aggregateStats.lowStockItems
      : data.filter(stock =>
          stock.minStockLevel && stock.netStock <= stock.minStockLevel
        ).length;

    setStats({
      totalProducts,
      totalQuantity,
      damagedQuantity,
      netStock,
      lowStockItems
    });
  };

  // Handle view stock details
  const handleViewDetails = async (stock) => {
    try {
      setLoading(true);
      
      // Set the selected stock and reset pagination
      setSelectedStock(stock);
      setHistoryCurrentPage(1);
      setActiveDetailsTab("history"); // Reset to history tab
      // Lock to the specific warehouse - don't allow changing
      setSelectedWarehouseForHistory(stock.warehouseId || '');
      
      // Fetch stock movement history for this specific warehouse only
      const historyResponse = await apiService.getStockHistory(stock.productId, {
        warehouseId: stock.warehouseId || undefined,
        page: 1,
        limit: 10,
        _t: Date.now() // Cache-busting parameter
      });
      
      if (historyResponse.success) {
        setStockHistory(historyResponse.data || []);
        setHistoryTotalPages(historyResponse.pagination?.totalPages || 1);
        setHistoryTotalRecords(historyResponse.pagination?.totalRecords || 0);
      } else {
        console.error('API Error:', historyResponse.message);
        setStockHistory([]);
        setHistoryTotalPages(1);
        setHistoryTotalRecords(0);
      }

      // Also fetch stock adjustments for this product
      try {
        const adjustmentsResponse = await apiService.getProductStockAdjustments(stock.productId, {
          warehouseId: stock.warehouseId || undefined,
          page: 1,
          limit: 10
        });

        if (adjustmentsResponse.success) {
          setStockAdjustments(adjustmentsResponse.data || []);
        } else {
          console.error('Error loading stock adjustments:', adjustmentsResponse.message);
          setStockAdjustments([]);
        }
      } catch (adjustmentError) {
        console.error('Error loading stock adjustments:', adjustmentError);
        setStockAdjustments([]);
      }

      setViewModal(true);
    } catch (error) {
      console.error('Error loading stock history:', error);
      alert('Failed to load stock details');
      setStockHistory([]);
      setStockAdjustments([]);
      setHistoryTotalPages(1);
      setHistoryTotalRecords(0);
    } finally {
      setLoading(false);
    }
  };

  // Load stock history with pagination and warehouse filter
  const loadStockHistory = async (page = historyCurrentPage, warehouseId = selectedWarehouseForHistory) => {
    if (!selectedStock) return;
    
    try {
      setHistoryLoading(true);
      
      const response = await apiService.getStockHistory(selectedStock.productId, {
        warehouseId: warehouseId || undefined,
        page,
        limit: 10,
        _t: Date.now()
      });
      
      if (response.success) {
        setStockHistory(response.data || []);
        setHistoryTotalPages(response.pagination?.totalPages || 1);
        setHistoryTotalRecords(response.pagination?.totalRecords || 0);
        setHistoryCurrentPage(response.pagination?.currentPage || 1);
      } else {
        console.error('API Error:', response.message);
        alert(response.message || 'Failed to load stock history');
        setStockHistory([]);
        setHistoryTotalPages(1);
        setHistoryTotalRecords(0);
      }
    } catch (error) {
      console.error('Error loading stock history:', error);
      alert('Failed to load stock history. Please try again.');
      setStockHistory([]);
      setHistoryTotalPages(1);
      setHistoryTotalRecords(0);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Export to CSV
  const exportToExcel = () => {
    const csvRows = [
      [
        "Product Code",
        "HSN Code",
        "Product",
        "Description",
        "Supplier",
        "Warehouse",
        "Avg Purchase Price (Weighted)",
        "GST (%)",
        "Total Stock Value (Qty × Avg Price)",
        "Total Quantity",
        "Damaged Quantity",
        "Blocked Quantity",
        "GRN Available",
        "Net Stock",
        "Min Stock Level",
        "Status"
      ],
      ...stockData.map((stock) => [
        stock.productCode,
        stock.hsnCode,
        stock.itemName,
        stock.description,
        stock.supplier,
        stock.warehouse,
        stock.basePrice,
        stock.gst,
        stock.totalPrice,
        stock.totalQty,
        stock.damagedQty,
        stock.blockedQty,
        stock.grnAvailableQty || 0,
        stock.netStock,
        stock.minStockLevel,
        stock.minStockLevel && stock.netStock <= stock.minStockLevel ? "LOW STOCK" : "OK"
      ]),
    ];
    
    const csvContent = csvRows.map((row) => 
      row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(",")
    ).join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stock_report_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Pagination controls
  const renderPagination = () => {
    const pages = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(
        <button
          key={i}
          onClick={() => setCurrentPage(i)}
          className={`px-3 py-1 rounded ${
            currentPage === i
              ? 'bg-blue-600 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          {i}
        </button>
      );
    }

    return (
      <div className="flex items-center justify-between mt-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-700">Items per page:</label>
            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded-md px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
          <div className="text-sm text-gray-700">
            Showing {totalRecords === 0 ? 0 : ((currentPage - 1) * limit) + 1} to {Math.min(currentPage * limit, totalRecords)} of {totalRecords} entries
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="p-1 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
          >
            <ChevronLeft size={20} />
          </button>
          
          {pages}
          
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="p-1 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    );
  };

  // Check if stock is low
  const isLowStock = (stock) => {
    return stock.minStockLevel && stock.netStock <= stock.minStockLevel;
  };

  // Hierarchical filter handlers
  const handleBrandSelect = React.useCallback((brand) => {
    setSelectedBrand(brand._id);
    setBrandSearch(brand.name);
    // Reset dependent filters so stale category/subcategory from another brand don't linger
    setSelectedCategory("");
    setCategorySearch("");
    setSelectedSubcategory("");
    setSubcategorySearch("");
    setShowBrandDropdown(false);
    setCurrentPage(1);
  }, []);

  const handleCategorySelect = React.useCallback((category) => {
    setSelectedCategory(category._id);
    setCategorySearch(category.name);
    // Reset dependent filter so stale subcategory from another category doesn't linger
    setSelectedSubcategory("");
    setSubcategorySearch("");
    setShowCategoryDropdown(false);
    setCurrentPage(1);
  }, []);

  const handleSubcategorySelect = React.useCallback((subcategory) => {
    setSelectedSubcategory(subcategory._id);
    setSubcategorySearch(subcategory.name);
    setShowSubcategoryDropdown(false);
    setCurrentPage(1);
  }, []);

  const handleExtendedSubcategorySelect = React.useCallback((extendedSubcategory) => {
    setSelectedExtendedSubcategory(extendedSubcategory._id);
    setExtendedSubcategorySearch(extendedSubcategory.name);
    setShowExtendedSubcategoryDropdown(false);
    setCurrentPage(1);
  }, []);

  const handleLevel2Select = React.useCallback((level2) => {
    setSelectedLevel2(level2._id);
    setLevel2Search(level2.name);
    setShowLevel2Dropdown(false);
    setCurrentPage(1);
  }, []);

  // Clear individual filters
  const clearBrandFilter = React.useCallback(() => {
    setSelectedBrand("");
    setBrandSearch("");
    setCurrentPage(1);
  }, []);

  const clearCategoryFilter = React.useCallback(() => {
    setSelectedCategory("");
    setCategorySearch("");
    setCurrentPage(1);
  }, []);

  const clearSubcategoryFilter = React.useCallback(() => {
    setSelectedSubcategory("");
    setSubcategorySearch("");
    setCurrentPage(1);
  }, []);

  const clearExtendedSubcategoryFilter = React.useCallback(() => {
    setSelectedExtendedSubcategory("");
    setExtendedSubcategorySearch("");
    setCurrentPage(1);
  }, []);

  const clearLevel2Filter = React.useCallback(() => {
    setSelectedLevel2("");
    setLevel2Search("");
    setCurrentPage(1);
  }, []);

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm("");
    setSelectedWarehouse("");
    setSelectedBrand("");
    setSelectedCategory("");
    setSelectedSubcategory("");
    setSelectedExtendedSubcategory("");
    setSelectedLevel2("");
    setBrandSearch("");
    setCategorySearch("");
    setSubcategorySearch("");
    setExtendedSubcategorySearch("");
    setLevel2Search("");
    setCurrentPage(1);
    setSelectedProducts(new Set());
    setShowBulkActions(false);
  };

  // Sales Analytics Functions
  const handleViewSalesAnalytics = async (stock) => {
    try {
      setSalesLoading(true);
      setSelectedProductForSales(stock);
      
      const response = await apiService.getDetailedProductSalesAnalytics({
        productId: stock.productId._id || stock.productId, // Handle both populated and non-populated cases
        warehouseId: stock.warehouseId,
        period: salesPeriod,
        startDate: salesDateRange.startDate,
        endDate: salesDateRange.endDate
      });

      console.log('🔍 Sales Analytics API Response:', response);
      console.log('🔍 Product ID sent:', stock.productId._id || stock.productId);
      console.log('🔍 Period:', salesPeriod);

      if (response.success) {
        console.log('🔍 Sales Analytics Data:', response.data);
        setSalesAnalytics(response.data);
      } else {
        console.log('❌ Sales Analytics API Error:', response.message);
        setSalesAnalytics({});
      }
      
      setShowSalesModal(true);
    } catch (error) {
      console.error('Error loading detailed sales analytics:', error);
      setSalesAnalytics({});
      setShowSalesModal(true);
    } finally {
      setSalesLoading(false);
    }
  };

  // Function to refresh sales analytics with new period
  const refreshSalesAnalytics = async (newPeriod, customDateRange = null) => {
    if (!selectedProductForSales) return;
    
    try {
      setSalesLoading(true);
      setSalesPeriod(newPeriod);
      
      if (customDateRange) {
        setSalesDateRange(customDateRange);
      }
      
      const params = {
        productId: selectedProductForSales.productId._id || selectedProductForSales.productId, // Handle both populated and non-populated cases
        warehouseId: selectedProductForSales.warehouseId,
        period: newPeriod
      };
      
      if (customDateRange && customDateRange.startDate && customDateRange.endDate) {
        params.startDate = customDateRange.startDate;
        params.endDate = customDateRange.endDate;
      }
      
      const response = await apiService.getDetailedProductSalesAnalytics(params);

      console.log('🔍 Refresh Sales Analytics API Response:', response);
      console.log('🔍 Params sent:', params);

      if (response.success) {
        console.log('🔍 Refresh Sales Analytics Data:', response.data);
        setSalesAnalytics(response.data);
      } else {
        console.log('❌ Refresh Sales Analytics API Error:', response.message);
        setSalesAnalytics({});
      }
    } catch (error) {
      console.error('Error refreshing sales analytics:', error);
      setSalesAnalytics({});
    } finally {
      setSalesLoading(false);
    }
  };

  // Helper function to get product ID as string
  const getProductIdString = (productId) => {
    if (typeof productId === 'string') {
      return productId;
    }
    if (productId && typeof productId === 'object' && productId._id) {
      return productId._id;
    }
    return productId;
  };

  // Bulk Purchase Functions
  const handleProductSelect = (productId, isSelected) => {
    const productIdStr = getProductIdString(productId);
    const newSelected = new Set(selectedProducts);
    if (isSelected) {
      newSelected.add(productIdStr);
    } else {
      newSelected.delete(productIdStr);
    }
    setSelectedProducts(newSelected);
    setShowBulkActions(newSelected.size > 0);
  };

  const handleSelectAll = () => {
    if (selectedProducts.size === stockData.length) {
      setSelectedProducts(new Set());
      setShowBulkActions(false);
    } else {
      const allProductIds = stockData.map(item => getProductIdString(item.productId)).filter(Boolean);
      setSelectedProducts(new Set(allProductIds));
      setShowBulkActions(true);
    }
  };

  const handleBulkPurchase = () => {
    const selectedStockItems = stockData.filter(item => 
      selectedProducts.has(getProductIdString(item.productId))
    );
    
    // Navigate to Purchase Order Management with pre-selected products
    navigate('/sales-purchase/po-management', {
      state: {
        preSelectedProducts: selectedStockItems.map(item => {
          const productIdStr = getProductIdString(item.productId);
          const pendingKey = `${productIdStr}-${item.warehouseId}`;
          const pendingQty = pendingQuantities[pendingKey] || 0;
          
          return {
            productId: productIdStr,
            productCode: item.productCode,
            itemName: item.itemName,
            description: item.description,
            basePrice: item.basePrice,
            gst: item.gst,
            supplier: item.supplier,
            supplierId: item.supplierId,
            warehouseId: item.warehouseId,
            warehouse: item.warehouse,
            // Include pending quantity information for Purchase Order planning
            pendingQuantity: pendingQty,
            currentStock: item.netStock,
            suggestedQuantity: Math.max(
              calculateSuggestedOrder(item).quantity,
              pendingQty // Ensure we order at least enough to fulfill pending orders
            )
          };
        }),
        fromStock: true,
        hasPendingOrders: Object.values(pendingQuantities).some(qty => qty > 0)
      }
    });
  };

  // Purchase Wishlist Functions
  const loadWishlists = async () => {
    try {
      setWishlistLoading(true);
      const response = await apiService.getPurchaseWishlists();
      if (response.success) {
        setWishlists(response.data || []);
      } else {
        console.error('Failed to load wishlists:', response.message);
        setWishlists([]);
      }
    } catch (error) {
      console.error('Error loading wishlists:', error);
      setWishlists([]); // Ensure wishlists is always an array
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleCreateWishlist = async () => {
    if (!wishlistName.trim()) {
      alert('Please enter a wishlist name');
      return;
    }

    try {
      setWishlistLoading(true);
      const selectedStockItems = stockData.filter(item => 
        selectedProducts.has(getProductIdString(item.productId))
      );

      const wishlistData = {
        name: wishlistName.trim(),
        description: wishlistDescription.trim(),
        items: selectedStockItems.map(item => {
          const suggestion = calculateSuggestedOrder(item);
          return {
            productId: getProductIdString(item.productId),
            requestedQuantity: suggestion.quantity > 0 ? suggestion.quantity : 1,
            priority: suggestion.priority,
            notes: `Auto-suggested: ${suggestion.quantity} units`
          };
        })
      };

      const response = await apiService.createPurchaseWishlist(wishlistData);
      if (response.success) {
        await loadWishlists();
        setWishlistName("");
        setWishlistDescription("");
        setShowCreateWishlistModal(false);
        setSelectedProducts(new Set());
        setShowBulkActions(false);
        alert('Wishlist created successfully!');
      } else {
        alert('Failed to create wishlist: ' + response.message);
      }
    } catch (error) {
      console.error('Error creating wishlist:', error);
      alert('Failed to create wishlist');
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleAddToWishlist = async (wishlistId) => {
    try {
      setWishlistLoading(true);
      const selectedStockItems = stockData.filter(item => 
        selectedProducts.has(getProductIdString(item.productId))
      );

      const items = selectedStockItems.map(item => {
        const suggestion = calculateSuggestedOrder(item);
        return {
          productId: getProductIdString(item.productId),
          requestedQuantity: suggestion.quantity > 0 ? suggestion.quantity : 1,
          priority: suggestion.priority,
          notes: `Added from stock page`
        };
      });

      const response = await apiService.addToWishlist(wishlistId, items);
      if (response.success) {
        await loadWishlists();
        setSelectedProducts(new Set());
        setShowBulkActions(false);
        alert('Products added to wishlist successfully!');
      } else {
        alert('Failed to add to wishlist: ' + response.message);
      }
    } catch (error) {
      console.error('Error adding to wishlist:', error);
      alert('Failed to add to wishlist');
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleDeleteWishlist = async (wishlistId) => {
    if (!confirm('Are you sure you want to delete this wishlist?')) {
      return;
    }

    try {
      setWishlistLoading(true);
      const response = await apiService.deletePurchaseWishlist(wishlistId);
      if (response.success) {
        await loadWishlists();
        alert('Wishlist deleted successfully!');
      } else {
        alert('Failed to delete wishlist: ' + response.message);
      }
    } catch (error) {
      console.error('Error deleting wishlist:', error);
      alert('Failed to delete wishlist');
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleLoadWishlistToPO = (wishlist) => {
    // Navigate to Purchase Order Management with wishlist data
    navigate('/sales-purchase/po-management', {
      state: {
        fromWishlist: true,
        wishlistId: wishlist._id,
        wishlistName: wishlist.name,
        preSelectedProducts: wishlist.items.map(item => ({
          productId: item.productId,
          productCode: item.product?.productCode,
          itemName: item.product?.itemName,
          description: item.product?.description,
          basePrice: item.product?.basePrice,
          gst: item.product?.gst,
          requestedQuantity: item.requestedQuantity,
          priority: item.priority,
          notes: item.notes
        }))
      }
    });
  };

  // Quick add to wishlist with pending quantity
  const handleQuickAddToWishlist = async (stock, pendingQty) => {
    try {
      // If no wishlists exist, prompt to create one
      if (wishlists.length === 0) {
        const createNew = confirm('No wishlists found. Would you like to create a new wishlist?');
        if (createNew) {
          setShowCreateWishlistModal(true);
          // Store the stock item to add after wishlist is created
          sessionStorage.setItem('pendingWishlistItem', JSON.stringify({
            productId: stock.productId,
            quantity: pendingQty
          }));
        }
        return;
      }

      // Show modal to select wishlist with editable quantity
      const wishlistOptions = wishlists.map((w, i) => `${i + 1}. ${w.name}`).join('\n');
      const selection = prompt(
        `Select wishlist (enter number):\n${wishlistOptions}\n\nOr enter 0 to create new wishlist`,
        '1'
      );

      if (selection === null) return; // User cancelled

      const selectedIndex = parseInt(selection) - 1;

      if (selection === '0') {
        setShowCreateWishlistModal(true);
        sessionStorage.setItem('pendingWishlistItem', JSON.stringify({
          productId: stock.productId,
          quantity: pendingQty
        }));
        return;
      }

      if (selectedIndex < 0 || selectedIndex >= wishlists.length) {
        alert('Invalid selection');
        return;
      }

      const selectedWishlist = wishlists[selectedIndex];

      // Ask for quantity (default to pending quantity, but allow editing)
      const quantityInput = prompt(
        `Add to "${selectedWishlist.name}"\n\nProduct: ${stock.productName}\nPending Quantity: ${pendingQty}\n\nEnter quantity to add:`,
        pendingQty.toString()
      );

      if (quantityInput === null) return; // User cancelled

      const quantity = parseInt(quantityInput);
      if (isNaN(quantity) || quantity <= 0) {
        alert('Please enter a valid quantity');
        return;
      }

      setWishlistLoading(true);

      const response = await apiService.addItemToWishlist(selectedWishlist._id, {
        productId: stock.productId,
        requestedQuantity: quantity,
        priority: 'medium',
        notes: `Added from pending orders (${pendingQty} units pending)`
      });

      if (response.success) {
        alert(`Successfully added ${quantity} units of ${stock.productName} to "${selectedWishlist.name}"`);
        await loadWishlists(); // Refresh wishlists
      } else {
        alert('Failed to add to wishlist: ' + response.message);
      }
    } catch (error) {
      console.error('Error adding to wishlist:', error);
      alert('Error adding to wishlist: ' + error.message);
    } finally {
      setWishlistLoading(false);
    }
  };

  // View order details in modal
  const handleViewOrderDetails = (orderGroup) => {
    setSelectedOrderGroup(orderGroup);
    setShowOrderDetailsModal(true);
  };

  // Add all products from a specific order to wishlist
  const handleAddOrderToWishlist = async (orderGroup) => {
    try {
      // Check if wishlists is defined and has items
      if (!wishlists || wishlists.length === 0) {
        const createNew = confirm('No wishlists found. Would you like to create a new wishlist?');
        if (createNew) {
          setShowCreateWishlistModal(true);
          // Store order data for later
          sessionStorage.setItem('pendingOrderGroup', JSON.stringify(orderGroup));
        }
        return;
      }

      // Show modal to select wishlist
      const wishlistOptions = wishlists.map((w, i) => `${i + 1}. ${w.name}`).join('\n');
      const selection = prompt(
        `Add all ${orderGroup.products.length} products from order ${orderGroup.orderNumber} to wishlist:\n\n${wishlistOptions}\n\nOr enter 0 to create new wishlist`,
        '1'
      );

      if (selection === null) return; // User cancelled

      const selectedIndex = parseInt(selection) - 1;

      if (selection === '0') {
        setShowCreateWishlistModal(true);
        sessionStorage.setItem('pendingOrderGroup', JSON.stringify(orderGroup));
        return;
      }

      if (isNaN(selectedIndex) || selectedIndex < 0 || selectedIndex >= wishlists.length) {
        alert('Invalid selection');
        return;
      }

      const selectedWishlist = wishlists[selectedIndex];

      if (!selectedWishlist || !selectedWishlist._id) {
        alert('Invalid wishlist selected');
        return;
      }

      const confirmed = confirm(
        `Add all ${orderGroup.products.length} products from order ${orderGroup.orderNumber} to "${selectedWishlist.name}"?`
      );

      if (!confirmed) return;

      setWishlistLoading(true);

      let successCount = 0;
      let failCount = 0;
      const errors = [];

      for (const product of orderGroup.products) {
        try {
          console.log(`🔄 Adding to wishlist:`, {
            productId: product.productId,
            productName: product.productName,
            quantity: product.quantity
          });

          const response = await apiService.addItemToWishlist(selectedWishlist._id, {
            productId: product.productId,
            requestedQuantity: product.quantity,
            priority: 'high',
            notes: `From order ${orderGroup.orderNumber} (${orderGroup.dealerName || 'N/A'})`
          });

          console.log(`✅ Response for ${product.productName}:`, response);

          if (response.success) {
            successCount++;
          } else {
            failCount++;
            errors.push(`${product.productName}: ${response.message}`);
          }
        } catch (error) {
          console.error(`❌ Error adding ${product.productName}:`, error);
          failCount++;
          errors.push(`${product.productName}: ${error.message}`);
        }
      }

      await loadWishlists(); // Refresh wishlists

      let message = `Order ${orderGroup.orderNumber} - Add complete!\n\nSuccessfully added: ${successCount} products\nFailed: ${failCount} products\n\nWishlist: "${selectedWishlist.name}"`;
      
      if (errors.length > 0 && errors.length <= 3) {
        message += '\n\nErrors:\n' + errors.join('\n');
      } else if (errors.length > 3) {
        message += '\n\nShowing first 3 errors:\n' + errors.slice(0, 3).join('\n');
      }

      alert(message);
    } catch (error) {
      console.error('❌ Error adding order to wishlist:', error);
      alert('Error adding order to wishlist: ' + (error.message || 'Unknown error'));
    } finally {
      setWishlistLoading(false);
    }
  };

  // Add all pending items to wishlist
  const handleAddAllPendingToWishlist = async () => {
    try {
      if (Object.keys(pendingQuantitiesDetails).length === 0) {
        alert('No pending items to add');
        return;
      }

      // If no wishlists exist, prompt to create one
      if (wishlists.length === 0) {
        const createNew = confirm('No wishlists found. Would you like to create a new wishlist?');
        if (createNew) {
          setShowCreateWishlistModal(true);
        }
        return;
      }

      // Show modal to select wishlist
      const wishlistOptions = wishlists.map((w, i) => `${i + 1}. ${w.name}`).join('\n');
      const selection = prompt(
        `Add all ${Object.keys(pendingQuantitiesDetails).length} pending items to wishlist:\n\n${wishlistOptions}\n\nOr enter 0 to create new wishlist`,
        '1'
      );

      if (selection === null) return; // User cancelled

      const selectedIndex = parseInt(selection) - 1;

      if (selection === '0') {
        setShowCreateWishlistModal(true);
        return;
      }

      if (selectedIndex < 0 || selectedIndex >= wishlists.length) {
        alert('Invalid selection');
        return;
      }

      const selectedWishlist = wishlists[selectedIndex];

      const confirmed = confirm(
        `Add all ${Object.keys(pendingQuantitiesDetails).length} pending items to "${selectedWishlist.name}"?\n\nThis will add each product with its pending quantity.`
      );

      if (!confirmed) return;

      setWishlistLoading(true);

      let successCount = 0;
      let failCount = 0;
      const errors = [];

      for (const [key, item] of Object.entries(pendingQuantitiesDetails)) {
        try {
          console.log(`🔄 Adding to wishlist:`, {
            productId: item.productId,
            productName: item.productName,
            quantity: item.totalPendingQuantity
          });

          const response = await apiService.addItemToWishlist(selectedWishlist._id, {
            productId: item.productId,
            requestedQuantity: item.totalPendingQuantity,
            priority: 'high', // Set high priority for pending items
            notes: `Added from pending orders (${item.orders.length} orders, ${item.totalPendingQuantity} units total)`
          });

          console.log(`✅ Response for ${item.productName}:`, response);

          if (response.success) {
            successCount++;
          } else {
            failCount++;
            errors.push(`${item.productName}: ${response.message}`);
          }
        } catch (error) {
          console.error(`❌ Error adding ${item.productName}:`, error);
          failCount++;
          errors.push(`${item.productName}: ${error.message}`);
        }
      }

      await loadWishlists(); // Refresh wishlists

      let message = `Bulk add complete!\n\nSuccessfully added: ${successCount} items\nFailed: ${failCount} items\n\nWishlist: "${selectedWishlist.name}"`;
      
      if (errors.length > 0 && errors.length <= 5) {
        message += '\n\nErrors:\n' + errors.join('\n');
      } else if (errors.length > 5) {
        message += '\n\nShowing first 5 errors:\n' + errors.slice(0, 5).join('\n');
      }

      alert(message);
    } catch (error) {
      console.error('❌ Error adding all to wishlist:', error);
      alert('Error adding items to wishlist: ' + error.message);
    } finally {
      setWishlistLoading(false);
    }
  };

  const handleAutoAddLowStock = async () => {
    const lowStockItems = stockData.filter(item => isLowStock(item));
    
    if (lowStockItems.length === 0) {
      alert('No low stock items found');
      return;
    }

    const productIds = new Set(lowStockItems.map(item => getProductIdString(item.productId)));
    setSelectedProducts(productIds);
    setShowBulkActions(true);
    
    alert(`Selected ${lowStockItems.length} low stock items for purchase`);
  };

  // Search change handlers with useCallback
  const handleBrandSearchChange = useCallback((value) => {
    setBrandSearch(value);
  }, []);

  const handleCategorySearchChange = useCallback((value) => {
    setCategorySearch(value);
  }, []);

  const handleSubcategorySearchChange = useCallback((value) => {
    setSubcategorySearch(value);
  }, []);

  const handleExtendedSubcategorySearchChange = useCallback((value) => {
    setExtendedSubcategorySearch(value);
  }, []);

  const handleLevel2SearchChange = useCallback((value) => {
    setLevel2Search(value);
  }, []);
  const getFilteredBrands = React.useCallback(() => {
    return brands.filter(brand => 
      brand?.name?.toLowerCase().includes(brandSearch.toLowerCase())
    );
  }, [brands, brandSearch]);

  const getFilteredCategories = React.useCallback(() => {
    return categories.filter(category => {
      // If a brand is selected, only show categories that belong to it
      const brandMatch = !selectedBrand || (
        category?.brand === selectedBrand ||
        category?.brand?._id === selectedBrand ||
        category?.brand?.toString() === selectedBrand
      );
      const searchMatch = category?.name?.toLowerCase().includes(categorySearch.toLowerCase());
      return brandMatch && searchMatch;
    });
  }, [categories, categorySearch, selectedBrand]);

  const getFilteredSubcategories = React.useCallback(() => {
    return subcategories.filter(subcategory => {
      // If a category is selected, only show subcategories that belong to it
      const categoryMatch = !selectedCategory || (
        subcategory?.category === selectedCategory ||
        subcategory?.category?._id === selectedCategory ||
        subcategory?.category?.toString() === selectedCategory
      );
      const searchMatch = subcategory?.name?.toLowerCase().includes(subcategorySearch.toLowerCase());
      return categoryMatch && searchMatch;
    });
  }, [subcategories, subcategorySearch, selectedCategory]);

  const getFilteredExtendedSubcategories = React.useCallback(() => {
    return extendedSubcategories.filter(extendedSubcategory => 
      extendedSubcategory.name.toLowerCase().includes(extendedSubcategorySearch.toLowerCase())
    );
  }, [extendedSubcategories, extendedSubcategorySearch]);

  const getFilteredLevel2Options = React.useCallback(() => {
    return level2Options.filter(level2 => 
      level2.name.toLowerCase().includes(level2Search.toLowerCase())
    );
  }, [level2Options, level2Search]);

  return (
    <div className="max-w-full min-h-screen p-6 mx-auto bg-gray-50">
      {/* Header */}
      <div className="p-6 mb-6 bg-white rounded-lg shadow-md">
        <h1 className="flex items-center gap-3 mb-4 text-3xl font-bold text-gray-800">
          <FileText className="w-8 h-8 text-blue-600" />
          Stock Management
        </h1>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
          <div className="p-4 border border-blue-200 rounded-lg bg-blue-50">
            <h3 className="font-semibold text-blue-800">Total Products</h3>
            <p className="text-2xl font-bold text-blue-600">
              {stats.totalProducts}
            </p>
          </div>
          <div className="p-4 border border-green-200 rounded-lg bg-green-50">
            <h3 className="font-semibold text-green-800">Total Quantity</h3>
            <p className="text-2xl font-bold text-green-600">
              {stats.totalQuantity}
            </p>
          </div>
          <div className="p-4 border border-orange-200 rounded-lg bg-orange-50">
            <h3 className="font-semibold text-orange-800">Damaged Quantity</h3>
            <p className="text-2xl font-bold text-orange-600">
              {stats.damagedQuantity}
            </p>
          </div>
          <div className="p-4 border border-purple-200 rounded-lg bg-purple-50">
            <h3 className="font-semibold text-purple-800">Net Stock</h3>
            <p className="text-2xl font-bold text-purple-600">
              {stats.netStock}
            </p>
          </div>
          <div className="p-4 border border-red-200 rounded-lg bg-red-50">
            <h3 className="font-semibold text-red-800">Low Stock Items</h3>
            <p className="text-2xl font-bold text-red-600">
              {stats.lowStockItems}
            </p>
          </div>
          <div className="p-4 border border-yellow-200 rounded-lg bg-yellow-50">
            <h3 className="font-semibold text-yellow-800">Pending Orders</h3>
            <p className="text-2xl font-bold text-yellow-600">
              {Object.values(pendingQuantities).reduce((sum, qty) => sum + qty, 0)}
            </p>
            <p className="text-xs text-yellow-600 mt-1">
              From out-of-stock orders
            </p>
          </div>
        </div>
      </div>

      {/* Pending Quantities Section - Grouped by Sales Order */}
      {Object.keys(pendingQuantitiesDetails).length > 0 && (() => {
        // Group products by sales order
        const orderGroups = {};
        
        Object.entries(pendingQuantitiesDetails).forEach(([key, item]) => {
          item.orders.forEach(order => {
            if (!orderGroups[order.orderNumber]) {
              orderGroups[order.orderNumber] = {
                orderNumber: order.orderNumber,
                orderId: order.orderId,
                dealerName: order.dealerName,
                products: []
              };
            }
            
            // Check if product already exists in this order group
            const existingProduct = orderGroups[order.orderNumber].products.find(
              p => p.productId === item.productId
            );
            
            if (!existingProduct) {
              orderGroups[order.orderNumber].products.push({
                productId: item.productId,
                productName: item.productName,
                productCode: item.productCode,
                warehouseId: item.warehouseId,
                warehouseName: item.warehouseName,
                quantity: order.quantity
              });
            }
          });
        });

        return (
          <div className="p-4 mb-6 bg-white rounded-lg shadow-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-orange-800">
                📋 Pending Quantities from Out-of-Stock Orders
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAddAllPendingToWishlist}
                  className="flex items-center gap-2 px-3 py-1 text-blue-600 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 transition duration-200 text-sm"
                  disabled={pendingQuantitiesLoading || Object.keys(pendingQuantitiesDetails).length === 0}
                  title="Add all pending items to wishlist"
                >
                  <BookmarkPlus className="w-4 h-4" />
                  Add All to Wishlist
                </button>
                <button
                  onClick={loadPendingQuantities}
                  className="flex items-center gap-2 px-3 py-1 text-orange-600 bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 transition duration-200 text-sm"
                  disabled={pendingQuantitiesLoading}
                >
                  {pendingQuantitiesLoading ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-orange-600"></div>
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  Refresh
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.values(orderGroups).map((orderGroup) => (
                <PendingOrderCard 
                  key={orderGroup.orderNumber}
                  orderGroup={orderGroup}
                  onAddToWishlist={handleQuickAddToWishlist}
                  onAddOrderToWishlist={handleAddOrderToWishlist}
                  onViewDetails={handleViewOrderDetails}
                />
              ))}
            </div>
            <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center gap-2 text-yellow-800 text-sm">
                <AlertTriangle size={16} />
                <span>
                  These quantities are pending from out-of-stock sales orders. 
                  Create purchase orders to fulfill these requirements.
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Action Buttons */}
      <div className="p-4 mb-6 bg-white rounded-lg shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex gap-3 flex-1 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search Stock... (Ctrl+F)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full py-2 pl-10 pr-4 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={selectedWarehouse}
              onChange={(e) => {
                setSelectedWarehouse(e.target.value);
                setCurrentPage(1);
              }}
              className="px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Warehouses</option>
              {warehouses.map((warehouse) => (
                <option key={warehouse._id} value={warehouse._id}>
                  {warehouse.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            {showBulkActions && (
              <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 rounded-lg border border-blue-200">
                <span className="text-sm font-medium text-blue-800">
                  {selectedProducts.size} selected
                </span>
                <button
                  onClick={handleBulkPurchase}
                  className="flex items-center gap-2 px-3 py-1 text-white bg-blue-600 rounded-md hover:bg-blue-700 text-sm"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Create Purchase Order
                </button>
                <div className="relative">
                  <button
                    onClick={() => setShowWishlistModal(!showWishlistModal)}
                    className="flex items-center gap-2 px-3 py-1 text-blue-600 bg-white border border-blue-600 rounded-md hover:bg-blue-50 text-sm"
                  >
                    <BookmarkPlus className="w-4 h-4" />
                    Add to Wishlist
                  </button>
                  {showWishlistModal && (
                    <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                      <div className="p-3">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="font-medium text-gray-800">Add to Wishlist</h4>
                          <button
                            onClick={() => setShowWishlistModal(false)}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <div className="space-y-2 max-h-40 overflow-y-auto">
                          {wishlists.length === 0 ? (
                            <p className="text-sm text-gray-500">No wishlists found</p>
                          ) : (
                            wishlists.map(wishlist => (
                              <button
                                key={wishlist._id}
                                onClick={() => {
                                  handleAddToWishlist(wishlist._id);
                                  setShowWishlistModal(false);
                                }}
                                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 rounded border"
                                disabled={wishlistLoading}
                              >
                                <div className="font-medium">{wishlist.name}</div>
                                <div className="text-xs text-gray-500">
                                  {wishlist.items?.length || 0} items
                                </div>
                              </button>
                            ))
                          )}
                        </div>
                        <div className="border-t pt-2 mt-2">
                          <button
                            onClick={() => {
                              setShowWishlistModal(false);
                              setShowCreateWishlistModal(true);
                            }}
                            className="w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded"
                          >
                            <Plus className="w-4 h-4 inline mr-2" />
                            Create New Wishlist
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    setSelectedProducts(new Set());
                    setShowBulkActions(false);
                  }}
                  className="text-blue-600 hover:text-blue-800 text-sm"
                >
                  Clear
                </button>
              </div>
            )}
            <button
              onClick={exportToExcel}
              className="flex items-center gap-2 px-4 py-2 text-white transition duration-200 bg-green-600 rounded-md hover:bg-green-700"
              disabled={loading}
            >
              <Download className="w-5 h-5" />
              Export to Excel
            </button>
            <button
              onClick={() => setShowAdjustmentModal(true)}
              className="flex items-center gap-2 px-4 py-2 text-white transition duration-200 bg-blue-600 rounded-md hover:bg-blue-700"
            >
              <Plus className="w-5 h-5" />
              Manual Adjustment
            </button>
            <button
              onClick={loadPendingQuantities}
              className="flex items-center gap-2 px-4 py-2 text-orange-600 bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 transition duration-200"
              disabled={pendingQuantitiesLoading}
              title="Refresh pending quantities from out-of-stock orders"
            >
              {pendingQuantitiesLoading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-orange-600"></div>
              ) : (
                <RefreshCw className="w-5 h-5" />
              )}
              Refresh Pending
            </button>
          </div>
        </div>

        {/* Hierarchical Filters */}
        <div className="border-t pt-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-gray-800">Advanced Filters</h3>
            <div className="flex items-center gap-2">
              {hierarchicalDataError && (
                <button
                  onClick={loadHierarchicalData}
                  className="px-3 py-1 text-sm text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={hierarchicalDataLoading}
                >
                  {hierarchicalDataLoading ? '⟳ Retrying...' : '🔄 Retry'}
                </button>
              )}
              <button
                onClick={clearAllFilters}
                className="px-3 py-1 text-sm text-red-600 bg-red-50 rounded-md hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-500"
              >
                Clear All Filters
              </button>
            </div>
          </div>
          
          {hierarchicalDataError && (
            <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
              <div className="flex items-center gap-2 text-yellow-800">
                <span>⚠️</span>
                <span className="text-sm">
                  Failed to load filter options. Please check your connection and try again.
                </span>
              </div>
            </div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {/* Brand Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Brand</label>
              <SearchableDropdown
                key="brand-filter"
                placeholder="Search brands..."
                searchValue={brandSearch}
                onSearchChange={handleBrandSearchChange}
                selectedValue={selectedBrand}
                onSelect={handleBrandSelect}
                onClear={clearBrandFilter}
                options={brands}
                showDropdown={showBrandDropdown}
                setShowDropdown={setShowBrandDropdown}
                getFilteredOptions={getFilteredBrands}
                dropdownRef={brandDropdownRef}
                loading={hierarchicalDataLoading}
              />
            </div>

            {/* Category Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
              <SearchableDropdown
                key="category-filter"
                placeholder="Search categories..."
                searchValue={categorySearch}
                onSearchChange={handleCategorySearchChange}
                selectedValue={selectedCategory}
                onSelect={handleCategorySelect}
                onClear={clearCategoryFilter}
                options={categories}
                showDropdown={showCategoryDropdown}
                setShowDropdown={setShowCategoryDropdown}
                getFilteredOptions={getFilteredCategories}
                dropdownRef={categoryDropdownRef}
                loading={hierarchicalDataLoading}
              />
            </div>

            {/* Subcategory Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subcategory</label>
              <SearchableDropdown
                key="subcategory-filter"
                placeholder="Search subcategories..."
                searchValue={subcategorySearch}
                onSearchChange={handleSubcategorySearchChange}
                selectedValue={selectedSubcategory}
                onSelect={handleSubcategorySelect}
                onClear={clearSubcategoryFilter}
                options={subcategories}
                showDropdown={showSubcategoryDropdown}
                setShowDropdown={setShowSubcategoryDropdown}
                getFilteredOptions={getFilteredSubcategories}
                dropdownRef={subcategoryDropdownRef}
                loading={hierarchicalDataLoading}
              />
            </div>

            {/* Extended Subcategory Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Extended Level 1</label>
              <SearchableDropdown
                key="extended-subcategory-filter"
                placeholder="Search extended level 1..."
                searchValue={extendedSubcategorySearch}
                onSearchChange={handleExtendedSubcategorySearchChange}
                selectedValue={selectedExtendedSubcategory}
                onSelect={handleExtendedSubcategorySelect}
                onClear={clearExtendedSubcategoryFilter}
                options={extendedSubcategories}
                showDropdown={showExtendedSubcategoryDropdown}
                setShowDropdown={setShowExtendedSubcategoryDropdown}
                getFilteredOptions={getFilteredExtendedSubcategories}
                dropdownRef={extendedSubcategoryDropdownRef}
                loading={hierarchicalDataLoading}
              />
            </div>

            {/* Level 2 Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Extended Level 2</label>
              <SearchableDropdown
                key="level2-filter"
                placeholder="Search extended level 2..."
                searchValue={level2Search}
                onSearchChange={handleLevel2SearchChange}
                selectedValue={selectedLevel2}
                onSelect={handleLevel2Select}
                onClear={clearLevel2Filter}
                options={level2Options}
                showDropdown={showLevel2Dropdown}
                setShowDropdown={setShowLevel2Dropdown}
                getFilteredOptions={getFilteredLevel2Options}
                dropdownRef={level2DropdownRef}
                loading={hierarchicalDataLoading}
              />
            </div>
          </div>

          {/* Active Filters Display */}
          {(selectedBrand || selectedCategory || selectedSubcategory || selectedExtendedSubcategory || selectedLevel2) && (
            <div className="mt-4 p-3 bg-blue-50 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm font-medium text-blue-800">Active Filters:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedBrand && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                    Brand: {brands.find(b => b._id === selectedBrand)?.name}
                    <button onClick={clearBrandFilter} className="ml-1 text-blue-600 hover:text-blue-800">×</button>
                  </span>
                )}
                {selectedCategory && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 text-green-800 rounded-full text-sm">
                    Category: {categories.find(c => c._id === selectedCategory)?.name}
                    <button onClick={clearCategoryFilter} className="ml-1 text-green-600 hover:text-green-800">×</button>
                  </span>
                )}
                {selectedSubcategory && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-sm">
                    Subcategory: {subcategories.find(s => s._id === selectedSubcategory)?.name}
                    <button onClick={clearSubcategoryFilter} className="ml-1 text-purple-600 hover:text-purple-800">×</button>
                  </span>
                )}
                {selectedExtendedSubcategory && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-orange-100 text-orange-800 rounded-full text-sm">
                    Extended L1: {extendedSubcategories.find(e => e._id === selectedExtendedSubcategory)?.name}
                    <button onClick={clearExtendedSubcategoryFilter} className="ml-1 text-orange-600 hover:text-orange-800">×</button>
                  </span>
                )}
                {selectedLevel2 && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 bg-red-100 text-red-800 rounded-full text-sm">
                    Extended L2: {level2Options.find(l => l._id === selectedLevel2)?.name}
                    <button onClick={clearLevel2Filter} className="ml-1 text-red-600 hover:text-red-800">×</button>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Purchase Wishlists Section */}
      <div className="mb-6 bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-gray-800">Purchase Wishlists</h3>
            <span className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full">
              {wishlists.length} lists
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAutoAddLowStock}
              className="flex items-center gap-2 px-3 py-2 text-orange-600 bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 text-sm"
            >
              <AlertTriangle className="w-4 h-4" />
              Select Low Stock Items
            </button>
            <button
              onClick={() => setShowCreateWishlistModal(true)}
              className="flex items-center gap-2 px-3 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 text-sm"
            >
              <Plus className="w-4 h-4" />
              New Wishlist
            </button>
          </div>
        </div>

        {wishlistLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">Loading wishlists...</span>
          </div>
        ) : wishlists.length === 0 ? (
          <div className="text-center py-8">
            <Bookmark className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p className="text-lg text-gray-500 mb-2">No Purchase Wishlists</p>
            <p className="text-sm text-gray-400 mb-4">
              Create wishlists to save products you want to purchase later
            </p>
            <button
              onClick={() => setShowCreateWishlistModal(true)}
              className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 mx-auto"
            >
              <Plus className="w-4 h-4" />
              Create Your First Wishlist
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {wishlists.map(wishlist => (
              <div key={wishlist._id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="font-semibold text-gray-800">{wishlist.name}</h4>
                    {wishlist.description && (
                      <p className="text-sm text-gray-600 mt-1">{wishlist.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setEditingWishlist(wishlist)}
                      className="text-gray-400 hover:text-blue-600"
                      title="Edit Wishlist"
                    >
                      <Edit3 size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteWishlist(wishlist._id)}
                      className="text-gray-400 hover:text-red-600"
                      title="Delete Wishlist"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between text-sm text-gray-600 mb-3">
                  <span>{wishlist.items?.length || 0} products</span>
                  <span>
                    {wishlist.lastUpdated ? 
                      `Updated ${new Date(wishlist.lastUpdated).toLocaleDateString()}` : 
                      'New'
                    }
                  </span>
                </div>

                {wishlist.totalEstimatedCost && (
                  <div className="text-sm font-medium text-green-600 mb-3">
                    Est. Cost: ₹{wishlist.totalEstimatedCost.toLocaleString()}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={() => handleLoadWishlistToPO(wishlist)}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 text-sm"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    Create PO
                  </button>
                  <button
                    onClick={() => setSelectedWishlist(wishlist)}
                    className="px-3 py-2 text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 text-sm"
                  >
                    View
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Stock Table */}
      <div className="overflow-hidden bg-white rounded-lg shadow-md">
        {loading && (
          <div className="p-4 text-center">Loading stock data...</div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-4 py-3 font-semibold text-left border border-gray-300">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSelectAll}
                      className="text-blue-600 hover:text-blue-800"
                      title={selectedProducts.size === stockData.length ? "Deselect All" : "Select All"}
                    >
                      {selectedProducts.size === stockData.length ? 
                        <CheckSquare size={18} /> : 
                        <Square size={18} />
                      }
                    </button>
                    Select
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold text-left border border-gray-300">
                  Product Code
                </th>
                <th className="px-4 py-3 font-semibold text-left border border-gray-300">
                  HSN Code
                </th>
                <th className="px-4 py-3 font-semibold text-left border border-gray-300">
                  Product
                </th>
                <th className="px-4 py-3 font-semibold text-left border border-gray-300">
                  Description
                </th>
                <th className="px-4 py-3 font-semibold text-left border border-gray-300">
                  Supplier
                </th>
                <th className="px-4 py-3 font-semibold text-left border border-gray-300">
                  Warehouse
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  <div className="flex flex-col items-center">
                    <span>Avg Purchase Price</span>
                    <span className="text-xs font-normal text-gray-500">(Weighted Avg)</span>
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  GST (%)
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  <div className="flex flex-col items-center">
                    <span>Total Stock Value</span>
                    <span className="text-xs font-normal text-gray-500">(Qty × Avg Price)</span>
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  Total Quantity
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  Damaged Quantity
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  Blocked Quantity
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  <div className="flex items-center justify-center gap-1">
                    <div className="flex flex-col items-center">
                      <span>GRN Available</span>
                      <span className="text-xs font-normal text-gray-500">(GRN - Delivered)</span>
                    </div>
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  Min Stock Level
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  Stock Status
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  Net Stock
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  <div className="flex items-center justify-center gap-1">
                    <AlertTriangle size={16} className="text-orange-500" />
                    Pending Quantity
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  <div className="flex items-center justify-center gap-1">
                    <TrendingUp size={16} />
                    <div className="flex flex-col items-center">
                      <span>30-Day Sales</span>
                      <span className="text-xs font-normal text-gray-500">(Delivered Only)</span>
                    </div>
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  <div className="flex items-center justify-center gap-1">
                    <ShoppingCart size={16} />
                    Suggested Order
                  </div>
                </th>
                <th className="px-4 py-3 font-semibold text-center border border-gray-300">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {stockData.length === 0 ? (
                <tr>
                  <td colSpan="20" className="py-8 text-center text-gray-500">
                    <FileText className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                    <p className="text-lg">No stock found</p>
                  </td>
                </tr>
              ) : (
                stockData.map((stock, index) => {
                  const productIdStr = getProductIdString(stock.productId);
                  return (
                  <tr 
                    key={index} 
                    className={`hover:bg-gray-50 ${
                      isLowStock(stock) ? 'bg-red-50 border-l-4 border-l-red-500' : ''
                    } ${selectedProducts.has(productIdStr) ? 'bg-blue-50' : ''}`}
                  >
                    <td className="px-4 py-3 text-center border border-gray-300">
                      <button
                        onClick={() => handleProductSelect(stock.productId, !selectedProducts.has(productIdStr))}
                        className="text-blue-600 hover:text-blue-800"
                      >
                        {selectedProducts.has(productIdStr) ? 
                          <CheckSquare size={18} /> : 
                          <Square size={18} />
                        }
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm border border-gray-300">
                      <div className="flex items-center gap-2">
                        {stock.productCode}
                        {isLowStock(stock) && (
                          <AlertTriangle className="w-4 h-4 text-red-500" title="Low Stock" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-sm border border-gray-300">
                      {stock.hsnCode}
                    </td>
                    <td className="px-4 py-3 border border-gray-300">
                      {stock.itemName}
                    </td>
                    <td className="max-w-xs px-4 py-3 truncate border border-gray-300">
                      {stock.description}
                    </td>
                    <td className="px-4 py-3 border border-gray-300">
                      {stock.supplier}
                    </td>
                    <td className="px-4 py-3 border border-gray-300">
                      {stock.warehouse}
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      ₹{stock.basePrice?.toLocaleString() || 0}
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      {stock.gst || 0}%
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      ₹{stock.totalPrice?.toLocaleString() || 0}
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      {stock.totalQty}
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      <span
                        className={`font-medium ${
                          stock.damagedQty > 0 ? "text-red-600" : "text-gray-600"
                        }`}
                      >
                        {stock.damagedQty}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      <span
                        className={`font-medium ${
                          (stock.blockedQty || 0) > 0 ? "text-orange-600" : "text-gray-600"
                        }`}
                        title={`Blocked: ${stock.blockedQty || 0} units`}
                      >
                        {stock.blockedQty || 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      <span
                        className={`font-medium ${
                          (stock.grnAvailableQty || 0) > 0 ? "text-blue-600" : "text-gray-600"
                        }`}
                        title={`GRN Available: ${stock.grnAvailableQty || 0} units (GRN IN - Delivered OUT)`}
                      >
                        {stock.grnAvailableQty || 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      <span className={`font-medium ${
                        isLowStock(stock) ? 'text-red-600' : 'text-gray-600'
                      }`}>
                        {stock.minStockLevel || 'N/A'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      {(() => {
                        const status = getStockStatus(stock);
                        return (
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${status.color}`}>
                            {status.label}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 font-semibold text-center border border-gray-300">
                      <span className={`${
                        isLowStock(stock) ? 'text-red-600' : 'text-green-600'
                      }`}>
                        {stock.netStock}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      {(() => {
                        const pendingKey = `${stock.productId}-${stock.warehouseId}`;
                        const pendingQty = pendingQuantities[pendingKey] || 0;
                        
                        // Debug logging
                        if (index === 0) {
                          console.log('🔍 First stock item:', {
                            productId: stock.productId,
                            warehouseId: stock.warehouseId,
                            pendingKey,
                            pendingQty,
                            allPendingKeys: Object.keys(pendingQuantities)
                          });
                        }
                        
                        return (
                          <div className="flex items-center justify-center gap-2">
                            {pendingQty > 0 ? (
                              <>
                                <div className="flex items-center gap-1">
                                  <span className="font-medium text-orange-600">
                                    {pendingQty}
                                  </span>
                                  <AlertTriangle size={14} className="text-orange-500" title="Pending from out-of-stock orders" />
                                </div>
                                <button
                                  onClick={() => handleQuickAddToWishlist(stock, pendingQty)}
                                  className="p-1 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded transition-colors"
                                  title={`Quick add ${pendingQty} units to wishlist`}
                                >
                                  <BookmarkPlus size={16} />
                                </button>
                              </>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      <div className="flex items-center justify-center">
                        <span className="text-blue-600 font-medium">
                          {salesData[stock.productId] || 0}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      {(() => {
                        const suggestion = calculateSuggestedOrder(stock);
                        const priorityColors = {
                          urgent: 'text-red-600 bg-red-50',
                          high: 'text-orange-600 bg-orange-50',
                          medium: 'text-yellow-600 bg-yellow-50',
                          normal: 'text-green-600 bg-green-50'
                        };
                        
                        return (
                          <div className="space-y-1">
                            <div className={`inline-flex px-2 py-1 text-xs font-semibold rounded ${priorityColors[suggestion.priority]}`}>
                              {suggestion.quantity > 0 ? `${suggestion.quantity} units` : 'No order needed'}
                            </div>
                            {suggestion.quantity > 0 && (
                              <div className="text-xs text-gray-500">
                                {suggestion.daysUntilStockout < 30 ? 
                                  `${suggestion.daysUntilStockout} days left` : 
                                  'Stock sufficient'
                                }
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 text-center border border-gray-300">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => handleViewDetails(stock)}
                          className="text-blue-600 hover:text-blue-900"
                          disabled={loading}
                          title="View Stock Details"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => handleViewSalesAnalytics(stock)}
                          className="text-green-600 hover:text-green-900"
                          disabled={loading}
                          title="View Sales Analytics"
                        >
                          <BarChart3 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
                })
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {stockData.length > 0 && renderPagination()}
      </div>

      {/* View Stock Details Modal */}
      {viewModal && selectedStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-800">
                  Stock Details - {selectedStock.productCode}
                </h2>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleViewDetails(selectedStock)}
                    className="px-4 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 font-medium"
                    disabled={loading}
                  >
                    🔄 Refresh
                  </button>
                  <button
                    onClick={() => setViewModal(false)}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    <ChevronLeft size={24} />
                  </button>
                </div>
              </div>

              {/* Stock Summary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-blue-800 mb-3">Product Information</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium">Product Code:</span>
                      <span className="font-bold text-blue-600">{selectedStock.productCode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Item Name:</span>
                      <span>{selectedStock.itemName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">HSN Code:</span>
                      <span>{selectedStock.hsnCode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Description:</span>
                      <span className="text-right">{selectedStock.description || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Base Price:</span>
                      <span>₹{selectedStock.basePrice?.toLocaleString() || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">GST:</span>
                      <span>{selectedStock.gst || 0}%</span>
                    </div>
                  </div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-green-800 mb-3">Stock Summary</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium">Warehouse:</span>
                      <span>{selectedStock.warehouse || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Supplier:</span>
                      <span>{selectedStock.supplier || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Total Quantity:</span>
                      <span className="font-bold">{selectedStock.totalQty || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Damaged Quantity:</span>
                      <span className="font-bold text-red-600">{selectedStock.damagedQty || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Blocked Quantity:</span>
                      <span className="font-bold">{selectedStock.blockedQty || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">GRN Available:</span>
                      <span className="font-bold text-blue-600" title="GRN IN - Delivered OUT">
                        {selectedStock.grnAvailableQty || 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Net Stock:</span>
                      <span className={`font-bold ${
                        isLowStock(selectedStock) ? 'text-red-600' : 'text-green-600'
                      }`}>
                        {selectedStock.netStock || 0}
                      </span>
                    </div>
                    {selectedStock.minStockLevel && (
                      <div className="flex justify-between">
                        <span className="font-medium">Min Stock Level:</span>
                        <span className={`font-bold ${
                          isLowStock(selectedStock) ? 'text-red-600' : 'text-gray-600'
                        }`}>
                          {selectedStock.minStockLevel}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="font-medium">Total Stock Value:</span>
                      <span className="font-bold">₹{selectedStock.totalPrice?.toLocaleString() || 0}</span>
                    </div>
                    <div className="text-xs text-gray-500 text-right">
                      (Calculated as: {selectedStock.totalQty || 0} qty × ₹{selectedStock.basePrice?.toLocaleString() || 0} avg price)
                    </div>
                  </div>
                </div>
              </div>

              {/* Stock Details Tabs */}
              <div className="mb-6">
                {/* Tab Navigation */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
                    <button
                      onClick={() => setActiveDetailsTab("history")}
                      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                        activeDetailsTab === "history"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      📊 Movement History
                    </button>
                    <button
                      onClick={() => setActiveDetailsTab("adjustments")}
                      className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                        activeDetailsTab === "adjustments"
                          ? "bg-white text-blue-600 shadow-sm"
                          : "text-gray-600 hover:text-gray-900"
                      }`}
                    >
                      🔧 Manual Adjustments
                      {stockAdjustments.length > 0 && (
                        <span className="ml-2 px-2 py-1 text-xs bg-blue-100 text-blue-600 rounded-full">
                          {stockAdjustments.length}
                        </span>
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-sm text-gray-600">
                      {activeDetailsTab === "history" 
                        ? `${historyTotalRecords} movement${historyTotalRecords !== 1 ? 's' : ''} found`
                        : `${stockAdjustments.length} adjustment${stockAdjustments.length !== 1 ? 's' : ''} found`
                      }
                    </div>
                    <button
                      onClick={() => activeDetailsTab === "history" 
                        ? loadStockHistory(historyCurrentPage, selectedWarehouseForHistory)
                        : handleViewDetails(selectedStock)
                      }
                      disabled={historyLoading}
                      className="flex items-center px-3 py-1 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <svg className={`w-4 h-4 mr-2 ${historyLoading ? 'animate-spin' : ''}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Refresh
                    </button>
                  </div>
                </div>

                {/* Tab Content */}
                {activeDetailsTab === "history" ? (
                  <div>
                    {/* Stock Movement History Tab */}
                    <div className="overflow-x-auto">
                      <table className="min-w-full border border-gray-300 rounded-lg">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">Date</th>
                            <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">Type</th>
                            <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">Reference No</th>
                            <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">Quantity In</th>
                            <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">Quantity Out</th>
                            <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">Balance</th>
                            <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white">
                      {historyLoading ? (
                        <tr>
                          <td colSpan="7" className="px-4 py-8 text-center">
                            <div className="flex items-center justify-center">
                              <svg className="w-6 h-6 mr-3 text-blue-600 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                              Loading movements...
                            </div>
                          </td>
                        </tr>
                      ) : stockHistory.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="px-4 py-8 text-center text-gray-500">
                            <div className="flex flex-col items-center gap-2">
                              <FileText className="w-8 h-8 text-gray-400" />
                              <span>No stock movement history found</span>
                              <span className="text-sm text-gray-400">
                                Stock movements are created when GRNs are processed or stock adjustments are made.
                              </span>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        stockHistory.map((movement, index) => (
                          <tr key={index} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm border-b border-gray-200">
                              {movement.date ? new Date(movement.date).toLocaleDateString() : 'N/A'}
                            </td>
                            <td className="px-4 py-3 text-sm border-b border-gray-200">
                              <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                movement.type === 'IN' ? 'bg-green-100 text-green-800' :
                                movement.type === 'OUT' ? 'bg-red-100 text-red-800' :
                                'bg-gray-100 text-gray-800'
                              }`}>
                                {movement.type || 'N/A'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm border-b border-gray-200 font-mono">
                              {movement.referenceNo || 'N/A'}
                            </td>
                            <td className="px-4 py-3 text-sm border-b border-gray-200 text-center">
                              {movement.type === 'IN' ? (movement.quantity || 0) : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm border-b border-gray-200 text-center">
                              {movement.type === 'OUT' ? (movement.quantity || 0) : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm border-b border-gray-200 text-center font-semibold">
                              {movement.balance || 0}
                            </td>
                            <td className="px-4 py-3 text-sm border-b border-gray-200">
                              <div>{movement.remarks || 'N/A'}</div>
                              {movement.dealerName && (
                                <div className="text-xs text-blue-600 font-medium mt-0.5">
                                  👤 {movement.dealerName}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                {historyTotalPages > 1 && (
                  <div className="flex items-center justify-between px-4 py-4 bg-white border-t border-gray-200 mt-4">
                    <div className="flex items-center text-sm text-gray-700">
                      <span>
                        Showing {((historyCurrentPage - 1) * 10) + 1} to {Math.min(historyCurrentPage * 10, historyTotalRecords)} of {historyTotalRecords} movements
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => {
                          const newPage = historyCurrentPage - 1;
                          setHistoryCurrentPage(newPage);
                          loadStockHistory(newPage, selectedWarehouseForHistory);
                        }}
                        disabled={historyCurrentPage === 1 || historyLoading}
                        className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Previous
                      </button>
                      
                      {/* Page Numbers */}
                      <div className="flex space-x-1">
                        {Array.from({ length: Math.min(5, historyTotalPages) }, (_, i) => {
                          let pageNum;
                          if (historyTotalPages <= 5) {
                            pageNum = i + 1;
                          } else if (historyCurrentPage <= 3) {
                            pageNum = i + 1;
                          } else if (historyCurrentPage >= historyTotalPages - 2) {
                            pageNum = historyTotalPages - 4 + i;
                          } else {
                            pageNum = historyCurrentPage - 2 + i;
                          }
                          
                          return (
                            <button
                              key={pageNum}
                              onClick={() => {
                                setHistoryCurrentPage(pageNum);
                                loadStockHistory(pageNum, selectedWarehouseForHistory);
                              }}
                              disabled={historyLoading}
                              className={`px-3 py-2 text-sm font-medium rounded-md ${
                                pageNum === historyCurrentPage
                                  ? 'bg-blue-600 text-white'
                                  : 'text-gray-500 bg-white border border-gray-300 hover:bg-gray-50'
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                      </div>
                      
                      <button
                        onClick={() => {
                          const newPage = historyCurrentPage + 1;
                          setHistoryCurrentPage(newPage);
                          loadStockHistory(newPage, selectedWarehouseForHistory);
                        }}
                        disabled={historyCurrentPage === historyTotalPages || historyLoading}
                        className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
                  </div>
                ) : (
                  <div>
                    {/* Manual Adjustments Tab */}
                    {stockAdjustments.length === 0 ? (
                      <div className="text-center py-12">
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
                            <span className="text-2xl">🔧</span>
                          </div>
                          <div>
                            <h4 className="text-lg font-medium text-gray-900 mb-2">No Manual Adjustments</h4>
                            <p className="text-gray-500 max-w-md">
                              No manual stock adjustments have been made for this product in this warehouse.
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full border border-gray-300 rounded-lg">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                                Adjustment No
                              </th>
                              <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                                Date
                              </th>
                              <th className="px-4 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b border-gray-300">
                                Type
                              </th>
                              <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                                Reason
                              </th>
                              <th className="px-4 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b border-gray-300">
                                Quantity
                              </th>
                              <th className="px-4 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b border-gray-300">
                                Value
                              </th>
                              <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                                Created By
                              </th>
                              <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                                Remarks
                              </th>
                            </tr>
                          </thead>
                          <tbody className="bg-white">
                            {stockAdjustments.map((adjustment, index) => (
                              <tr key={adjustment._id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                <td className="px-4 py-3 text-sm border-b border-gray-200">
                                  <span className="font-mono text-blue-600">{adjustment.adjustmentNo}</span>
                                </td>
                                <td className="px-4 py-3 text-sm border-b border-gray-200">
                                  {new Date(adjustment.adjustmentDate).toLocaleDateString('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric'
                                  })}
                                </td>
                                <td className="px-4 py-3 text-sm border-b border-gray-200 text-center">
                                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                    adjustment.adjustmentType === 'ADD' 
                                      ? 'bg-green-100 text-green-800' 
                                      : 'bg-red-100 text-red-800'
                                  }`}>
                                    {adjustment.adjustmentType === 'ADD' ? '+ ADD' : '- REMOVE'}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-sm border-b border-gray-200">
                                  <span className="font-medium">{adjustment.reason}</span>
                                </td>
                                <td className="px-4 py-3 text-sm border-b border-gray-200 text-center">
                                  <span className={`font-bold ${
                                    adjustment.adjustmentType === 'ADD' ? 'text-green-600' : 'text-red-600'
                                  }`}>
                                    {adjustment.adjustmentType === 'ADD' ? '+' : '-'}{adjustment.totalQuantity}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-sm border-b border-gray-200 text-center">
                                  <span className="font-medium">₹{adjustment.totalValue?.toLocaleString() || 0}</span>
                                </td>
                                <td className="px-4 py-3 text-sm border-b border-gray-200">
                                  {adjustment.createdBy?.name || 'Unknown'}
                                </td>
                                <td className="px-4 py-3 text-sm border-b border-gray-200">
                                  <div className="max-w-xs">
                                    {adjustment.remarks || 'No remarks'}
                                    {adjustment.items?.[0]?.remarks && (
                                      <div className="text-xs text-gray-500 mt-1">
                                        Item: {adjustment.items[0].remarks}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Low Stock Alert */}
              {isLowStock(selectedStock) && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="w-6 h-6 text-red-500" />
                    <div>
                      <h4 className="font-semibold text-red-800">Low Stock Alert!</h4>
                      <p className="text-red-700">
                        Current stock ({selectedStock.netStock}) is below minimum required level ({selectedStock.minStockLevel}).
                        Please consider restocking.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end mt-6">
                <button
                  onClick={() => setViewModal(false)}
                  className="px-6 py-3 text-gray-600 bg-gray-200 rounded-lg hover:bg-gray-300 font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Manual Stock Adjustment Modal */}
      {showAdjustmentModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg w-full max-w-7xl max-h-[95vh] overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b">
              <h2 className="text-xl font-bold text-gray-800">Manual Stock Adjustment</h2>
              <button
                onClick={() => setShowAdjustmentModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            </div>
            <div className="overflow-y-auto max-h-[calc(95vh-80px)]">
              <ManualStockAdjustment />
            </div>
          </div>
        </div>
      )}

      {/* Sales Analytics Modal */}
      {showSalesModal && selectedProductForSales && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[95vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-800">
                  📊 Sales Analytics - {selectedProductForSales.productCode}
                </h2>
                <button
                  onClick={() => {
                    setShowSalesModal(false);
                    setSalesPeriod('30days');
                    setSalesDateRange({ startDate: '', endDate: '' });
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={24} />
                </button>
              </div>

              {/* Product Summary */}
              <div className="bg-gradient-to-r from-blue-50 to-purple-50 p-4 rounded-lg mb-6">
                <h3 className="text-lg font-semibold text-blue-800 mb-3">📦 Product Information</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div>
                    <span className="font-medium text-gray-700">Product:</span>
                    <div className="font-bold text-blue-600">{selectedProductForSales.itemName}</div>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Warehouse:</span>
                    <div className="font-bold text-green-600">{selectedProductForSales.warehouse}</div>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Current Stock:</span>
                    <div className="font-bold text-purple-600">{selectedProductForSales.netStock}</div>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Base Price:</span>
                    <div className="font-bold text-orange-600">₹{selectedProductForSales.basePrice?.toLocaleString() || 0}</div>
                  </div>
                </div>
              </div>

              {/* Time Period Filters */}
              <div className="bg-gray-50 p-4 rounded-lg mb-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">🕒 Select Time Period</h3>
                
                {/* Quick Period Buttons */}
                <div className="flex flex-wrap gap-2 mb-4">
                  {[
                    { value: '1day', label: '1 Day', icon: '📅' },
                    { value: '7days', label: '7 Days', icon: '📊' },
                    { value: '30days', label: '30 Days', icon: '📈' },
                    { value: '3months', label: '3 Months', icon: '📉' },
                    { value: '6months', label: '6 Months', icon: '📋' },
                    { value: '1year', label: '1 Year', icon: '📆' }
                  ].map((period) => (
                    <button
                      key={period.value}
                      onClick={() => refreshSalesAnalytics(period.value)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                        salesPeriod === period.value
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'bg-white text-gray-700 border border-gray-300 hover:bg-blue-50'
                      }`}
                      disabled={salesLoading}
                    >
                      <span>{period.icon}</span>
                      {period.label}
                    </button>
                  ))}
                </div>

                {/* Custom Date Range */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={salesDateRange.startDate}
                      onChange={(e) => setSalesDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={salesLoading}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={salesDateRange.endDate}
                      onChange={(e) => setSalesDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      disabled={salesLoading}
                    />
                  </div>
                  <div>
                    <button
                      onClick={() => refreshSalesAnalytics('custom', salesDateRange)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                      disabled={salesLoading || !salesDateRange.startDate || !salesDateRange.endDate}
                    >
                      {salesLoading ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      ) : (
                        <TrendingUp className="w-4 h-4" />
                      )}
                      Apply Custom Range
                    </button>
                  </div>
                </div>
              </div>

              {/* Sales Analytics Content */}
              {salesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="ml-3">Loading sales analytics...</span>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Quick Stats */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-gradient-to-br from-green-50 to-green-100 p-4 rounded-lg text-center border border-green-200">
                      <div className="text-2xl mb-2">📈</div>
                      <h4 className="text-sm font-medium text-green-800">1 Day Sales</h4>
                      <p className="text-2xl font-bold text-green-600">
                        {salesAnalytics.oneDaySales || 0}
                      </p>
                      <p className="text-xs text-green-700 mt-1">units sold</p>
                    </div>
                    <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg text-center border border-blue-200">
                      <div className="text-2xl mb-2">📊</div>
                      <h4 className="text-sm font-medium text-blue-800">7 Days Sales</h4>
                      <p className="text-2xl font-bold text-blue-600">
                        {salesAnalytics.sevenDaysSales || 0}
                      </p>
                      <p className="text-xs text-blue-700 mt-1">units sold</p>
                    </div>
                    <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-4 rounded-lg text-center border border-purple-200">
                      <div className="text-2xl mb-2">📉</div>
                      <h4 className="text-sm font-medium text-purple-800">30 Days Sales</h4>
                      <p className="text-2xl font-bold text-purple-600">
                        {salesAnalytics.oneMonthSales || 0}
                      </p>
                      <p className="text-xs text-purple-700 mt-1">units sold</p>
                    </div>
                    <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-4 rounded-lg text-center border border-orange-200">
                      <div className="text-2xl mb-2">🎯</div>
                      <h4 className="text-sm font-medium text-orange-800">
                        {salesAnalytics.periodLabel || 'Current Period'}
                      </h4>
                      <p className="text-2xl font-bold text-orange-600">
                        {salesAnalytics.periodSales || salesAnalytics.totalSales || 0}
                      </p>
                      <p className="text-xs text-orange-700 mt-1">
                        {salesPeriod === 'custom' ? 'custom range' : 'selected period'}
                      </p>
                    </div>
                  </div>

                  {/* Extended Period Stats (for longer periods) */}
                  {(salesPeriod === '3months' || salesPeriod === '6months' || salesPeriod === '1year') && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                      {salesPeriod === '3months' && (
                        <div className="bg-gradient-to-br from-teal-50 to-teal-100 p-4 rounded-lg text-center border border-teal-200">
                          <div className="text-2xl mb-2">📈</div>
                          <h4 className="text-sm font-medium text-teal-800">3 Months Sales</h4>
                          <p className="text-2xl font-bold text-teal-600">
                            {salesAnalytics.threeMonthsSales || 0}
                          </p>
                          <p className="text-xs text-teal-700 mt-1">quarterly performance</p>
                        </div>
                      )}
                      {salesPeriod === '6months' && (
                        <div className="bg-gradient-to-br from-cyan-50 to-cyan-100 p-4 rounded-lg text-center border border-cyan-200">
                          <div className="text-2xl mb-2">📊</div>
                          <h4 className="text-sm font-medium text-cyan-800">6 Months Sales</h4>
                          <p className="text-2xl font-bold text-cyan-600">
                            {salesAnalytics.sixMonthsSales || 0}
                          </p>
                          <p className="text-xs text-cyan-700 mt-1">half-yearly performance</p>
                        </div>
                      )}
                      {salesPeriod === '1year' && (
                        <div className="bg-gradient-to-br from-rose-50 to-rose-100 p-4 rounded-lg text-center border border-rose-200">
                          <div className="text-2xl mb-2">📆</div>
                          <h4 className="text-sm font-medium text-rose-800">1 Year Sales</h4>
                          <p className="text-2xl font-bold text-rose-600">
                            {salesAnalytics.oneYearSales || 0}
                          </p>
                          <p className="text-xs text-rose-700 mt-1">annual performance</p>
                        </div>
                      )}
                      <div className="bg-gradient-to-br from-gray-50 to-gray-100 p-4 rounded-lg text-center border border-gray-200">
                        <div className="text-2xl mb-2">🏆</div>
                        <h4 className="text-sm font-medium text-gray-800">Total Sales</h4>
                        <p className="text-2xl font-bold text-gray-600">
                          {salesAnalytics.totalSales || 0}
                        </p>
                        <p className="text-xs text-gray-700 mt-1">all time</p>
                      </div>
                    </div>
                  )}

                  {/* Custom Period Display */}
                  {salesPeriod === 'custom' && salesAnalytics.customPeriod && (
                    <div className="bg-gradient-to-r from-violet-50 to-violet-100 p-4 rounded-lg border border-violet-200 mt-4">
                      <h4 className="text-lg font-semibold text-violet-800 mb-3">📅 Custom Period Results</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="text-center">
                          <div className="text-sm text-violet-700">Period Sales</div>
                          <div className="text-2xl font-bold text-violet-600">
                            {salesAnalytics.customPeriod.sales || 0}
                          </div>
                          <div className="text-xs text-violet-600">units sold</div>
                        </div>
                        <div className="text-center">
                          <div className="text-sm text-violet-700">Start Date</div>
                          <div className="text-lg font-bold text-violet-600">
                            {salesAnalytics.customPeriod.startDate}
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-sm text-violet-700">End Date</div>
                          <div className="text-lg font-bold text-violet-600">
                            {salesAnalytics.customPeriod.endDate}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sales Velocity & Insights */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Sales Velocity */}
                    <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 p-4 rounded-lg border border-indigo-200">
                      <h4 className="text-lg font-semibold text-indigo-800 mb-3">🚀 Sales Velocity</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-indigo-700">Daily Average (30d):</span>
                          <span className="font-bold text-indigo-600">
                            {((salesAnalytics.oneMonthSales || 0) / 30).toFixed(1)} units/day
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-indigo-700">Weekly Average (30d):</span>
                          <span className="font-bold text-indigo-600">
                            {((salesAnalytics.oneMonthSales || 0) / 4.3).toFixed(1)} units/week
                          </span>
                        </div>
                        {salesPeriod === '3months' && (
                          <div className="flex justify-between">
                            <span className="text-sm text-indigo-700">Monthly Average (3m):</span>
                            <span className="font-bold text-indigo-600">
                              {((salesAnalytics.threeMonthsSales || 0) / 3).toFixed(1)} units/month
                            </span>
                          </div>
                        )}
                        {salesPeriod === '6months' && (
                          <div className="flex justify-between">
                            <span className="text-sm text-indigo-700">Monthly Average (6m):</span>
                            <span className="font-bold text-indigo-600">
                              {((salesAnalytics.sixMonthsSales || 0) / 6).toFixed(1)} units/month
                            </span>
                          </div>
                        )}
                        {salesPeriod === '1year' && (
                          <div className="flex justify-between">
                            <span className="text-sm text-indigo-700">Monthly Average (1y):</span>
                            <span className="font-bold text-indigo-600">
                              {((salesAnalytics.oneYearSales || 0) / 12).toFixed(1)} units/month
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-sm text-indigo-700">Stock Days Remaining:</span>
                          <span className={`font-bold ${
                            (selectedProductForSales.netStock / ((salesAnalytics.oneMonthSales || 0) / 30)) < 7 
                              ? 'text-red-600' 
                              : (selectedProductForSales.netStock / ((salesAnalytics.oneMonthSales || 0) / 30)) < 30 
                                ? 'text-yellow-600' 
                                : 'text-green-600'
                          }`}>
                            {salesAnalytics.oneMonthSales > 0 
                              ? Math.floor(selectedProductForSales.netStock / ((salesAnalytics.oneMonthSales || 0) / 30))
                              : '∞'
                            } days
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Revenue Insights */}
                    <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 p-4 rounded-lg border border-emerald-200">
                      <h4 className="text-lg font-semibold text-emerald-800 mb-3">💰 Revenue Insights</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-emerald-700">
                            {salesAnalytics.periodLabel || '30-Day'} Revenue:
                          </span>
                          <span className="font-bold text-emerald-600">
                            ₹{((salesAnalytics.periodSales || salesAnalytics.oneMonthSales || 0) * (selectedProductForSales.basePrice || 0)).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-emerald-700">Daily Revenue Avg:</span>
                          <span className="font-bold text-emerald-600">
                            ₹{(((salesAnalytics.oneMonthSales || 0) * (selectedProductForSales.basePrice || 0)) / 30).toLocaleString()}
                          </span>
                        </div>
                        {salesPeriod === '1year' && (
                          <div className="flex justify-between">
                            <span className="text-sm text-emerald-700">Annual Revenue:</span>
                            <span className="font-bold text-emerald-600">
                              ₹{((salesAnalytics.oneYearSales || 0) * (selectedProductForSales.basePrice || 0)).toLocaleString()}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-sm text-emerald-700">Stock Value:</span>
                          <span className="font-bold text-emerald-600">
                            ₹{(selectedProductForSales.netStock * (selectedProductForSales.basePrice || 0)).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Monthly Breakdown */}
                  {salesAnalytics.monthlyBreakdown && salesAnalytics.monthlyBreakdown.length > 0 && (
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                      <h4 className="text-lg font-semibold text-gray-800 mb-4">📅 Monthly Sales Breakdown</h4>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                        {salesAnalytics.monthlyBreakdown.map((month, index) => (
                          <div key={index} className="bg-white p-3 rounded-lg border border-gray-200 hover:shadow-md transition-shadow">
                            <div className="text-xs font-medium text-gray-600 mb-1">
                              {month.month} {month.year}
                            </div>
                            <div className="text-lg font-bold text-blue-600">
                              {month.quantity || 0}
                            </div>
                            <div className="text-xs text-gray-500">
                              ₹{((month.quantity || 0) * (selectedProductForSales.basePrice || 0)).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Yearly Breakdown */}
                  {salesAnalytics.yearlyBreakdown && salesAnalytics.yearlyBreakdown.length > 0 && (
                    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                      <h4 className="text-lg font-semibold text-gray-800 mb-4">📆 Yearly Sales Breakdown</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {salesAnalytics.yearlyBreakdown.map((year, index) => (
                          <div key={index} className="bg-white p-4 rounded-lg border border-gray-200 hover:shadow-md transition-shadow">
                            <div className="text-sm font-medium text-gray-600 mb-2">
                              📅 {year.year}
                            </div>
                            <div className="text-2xl font-bold text-green-600 mb-1">
                              {year.quantity || 0}
                            </div>
                            <div className="text-sm text-gray-500">
                              Revenue: ₹{((year.quantity || 0) * (selectedProductForSales.basePrice || 0)).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Performance Recommendations */}
                  <div className="bg-gradient-to-r from-yellow-50 to-orange-50 p-4 rounded-lg border border-yellow-200">
                    <h4 className="text-lg font-semibold text-yellow-800 mb-3">💡 Performance Recommendations</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <h5 className="font-medium text-yellow-700 mb-2">📊 Stock Management</h5>
                        <ul className="text-sm text-yellow-600 space-y-1">
                          {(selectedProductForSales.netStock / ((salesAnalytics.oneMonthSales || 0) / 30)) < 7 && (
                            <li>• ⚠️ Critical: Stock will run out in less than 7 days</li>
                          )}
                          {(selectedProductForSales.netStock / ((salesAnalytics.oneMonthSales || 0) / 30)) < 30 && 
                           (selectedProductForSales.netStock / ((salesAnalytics.oneMonthSales || 0) / 30)) >= 7 && (
                            <li>• ⚡ Consider restocking - less than 30 days remaining</li>
                          )}
                          {salesAnalytics.oneMonthSales > 0 && (
                            <li>• 📈 Suggested reorder quantity: {Math.ceil((salesAnalytics.oneMonthSales || 0) * 1.5)} units</li>
                          )}
                          {salesAnalytics.oneMonthSales === 0 && (
                            <li>• 📉 No recent sales - consider promotional activities</li>
                          )}
                          {salesPeriod === '1year' && salesAnalytics.oneYearSales > 0 && (
                            <li>• 📅 Annual consumption: {salesAnalytics.oneYearSales} units</li>
                          )}
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-medium text-yellow-700 mb-2">💰 Revenue Optimization</h5>
                        <ul className="text-sm text-yellow-600 space-y-1">
                          {(salesAnalytics.periodSales || salesAnalytics.oneMonthSales || 0) > 0 ? (
                            <li>• 🎯 Focus on this product - good sales velocity</li>
                          ) : (
                            <li>• 📉 Low sales velocity - needs attention</li>
                          )}
                          <li>• 📊 Monitor {salesPeriod === '1year' ? 'seasonal' : 'weekly'} trends for patterns</li>
                          <li>• 💡 Consider bundle offers with slow-moving items</li>
                          <li>• 📈 Track competitor pricing for optimization</li>
                          {salesPeriod === 'custom' && salesAnalytics.customPeriod && (
                            <li>• 📅 Custom period analysis: {salesAnalytics.customPeriod.sales} units sold</li>
                          )}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* No Data Message */}
                  {!salesAnalytics.oneDaySales && !salesAnalytics.sevenDaysSales && 
                   !salesAnalytics.oneMonthSales && !salesAnalytics.totalSales && 
                   !salesAnalytics.periodSales && (
                    <div className="text-center py-12">
                      <div className="text-6xl mb-4">📊</div>
                      <p className="text-xl text-gray-500 mb-2">No sales data available</p>
                      <p className="text-sm text-gray-400 max-w-md mx-auto mb-4">
                        Sales data will appear here once orders are processed for this product in the selected time period.
                        Try selecting a different time range or check if there are any completed orders.
                      </p>
                      {salesPeriod === 'custom' && (
                        <div className="bg-blue-50 p-3 rounded-lg max-w-md mx-auto">
                          <p className="text-sm text-blue-600">
                            Custom period: {salesDateRange.startDate} to {salesDateRange.endDate}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between items-center mt-6 pt-4 border-t border-gray-200">
                <div className="text-sm text-gray-500">
                  Last updated: {new Date().toLocaleString()}
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => refreshSalesAnalytics(salesPeriod, salesDateRange)}
                    className="flex items-center gap-2 px-4 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 font-medium"
                    disabled={salesLoading}
                  >
                    {salesLoading ? (
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    Refresh
                  </button>
                  <button
                    onClick={() => {
                      setShowSalesModal(false);
                      setSalesPeriod('30days');
                      setSalesDateRange({ startDate: '', endDate: '' });
                    }}
                    className="px-6 py-2 text-gray-600 bg-gray-200 rounded-lg hover:bg-gray-300 font-medium"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Wishlist Modal */}
      {showCreateWishlistModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-800">Create Purchase Wishlist</h2>
                <button
                  onClick={() => {
                    setShowCreateWishlistModal(false);
                    setWishlistName("");
                    setWishlistDescription("");
                  }}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Wishlist Name *
                  </label>
                  <input
                    type="text"
                    value={wishlistName}
                    onChange={(e) => setWishlistName(e.target.value)}
                    placeholder="e.g., Urgent Restock, Monthly Order"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description (Optional)
                  </label>
                  <textarea
                    value={wishlistDescription}
                    onChange={(e) => setWishlistDescription(e.target.value)}
                    placeholder="Brief description of this wishlist"
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>

                {selectedProducts.size > 0 && (
                  <div className="bg-blue-50 p-3 rounded-lg">
                    <p className="text-sm text-blue-800">
                      <strong>{selectedProducts.size}</strong> products will be added to this wishlist with suggested quantities.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowCreateWishlistModal(false);
                    setWishlistName("");
                    setWishlistDescription("");
                  }}
                  className="px-4 py-2 text-gray-600 bg-gray-200 rounded-md hover:bg-gray-300"
                  disabled={wishlistLoading}
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateWishlist}
                  className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50"
                  disabled={wishlistLoading || !wishlistName.trim()}
                >
                  {wishlistLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Creating...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Create Wishlist
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Wishlist Modal */}
      {selectedWishlist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-gray-800">{selectedWishlist.name}</h2>
                  {selectedWishlist.description && (
                    <p className="text-gray-600 mt-1">{selectedWishlist.description}</p>
                  )}
                </div>
                <button
                  onClick={() => setSelectedWishlist(null)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={24} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="text-sm font-medium text-blue-800">Total Products</h3>
                  <p className="text-2xl font-bold text-blue-600">{selectedWishlist.items?.length || 0}</p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <h3 className="text-sm font-medium text-green-800">Estimated Cost</h3>
                  <p className="text-2xl font-bold text-green-600">
                    ₹{selectedWishlist.totalEstimatedCost?.toLocaleString() || 0}
                  </p>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg">
                  <h3 className="text-sm font-medium text-purple-800">Last Updated</h3>
                  <p className="text-lg font-bold text-purple-600">
                    {selectedWishlist.lastUpdated ? 
                      new Date(selectedWishlist.lastUpdated).toLocaleDateString() : 
                      'New'
                    }
                  </p>
                </div>
              </div>

              {selectedWishlist.items && selectedWishlist.items.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-gray-300">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left border border-gray-300">Product</th>
                        <th className="px-4 py-3 text-center border border-gray-300">Requested Qty</th>
                        <th className="px-4 py-3 text-center border border-gray-300">Priority</th>
                        <th className="px-4 py-3 text-left border border-gray-300">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedWishlist.items.map((item, index) => (
                        <tr key={index} className="hover:bg-gray-50">
                          <td className="px-4 py-3 border border-gray-300">
                            <div>
                              <div className="font-medium">{item.product?.itemName || 'Unknown Product'}</div>
                              <div className="text-sm text-gray-500">{item.product?.productCode}</div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-center border border-gray-300">
                            <span className="font-medium">{item.requestedQuantity}</span>
                          </td>
                          <td className="px-4 py-3 text-center border border-gray-300">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              item.priority === 'urgent' ? 'bg-red-100 text-red-800' :
                              item.priority === 'high' ? 'bg-orange-100 text-orange-800' :
                              item.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-green-100 text-green-800'
                            }`}>
                              {item.priority}
                            </span>
                          </td>
                          <td className="px-4 py-3 border border-gray-300">
                            <span className="text-sm">{item.notes || 'No notes'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8">
                  <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p className="text-lg text-gray-500">No products in this wishlist</p>
                </div>
              )}

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setSelectedWishlist(null)}
                  className="px-4 py-2 text-gray-600 bg-gray-200 rounded-md hover:bg-gray-300"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleLoadWishlistToPO(selectedWishlist);
                    setSelectedWishlist(null);
                  }}
                  className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Create Purchase Order
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Order Details Modal */}
      {showOrderDetailsModal && selectedOrderGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              {/* Modal Header */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-200">
                <div>
                  <h2 className="text-2xl font-bold text-gray-800">
                    {selectedOrderGroup.orderNumber}
                  </h2>
                  <p className="text-sm text-gray-600 mt-1">
                    Dealer: {selectedOrderGroup.dealerName || 'N/A'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleAddOrderToWishlist(selectedOrderGroup)}
                    className="flex items-center gap-2 px-4 py-2 text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 font-medium transition-colors"
                  >
                    <BookmarkPlus size={18} />
                    Add All to Wishlist
                  </button>
                  <button
                    onClick={() => setShowOrderDetailsModal(false)}
                    className="text-gray-500 hover:text-gray-700 p-2"
                  >
                    <X size={24} />
                  </button>
                </div>
              </div>

              {/* Order Summary */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <div className="text-sm text-blue-600 font-medium">Total Products</div>
                  <div className="text-2xl font-bold text-blue-800 mt-1">
                    {selectedOrderGroup.products.length}
                  </div>
                </div>
                <div className="p-4 bg-orange-50 rounded-lg">
                  <div className="text-sm text-orange-600 font-medium">Total Quantity</div>
                  <div className="text-2xl font-bold text-orange-800 mt-1">
                    {selectedOrderGroup.products.reduce((sum, p) => sum + p.quantity, 0)}
                  </div>
                </div>
                <div className="p-4 bg-purple-50 rounded-lg">
                  <div className="text-sm text-purple-600 font-medium">Order ID</div>
                  <div className="text-lg font-bold text-purple-800 mt-1 truncate">
                    {selectedOrderGroup.orderId || 'N/A'}
                  </div>
                </div>
              </div>

              {/* Products List */}
              <div>
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Products</h3>
                <div className="space-y-3">
                  {selectedOrderGroup.products.map((product, idx) => (
                    <div 
                      key={idx} 
                      className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200 hover:border-blue-300 transition-colors"
                    >
                      <div className="flex-1">
                        <div className="font-semibold text-gray-800 text-base">
                          {product.productName}
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                          <span className="flex items-center gap-1">
                            <span className="font-medium">Code:</span>
                            <span className="font-mono">{product.productCode}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="font-medium">Warehouse:</span>
                            <span>{product.warehouseName || 'No Stock'}</span>
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs text-gray-500">Quantity</div>
                          <div className="text-2xl font-bold text-orange-600">
                            {product.quantity}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            handleQuickAddToWishlist({
                              productId: product.productId,
                              productName: product.productName,
                              productCode: product.productCode,
                              warehouseId: product.warehouseId
                            }, product.quantity);
                          }}
                          className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
                          title={`Add ${product.quantity} units to wishlist`}
                        >
                          <BookmarkPlus size={20} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="mt-6 pt-4 border-t border-gray-200 flex justify-end gap-3">
                <button
                  onClick={() => setShowOrderDetailsModal(false)}
                  className="px-6 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 font-medium transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleAddOrderToWishlist(selectedOrderGroup);
                    setShowOrderDetailsModal(false);
                  }}
                  className="flex items-center gap-2 px-6 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 font-medium transition-colors"
                >
                  <BookmarkPlus size={18} />
                  Add All to Wishlist
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Stock;