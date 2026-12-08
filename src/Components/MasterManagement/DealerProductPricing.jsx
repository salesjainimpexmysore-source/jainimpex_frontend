// CACHE BUST: v2026-01-23-PRICE-HISTORY-FIX
// This file has been updated to work with the fixed price history functionality
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Search, 
  Save, 
  Edit2, 
  DollarSign, 
  TrendingUp, 
  Package, 
  AlertCircle,
  Filter,
  Calendar,
  Clock,
  Eye,
  CheckCircle,
  XCircle,
  Settings,
  Download,
  Upload,
  RefreshCw,
  Plus,
  Minus,
  Percent,
  History,
  Target,
  Zap,
  ShoppingCart,
  Truck,
  IndianRupee
} from 'lucide-react';
import apiService from '../../services/api';
import { downloadExcelWithLogging } from '../../utils/downloadLogger.js';
import { matchesProductSearch } from '../../utils/productSearch.js';
import { toast } from 'react-toastify';

const inFlightPricingRequests = new Map();

const runSharedPricingRequest = (key, requestFactory) => {
  // Scope deduplication to the authenticated session so requests can never be
  // shared across a tenant/user switch while a previous request is in flight.
  const scopedKey = `${key}:${apiService.token || 'anonymous'}`;

  if (inFlightPricingRequests.has(scopedKey)) {
    return inFlightPricingRequests.get(scopedKey);
  }

  const request = Promise.resolve()
    .then(requestFactory)
    .finally(() => inFlightPricingRequests.delete(scopedKey));
  inFlightPricingRequests.set(scopedKey, request);
  return request;
};

let dealerPricingCatalogGeneration = 0;

const loadDealerPricingCatalog = (generation) => runSharedPricingRequest(
  `dealer-pricing-catalog:${generation}`,
  () => Promise.all([
    apiService.getProducts({ limit: 100000, compact: true, includeStock: false }),
    apiService.getDealerPricing({ limit: 100000, compact: true })
  ])
);

const DealerProductPricing = () => {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pricingData, setPricingData] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Enhanced state for new features
  const [activeTab, setActiveTab] = useState('pricing'); // 'pricing', 'bulk', 'scheduled', 'history'
  const [filterOptions, setFilterOptions] = useState({
    brands: [],
    categories: [],
    subcategories: []
  });
  const [filters, setFilters] = useState({
    search: '',
    brandId: '',
    categoryId: '',
    subcategoryId: '',
    hasScheduledChange: '',
    hasDirectDiscount: '',
    hasPurchaseDiscount: ''
  });
  // Purchase discount states
  const [purchaseDiscounts, setPurchaseDiscounts] = useState([]);
  const [productPurchaseDiscounts, setProductPurchaseDiscounts] = useState({});
  // Search states for dropdowns
  const [dropdownSearches, setDropdownSearches] = useState({
    brand: '',
    category: '',
    subcategory: ''
  });
  const [dropdownOpen, setDropdownOpen] = useState({
    brand: false,
    category: false,
    subcategory: false
  });
  // Bulk operation dropdown states
  const [bulkDropdownSearches, setBulkDropdownSearches] = useState({
    brand: '',
    category: '',
    subcategory: ''
  });
  const [bulkDropdownOpen, setBulkDropdownOpen] = useState({
    brand: false,
    category: false,
    subcategory: false
  });
  const [bulkOperation, setBulkOperation] = useState({
    filterType: '', // 'brand', 'category', 'subcategory'
    filterId: '',
    changeType: 'increase_percentage',
    changeValue: '',
    effectiveDate: '',
    reason: '',
    notes: '',
    applyImmediately: true
  });
  const [previewData, setPreviewData] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [scheduledChanges, setScheduledChanges] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [priceHistory, setPriceHistory] = useState([]);
  
  // Price validation warnings state
  const [validationWarnings, setValidationWarnings] = useState([]);
  const [showWarningsModal, setShowWarningsModal] = useState(false);
  const [warningsLoading, setWarningsLoading] = useState(false);
  const validationWarningsRequestRef = useRef(0);
  
  // Price History tab state
  const [allPriceHistory, setAllPriceHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyFilters, setHistoryFilters] = useState({
    search: '',
    changeType: 'all',
    dateFrom: '',
    dateTo: ''
  });
  const [historyPagination, setHistoryPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0
  });
  const [historyItemsPerPage, setHistoryItemsPerPage] = useState(20);

  // Sales discount toggle state for margin analysis
  const [salesDiscountToggle, setSalesDiscountToggle] = useState(true); // true = include sales discount in margin calculation

  // Auto-refresh state
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [refreshInterval, setRefreshInterval] = useState(30); // seconds
  const [lastRefresh, setLastRefresh] = useState(new Date());

  useEffect(() => {
    fetchProducts();
    fetchFilterOptions();
    loadValidationWarnings();
    setLastRefresh(new Date());
  }, []);

  // Auto-refresh effect
  useEffect(() => {
    let intervalId;
    
    if (autoRefresh) {
      intervalId = setInterval(() => {
        console.log('🔄 Auto-refreshing data...');
        // Catalog refresh also starts both discount enrichments after the base
        // products are displayed, so separate calls here would be redundant.
        fetchProducts();
        setLastRefresh(new Date());
      }, refreshInterval * 1000);
    }
    
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [autoRefresh, refreshInterval]);

  useEffect(() => {
    filterProducts();
  }, [products, filters]);

  // Update dropdown search values when filters change
  useEffect(() => {
    setDropdownSearches({
      brand: getSelectedOptionName('brand', filters.brandId),
      category: getSelectedOptionName('category', filters.categoryId),
      subcategory: getSelectedOptionName('subcategory', filters.subcategoryId)
    });
  }, [filters.brandId, filters.categoryId, filters.subcategoryId, filterOptions]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is outside any dropdown
      const isInsideDropdown = event.target.closest('.searchable-dropdown');
      const isInsideDropdownList = event.target.closest('.dropdown-list');
      
      if (!isInsideDropdown && !isInsideDropdownList) {
        // Close all regular filter dropdowns
        setDropdownOpen({
          brand: false,
          category: false,
          subcategory: false
        });
        
        // Close all bulk operation dropdowns
        setBulkDropdownOpen({
          brand: false,
          category: false,
          subcategory: false
        });
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Debug bulk operation changes
  useEffect(() => {
    console.log('🔄 Bulk operation state changed:', bulkOperation);
  }, [bulkOperation]);

  const fetchFilterOptions = async () => {
    try {
      const response = await runSharedPricingRequest(
        'dealer-pricing-filter-options',
        () => apiService.getDealerPricingFilterOptions()
      );

      if (response.success) {
        setFilterOptions(response.data);
      } else {
        console.error('Failed to fetch dealer pricing filter options:', response.message);
      }
    } catch (error) {
      console.error('Error fetching filter options:', error);
    }
  };

  // Fetch approved purchase discounts
  const fetchPurchaseDiscounts = async ({
    notify = true,
    catalogGeneration = dealerPricingCatalogGeneration
  } = {}) => {
    try {
      const response = await runSharedPricingRequest(
        `dealer-pricing-purchase-discounts:${catalogGeneration}`,
        () => apiService.getPurchaseDiscounts({ status: 'Approved', isActive: true, limit: 1000 })
      );

      if (catalogGeneration !== dealerPricingCatalogGeneration) return;

      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch purchase discounts');
      }

      const discounts = response.data || [];
      setPurchaseDiscounts(discounts);
      setProducts(currentProducts => currentProducts.map(product => {
        const purchaseDiscountInfo = calculatePurchaseDiscountInfo(product, discounts);
        return {
          ...product,
          purchaseDiscountInfo: {
            hasDirectDiscount: purchaseDiscountInfo.hasDiscount,
            directDiscountPercentage: purchaseDiscountInfo.directDiscount,
            discountSourceName: purchaseDiscountInfo.discountSourceName,
            floatingDiscountRange: purchaseDiscountInfo.floatingDiscountRange
          },
          hasPurchaseDiscount: purchaseDiscountInfo.hasDiscount
        };
      }));

      if (notify) {
        toast.success(`Loaded ${discounts.length} purchase discounts and updated product information`);
      }
    } catch (error) {
      if (catalogGeneration !== dealerPricingCatalogGeneration) return;
      console.error('Error fetching purchase discounts:', error);
      if (notify) toast.error('Error fetching purchase discounts: ' + error.message);
    }
  };

  // Fetch approved sales discounts (for maximum discount limits)
  const fetchSalesDiscounts = async ({
    notify = true,
    catalogGeneration = dealerPricingCatalogGeneration
  } = {}) => {
    try {
      const response = await runSharedPricingRequest(
        `dealer-pricing-sales-discounts:${catalogGeneration}`,
        () => apiService.getDiscountMappings({ status: 'Approved', isActive: true, limit: 1000 })
      );

      if (catalogGeneration !== dealerPricingCatalogGeneration) return;

      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch sales discounts');
      }

      const discounts = response.discountMappings || [];
      setProducts(currentProducts => currentProducts.map(product => {
        const salesDiscountInfo = getSalesDiscountInfo(product, discounts);
        return {
          ...product,
          salesDiscountInfo,
          maxDiscountLimit: salesDiscountInfo.maxDiscountLimit,
          salesDiscountPercentage: salesDiscountInfo.directDiscountPercentage
        };
      }));

      if (notify) {
        toast.success(`Loaded ${discounts.length} sales discounts and updated maximum discount limits`);
      }
    } catch (error) {
      if (catalogGeneration !== dealerPricingCatalogGeneration) return;
      console.error('Error fetching sales discounts:', error);
      if (notify) toast.error('Error fetching sales discounts: ' + error.message);
    }
  };

  // Get applicable purchase discounts for a product
  const getApplicablePurchaseDiscounts = (product, discounts = purchaseDiscounts) => {
    if (!product || !discounts.length) return [];

    const now = new Date();
    
    const applicableDiscounts = discounts.filter(discount => {
      // Check if discount is currently valid
      const validFrom = new Date(discount.validFrom);
      const validTo = discount.validTo ? new Date(discount.validTo) : null;
      
      if (validFrom > now || (validTo && validTo < now)) {
        return false;
      }
      
      // Check hierarchy match
      if (discount.brand && product.brand?._id === discount.brand._id) {
        return true;
      }
      
      if (discount.category && product.category?._id === discount.category._id) {
        return true;
      }
      
      if (discount.subcategory && product.subcategory?._id === discount.subcategory._id) {
        return true;
      }
      
      if (discount.extendedSubcategory && product.extendedSubcategory?._id === discount.extendedSubcategory._id) {
        return true;
      }
      
      return false;
    });
    
    return applicableDiscounts;
  };

  // Calculate purchase discount information for a product
  const calculatePurchaseDiscountInfo = (product, discounts = purchaseDiscounts) => {
    const applicableDiscounts = getApplicablePurchaseDiscounts(product, discounts);
    
    if (!applicableDiscounts.length) {
      return {
        hasDiscount: false,
        directDiscount: 0,
        floatingDiscountRange: null,
        discountSource: null,
        discountSourceName: 'None'
      };
    }
    
    // Use the first (most recent) applicable discount
    const discount = applicableDiscounts[0];
    
    return {
      hasDiscount: true,
      directDiscount: discount.directDiscountPercentage || 0,
      floatingDiscountRange: discount.floatingDiscountEnabled ? {
        min: discount.floatingDiscountMin || 0,
        max: discount.floatingDiscountMax || 0
      } : null,
      discountSource: discount.brand ? 'brand' : 
                     discount.category ? 'category' : 
                     discount.subcategory ? 'subcategory' : 
                     discount.extendedSubcategory ? 'extended_subcategory' : 'direct',
      discountSourceName: discount.brand?.name || 
                         discount.category?.name || 
                         discount.subcategory?.name || 
                         discount.extendedSubcategory?.name || 
                         discount.discountName || 'Direct Discount'
    };
  };

  // Get applicable sales discounts for a product (for maximum discount limits)
  const getApplicableSalesDiscounts = (product, salesDiscounts) => {
    if (!product || !salesDiscounts.length) return [];

    const now = new Date();
    
    // Helper to safely compare IDs (handles ObjectId vs string)
    const idMatch = (a, b) => {
      if (!a || !b) return false;
      return String(a) === String(b);
    };
    
    const applicableDiscounts = salesDiscounts.filter(discount => {
      // Check if discount is currently valid
      const validFrom = new Date(discount.validFrom);
      const validTo = discount.validTo ? new Date(discount.validTo) : null;
      
      if (validFrom > now || (validTo && validTo < now)) {
        return false;
      }
      
      // Check hierarchy match (using string comparison for ObjectId safety)
      if (discount.brand && idMatch(product.brand?._id, discount.brand._id)) {
        return true;
      }
      
      if (discount.category && idMatch(product.category?._id, discount.category._id)) {
        return true;
      }
      
      if (discount.subcategory && idMatch(product.subcategory?._id, discount.subcategory._id)) {
        return true;
      }
      
      // Fix: Check for extendedSubcategory1 and extendedSubcategory2
      if (discount.extendedSubcategory1 && idMatch(product.extendedSubcategory1?._id, discount.extendedSubcategory1._id)) {
        return true;
      }
      
      if (discount.extendedSubcategory2 && idMatch(product.extendedSubcategory2?._id, discount.extendedSubcategory2._id)) {
        return true;
      }
      
      if (discount.product && idMatch(product._id, discount.product._id)) {
        return true;
      }
      
      return false;
    });
    
    return applicableDiscounts;
  };

  // Get sales discount information for a product (including maximum discount limit)
  const getSalesDiscountInfo = (product, salesDiscounts) => {
    const applicableDiscounts = getApplicableSalesDiscounts(product, salesDiscounts);
    
    if (!applicableDiscounts.length) {
      return {
        hasDiscount: false,
        directDiscountPercentage: 0,
        maxDiscountLimit: 0, // Fixed: Use 0% instead of 100% for products without applicable sales discounts
        discountSource: null,
        discountSourceName: 'None'
      };
    }
    
    // Use the first (most recent) applicable discount
    const discount = applicableDiscounts[0];
    
    return {
      hasDiscount: true,
      directDiscountPercentage: discount.directDiscountPercentage || 0,
      maxDiscountLimit: discount.maxDiscountPercentage || 0, // Fixed: Use 0% instead of 100% as fallback
      discountSource: discount.brand ? 'brand' : 
                     discount.category ? 'category' : 
                     discount.subcategory ? 'subcategory' : 
                     discount.extendedSubcategory1 ? 'extendedSubcategory1' : 
                     discount.extendedSubcategory2 ? 'extendedSubcategory2' : 
                     discount.product ? 'product' : 'direct',
      discountSourceName: discount.brand?.name || 
                         discount.category?.name || 
                         discount.subcategory?.name || 
                         discount.extendedSubcategory1?.name || 
                         discount.extendedSubcategory2?.name || 
                         discount.discountName || 'Direct Discount'
    };
  };

  const fetchProducts = async ({ forceRefresh = false } = {}) => {
    const requestGeneration = forceRefresh
      ? ++dealerPricingCatalogGeneration
      : dealerPricingCatalogGeneration;

    try {
      setLoading(true);
      setError('');

      // Load every product and the lightweight pricing records concurrently.
      // The comprehensive endpoint only returns products that already have a
      // DealerPricing row, so it cannot back this all-products screen.
      const [productsResponse, pricingResponse] = await loadDealerPricingCatalog(requestGeneration);

      // A mutation may have started a newer forced refresh while this request
      // was running. Never let the older snapshot overwrite the newer state.
      if (requestGeneration !== dealerPricingCatalogGeneration) return;

      if (!productsResponse.success) {
        throw new Error(productsResponse.message || 'Failed to fetch products');
      }

      const allProducts = productsResponse.products || [];
      const pricingRecords = pricingResponse.success ? (pricingResponse.data || []) : [];
      const pricingByProductId = new Map();

      pricingRecords.forEach((pricing) => {
        const productId = pricing.product?._id || pricing.product;
        if (productId) pricingByProductId.set(String(productId), pricing);
      });

      const productsWithPricing = allProducts.map((product) => {
        const existingPricing = pricingByProductId.get(String(product._id));

        if (existingPricing) {
          const sellingPrice = existingPricing.sellingPrice || 0;
          const purchasePrice = existingPricing.purchasePrice || 0;
          const storedPurchaseDiscount = existingPricing.purchaseDiscountInfo || {};
          const hasPurchaseDiscount = Boolean(
            storedPurchaseDiscount.hasDirectDiscount || storedPurchaseDiscount.hasFloatingDiscount
          );

          return {
            ...product,
            pricingId: existingPricing._id,
            purchasePrice,
            sellingPrice,
            mrp: existingPricing.mrp ?? product.mrp,
            profitMargin: existingPricing.profitMargin ?? (
              sellingPrice > 0 && purchasePrice > 0
                ? ((sellingPrice - purchasePrice) / purchasePrice * 100).toFixed(2)
                : 0
            ),
            profitAmount: existingPricing.profitAmount ?? 0,
            effectivePurchasePrice: existingPricing.effectivePurchasePrice,
            effectiveSellingPrice: existingPricing.effectiveSellingPrice,
            grossMargin: existingPricing.grossMargin,
            netMargin: existingPricing.netMargin,
            marginRange: existingPricing.marginRange,
            purchasePriceSource: existingPricing.purchasePriceSource,
            hasScheduledChange: existingPricing.hasScheduledChange || false,
            nextScheduledPrice: existingPricing.nextScheduledPrice,
            nextScheduledDate: existingPricing.nextScheduledDate,
            hasDirectDiscount: existingPricing.hasDirectDiscount || false,
            directDiscountPercentage: existingPricing.directDiscountPercentage || 0,
            maxDiscountLimit: existingPricing.maxDiscountPercentage || 0,
            salesDiscountInfo: {
              hasDiscount: existingPricing.hasDirectDiscount || false,
              directDiscountPercentage: existingPricing.directDiscountPercentage || 0,
              maxDiscountLimit: existingPricing.maxDiscountPercentage || 0,
              discountSource: existingPricing.salesDiscountSource,
              discountSourceName: existingPricing.salesDiscountSourceName || 'None'
            },
            purchaseDiscountInfo: {
              ...storedPurchaseDiscount,
              floatingDiscountRange: storedPurchaseDiscount.hasFloatingDiscount ? {
                min: storedPurchaseDiscount.floatingDiscountMin || 0,
                max: storedPurchaseDiscount.floatingDiscountMax || 0
              } : null
            },
            hasPurchaseDiscount
          };
        }

        // Products without DealerPricing remain visible and use Product Master
        // pricing until a pricing record is created.
        const sellingPrice = product.rateSlabs?.[0]?.rate || 0;
        return {
          ...product,
          pricingId: null,
          purchasePrice: sellingPrice,
          sellingPrice,
          profitMargin: 0,
          hasScheduledChange: false,
          nextScheduledPrice: null,
          nextScheduledDate: null,
          hasDirectDiscount: false,
          directDiscountPercentage: 0,
          purchaseDiscountInfo: {
            hasDirectDiscount: false,
            directDiscountPercentage: 0,
            discountSourceName: 'None',
            floatingDiscountRange: null
          },
          hasPurchaseDiscount: false
        };
      });

      setProducts(productsWithPricing);
      setFilteredProducts(productsWithPricing);

      // These mappings enrich the base catalog asynchronously and must not
      // delay the first render. Functional updates inside both functions avoid
      // stale product state when the requests complete.
      void fetchPurchaseDiscounts({ notify: false, catalogGeneration: requestGeneration });
      void fetchSalesDiscounts({ notify: false, catalogGeneration: requestGeneration });
    } catch (error) {
      if (requestGeneration !== dealerPricingCatalogGeneration) return;
      console.error('Error fetching products:', error);
      setError('Failed to fetch products: ' + error.message);
    } finally {
      if (requestGeneration === dealerPricingCatalogGeneration) {
        setLoading(false);
      }
    }
  };

  const filterProducts = () => {
    let filtered = products;

    // Text search using the search filter
    if (filters.search) {
      filtered = filtered.filter(product =>
        matchesProductSearch(product, filters.search, {
          extraFields: ['brand.name', 'category.name']
        })
      );
    }

    // Apply hierarchy filters
    if (filters.brandId) {
      filtered = filtered.filter(product => 
        product.brand?._id === filters.brandId || product.brand === filters.brandId
      );
    }

    if (filters.categoryId) {
      filtered = filtered.filter(product => 
        product.category?._id === filters.categoryId || product.category === filters.categoryId
      );
    }

    if (filters.subcategoryId) {
      filtered = filtered.filter(product => 
        product.subcategory?._id === filters.subcategoryId || product.subcategory === filters.subcategoryId
      );
    }

    // Apply status filters
    if (filters.hasScheduledChange !== '') {
      const hasScheduled = filters.hasScheduledChange === 'true';
      filtered = filtered.filter(product => 
        Boolean(product.hasScheduledChange) === hasScheduled
      );
    }

    if (filters.hasDirectDiscount !== '') {
      const hasDiscount = filters.hasDirectDiscount === 'true';
      filtered = filtered.filter(product => {
        // Check if product has direct discount from DealerPricing record
        const hasDirectDiscountRecord = Boolean(product.hasDirectDiscount);
        
        // For now, we'll use the existing logic, but this could be enhanced
        // to check for applicable discounts through category/brand hierarchy
        // by calling the backend API for each product (though this might be expensive)
        
        return hasDirectDiscountRecord === hasDiscount;
      });
    }

    // Purchase discount filter
    if (filters.hasPurchaseDiscount !== '') {
      const hasPurchaseDiscount = filters.hasPurchaseDiscount === 'true';
      filtered = filtered.filter(product => {
        const hasPurchaseDiscountRecord = Boolean(product.hasPurchaseDiscount);
        return hasPurchaseDiscountRecord === hasPurchaseDiscount;
      });
    }

    setFilteredProducts(filtered);
    setCurrentPage(1);
    
    console.log(`🔍 Filtered products: ${filtered.length} out of ${products.length} total products`);
    if (filtered.length > 0) {
      console.log(`📦 First filtered product: ${filtered[0].itemName} (${filtered[0]._id})`);
    }
  };

  const handleFilterChange = (filterName, value) => {
    const newFilters = { ...filters, [filterName]: value };
    setFilters(newFilters);
    // Don't refetch products, just apply filters locally
  };

  const clearFilters = () => {
    setFilters({
      search: '',
      brandId: '',
      categoryId: '',
      subcategoryId: '',
      hasScheduledChange: '',
      hasDirectDiscount: '',
      hasPurchaseDiscount: ''
    });
    setDropdownSearches({
      brand: '',
      category: '',
      subcategory: ''
    });
  };

  // Helper functions for searchable dropdowns
  const handleDropdownSearch = (type, value) => {
    setDropdownSearches(prev => ({
      ...prev,
      [type]: value
    }));
  };

  const toggleDropdown = (type) => {
    setDropdownOpen(prev => ({
      ...prev,
      [type]: !prev[type]
    }));
  };

  const selectDropdownOption = (type, id, name) => {
    const filterKey = type + 'Id';
    handleFilterChange(filterKey, id);
    setDropdownSearches(prev => ({
      ...prev,
      [type]: name
    }));
    setDropdownOpen(prev => ({
      ...prev,
      [type]: false
    }));
  };

  // Helper functions for bulk operation searchable dropdowns
  const handleBulkDropdownSearch = (type, value) => {
    setBulkDropdownSearches(prev => ({
      ...prev,
      [type]: value
    }));
  };

  const toggleBulkDropdown = (type) => {
    setBulkDropdownOpen(prev => ({
      ...prev,
      [type]: !prev[type]
    }));
  };

  const selectBulkDropdownOption = (type, id, name) => {
    handleBulkOperationChange('filterType', type);
    handleBulkOperationChange('filterId', id);
    setBulkDropdownSearches(prev => ({
      ...prev,
      [type]: name
    }));
    setBulkDropdownOpen(prev => ({
      ...prev,
      [type]: false
    }));
  };

  const getFilteredOptions = (type) => {
    const searchTerm = dropdownSearches[type].toLowerCase();
    
    // Map type to correct property name in filterOptions
    let optionsKey;
    if (type === 'brand') {
      optionsKey = 'brands';
    } else if (type === 'category') {
      optionsKey = 'categories';
    } else if (type === 'subcategory') {
      optionsKey = 'subcategories';
    }
    
    const options = filterOptions[optionsKey] || [];
    
    console.log(`🔍 getFilteredOptions for ${type}:`, {
      type,
      optionsKey,
      searchTerm,
      optionsCount: options.length,
      options: options.slice(0, 3) // Show first 3 for debugging
    });
    
    if (!searchTerm) return options;
    
    return options.filter(option => 
      option.name?.toLowerCase().includes(searchTerm)
    );
  };

  const getBulkFilteredOptions = (type) => {
    const searchTerm = bulkDropdownSearches[type].toLowerCase();
    
    // Map type to correct property name in filterOptions
    let optionsKey;
    if (type === 'brand') {
      optionsKey = 'brands';
    } else if (type === 'category') {
      optionsKey = 'categories';
    } else if (type === 'subcategory') {
      optionsKey = 'subcategories';
    }
    
    const options = filterOptions[optionsKey] || [];
    
    if (!searchTerm) return options;
    
    return options.filter(option => 
      option.name?.toLowerCase().includes(searchTerm)
    );
  };

  const getSelectedOptionName = (type, id) => {
    if (!id) return '';
    
    // Map type to correct property name in filterOptions
    let optionsKey;
    if (type === 'brand') {
      optionsKey = 'brands';
    } else if (type === 'category') {
      optionsKey = 'categories';
    } else if (type === 'subcategory') {
      optionsKey = 'subcategories';
    }
    
    const options = filterOptions[optionsKey] || [];
    const option = options.find(opt => opt._id === id);
    return option?.name || '';
  };

  const getBulkSelectedOptionName = (type, id) => {
    if (!id) return '';
    
    // Map type to correct property name in filterOptions
    let optionsKey;
    if (type === 'brand') {
      optionsKey = 'brands';
    } else if (type === 'category') {
      optionsKey = 'categories';
    } else if (type === 'subcategory') {
      optionsKey = 'subcategories';
    }
    
    const options = filterOptions[optionsKey] || [];
    const option = options.find(opt => opt._id === id);
    return option?.name || '';
  };

  // Bulk Operations
  const handleBulkOperationChange = (field, value) => {
    console.log(`🔄 Bulk operation change: ${field} = ${value}`);
    
    setBulkOperation(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Bulk Operations - Use useMemo to calculate filtered products and count
  const bulkOperationData = useMemo(() => {
    if (!bulkOperation.filterType || !bulkOperation.filterId || !filteredProducts.length) {
      return { filteredProducts: [], count: 0 };
    }

    console.log('🔍 Calculating bulk filtered products:', { 
      filterType: bulkOperation.filterType, 
      filterId: bulkOperation.filterId, 
      totalProducts: filteredProducts.length 
    });

    let filtered = filteredProducts.filter(product => {
      let matches = false;
      
      switch (bulkOperation.filterType) {
        case 'brand':
          matches = (product.brand?._id === bulkOperation.filterId) || 
                   (product.brand === bulkOperation.filterId) ||
                   (product.brand?._id?.toString() === bulkOperation.filterId) ||
                   (product.brand?.toString() === bulkOperation.filterId);
          break;
        case 'category':
          matches = (product.category?._id === bulkOperation.filterId) || 
                   (product.category === bulkOperation.filterId) ||
                   (product.category?._id?.toString() === bulkOperation.filterId) ||
                   (product.category?.toString() === bulkOperation.filterId);
          break;
        case 'subcategory':
          matches = (product.subcategory?._id === bulkOperation.filterId) || 
                   (product.subcategory === bulkOperation.filterId) ||
                   (product.subcategory?._id?.toString() === bulkOperation.filterId) ||
                   (product.subcategory?.toString() === bulkOperation.filterId);
          break;
        default:
          matches = false;
      }

      if (matches) {
        console.log(`✅ Product matches: ${product.itemName} (${product.productCode})`);
        console.log(`   ${bulkOperation.filterType}: ${bulkOperation.filterType === 'brand' ? product.brand?.name : bulkOperation.filterType === 'category' ? product.category?.name : product.subcategory?.name}`);
      }

      return matches;
    });

    console.log(`📊 Filtered ${filtered.length} products for ${bulkOperation.filterType}: ${bulkOperation.filterId}`);
    return { filteredProducts: filtered, count: filtered.length };
  }, [filteredProducts, bulkOperation.filterType, bulkOperation.filterId]);

  // Extract values from the memoized data
  const bulkFilteredProducts = bulkOperationData.filteredProducts;
  const bulkProductCount = bulkOperationData.count;

  // Debug bulk product count changes (after variables are defined)
  useEffect(() => {
    console.log('� Bulk product count changed:', bulkProductCount);
    console.log('�📦 Bulk filtered products:', bulkFilteredProducts.length);
  }, [bulkProductCount, bulkFilteredProducts]);

  const clearBulkFilters = () => {
    setBulkOperation({
      filterType: '',
      filterId: '',
      changeType: 'increase_percentage',
      changeValue: '',
      effectiveDate: '',
      reason: '',
      notes: '',
      applyImmediately: true
    });
    setBulkDropdownSearches({
      brand: '',
      category: '',
      subcategory: ''
    });
  };

  const previewBulkChanges = async () => {
    try {
      if (!bulkOperation.changeValue) {
        toast.error('Please enter a change value');
        return;
      }

      if (!bulkOperation.filterType || !bulkOperation.filterId) {
        toast.error('Please select a filter (Brand, Category, or Subcategory)');
        return;
      }

      if (bulkProductCount === 0) {
        toast.error('No products found for the selected filter');
        return;
      }

      setLoading(true);
      
      // Build filters object for API - backend expects brandId, categoryId, subcategoryId
      const apiFilters = {};
      if (bulkOperation.filterType === 'brand') {
        apiFilters.brandId = bulkOperation.filterId;
      } else if (bulkOperation.filterType === 'category') {
        apiFilters.categoryId = bulkOperation.filterId;
      } else if (bulkOperation.filterType === 'subcategory') {
        apiFilters.subcategoryId = bulkOperation.filterId;
      }

      console.log('🚀 Sending preview request:', {
        filters: apiFilters,
        changeType: bulkOperation.changeType,
        changeValue: parseFloat(bulkOperation.changeValue),
        effectiveDate: bulkOperation.effectiveDate
      });

      const response = await apiService.previewBulkPriceChanges({
        filters: apiFilters,
        changeType: bulkOperation.changeType,
        changeValue: parseFloat(bulkOperation.changeValue),
        effectiveDate: bulkOperation.effectiveDate
      });

      console.log('📊 Preview response:', response);
      console.log('📊 Preview response data:', response.data);
      console.log('📊 Affected products count:', response.data?.affectedProducts?.length || 0);

      if (response.success) {
        setPreviewData(response.data);
        setShowPreviewModal(true);
      } else {
        toast.error('Failed to preview changes: ' + (response.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error previewing bulk changes:', error);
      toast.error('Error previewing changes: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const applyBulkChanges = async () => {
    try {
      if (!previewData || !previewData.affectedProducts.length) {
        toast.error('No products to update');
        return;
      }

      setLoading(true);
      const productIds = previewData.affectedProducts.map(p => p.productId);
      
      const response = await apiService.applyBulkPriceChanges({
        productIds,
        changeType: bulkOperation.changeType,
        changeValue: parseFloat(bulkOperation.changeValue),
        effectiveDate: bulkOperation.effectiveDate,
        reason: bulkOperation.reason,
        notes: bulkOperation.notes,
        applyImmediately: bulkOperation.applyImmediately
      });

      if (response.success) {
        const { totalProcessed, totalErrors, applied } = response.data;
        
        if (applied) {
          toast.success(`Successfully updated ${totalProcessed} products immediately`);
        } else {
          toast.success(`Successfully scheduled ${totalProcessed} price changes`);
        }
        
        if (totalErrors > 0) {
          toast.warning(`${totalErrors} products failed to update`);
        }

        // Refresh data
        await fetchProducts({ forceRefresh: true });
        if (activeTab === 'scheduled') {
          await fetchScheduledChanges();
        }
        
        // Reset form
        setBulkOperation({
          changeType: 'increase_percentage',
          changeValue: '',
          effectiveDate: '',
          reason: '',
          notes: '',
          applyImmediately: true
        });
        setPreviewData(null);
        setShowPreviewModal(false);
        setShowConfirmModal(false);
      } else {
        toast.error('Failed to apply changes');
      }
    } catch (error) {
      console.error('Error applying bulk changes:', error);
      toast.error('Error applying changes: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Scheduled Changes
  const fetchScheduledChanges = async () => {
    try {
      const response = await apiService.getScheduledPriceChanges({
        limit: 100
      });
      
      if (response.success) {
        setScheduledChanges(response.data);
      }
    } catch (error) {
      console.error('Error fetching scheduled changes:', error);
    }
  };

  const applyScheduledChanges = async () => {
    try {
      setLoading(true);
      const response = await apiService.applyScheduledPriceChanges();
      
      if (response.success) {
        const { appliedCount, failedCount } = response.data;
        toast.success(`Applied ${appliedCount} scheduled changes, ${failedCount} failed`);
        await fetchScheduledChanges();
        await fetchProducts({ forceRefresh: true });
      }
    } catch (error) {
      console.error('Error applying scheduled changes:', error);
      toast.error('Error applying scheduled changes');
    } finally {
      setLoading(false);
    }
  };

  const cancelScheduledChange = async (scheduleId) => {
    try {
      const response = await apiService.cancelScheduledPriceChange(scheduleId);
      
      if (response.success) {
        toast.success('Scheduled change cancelled');
        await fetchScheduledChanges();
        await fetchProducts({ forceRefresh: true });
      }
    } catch (error) {
      console.error('Error cancelling scheduled change:', error);
      toast.error('Error cancelling scheduled change');
    }
  };

  // Price History
  const viewPriceHistory = async (product) => {
    console.log('🔍 viewPriceHistory called with product:', product);
    console.log('📦 Product ID:', product._id);
    console.log('📦 Product Name:', product.itemName);
    
    try {
      setSelectedProduct(product);
      console.log('📡 Making API call to getPriceHistory...');
      
      const response = await apiService.getPriceHistory(product._id);
      console.log('📊 API Response:', response);
      
      if (response.success) {
        console.log('✅ API call successful');
        console.log('📋 Price history data:', response.data);
        console.log('📊 Number of history records:', response.data.length);
        
        setPriceHistory(response.data);
        setShowHistoryModal(true);
        console.log('✅ Modal should now be visible');
        console.log('📊 Modal state - showHistoryModal:', true);
        console.log('📊 Modal state - selectedProduct:', product);
        console.log('📊 Modal state - priceHistory length:', response.data.length);
      } else {
        console.error('❌ API response not successful:', response);
        toast.error('Failed to fetch price history');
      }
    } catch (error) {
      console.error('❌ Error fetching price history:', error);
      console.error('❌ Error details:', error.response?.data);
      toast.error('Error fetching price history: ' + (error.response?.data?.message || error.message));
    }
  };

  // Fetch all price history for the Price History tab
  const fetchAllPriceHistory = async (page = 1) => {
    try {
      setHistoryLoading(true);
      
      const params = {
        page,
        limit: historyItemsPerPage,
        ...historyFilters
      };
      
      console.log('📡 Fetching all price history with params:', params);
      
      const response = await apiService.getAllPriceHistory(params);
      
      if (response.success) {
        setAllPriceHistory(response.data);
        setHistoryPagination(response.pagination);
        console.log('✅ All price history loaded:', response.data.length, 'records');
      } else {
        toast.error('Failed to fetch price history');
      }
    } catch (error) {
      console.error('Error fetching all price history:', error);
      toast.error('Error fetching price history');
    } finally {
      setHistoryLoading(false);
    }
  };

  // Load price history when switching to history tab or when itemsPerPage changes
  useEffect(() => {
    if (activeTab === 'history') {
      fetchAllPriceHistory();
    }
  }, [activeTab, historyFilters, historyItemsPerPage]);

  // Update discount information
  const updateDiscountInfo = async () => {
    try {
      setLoading(true);
      console.log('🔄 Updating discount information for all products...');
      
      const response = await apiService.updateDiscountInfo();
      
      console.log('📊 Update discount response:', response);
      
      if (response.success) {
        toast.success(`Updated discount info for ${response.updatedCount} products`);
        console.log(`✅ Successfully updated ${response.updatedCount} products`);
        console.log('🔄 Refreshing product data...');
        await fetchProducts({ forceRefresh: true });
      } else {
        toast.error('Failed to update discount info: ' + (response.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error updating discount info:', error);
      toast.error('Error updating discount info: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Load validation warnings
  const loadValidationWarnings = async () => {
    const requestId = ++validationWarningsRequestRef.current;
    const warningGeneration = dealerPricingCatalogGeneration;

    try {
      setWarningsLoading(true);
      const response = await runSharedPricingRequest(
        `dealer-pricing-validation-warnings:${warningGeneration}`,
        () => apiService.get('/dealer-pricing/validation-warnings')
      );

      if (warningGeneration !== dealerPricingCatalogGeneration) return;

      if (response.success) {
        setValidationWarnings(response.data?.warnings || []);
      }
    } catch (error) {
      if (warningGeneration !== dealerPricingCatalogGeneration) return;
      console.error('Error loading validation warnings:', error);
    } finally {
      // The latest warning request owns the loading flag. It must clear the
      // flag even if a catalog mutation invalidated its response.
      if (requestId === validationWarningsRequestRef.current) {
        setWarningsLoading(false);
      }
    }
  };

  // Run comprehensive validation and auto-sync
  const runComprehensiveValidation = async () => {
    try {
      setLoading(true);
      toast.info('Running comprehensive price validation and auto-sync for all products...');
      
      console.log('🚀 Starting comprehensive validation...');
      const response = await apiService.post('/dealer-pricing/validate-and-sync-all');
      console.log('📊 Validation response:', response);
      console.log('📊 Response structure check:', {
        hasResponse: !!response,
        hasData: !!response?.data,
        dataSuccess: response?.data?.success,
        responseSuccess: response?.success,
        message: response?.data?.message || response?.message
      });
      
      // Handle different response structures from apiService
      let actualResponse = response;
      if (response?.data && typeof response.data === 'object' && response.data.success !== undefined) {
        // Response is wrapped in { data: { success: true, ... } }
        actualResponse = response.data;
      }
      
      if (actualResponse && actualResponse.success) {
        const results = actualResponse.data;
        console.log('✅ Validation results:', results);
        
        toast.success(
          `✅ Validation completed! Processed ${results.totalProducts} products, ` +
          `corrected ${results.correctedProducts}, created ${results.newProductsCreated} new records, ` +
          `synced ${results.syncedFromPurchases + results.syncedFromInvoices} from purchases/invoices`
        );
        
        // Reload data to show updated information
        console.log('🔄 Reloading product data...');
        await Promise.all([
          fetchProducts({ forceRefresh: true }),
          loadValidationWarnings()
        ]);
        
        // Show detailed results in console
        console.log('🎯 Comprehensive validation results:', results);
        
        if (results.warnings && results.warnings.length > 0) {
          toast.warn(`⚠️ Found ${results.warnings.length} price validation warnings. Check the warnings panel.`);
        }
        
        console.log('✅ Comprehensive validation completed successfully!');
        
      } else {
        console.error('❌ Validation response not successful:', actualResponse);
        throw new Error(actualResponse?.message || 'Validation failed - invalid response');
      }
    } catch (error) {
      console.error('❌ Error running comprehensive validation:', error);
      console.error('❌ Error details:', error.response?.data);
      
      // More detailed error message
      let errorMessage = 'Validation failed';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error('Validation failed: ' + errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Auto-create missing pricing records for all products
  const autoCreateMissingPricing = async () => {
    try {
      setLoading(true);
      toast.info('Auto-creating missing pricing records for all products...');
      
      console.log('🚀 Starting auto-create missing pricing records...');
      const response = await apiService.post('/dealer-pricing/auto-create-missing');
      console.log('📊 Auto-create response:', response);
      
      // Handle different response structures from apiService
      let actualResponse = response;
      if (response?.data && typeof response.data === 'object' && response.data.success !== undefined) {
        // Response is wrapped in { data: { success: true, ... } }
        actualResponse = response.data;
      }
      
      if (actualResponse && actualResponse.success) {
        const createdCount = actualResponse.createdCount || 0;
        console.log('✅ Auto-create results:', actualResponse);
        
        toast.success(
          `✅ Auto-created ${createdCount} missing pricing records! All products now have pricing data.`
        );
        
        // Reload data to show updated information
        console.log('🔄 Reloading product data...');
        await fetchProducts({ forceRefresh: true });
        
        console.log('✅ Auto-create missing pricing completed successfully!');
        
      } else {
        console.error('❌ Auto-create response not successful:', actualResponse);
        throw new Error(actualResponse?.message || 'Auto-create failed - invalid response');
      }
    } catch (error) {
      console.error('❌ Error auto-creating missing pricing:', error);
      console.error('❌ Error details:', error.response?.data);
      
      // More detailed error message
      let errorMessage = 'Auto-create failed';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error('Auto-create failed: ' + errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (productId) => {
    const product = products.find(p => p._id === productId);
    if (product) {
      // Edit MRP (GST inclusive price) — sellingPrice will be auto-calculated
      const mrpValue = product.mrp || product.totalAmount || product.sellingPrice || 0;
      setPricingData({
        ...pricingData,
        [productId]: {
          sellingPrice: mrpValue, // Now stores MRP for editing
          purchasePrice: product.purchasePrice || 0
        }
      });
      setEditingId(productId);
    }
  };

  const handlePriceChange = (productId, field, value) => {
    setPricingData({
      ...pricingData,
      [productId]: {
        ...pricingData[productId],
        [field]: parseFloat(value) || 0
      }
    });
  };

  const calculateProfitMargin = (purchasePrice, sellingPrice) => {
    if (!purchasePrice || purchasePrice === 0) return 0;
    return ((sellingPrice - purchasePrice) / purchasePrice * 100).toFixed(2);
  };

  const handleSave = async (productId) => {
    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const product = products.find(p => p._id === productId);
      const pricing = pricingData[productId];

      if (!pricing || !pricing.sellingPrice) {
        setError('Please enter a valid MRP');
        return;
      }

      // pricing.sellingPrice now holds MRP (GST inclusive)
      // Calculate base sellingPrice from MRP: sellingPrice = MRP / (1 + GST/100)
      const mrpValue = pricing.sellingPrice;
      const gstRate = product.gst || 18; // Default 18% if not available
      const baseSellingPrice = parseFloat((mrpValue / (1 + gstRate / 100)).toFixed(2));

      // Save to DealerPricing model with both MRP and calculated sellingPrice
      const response = await apiService.createOrUpdateDealerPricing({
        productId: productId,
        sellingPrice: baseSellingPrice,
        mrp: mrpValue,
        purchasePrice: pricing.purchasePrice || product.purchasePrice || 0
      });

      if (response.success) {
        // Update local state with MRP
        const updatedProducts = products.map(p => {
          if (p._id === productId) {
            const purchasePrice = pricing.purchasePrice || p.purchasePrice || 0;
            return {
              ...p,
              sellingPrice: baseSellingPrice, // Base price (for margin calc)
              mrp: mrpValue, // MRP (GST inclusive)
              totalAmount: mrpValue, // Keep in sync
              purchasePrice: purchasePrice,
              pricingId: response.data._id,
              profitMargin: calculateProfitMargin(purchasePrice, baseSellingPrice)
            };
          }
          return p;
        });

        setProducts(updatedProducts);
        setFilteredProducts(updatedProducts);
        setEditingId(null);

        // Invalidate any catalog GET that started before this write. Keep the
        // immediate local patch for responsiveness, then reconcile all derived
        // pricing, margin, schedule, and source fields from a fresh snapshot.
        void fetchProducts({ forceRefresh: true });

        setSuccess('Pricing updated successfully!');
        setTimeout(() => setSuccess(''), 3000);
      }
    } catch (error) {
      console.error('Error saving pricing:', error);
      setError('Failed to save pricing: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = (productId) => {
    setEditingId(null);
    const newPricingData = { ...pricingData };
    delete newPricingData[productId];
    setPricingData(newPricingData);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="w-full">
        {/* Enhanced Header */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-lg shadow-lg p-6 mb-6 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <div className="p-2 bg-white bg-opacity-20 rounded-lg">
                  <IndianRupee className="w-8 h-8" />
                </div>
                Dealer Product Pricing
              </h1>
              <p className="text-blue-100 mt-2 text-lg">
                Manage purchase prices and dealer selling prices for products with advanced discount analysis
              </p>
              <div className="flex items-center gap-4 mt-3 text-sm">
                <div className="flex items-center gap-2 bg-white bg-opacity-20 px-3 py-1 rounded-full">
                  <Package className="w-4 h-4" />
                  <span>{filteredProducts.length} Products</span>
                </div>
                <div className="flex items-center gap-2 bg-white bg-opacity-20 px-3 py-1 rounded-full">
                  <TrendingUp className="w-4 h-4" />
                  <span>Real-time Analysis</span>
                </div>
                <div className="flex items-center gap-2 bg-white bg-opacity-20 px-3 py-1 rounded-full">
                  <Target className="w-4 h-4" />
                  <span>Smart Discounting</span>
                </div>
              </div>
            </div>
            <div className="text-right">
              {/* Auto-refresh Controls */}
              <div className="mb-4 p-3 bg-white bg-opacity-20 rounded-lg">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-sm font-semibold">Auto Refresh:</span>
                  <button
                    onClick={() => setAutoRefresh(!autoRefresh)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 ${
                      autoRefresh ? 'bg-green-500' : 'bg-gray-400'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        autoRefresh ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                  <span className={`text-xs font-medium ${autoRefresh ? 'text-green-200' : 'text-gray-300'}`}>
                    {autoRefresh ? 'ON' : 'OFF'}
                  </span>
                </div>
                {autoRefresh && (
                  <div className="flex items-center gap-2 text-xs">
                    <span>Every</span>
                    <select
                      value={refreshInterval}
                      onChange={(e) => setRefreshInterval(parseInt(e.target.value))}
                      className="bg-white bg-opacity-20 text-white border border-white border-opacity-30 rounded px-2 py-1 text-xs"
                    >
                      <option value={15} className="text-gray-800">15s</option>
                      <option value={30} className="text-gray-800">30s</option>
                      <option value={60} className="text-gray-800">1m</option>
                      <option value={300} className="text-gray-800">5m</option>
                    </select>
                  </div>
                )}
              </div>
              
              <div className="text-sm text-blue-100 mb-1">Last Updated</div>
              <div className="text-lg font-semibold">{lastRefresh.toLocaleTimeString()}</div>
              <div className="text-sm text-blue-200">{lastRefresh.toLocaleDateString()}</div>
              {autoRefresh && (
                <div className="text-xs text-green-200 mt-1 flex items-center gap-1">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  Auto-refreshing every {refreshInterval}s
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Enhanced Tab Navigation */}
        <div className="bg-white rounded-lg shadow-sm mb-6 overflow-hidden">
          <div className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-gray-100">
            <nav className="flex space-x-0 px-6">
              <button
                onClick={() => setActiveTab('pricing')}
                className={`py-4 px-6 border-b-3 font-semibold text-sm transition-all duration-200 ${
                  activeTab === 'pricing'
                    ? 'border-blue-500 text-blue-600 bg-white shadow-sm'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-white hover:bg-opacity-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <IndianRupee className="w-5 h-5" />
                  <span>Product Pricing</span>
                  <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full font-bold">
                    {filteredProducts.length}
                  </span>
                </div>
              </button>
              <button
                onClick={() => setActiveTab('bulk')}
                className={`py-4 px-6 border-b-3 font-semibold text-sm transition-all duration-200 ${
                  activeTab === 'bulk'
                    ? 'border-blue-500 text-blue-600 bg-white shadow-sm'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-white hover:bg-opacity-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Zap className="w-5 h-5" />
                  <span>Bulk Operations</span>
                  {bulkProductCount > 0 && (
                    <span className="bg-orange-100 text-orange-800 text-xs px-2 py-1 rounded-full font-bold">
                      {bulkProductCount}
                    </span>
                  )}
                </div>
              </button>
              <button
                onClick={() => {
                  setActiveTab('scheduled');
                  fetchScheduledChanges();
                }}
                className={`py-4 px-6 border-b-3 font-semibold text-sm transition-all duration-200 ${
                  activeTab === 'scheduled'
                    ? 'border-blue-500 text-blue-600 bg-white shadow-sm'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-white hover:bg-opacity-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  <span>Scheduled Changes</span>
                  {scheduledChanges.length > 0 && (
                    <span className="bg-yellow-100 text-yellow-800 text-xs px-2 py-1 rounded-full font-bold">
                      {scheduledChanges.length}
                    </span>
                  )}
                </div>
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={`py-4 px-6 border-b-3 font-semibold text-sm transition-all duration-200 ${
                  activeTab === 'history'
                    ? 'border-blue-500 text-blue-600 bg-white shadow-sm'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-white hover:bg-opacity-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5" />
                  <span>Price History</span>
                </div>
              </button>
              <button
                onClick={() => {
                  setActiveTab('validation');
                  loadValidationWarnings();
                }}
                className={`py-4 px-6 border-b-3 font-semibold text-sm transition-all duration-200 ${
                  activeTab === 'validation'
                    ? 'border-blue-500 text-blue-600 bg-white shadow-sm'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-white hover:bg-opacity-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-5 h-5" />
                  <span>Price Validation</span>
                  {validationWarnings.length > 0 && (
                    <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full font-bold animate-pulse">
                      {validationWarnings.length}
                    </span>
                  )}
                </div>
              </button>
            </nav>
          </div>
        </div>

        {/* Enhanced Messages */}
        {error && (
          <div className="bg-gradient-to-r from-red-50 to-red-100 border-l-4 border-red-500 text-red-700 px-6 py-4 rounded-lg mb-4 shadow-sm">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-6 h-6 text-red-500" />
              <div>
                <div className="font-semibold">Error</div>
                <div className="text-sm">{error}</div>
              </div>
            </div>
          </div>
        )}

        {success && (
          <div className="bg-gradient-to-r from-green-50 to-green-100 border-l-4 border-green-500 text-green-700 px-6 py-4 rounded-lg mb-4 shadow-sm">
            <div className="flex items-center gap-3">
              <CheckCircle className="w-6 h-6 text-green-500" />
              <div>
                <div className="font-semibold">Success</div>
                <div className="text-sm">{success}</div>
              </div>
            </div>
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'pricing' && (
          <>
            {/* Enhanced Filters */}
            <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Filter className="w-5 h-5 text-blue-600" />
                  Advanced Filters & Controls
                </h3>
                
                {/* Enhanced Action Buttons Row */}
                <div className="flex flex-wrap gap-3">
                  {/* Primary Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={clearFilters}
                      className="px-4 py-2 text-gray-600 bg-white border-2 border-gray-300 rounded-lg hover:bg-gray-50 hover:border-gray-400 transition-all duration-200 flex items-center gap-2 font-medium"
                    >
                      <XCircle className="w-4 h-4" />
                      Clear Filters
                    </button>
                    
                    <button
                      onClick={autoCreateMissingPricing}
                      disabled={loading}
                      className="px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-lg hover:from-purple-700 hover:to-purple-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium shadow-lg hover:shadow-xl"
                    >
                      <Plus className="w-4 h-4" />
                      Auto-Create Missing
                    </button>
                  </div>

                  {/* Refresh Actions Group */}
                  <div className="flex gap-2 bg-gradient-to-r from-blue-50 to-indigo-50 p-2 rounded-lg border border-blue-200">
                    <div className="text-xs font-semibold text-blue-800 px-2 py-1 bg-blue-100 rounded">
                      REFRESH DATA
                    </div>
                    <button
                      onClick={updateDiscountInfo}
                      disabled={loading}
                      className="px-3 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium shadow-md hover:shadow-lg text-sm"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                      Discounts
                    </button>
                    
                    <button
                      onClick={fetchPurchaseDiscounts}
                      disabled={loading}
                      className="px-3 py-2 bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-lg hover:from-orange-700 hover:to-orange-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium shadow-md hover:shadow-lg text-sm"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                      Purchase
                    </button>
                    
                    <button
                      onClick={fetchSalesDiscounts}
                      disabled={loading}
                      className="px-3 py-2 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white rounded-lg hover:from-indigo-700 hover:to-indigo-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium shadow-md hover:shadow-lg text-sm"
                    >
                      <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                      Sales Limits
                    </button>
                  </div>

                  {/* Advanced Actions */}
                  <div className="flex gap-2">
                    <button
                      onClick={runComprehensiveValidation}
                      disabled={loading}
                      className="px-4 py-2 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium shadow-lg hover:shadow-xl"
                    >
                      <Zap className="w-4 h-4" />
                      Comprehensive Validation
                    </button>
                  </div>
                  
                  {/* Sales Discount Toggle - Enhanced Design */}
                  <div className="flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-purple-50 to-purple-100 border-2 border-purple-200 rounded-lg shadow-sm">
                    <Target className="w-5 h-5 text-purple-600" />
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-purple-800">Sales Discount Analysis</span>
                      <span className="text-xs text-purple-600">Include in margin calculation</span>
                    </div>
                    <button
                      onClick={() => setSalesDiscountToggle(!salesDiscountToggle)}
                      className={`relative inline-flex h-7 w-12 items-center rounded-full transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 shadow-inner ${
                        salesDiscountToggle ? 'bg-gradient-to-r from-purple-600 to-purple-700 shadow-lg' : 'bg-gray-300'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform duration-300 shadow-md ${
                          salesDiscountToggle ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                    <div className="flex flex-col items-center">
                      <span className={`text-sm font-bold ${salesDiscountToggle ? 'text-purple-700' : 'text-gray-500'}`}>
                        {salesDiscountToggle ? 'ON' : 'OFF'}
                      </span>
                      <span className="text-xs text-gray-500">
                        {salesDiscountToggle ? 'Included' : 'Excluded'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Loading Indicator */}
              {loading && (
                <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    <span className="text-sm font-medium text-blue-800">
                      Updating data... Please wait
                    </span>
                  </div>
                </div>
              )}

              {/* Validation Summary */}
              {validationWarnings.length > 0 && (
                <div className="mb-4 p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border-2 border-yellow-200 rounded-lg shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 text-yellow-600" />
                      <span className="text-sm font-bold text-yellow-800">
                        {validationWarnings.length} pricing issues detected
                      </span>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <span className="bg-red-100 text-red-800 px-3 py-1 rounded-full font-semibold border border-red-200">
                        High: {validationWarnings.filter(w => w.severity === 'HIGH').length}
                      </span>
                      <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full font-semibold border border-yellow-200">
                        Medium: {validationWarnings.filter(w => w.severity === 'MEDIUM').length}
                      </span>
                      <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full font-semibold border border-blue-200">
                        Low: {validationWarnings.filter(w => w.severity === 'LOW').length}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 text-sm text-yellow-700 font-medium">
                    💡 Check the "Price Validation" tab for detailed information and auto-fix options.
                  </div>
                </div>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input
                      type="text"
                      placeholder="Search products..."
                      value={filters.search || ''}
                      onChange={(e) => handleFilterChange('search', e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
                
                {/* Searchable Brand Dropdown */}
                <div className="relative searchable-dropdown">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Brand</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search brands..."
                      value={dropdownSearches.brand}
                      onChange={(e) => handleDropdownSearch('brand', e.target.value)}
                      onFocus={() => toggleDropdown('brand')}
                      className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
                      readOnly={false}
                    />
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                    
                    {dropdownOpen.brand && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto dropdown-list">
                        <div 
                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b"
                          onClick={() => selectDropdownOption('brand', '', '')}
                        >
                          <span className="text-gray-500">All Brands</span>
                        </div>
                        {getFilteredOptions('brand').map(brand => (
                          <div
                            key={brand._id}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                            onClick={() => selectDropdownOption('brand', brand._id, brand.name)}
                          >
                            {brand.name}
                          </div>
                        ))}
                        {getFilteredOptions('brand').length === 0 && dropdownSearches.brand && (
                          <div className="px-3 py-2 text-gray-500 text-center">
                            No brands found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Searchable Category Dropdown */}
                <div className="relative searchable-dropdown">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search categories..."
                      value={dropdownSearches.category}
                      onChange={(e) => handleDropdownSearch('category', e.target.value)}
                      onFocus={() => toggleDropdown('category')}
                      className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
                      readOnly={false}
                    />
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                    
                    {dropdownOpen.category && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto dropdown-list">
                        <div 
                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b"
                          onClick={() => selectDropdownOption('category', '', '')}
                        >
                          <span className="text-gray-500">All Categories</span>
                        </div>
                        {getFilteredOptions('category').map(category => (
                          <div
                            key={category._id}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                            onClick={() => selectDropdownOption('category', category._id, category.name)}
                          >
                            {category.name}
                          </div>
                        ))}
                        {getFilteredOptions('category').length === 0 && dropdownSearches.category && (
                          <div className="px-3 py-2 text-gray-500 text-center">
                            No categories found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Searchable Subcategory Dropdown */}
                <div className="relative searchable-dropdown">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Subcategory</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search subcategories..."
                      value={dropdownSearches.subcategory}
                      onChange={(e) => handleDropdownSearch('subcategory', e.target.value)}
                      onFocus={() => toggleDropdown('subcategory')}
                      className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
                      readOnly={false}
                    />
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                    
                    {dropdownOpen.subcategory && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto dropdown-list">
                        <div 
                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b"
                          onClick={() => selectDropdownOption('subcategory', '', '')}
                        >
                          <span className="text-gray-500">All Subcategories</span>
                        </div>
                        {getFilteredOptions('subcategory').map(subcategory => (
                          <div
                            key={subcategory._id}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                            onClick={() => selectDropdownOption('subcategory', subcategory._id, subcategory.name)}
                          >
                            {subcategory.name}
                          </div>
                        ))}
                        {getFilteredOptions('subcategory').length === 0 && dropdownSearches.subcategory && (
                          <div className="px-3 py-2 text-gray-500 text-center">
                            No subcategories found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Scheduled Changes</label>
                  <select
                    value={filters.hasScheduledChange}
                    onChange={(e) => handleFilterChange('hasScheduledChange', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">All Products</option>
                    <option value="true">Has Scheduled Changes</option>
                    <option value="false">No Scheduled Changes</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Direct Discounts</label>
                  <select
                    value={filters.hasDirectDiscount}
                    onChange={(e) => handleFilterChange('hasDirectDiscount', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">All Products</option>
                    <option value="true">Has Direct Discount</option>
                    <option value="false">No Direct Discount</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Purchase Discounts</label>
                  <select
                    value={filters.hasPurchaseDiscount}
                    onChange={(e) => handleFilterChange('hasPurchaseDiscount', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">All Products</option>
                    <option value="true">Has Purchase Discount</option>
                    <option value="false">No Purchase Discount</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Products Table */}
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              {loading ? (
                <div className="p-12 text-center">
                  <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                  <p className="mt-4 text-gray-600">Loading products...</p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-12 text-center">
                  <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-600 text-lg">No products found</p>
                  <p className="text-gray-500 mt-2">Try adjusting your search terms or filters</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Product Details
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Purchase Info
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Selling Info (MRP)
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Discounts
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actual Margin
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredProducts
                        .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                        .map((product) => {
                        const isEditing = editingId === product._id;
                        const pricing = pricingData[product._id] || {
                          sellingPrice: product.sellingPrice || 0,
                          purchasePrice: product.purchasePrice || 0
                        };
                        
                        // Enhanced margin calculation with discounts
                        const calculateActualMargin = (purchasePrice, sellingPrice, purchaseDiscount, salesDiscount, includeSalesDiscount = true) => {
                          if (!purchasePrice || !sellingPrice) return { margin: 0, effectivePurchase: 0, effectiveSelling: 0, profit: 0 };
                          
                          // Calculate effective purchase price (after purchase discount from suppliers)
                          const effectivePurchase = purchasePrice - (purchasePrice * (purchaseDiscount || 0) / 100);
                          
                          // Calculate effective selling price (conditionally include sales discount to dealers)
                          const effectiveSelling = includeSalesDiscount 
                            ? sellingPrice - (sellingPrice * (salesDiscount || 0) / 100)
                            : sellingPrice;
                          
                          // Calculate actual margin and profit
                          const margin = effectivePurchase > 0 ? ((effectiveSelling - effectivePurchase) / effectivePurchase) * 100 : 0;
                          const profit = effectiveSelling - effectivePurchase;
                          
                          return { 
                            margin: margin.toFixed(2), 
                            effectivePurchase: effectivePurchase.toFixed(2), 
                            effectiveSelling: effectiveSelling.toFixed(2),
                            profit: profit.toFixed(2)
                          };
                        };
                        
                        const purchasePrice = pricing.purchasePrice || product.purchasePrice || 0;
                        const sellingPrice = pricing.sellingPrice || product.sellingPrice || 0;
                        
                        // Get discount information from the product data
                        const purchaseDiscountPercentage = product.purchaseDiscountInfo?.directDiscountPercentage || 0;
                        const salesDirectDiscountPercentage = product.salesDiscountInfo?.directDiscountPercentage || product.directDiscountPercentage || 0;
                        const maxDiscountLimit = product.maxDiscountLimit || product.salesDiscountInfo?.maxDiscountLimit || 0; // Fixed: Use 0% instead of 100% as fallback
                        
                        // Purchase discount source information
                        const purchaseDiscountSource = product.purchaseDiscountInfo?.discountSourceName || 'None';
                        const hasPurchaseDiscount = purchaseDiscountPercentage > 0;
                        
                        // Sales discount source information (showing both direct discount and max discount)
                        const salesDiscountSource = product.salesDiscountInfo?.discountSourceName || 'None';
                        // hasSalesDiscount: true if discount mapping exists (hasDiscount) OR if maxDiscountLimit > 0
                        const hasSalesDiscount = (product.salesDiscountInfo?.hasDiscount) || (salesDirectDiscountPercentage > 0) || (maxDiscountLimit > 0);
                        
                        const actualMarginData = calculateActualMargin(
                          purchasePrice, 
                          sellingPrice, 
                          purchaseDiscountPercentage, 
                          salesDirectDiscountPercentage, // Use direct discount for actual margin calculation
                          salesDiscountToggle
                        );
                        
                        // Calculate margin without sales discount for comparison
                        const marginWithoutSalesDiscount = calculateActualMargin(
                          purchasePrice, 
                          sellingPrice, 
                          purchaseDiscountPercentage, 
                          salesDirectDiscountPercentage, // Use direct discount for actual margin calculation
                          false
                        );
                        
                        const basicMargin = calculateProfitMargin(purchasePrice, sellingPrice);

                        return (
                          <tr key={product._id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div>
                                <div className="text-sm font-medium text-gray-900">
                                  {product.itemName || 'N/A'}
                                </div>
                                <div className="text-sm text-gray-500">
                                  Code: {product.productCode || 'N/A'}
                                </div>
                                {product.internalRate && (
                                  <div className="text-xs text-indigo-600 font-medium mt-0.5">
                                    Internal Rate: {product.internalRate}
                                  </div>
                                )}
                                <div className="text-xs text-gray-400 mt-1">
                                  {product.brand?.name && `Brand: ${product.brand.name}`}
                                  {product.category?.name && ` | Category: ${product.category.name}`}
                                  {product.subcategory?.name && ` | Sub: ${product.subcategory.name}`}
                                </div>
                                {product.hasScheduledChange && (
                                  <div className="flex items-center gap-1 mt-1">
                                    <Clock className="w-3 h-3 text-orange-500" />
                                    <span className="text-xs text-orange-600">Scheduled Change</span>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex flex-col">
                                <div className="text-sm font-semibold text-gray-900">
                                  ₹{(purchasePrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
                                </div>
                                <div className="text-xs text-gray-500">
                                  Source: {product.purchasePriceSource || 'manual'}
                                </div>
                                {hasPurchaseDiscount && (
                                  <div className="text-xs text-green-600 mt-1">
                                    <div>Discount: -{purchaseDiscountPercentage}%</div>
                                    <div>After: ₹{parseFloat(actualMarginData.effectivePurchase).toLocaleString('en-IN')}</div>
                                    <div className="text-xs text-gray-500">From: {purchaseDiscountSource}</div>
                                  </div>
                                )}
                                {!hasPurchaseDiscount && (
                                  <div className="text-xs text-gray-400 mt-1">No purchase discount</div>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={pricing.sellingPrice || ''}
                                  onChange={(e) => handlePriceChange(product._id, 'sellingPrice', e.target.value)}
                                  min="0"
                                  step="0.01"
                                  className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                  placeholder="Enter MRP"
                                />
                              ) : (
                                <div className="flex flex-col">
                                  <div className="text-sm font-semibold text-blue-600">
                                    ₹{((product.mrp || product.totalAmount || sellingPrice).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    MRP (incl. GST)
                                  </div>
                                  {product.nextScheduledPrice && (
                                    <div className="text-xs text-orange-600 mt-1">
                                      Next: ₹{product.nextScheduledPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      <br />
                                      {new Date(product.nextScheduledDate).toLocaleDateString()}
                                    </div>
                                  )}
                                  {hasSalesDiscount && (
                                    <div className="text-xs text-purple-600 mt-1">
                                      {salesDirectDiscountPercentage > 0 && (
                                        <div className="mb-1 pb-1 border-b border-purple-200">
                                          <div>Direct Discount: {salesDirectDiscountPercentage}%</div>
                                          <div>Amount: -₹{(sellingPrice * salesDirectDiscountPercentage / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                                        </div>
                                      )}
                                      <div>Max Discount Limit: {maxDiscountLimit}%</div>
                                      <div>After Max Discount: ₹{parseFloat(actualMarginData.effectiveSelling).toLocaleString('en-IN')}</div>
                                      <div className="text-xs text-gray-500">From: {salesDiscountSource}</div>
                                    </div>
                                  )}
                                  {!hasSalesDiscount && (
                                    <div className="text-xs text-gray-400 mt-1">No sales discount limit</div>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex flex-col gap-2">
                                {/* Purchase Discount Section */}
                                <div className="bg-blue-50 p-2 rounded border">
                                  <div className="text-xs font-semibold text-blue-800 mb-1">Purchase Discounts (From Suppliers)</div>
                                  {hasPurchaseDiscount ? (
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-1">
                                        <Truck className="w-3 h-3 text-blue-500" />
                                        <span className="text-xs font-medium text-blue-600">
                                          -{purchaseDiscountPercentage}%
                                        </span>
                                      </div>
                                      <div className="text-xs text-blue-700">
                                        Source: {purchaseDiscountSource}
                                      </div>
                                      <div className="text-xs text-blue-600">
                                        Saves: ₹{(purchasePrice * purchaseDiscountPercentage / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-xs text-gray-500">No purchase discount</div>
                                  )}
                                </div>
                                
                                {/* Sales Discount Section */}
                                <div className="bg-green-50 p-2 rounded border">
                                  <div className="text-xs font-semibold text-green-800 mb-1">Sales Discounts (Max Limit to Dealers)</div>
                                  {hasSalesDiscount ? (
                                    <div className="space-y-1">
                                      {salesDirectDiscountPercentage > 0 && (
                                        <div className="mb-2 pb-2 border-b border-green-300">
                                          <div className="flex items-center gap-1">
                                            <ShoppingCart className="w-3 h-3 text-blue-500" />
                                            <span className="text-xs font-medium text-blue-600">
                                              Direct: {salesDirectDiscountPercentage}%
                                            </span>
                                          </div>
                                          <div className="text-xs text-blue-600">
                                            Amount: -₹{(sellingPrice * salesDirectDiscountPercentage / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                          </div>
                                        </div>
                                      )}
                                      <div className="flex items-center gap-1">
                                        <ShoppingCart className="w-3 h-3 text-green-500" />
                                        <span className="text-xs font-medium text-green-600">
                                          Max: {maxDiscountLimit}%
                                        </span>
                                      </div>
                                      <div className="text-xs text-green-700">
                                        Source: {salesDiscountSource}
                                      </div>
                                      <div className="text-xs text-green-600">
                                        Max Reduction: ₹{(sellingPrice * maxDiscountLimit / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="text-xs text-gray-500">No sales discount limit</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex flex-col">
                                {/* Basic Margin (without discounts) */}
                                <div className="text-xs text-gray-500 mb-1">
                                  <span className="font-medium">Basic Margin:</span>
                                  <span className={`ml-1 ${parseFloat(basicMargin) >= 0 ? 'text-gray-600' : 'text-red-600'}`}>
                                    {parseFloat(basicMargin) > 0 ? '+' : ''}{basicMargin}%
                                  </span>
                                </div>
                                
                                {/* Sales Discount Toggle Status */}
                                <div className="mb-2 p-2 bg-purple-50 rounded border">
                                  <div className="text-xs font-semibold text-purple-800 mb-1 flex items-center gap-1">
                                    <Target className="w-3 h-3" />
                                    Sales Discount: {salesDiscountToggle ? 'INCLUDED' : 'EXCLUDED'}
                                  </div>
                                  <div className="text-xs text-purple-600">
                                    {salesDiscountToggle ? 'Showing margin after dealer discounts' : 'Showing margin before dealer discounts'}
                                  </div>
                                </div>
                                
                                {/* Current Margin (based on toggle) */}
                                <div className={`text-sm font-bold mb-2 p-2 rounded border-2 ${
                                  salesDiscountToggle ? 'border-purple-300 bg-purple-50' : 'border-blue-300 bg-blue-50'
                                } ${
                                  parseFloat(actualMarginData.margin) > 0 ? 'text-green-600' : 
                                  parseFloat(actualMarginData.margin) < 0 ? 'text-red-600' : 'text-gray-600'
                                }`}>
                                  <span className="text-xs text-gray-600">
                                    {salesDiscountToggle ? 'Final Margin (After Sales Discount):' : 'Margin (Before Sales Discount):'}
                                  </span><br />
                                  {parseFloat(actualMarginData.margin) > 0 ? '+' : ''}{actualMarginData.margin}%
                                </div>
                                
                                {/* Comparison Margin (opposite of toggle) */}
                                {hasSalesDiscount && (
                                  <div className={`text-xs mb-2 p-2 rounded border ${
                                    !salesDiscountToggle ? 'border-purple-200 bg-purple-25' : 'border-blue-200 bg-blue-25'
                                  } ${
                                    parseFloat(marginWithoutSalesDiscount.margin) > 0 ? 'text-green-500' : 
                                    parseFloat(marginWithoutSalesDiscount.margin) < 0 ? 'text-red-500' : 'text-gray-500'
                                  }`}>
                                    <span className="text-gray-500">
                                      {!salesDiscountToggle ? 'With Sales Discount:' : 'Without Sales Discount:'}
                                    </span><br />
                                    <span className="font-medium">
                                      {parseFloat(!salesDiscountToggle ? actualMarginData.margin : marginWithoutSalesDiscount.margin) > 0 ? '+' : ''}
                                      {!salesDiscountToggle ? actualMarginData.margin : marginWithoutSalesDiscount.margin}%
                                    </span>
                                  </div>
                                )}
                                
                                {/* Profit Analysis */}
                                <div className="bg-gray-50 p-2 rounded text-xs space-y-1">
                                  <div className="font-medium text-gray-700">Profit Analysis:</div>
                                  <div className="text-gray-600">
                                    Basic: ₹{(sellingPrice - purchasePrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </div>
                                  <div className={`font-medium ${
                                    parseFloat(actualMarginData.profit) > 0 ? 'text-green-600' : 
                                    parseFloat(actualMarginData.profit) < 0 ? 'text-red-600' : 'text-gray-600'
                                  }`}>
                                    Current: ₹{parseFloat(actualMarginData.profit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                  </div>
                                  <div className="text-gray-500 text-xs">
                                    ({salesDiscountToggle ? 'After all discounts' : 'After purchase discounts only'})
                                  </div>
                                  
                                  {/* Sales Discount Impact */}
                                  {hasSalesDiscount && (
                                    <div className="mt-1 pt-1 border-t border-gray-200">
                                      <div className="text-purple-600 font-medium">
                                        Max Sales Discount Impact:
                                      </div>
                                      <div className="text-purple-600">
                                        -₹{(sellingPrice * maxDiscountLimit / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                      </div>
                                      <div className="text-xs text-gray-500">
                                        ({maxDiscountLimit}% max limit from Dealer Discount Management)
                                      </div>
                                    </div>
                                  )}
                                </div>
                                
                                {/* Margin Range for Floating Discounts */}
                                {product.marginRange && product.marginRange.min !== product.marginRange.max && (
                                  <div className="text-xs text-orange-600 mt-1 bg-orange-50 p-1 rounded">
                                    <div className="font-medium">Floating Range:</div>
                                    <div>{product.marginRange.min.toFixed(1)}% - {product.marginRange.max.toFixed(1)}%</div>
                                  </div>
                                )}
                                
                                {/* Status Indicators */}
                                {product.hasScheduledChange && (
                                  <div className="flex items-center gap-1 mt-1">
                                    <Clock className="w-3 h-3 text-orange-500" />
                                    <span className="text-xs text-orange-600">Scheduled</span>
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                              <div className="flex items-center gap-2">
                                {isEditing ? (
                                  <>
                                    <button
                                      onClick={() => handleSave(product._id)}
                                      disabled={saving}
                                      className="bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-1"
                                    >
                                      <Save className="w-4 h-4" />
                                      {saving ? 'Saving...' : 'Save'}
                                    </button>
                                    <button
                                      onClick={() => handleCancel(product._id)}
                                      disabled={saving}
                                      className="bg-gray-300 text-gray-700 px-3 py-1 rounded-lg hover:bg-gray-400 disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      onClick={() => handleEdit(product._id)}
                                      className="bg-blue-600 text-white px-3 py-1 rounded-lg hover:bg-blue-700 flex items-center gap-1"
                                    >
                                      <Edit2 className="w-4 h-4" />
                                      Edit
                                    </button>
                                    <button
                                      onClick={() => viewPriceHistory(product)}
                                      className="bg-gray-600 text-white px-3 py-1 rounded-lg hover:bg-gray-700 flex items-center gap-1"
                                    >
                                      <History className="w-4 h-4" />
                                      History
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
              )}
            </div>

            {/* Help Section */}
            <div className="bg-blue-50 rounded-lg p-4 mb-6">
              <h4 className="text-sm font-semibold text-blue-900 mb-2">Enhanced Pricing & Margin Analysis</h4>
              <div className="text-sm text-blue-800 space-y-1">
                <p>• <strong>Purchase Info</strong>: Shows purchase prices, sources, and effective prices after purchase discounts from suppliers</p>
                <p>• <strong>Selling Info (MRP)</strong>: Displays MRP (selling prices), scheduled changes, and effective prices after maximum sales discount limits</p>
                <p>• <strong>Discounts</strong>: Shows purchase discounts (from suppliers) and maximum sales discount limits (from Dealer Discount Management)</p>
                <p>• <strong>Sales Discount Toggle</strong>: Toggle ON/OFF to include/exclude maximum sales discount limits in margin calculations</p>
                <p>• <strong>Maximum Discount Limits</strong>: Uses the actual maximum discount limits set in Dealer Discount Management (not direct discounts)</p>
                <p>• <strong>Actual Margin</strong>: Shows basic margin, current margin (based on toggle), and comparison margin for complete analysis</p>
                <p>• <strong>Profit Analysis</strong>: Compares basic profit vs current profit, shows maximum sales discount impact based on toggle setting</p>
                <p>• <strong>Auto-Sync</strong>: Purchase prices auto-update from orders, discount limits sync from Dealer Discount Management</p>
                <p>• <strong>Floating Discounts</strong>: Shows margin ranges when floating purchase discounts are applicable</p>
                <p>• <strong>Refresh Functions</strong>: Manually refresh purchase discounts and sales discount limits from latest approved mappings</p>
              </div>
            </div>
          </>
        )}

        {/* Bulk Operations Tab */}
        {activeTab === 'bulk' && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Zap className="w-5 h-5" />
                Bulk Price Operations
              </h3>
            </div>

            {/* Step 1: Select Filter Type */}
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <h4 className="text-md font-semibold text-blue-900 mb-3 flex items-center gap-2">
                <Filter className="w-4 h-4" />
                Step 1: Choose Filter Type (Select Only One)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Searchable Brand Dropdown */}
                <div className="relative searchable-dropdown">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Brand</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search brands..."
                      value={bulkOperation.filterType === 'brand' ? getBulkSelectedOptionName('brand', bulkOperation.filterId) : bulkDropdownSearches.brand}
                      onChange={(e) => {
                        handleBulkDropdownSearch('brand', e.target.value);
                        if (bulkOperation.filterType === 'brand') {
                          handleBulkOperationChange('filterId', '');
                        }
                      }}
                      onFocus={() => toggleBulkDropdown('brand')}
                      disabled={bulkOperation.filterType && bulkOperation.filterType !== 'brand'}
                      className={`w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer ${
                        bulkOperation.filterType && bulkOperation.filterType !== 'brand' ? 'bg-gray-100 cursor-not-allowed' : ''
                      }`}
                      readOnly={false}
                    />
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                    
                    {bulkDropdownOpen.brand && !(bulkOperation.filterType && bulkOperation.filterType !== 'brand') && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto dropdown-list">
                        <div 
                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b"
                          onClick={() => {
                            handleBulkOperationChange('filterType', '');
                            handleBulkOperationChange('filterId', '');
                            setBulkDropdownSearches(prev => ({ ...prev, brand: '' }));
                            setBulkDropdownOpen(prev => ({ ...prev, brand: false }));
                          }}
                        >
                          <span className="text-gray-500">Clear Selection</span>
                        </div>
                        {getBulkFilteredOptions('brand').map(brand => (
                          <div
                            key={brand._id}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                            onClick={() => selectBulkDropdownOption('brand', brand._id, brand.name)}
                          >
                            {brand.name}
                          </div>
                        ))}
                        {getBulkFilteredOptions('brand').length === 0 && bulkDropdownSearches.brand && (
                          <div className="px-3 py-2 text-gray-500 text-center">
                            No brands found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Searchable Category Dropdown */}
                <div className="relative searchable-dropdown">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Category</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search categories..."
                      value={bulkOperation.filterType === 'category' ? getBulkSelectedOptionName('category', bulkOperation.filterId) : bulkDropdownSearches.category}
                      onChange={(e) => {
                        handleBulkDropdownSearch('category', e.target.value);
                        if (bulkOperation.filterType === 'category') {
                          handleBulkOperationChange('filterId', '');
                        }
                      }}
                      onFocus={() => toggleBulkDropdown('category')}
                      disabled={bulkOperation.filterType && bulkOperation.filterType !== 'category'}
                      className={`w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer ${
                        bulkOperation.filterType && bulkOperation.filterType !== 'category' ? 'bg-gray-100 cursor-not-allowed' : ''
                      }`}
                      readOnly={false}
                    />
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                    
                    {bulkDropdownOpen.category && !(bulkOperation.filterType && bulkOperation.filterType !== 'category') && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto dropdown-list">
                        <div 
                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b"
                          onClick={() => {
                            handleBulkOperationChange('filterType', '');
                            handleBulkOperationChange('filterId', '');
                            setBulkDropdownSearches(prev => ({ ...prev, category: '' }));
                            setBulkDropdownOpen(prev => ({ ...prev, category: false }));
                          }}
                        >
                          <span className="text-gray-500">Clear Selection</span>
                        </div>
                        {getBulkFilteredOptions('category').map(category => (
                          <div
                            key={category._id}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                            onClick={() => selectBulkDropdownOption('category', category._id, category.name)}
                          >
                            {category.name}
                          </div>
                        ))}
                        {getBulkFilteredOptions('category').length === 0 && bulkDropdownSearches.category && (
                          <div className="px-3 py-2 text-gray-500 text-center">
                            No categories found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Searchable Subcategory Dropdown */}
                <div className="relative searchable-dropdown">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Subcategory</label>
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Search subcategories..."
                      value={bulkOperation.filterType === 'subcategory' ? getBulkSelectedOptionName('subcategory', bulkOperation.filterId) : bulkDropdownSearches.subcategory}
                      onChange={(e) => {
                        handleBulkDropdownSearch('subcategory', e.target.value);
                        if (bulkOperation.filterType === 'subcategory') {
                          handleBulkOperationChange('filterId', '');
                        }
                      }}
                      onFocus={() => toggleBulkDropdown('subcategory')}
                      disabled={bulkOperation.filterType && bulkOperation.filterType !== 'subcategory'}
                      className={`w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer ${
                        bulkOperation.filterType && bulkOperation.filterType !== 'subcategory' ? 'bg-gray-100 cursor-not-allowed' : ''
                      }`}
                      readOnly={false}
                    />
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4 pointer-events-none" />
                    
                    {bulkDropdownOpen.subcategory && !(bulkOperation.filterType && bulkOperation.filterType !== 'subcategory') && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto dropdown-list">
                        <div 
                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b"
                          onClick={() => {
                            handleBulkOperationChange('filterType', '');
                            handleBulkOperationChange('filterId', '');
                            setBulkDropdownSearches(prev => ({ ...prev, subcategory: '' }));
                            setBulkDropdownOpen(prev => ({ ...prev, subcategory: false }));
                          }}
                        >
                          <span className="text-gray-500">Clear Selection</span>
                        </div>
                        {getBulkFilteredOptions('subcategory').map(subcategory => (
                          <div
                            key={subcategory._id}
                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-b-0"
                            onClick={() => selectBulkDropdownOption('subcategory', subcategory._id, subcategory.name)}
                          >
                            {subcategory.name}
                          </div>
                        ))}
                        {getBulkFilteredOptions('subcategory').length === 0 && bulkDropdownSearches.subcategory && (
                          <div className="px-3 py-2 text-gray-500 text-center">
                            No subcategories found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {/* Product Count Display */}
              {bulkOperation.filterType && bulkOperation.filterId && (
                <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <Package className="w-5 h-5 text-green-600" />
                    <span className="text-green-800 font-semibold">
                      {bulkProductCount} products found in selected {bulkOperation.filterType}
                    </span>
                  </div>
                  {bulkProductCount > 0 && (
                    <div className="mt-2 text-sm text-green-700">
                      Selected: {bulkOperation.filterType === 'brand' 
                        ? filterOptions.brands.find(b => b._id === bulkOperation.filterId)?.name
                        : bulkOperation.filterType === 'category'
                        ? filterOptions.categories.find(c => c._id === bulkOperation.filterId)?.name
                        : filterOptions.subcategories.find(s => s._id === bulkOperation.filterId)?.name
                      }
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 flex gap-2">
                <button
                  onClick={clearBulkFilters}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  Clear Selection
                </button>
              </div>
            </div>

            {/* Step 2: Configure Price Change (only show if filter is selected) */}
            {bulkOperation.filterType && bulkOperation.filterId && bulkProductCount > 0 && (
              <div className="mb-6 p-4 bg-orange-50 rounded-lg border border-orange-200">
                <h4 className="text-md font-semibold text-orange-900 mb-3 flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Step 2: Configure Price Change for {bulkProductCount} Products
                </h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Change Type</label>
                      <select
                        value={bulkOperation.changeType}
                        onChange={(e) => handleBulkOperationChange('changeType', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="increase_percentage">Increase by Percentage (%)</option>
                        <option value="decrease_percentage">Decrease by Percentage (%)</option>
                        <option value="increase_amount">Increase by Amount (₹)</option>
                        <option value="decrease_amount">Decrease by Amount (₹)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Change Value {bulkOperation.changeType.includes('percentage') ? '(%)' : '(₹)'}
                      </label>
                      <input
                        type="number"
                        value={bulkOperation.changeValue}
                        onChange={(e) => handleBulkOperationChange('changeValue', e.target.value)}
                        min="0"
                        step={bulkOperation.changeType.includes('percentage') ? '0.1' : '0.01'}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder={bulkOperation.changeType.includes('percentage') ? 'e.g., 5.5' : 'e.g., 10.00'}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Application</label>
                      <div className="space-y-2">
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="applyImmediately"
                            checked={bulkOperation.applyImmediately}
                            onChange={() => handleBulkOperationChange('applyImmediately', true)}
                            className="mr-2"
                          />
                          Apply Immediately
                        </label>
                        <label className="flex items-center">
                          <input
                            type="radio"
                            name="applyImmediately"
                            checked={!bulkOperation.applyImmediately}
                            onChange={() => handleBulkOperationChange('applyImmediately', false)}
                            className="mr-2"
                          />
                          Schedule for Later
                        </label>
                      </div>
                    </div>

                    {!bulkOperation.applyImmediately && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Effective Date</label>
                        <input
                          type="date"
                          value={bulkOperation.effectiveDate}
                          onChange={(e) => handleBulkOperationChange('effectiveDate', e.target.value)}
                          min={new Date().toISOString().split('T')[0]}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Reason</label>
                      <input
                        type="text"
                        value={bulkOperation.reason}
                        onChange={(e) => handleBulkOperationChange('reason', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="e.g., Market price adjustment"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                      <textarea
                        value={bulkOperation.notes}
                        onChange={(e) => handleBulkOperationChange('notes', e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Additional notes..."
                      />
                    </div>

                    <div className="flex gap-3 pt-4">
                      <button
                        onClick={previewBulkChanges}
                        disabled={loading || !bulkOperation.changeValue}
                        className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <Eye className="w-4 h-4" />
                        Preview Changes ({bulkProductCount} products)
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Show selected products preview */}
            {bulkFilteredProducts.length > 0 && (
              <div className="mt-6 p-4 bg-gray-50 rounded-lg">
                <h4 className="text-md font-semibold text-gray-900 mb-3 flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Products in Selection (Showing first 10 of {bulkProductCount})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {bulkFilteredProducts.slice(0, 10).map(product => (
                    <div key={product._id} className="bg-white p-3 rounded border border-gray-200">
                      <div className="text-sm font-medium text-gray-900">{product.itemName}</div>
                      <div className="text-xs text-gray-500">{product.productCode}</div>
                      <div className="text-sm text-blue-600 mt-1">₹{(product.mrp || product.totalAmount || product.sellingPrice)?.toLocaleString('en-IN') || '0'}</div>
                    </div>
                  ))}
                </div>
                {bulkProductCount > 10 && (
                  <div className="text-center mt-3 text-sm text-gray-500">
                    ... and {bulkProductCount - 10} more products
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Scheduled Changes Tab */}
        {activeTab === 'scheduled' && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Clock className="w-5 h-5" />
                Scheduled Price Changes
              </h3>
              <button
                onClick={applyScheduledChanges}
                disabled={loading}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4" />
                Apply Due Changes
              </button>
            </div>

            {scheduledChanges.length === 0 ? (
              <div className="text-center py-12">
                <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 text-lg">No scheduled changes</p>
                <p className="text-gray-500 mt-2">Use bulk operations to schedule price changes</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Current Price</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">New Price</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Change</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Effective Date</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {scheduledChanges.map((schedule) => (
                      <tr key={schedule._id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">
                            {schedule.product?.itemName || 'N/A'}
                          </div>
                          <div className="text-sm text-gray-500">
                            {schedule.product?.productCode || 'N/A'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          ₹{schedule.currentPrice?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-blue-600">
                          ₹{schedule.newPrice?.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className={`text-sm font-semibold ${
                            schedule.newPrice > schedule.currentPrice ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {schedule.newPrice > schedule.currentPrice ? '+' : ''}
                            ₹{Math.abs(schedule.newPrice - schedule.currentPrice).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          <div className="text-xs text-gray-500">
                            {schedule.changeType?.replace('_', ' ')} {schedule.changeValue}
                            {schedule.changeType?.includes('percentage') ? '%' : '₹'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(schedule.effectiveDate).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            schedule.status === 'Scheduled' ? 'bg-orange-100 text-orange-800' :
                            schedule.status === 'Applied' ? 'bg-green-100 text-green-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {schedule.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          {schedule.status === 'Scheduled' && (
                            <button
                              onClick={() => cancelScheduledChange(schedule._id)}
                              className="text-red-600 hover:text-red-900 flex items-center gap-1"
                            >
                              <XCircle className="w-4 h-4" />
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <History className="w-5 h-5" />
                Price Change History
              </h3>
              <button
                onClick={() => fetchAllPriceHistory(1)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <RefreshCw className="w-4 h-4" />
                Refresh
              </button>
            </div>
            
            {/* Filters */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Search</label>
                <input
                  type="text"
                  placeholder="Product name, code, or reason..."
                  value={historyFilters.search}
                  onChange={(e) => setHistoryFilters({...historyFilters, search: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Change Type</label>
                <select
                  value={historyFilters.changeType}
                  onChange={(e) => setHistoryFilters({...historyFilters, changeType: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">All Types</option>
                  <option value="manual">Manual</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="bulk_update">Bulk Update</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
                <input
                  type="date"
                  value={historyFilters.dateFrom}
                  onChange={(e) => setHistoryFilters({...historyFilters, dateFrom: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
                <input
                  type="date"
                  value={historyFilters.dateTo}
                  onChange={(e) => setHistoryFilters({...historyFilters, dateTo: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            {/* History Table */}
            {historyLoading ? (
              <div className="text-center py-12">
                <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-4" />
                <p className="text-gray-600">Loading price history...</p>
              </div>
            ) : allPriceHistory.length === 0 ? (
              <div className="text-center py-12">
                <History className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 text-lg">No price history found</p>
                <p className="text-gray-500 mt-2">Try adjusting your filters or make some price changes</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Product
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Price Change
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Change Type
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Reason
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Changed By
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {allPriceHistory.map((record) => (
                        <tr key={record._id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {record.product?.itemName || 'Unknown Product'}
                              </div>
                              <div className="text-sm text-gray-500">
                                {record.product?.productCode || 'N/A'}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-600">₹{record.oldPrice}</span>
                              <span className="text-gray-400">→</span>
                              <span className="text-sm font-medium text-gray-900">₹{record.newPrice}</span>
                              <span className={`text-xs px-2 py-1 rounded-full ${
                                record.newPrice > record.oldPrice 
                                  ? 'bg-green-100 text-green-800' 
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {record.newPrice > record.oldPrice ? '+' : ''}
                                {((record.newPrice - record.oldPrice) / record.oldPrice * 100).toFixed(1)}%
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              record.changeType === 'manual' 
                                ? 'bg-blue-100 text-blue-800'
                                : record.changeType === 'scheduled'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-orange-100 text-orange-800'
                            }`}>
                              {record.changeType.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {new Date(record.changeDate).toLocaleDateString('en-IN', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-900 max-w-xs truncate" title={record.reason}>
                              {record.reason || 'No reason provided'}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {record.changedBy?.name || 'System'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {historyPagination.totalPages > 0 && (
                  <div className="mt-6 border-t border-gray-200 pt-4 max-w-full overflow-x-auto">
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 flex-wrap">
                        <div className="flex items-center space-x-2">
                          <label className="text-sm text-gray-700 whitespace-nowrap">Items per page:</label>
                          <select
                            value={historyItemsPerPage}
                            onChange={(e) => {
                              setHistoryItemsPerPage(Number(e.target.value));
                              setHistoryPagination(prev => ({ ...prev, currentPage: 1 }));
                            }}
                            className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                          </select>
                        </div>
                        <div className="text-sm text-gray-700 whitespace-nowrap">
                          Showing {((historyPagination.currentPage - 1) * historyItemsPerPage) + 1} to {Math.min(historyPagination.currentPage * historyItemsPerPage, historyPagination.totalRecords)} of {historyPagination.totalRecords} records
                        </div>
                      </div>
                      {historyPagination.totalPages > 1 && (
                        <div className="flex items-center gap-2 flex-wrap">
                          <button
                            onClick={() => fetchAllPriceHistory(1)}
                            disabled={!historyPagination.hasPrev}
                            className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="First page"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                            </svg>
                          </button>
                          <button
                            onClick={() => fetchAllPriceHistory(historyPagination.currentPage - 1)}
                            disabled={!historyPagination.hasPrev}
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Previous
                          </button>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-700 whitespace-nowrap">Page</span>
                            <input
                              type="number"
                              min="1"
                              max={historyPagination.totalPages}
                              value={historyPagination.currentPage}
                              onChange={(e) => {
                                const page = parseInt(e.target.value);
                                if (page >= 1 && page <= historyPagination.totalPages) {
                                  fetchAllPriceHistory(page);
                                }
                              }}
                              className="w-16 px-2 py-1 text-center border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-700 whitespace-nowrap">of {historyPagination.totalPages}</span>
                          </div>
                          <button
                            onClick={() => fetchAllPriceHistory(historyPagination.currentPage + 1)}
                            disabled={!historyPagination.hasNext}
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Next
                          </button>
                          <button
                            onClick={() => fetchAllPriceHistory(historyPagination.totalPages)}
                            disabled={!historyPagination.hasNext}
                            className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Last page"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Price Validation Tab */}
        {activeTab === 'validation' && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                Price Validation & Auto-Sync
              </h3>
              <div className="flex gap-3">
                <button
                  onClick={loadValidationWarnings}
                  disabled={warningsLoading}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${warningsLoading ? 'animate-spin' : ''}`} />
                  Refresh Warnings
                </button>
                <button
                  onClick={runComprehensiveValidation}
                  disabled={loading}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" />
                  Run Full Validation & Auto-Sync
                </button>
              </div>
            </div>

            {/* Validation Summary */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-red-50 p-4 rounded-lg">
                <div className="text-sm text-red-600">High Priority</div>
                <div className="text-2xl font-bold text-red-900">
                  {validationWarnings.filter(w => w.severity === 'HIGH').length}
                </div>
              </div>
              <div className="bg-yellow-50 p-4 rounded-lg">
                <div className="text-sm text-yellow-600">Medium Priority</div>
                <div className="text-2xl font-bold text-yellow-900">
                  {validationWarnings.filter(w => w.severity === 'MEDIUM').length}
                </div>
              </div>
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="text-sm text-blue-600">Low Priority</div>
                <div className="text-2xl font-bold text-blue-900">
                  {validationWarnings.filter(w => w.severity === 'LOW').length}
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="text-sm text-gray-600">Total Warnings</div>
                <div className="text-2xl font-bold text-gray-900">
                  {validationWarnings.length}
                </div>
              </div>
            </div>

            {/* Validation Warnings Table */}
            {warningsLoading ? (
              <div className="text-center py-12">
                <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-4" />
                <p className="text-gray-600">Loading validation warnings...</p>
              </div>
            ) : validationWarnings.length === 0 ? (
              <div className="text-center py-12">
                <CheckCircle className="w-16 h-16 text-green-400 mx-auto mb-4" />
                <p className="text-green-600 text-lg font-medium">All prices validated successfully!</p>
                <p className="text-gray-500 mt-2">No pricing discrepancies or issues found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Severity
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Product
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Issue Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Description
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {validationWarnings.map((warning, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            warning.severity === 'HIGH' 
                              ? 'bg-red-100 text-red-800'
                              : warning.severity === 'MEDIUM'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}>
                            {warning.severity}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div>
                            <div className="text-sm font-medium text-gray-900">
                              {warning.productName}
                            </div>
                            <div className="text-sm text-gray-500">
                              {warning.productCode}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                            warning.type === 'PRICE_DISCREPANCY' 
                              ? 'bg-orange-100 text-orange-800'
                              : warning.type === 'NEGATIVE_MARGIN'
                              ? 'bg-red-100 text-red-800'
                              : warning.type === 'MISSING_PURCHASE_PRICE'
                              ? 'bg-purple-100 text-purple-800'
                              : warning.type === 'LOW_MARGIN'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {warning.type.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900 max-w-xs">
                            {warning.message}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-xs text-gray-600">
                            {warning.details && (
                              <div className="space-y-1">
                                {warning.details.masterPrice && (
                                  <div>Master: ₹{warning.details.masterPrice.toLocaleString()}</div>
                                )}
                                {warning.details.sellingPrice && (
                                  <div>Selling: ₹{warning.details.sellingPrice.toLocaleString()}</div>
                                )}
                                {warning.details.purchasePrice !== undefined && (
                                  <div>Purchase: ₹{warning.details.purchasePrice.toLocaleString()}</div>
                                )}
                                {warning.details.difference && (
                                  <div>Diff: {warning.details.difference.toFixed(1)}%</div>
                                )}
                                {warning.details.margin !== undefined && (
                                  <div>Margin: {warning.details.margin.toFixed(2)}%</div>
                                )}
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

            {/* Help Section */}
            <div className="mt-8 p-4 bg-blue-50 rounded-lg">
              <h4 className="text-sm font-semibold text-blue-900 mb-2">About Price Validation & Auto-Sync</h4>
              <div className="text-sm text-blue-800 space-y-2">
                <p>• <strong>Comprehensive Validation</strong>: Automatically checks all products for pricing discrepancies, negative margins, and missing data</p>
                <p>• <strong>Auto-Sync</strong>: Syncs purchase prices from recent purchase orders and supplier invoices</p>
                <p>• <strong>Auto-Correction</strong>: Fixes obvious pricing errors (e.g., selling prices way below master prices)</p>
                <p>• <strong>New Product Integration</strong>: Automatically creates pricing records for new products</p>
                <p>• <strong>Price History Tracking</strong>: Logs all changes for audit trail</p>
              </div>
            </div>
          </div>
        )}

        {/* Preview Modal */}
        {showPreviewModal && previewData && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">Preview Bulk Changes</h3>
              </div>
              
              <div className="p-6 overflow-y-auto max-h-[60vh]">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                  <div className="bg-blue-50 p-4 rounded-lg">
                    <div className="text-sm text-blue-600">Total Products</div>
                    <div className="text-2xl font-bold text-blue-900">{previewData.totalProducts}</div>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <div className="text-sm text-green-600">Total Current Value</div>
                    <div className="text-2xl font-bold text-green-900">
                      ₹{previewData.summary.totalCurrentValue.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <div className="text-sm text-purple-600">Total New Value</div>
                    <div className="text-2xl font-bold text-purple-900">
                      ₹{previewData.summary.totalNewValue.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="bg-orange-50 p-4 rounded-lg">
                    <div className="text-sm text-orange-600">Total Change</div>
                    <div className={`text-2xl font-bold ${
                      previewData.summary.totalChange >= 0 ? 'text-green-900' : 'text-red-900'
                    }`}>
                      {previewData.summary.totalChange >= 0 ? '+' : ''}₹{previewData.summary.totalChange.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* Price Source Summary */}
                {previewData.affectedProducts.length > 0 && (
                  <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                    <h4 className="text-sm font-semibold text-gray-900 mb-2">Price Sources</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-blue-500 rounded"></div>
                        <span>Dealer Pricing: {previewData.affectedProducts.filter(p => p.hasExistingPricing).length}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 bg-orange-500 rounded"></div>
                        <span>Rate Slabs: {previewData.affectedProducts.filter(p => !p.hasExistingPricing).length}</span>
                      </div>
                    </div>
                    {previewData.affectedProducts.some(p => !p.hasExistingPricing) && (
                      <div className="mt-2 text-xs text-orange-700 bg-orange-100 p-2 rounded">
                        💡 Products using Rate Slabs will have new Dealer Pricing records created when changes are applied.
                      </div>
                    )}
                  </div>
                )}

                {previewData.affectedProducts.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Current</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">New</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Change</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {previewData.affectedProducts.slice(0, 10).map((product) => (
                          <tr key={product.productId}>
                            <td className="px-4 py-2 text-sm">
                              <div className="font-medium text-gray-900">{product.productName}</div>
                              <div className="text-gray-500">{product.productCode}</div>
                              {product.priceSource && (
                                <div className={`text-xs mt-1 ${
                                  product.priceSource === 'RateSlab' ? 'text-orange-600' : 'text-blue-600'
                                }`}>
                                  {product.priceSource === 'RateSlab' ? '📋 From Rate Slab' : '💰 From Dealer Pricing'}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-2 text-sm">₹{product.currentPrice.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-2 text-sm font-semibold text-blue-600">₹{product.newPrice.toLocaleString('en-IN')}</td>
                            <td className="px-4 py-2 text-sm">
                              <span className={`font-semibold ${product.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {product.change >= 0 ? '+' : ''}₹{product.change.toLocaleString('en-IN')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {previewData.affectedProducts.length > 10 && (
                      <div className="text-center py-2 text-sm text-gray-500">
                        ... and {previewData.affectedProducts.length - 10} more products
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowPreviewModal(false);
                    setShowConfirmModal(true);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Proceed to Apply
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Modal */}
        {showConfirmModal && previewData && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">Confirm Bulk Changes</h3>
              </div>
              
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <AlertCircle className="w-8 h-8 text-orange-500" />
                  <div>
                    <p className="font-medium text-gray-900">Are you sure?</p>
                    <p className="text-sm text-gray-600">
                      This will {bulkOperation.applyImmediately ? 'immediately update' : 'schedule updates for'} {previewData.totalProducts} products.
                    </p>
                  </div>
                </div>
                
                <div className="bg-gray-50 p-4 rounded-lg mb-4">
                  <div className="text-sm">
                    <div><strong>Change Type:</strong> {bulkOperation.changeType.replace('_', ' ')}</div>
                    <div><strong>Change Value:</strong> {bulkOperation.changeValue}{bulkOperation.changeType.includes('percentage') ? '%' : '₹'}</div>
                    <div><strong>Total Impact:</strong> {previewData.summary.totalChange >= 0 ? '+' : ''}₹{previewData.summary.totalChange.toLocaleString('en-IN')}</div>
                    {!bulkOperation.applyImmediately && (
                      <div><strong>Effective Date:</strong> {new Date(bulkOperation.effectiveDate).toLocaleDateString()}</div>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end gap-3">
                <button
                  onClick={() => setShowConfirmModal(false)}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={applyBulkChanges}
                  disabled={loading}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  {loading ? 'Applying...' : 'Confirm & Apply'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Price History Modal */}
        {showHistoryModal && selectedProduct && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">
                  Price History - {selectedProduct.itemName}
                </h3>
                <p className="text-sm text-gray-600">{selectedProduct.productCode}</p>
              </div>
              
              <div className="p-6 overflow-y-auto max-h-[70vh]">
                {priceHistory.length === 0 ? (
                  <div className="text-center py-8">
                    <History className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No price history available</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {priceHistory.map((history, index) => (
                      <div key={history._id} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full ${
                              history.newPrice > history.oldPrice ? 'bg-green-500' : 
                              history.newPrice < history.oldPrice ? 'bg-red-500' : 'bg-gray-500'
                            }`}></span>
                            <span className="font-medium">
                              ₹{history.oldPrice.toLocaleString('en-IN')} → ₹{history.newPrice.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <span className="text-sm text-gray-500">
                            {new Date(history.changeDate).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-sm text-gray-600">
                          <div><strong>Change:</strong> {history.changeType} ({history.changeMethod})</div>
                          {history.reason && <div><strong>Reason:</strong> {history.reason}</div>}
                          {history.changedBy && <div><strong>Changed by:</strong> {history.changedBy.name}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              
              <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
                <button
                  onClick={() => setShowHistoryModal(false)}
                  className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pagination - Only show for pricing tab */}
        {activeTab === 'pricing' && !loading && filteredProducts.length > 0 && (
          <div className="mt-4 bg-white px-6 py-3 rounded-lg shadow-sm max-w-full overflow-x-auto">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 flex-wrap">
                <div className="flex items-center space-x-2">
                  <label className="text-sm text-gray-700 whitespace-nowrap">Items per page:</label>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => {
                      setItemsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
                <div className="text-sm text-gray-700 whitespace-nowrap">
                  Showing {Math.min(((currentPage - 1) * itemsPerPage) + 1, filteredProducts.length)} to {Math.min(currentPage * itemsPerPage, filteredProducts.length)} of {filteredProducts.length} products
                </div>
              </div>
              {filteredProducts.length > itemsPerPage && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="First page"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                    </svg>
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-700 whitespace-nowrap">Page</span>
                    <input
                      type="number"
                      min="1"
                      max={Math.ceil(filteredProducts.length / itemsPerPage)}
                      value={currentPage}
                      onChange={(e) => {
                        const page = parseInt(e.target.value);
                        if (page >= 1 && page <= Math.ceil(filteredProducts.length / itemsPerPage)) {
                          setCurrentPage(page);
                        }
                      }}
                      className="w-16 px-2 py-1 text-center border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700 whitespace-nowrap">of {Math.ceil(filteredProducts.length / itemsPerPage)}</span>
                  </div>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(Math.ceil(filteredProducts.length / itemsPerPage), prev + 1))}
                    disabled={currentPage === Math.ceil(filteredProducts.length / itemsPerPage)}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                  <button
                    onClick={() => setCurrentPage(Math.ceil(filteredProducts.length / itemsPerPage))}
                    disabled={currentPage === Math.ceil(filteredProducts.length / itemsPerPage)}
                    className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Last page"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              )}
            </div>
          </div>
          )}
       

        {/* Summary Stats - Only show for pricing tab */}
        {activeTab === 'pricing' && !loading && filteredProducts.length > 0 && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg shadow-sm p-4">
              <div className="text-sm text-gray-600">Total Products</div>
              <div className="text-2xl font-bold text-gray-900">{filteredProducts.length}</div>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-4">
              <div className="text-sm text-gray-600">Avg Purchase Price</div>
              <div className="text-2xl font-bold text-gray-900">
                ₹{(
                  filteredProducts.reduce((sum, p) => sum + (p.purchasePrice || 0), 0) / filteredProducts.length
                ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-4">
              <div className="text-sm text-gray-600">Avg MRP</div>
              <div className="text-2xl font-bold text-blue-600">
                ₹{(
                  filteredProducts.reduce((sum, p) => sum + (p.sellingPrice || 0), 0) / filteredProducts.length
                ).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-4">
              <div className="text-sm text-gray-600">Avg Profit Margin</div>
              <div className="text-2xl font-bold text-green-600">
                {(
                  filteredProducts.reduce((sum, p) => {
                    const margin = calculateProfitMargin(p.purchasePrice || 0, p.sellingPrice || 0);
                    return sum + parseFloat(margin || 0);
                  }, 0) / filteredProducts.length
                ).toFixed(2)}%
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DealerProductPricing;

