import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useTallyShortcuts } from "../hooks/useTallyShortcuts.js";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Filter,
  Download,
  BarChart3,
  TrendingUp,
  Users,
  DollarSign,
  Phone,
  Mail,
  MapPin,
  User,
  Building,
  CreditCard,
  Calendar,
  FileText,
  AlertCircle,
  Loader,
  RefreshCw,
  CheckCircle,
  Clock,
  XCircle,
  Printer,
  Send
} from "lucide-react";
import apiService from "../services/api";
import schemeService from "../services/schemeService";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { logDownload } from '../utils/downloadLogger.js';

// SearchableDropdown Component
const SearchableDropdown = ({ 
  options, 
  value, 
  onChange, 
  placeholder, 
  searchValue, 
  onSearchChange, 
  disabled = false,
  required = false,
  showDropdown,
  setShowDropdown
}) => {
  const filteredOptions = useMemo(() => 
    options.filter(option =>
      option.name?.toLowerCase().includes(searchValue.toLowerCase()) ||
      option.grnNo?.toLowerCase().includes(searchValue.toLowerCase()) ||
      option.code?.toLowerCase().includes(searchValue.toLowerCase()) ||
      option.supplierId?.name?.toLowerCase().includes(searchValue.toLowerCase())
    ), [options, searchValue]
  );

  const handleInputChange = useCallback((e) => {
    onSearchChange(e.target.value);
    setShowDropdown(true);
  }, [onSearchChange, setShowDropdown]);

  const handleFocus = useCallback(() => {
    setShowDropdown(true);
  }, [setShowDropdown]);

  const handleOptionClick = useCallback((option) => {
    onChange(option._id);
    onSearchChange(option.name || option.grnNo);
    setShowDropdown(false);
  }, [onChange, onSearchChange, setShowDropdown]);

  const handleClear = useCallback(() => {
    onChange('');
    onSearchChange('');
  }, [onChange, onSearchChange]);

  return (
    <div className="relative searchable-dropdown">
      <div className="relative">
        <input
          type="text"
          placeholder={placeholder}
          value={searchValue}
          onChange={handleInputChange}
          onFocus={handleFocus}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          disabled={disabled}
        />
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>
      
      {/* Show dropdown when focused or when there are options */}
      {showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {filteredOptions.length > 0 ? (
            filteredOptions.map(option => (
              <button
                key={option._id}
                type="button"
                onClick={() => handleOptionClick(option)}
                className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-gray-900">{option.name || option.grnNo}</div>
                    {option.description && (
                      <div className="text-sm text-gray-500">{option.description}</div>
                    )}
                    {option.supplierId?.name && (
                      <div className="text-sm text-gray-500">{option.supplierId.name}</div>
                    )}
                    {option.items && (
                      <div className="text-sm text-gray-500">{option.items.length} items</div>
                    )}
                  </div>
                  {option.code && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {option.code}
                    </span>
                  )}
                </div>
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-gray-500 text-center">No options found</div>
          )}
        </div>
      )}
      
      {/* Show selected value below the input */}
      {value && (
        <div className="mt-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
            {options.find(opt => opt._id === value)?.name || options.find(opt => opt._id === value)?.grnNo}
            <button
              type="button"
              onClick={handleClear}
              className="ml-2 text-blue-600 hover:text-blue-800"
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </span>
        </div>
      )}
    </div>
  );
};

const SupplierInvoice = () => {
  const [supplierInvoices, setSupplierInvoices] = useState([]);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [availableGRNs, setAvailableGRNs] = useState([]);
  const [selectedGRN, setSelectedGRN] = useState(null);
  const [serviceCharges, setServiceCharges] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showGRNModal, setShowGRNModal] = useState(false);
  const [currentInvoice, setCurrentInvoice] = useState(null);
  const [viewInvoice, setViewInvoice] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onNew: () => {
      if (!showModal && !showViewModal) {
        handleAddInvoice();
      }
    },
    onSave: () => {
      if (!showModal) return false;
      handleSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      fetchSupplierInvoices(1);
      fetchStats();
    },
    onEscape: () => {
      if (showSchemeModal) setShowSchemeModal(false);
      else if (showGRNModal) setShowGRNModal(false);
      else if (showViewModal) setShowViewModal(false);
      else if (showModal) setShowModal(false);
    },
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [calculatingDiscounts, setCalculatingDiscounts] = useState(false);
  const [appliedSchemes, setAppliedSchemes] = useState([]);
  const [showSchemeModal, setShowSchemeModal] = useState(false);
  
  // Search states for dropdowns
  const [supplierSearch, setSupplierSearch] = useState('');
  const [grnSearch, setGrnSearch] = useState('');
  
  // Dropdown visibility states
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [showGrnDropdown, setShowGrnDropdown] = useState(false);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  const [dashboardStats, setDashboardStats] = useState({
    totalInvoices: 0,
    totalValue: 0,
    draftInvoices: 0,
    pendingInvoices: 0,
    approvedInvoices: 0,
    paidInvoices: 0,
    cancelledInvoices: 0,
    totalItems: 0
  });

  // Form state
  const [formData, setFormData] = useState({
    grnId: "",
    supplierId: "",
    invoiceDate: new Date().toISOString().split('T')[0],
    creditDays: 30,
    remarks: "",
    status: "Draft",
    paymentStatus: "Pending",
    serviceCharges: []
  });

  // Floating discount state for each item (committed/clamped values used for calculations)
  const [floatingDiscounts, setFloatingDiscounts] = useState({});
  // Raw input values while the user is typing (before clamp on blur)
  const [rawFloatingInputs, setRawFloatingInputs] = useState({});
  // Supplier prices (manual entry per item index — what supplier actually billed before GST)
  const [supplierPrices, setSupplierPrices] = useState({});


  // Fetch initial data
  useEffect(() => {
    fetchSupplierInvoices();
    fetchSuppliers();
    fetchServiceCharges();
    fetchStats();
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowSupplierDropdown(false);
        setShowGrnDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Apply filters whenever dependencies change
  useEffect(() => {
    setCurrentPage(1); // Reset to first page when filters change
    fetchSupplierInvoices(1);
  }, [searchTerm, statusFilter, supplierFilter, paymentStatusFilter, itemsPerPage]);

  const fetchSupplierInvoices = async (page = 1) => {
    try {
      setLoading(true);
      const params = {
        page: page,
        limit: itemsPerPage,
        search: searchTerm,
        status: statusFilter,
        supplier: supplierFilter,
        paymentStatus: paymentStatusFilter
      };
      
      console.log('📦 Fetching supplier invoices with params:', params);
      const response = await apiService.getSupplierInvoices(params);
      console.log('📦 Supplier invoices response:', response);
      
      if (response.success) {
        console.log('✅ Supplier invoices loaded:', response.supplierInvoices?.length || 0);
        setSupplierInvoices(response.supplierInvoices || []);
        setFilteredInvoices(response.supplierInvoices || []);
        
        // Update pagination state
        if (response.pagination) {
          setCurrentPage(response.pagination.currentPage);
          setTotalPages(response.pagination.totalPages);
          setTotalItems(response.pagination.totalItems);
        }
      } else {
        console.error('❌ Failed to fetch supplier invoices:', response.message);
        setSupplierInvoices([]);
        setFilteredInvoices([]);
      }
    } catch (error) {
      console.error('❌ Error fetching supplier invoices:', error);
      alert('Failed to fetch supplier invoices: ' + error.message);
      setSupplierInvoices([]);
      setFilteredInvoices([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const response = await apiService.getSuppliers();
      if (response.success) {
        setSuppliers(response.data);
      }
    } catch (error) {
      console.error('Error fetching suppliers:', error);
    }
  };

  const fetchServiceCharges = async () => {
    try {
      const response = await apiService.getAllServiceCharges();
      if (response.success) {
        setServiceCharges((response.data || response.serviceCharges || []).filter(sc => sc.isActive));
      }
    } catch (error) {
      console.error('Error fetching service charges:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.getSupplierInvoiceStats();
      if (response.success) {
        setDashboardStats(response.stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchAvailableGRNs = async (supplierId = "") => {
    try {
      const params = supplierId ? { supplier: supplierId } : {};
      const response = await apiService.getAvailableGRNs(params);
      if (response.success) {
        setAvailableGRNs(response.grns);
      }
    } catch (error) {
      console.error('Error fetching available GRNs:', error);
    }
  };

  const handleGRNSelect = async (grnId) => {
    const grn = availableGRNs.find(g => g._id === grnId);
    
    if (!grn) return;
    
    setGrnSearch(grn.grnNo);
    setFormData({ ...formData, grnId });
    
    // Set GRN first so it shows in UI
    setSelectedGRN(grn);

    // Pre-fill floating discounts from the linked PO's referenceFloatingDiscount per line
    if (grn.poId) {
      try {
        const poId = typeof grn.poId === 'object' ? grn.poId._id : grn.poId;
        const poResponse = await apiService.getPurchaseOrder(poId);
        if (poResponse.success && poResponse.data?.lines) {
          const prefilledDiscounts = {};
          grn.items.forEach((item, index) => {
            const productId = item.productId?._id || item.productId;
            const matchedLine = poResponse.data.lines.find(
              line => (line.productId?._id || line.productId)?.toString() === productId?.toString()
            );
            const refFloating = matchedLine?.purchaseDiscount?.referenceFloatingDiscount;
            if (refFloating > 0) {
              prefilledDiscounts[index] = refFloating;
            }
          });
          if (Object.keys(prefilledDiscounts).length > 0) {
            setFloatingDiscounts(prefilledDiscounts);
            // Sync raw inputs with pre-filled values so display matches
            setRawFloatingInputs(
              Object.fromEntries(Object.entries(prefilledDiscounts).map(([k, v]) => [k, String(v)]))
            );
          }
        }
      } catch (err) {
        console.warn('Could not pre-fill floating discounts from PO:', err);
      }
    }
    
    // Calculate purchase discounts for the GRN items
    if (formData.supplierId) {
      try {
        setCalculatingDiscounts(true);
        console.log("Calculating purchase discounts for supplier:", formData.supplierId);
        const itemsWithDiscounts = await calculatePurchaseDiscounts(grn.items, formData.supplierId);
        const updatedGRN = { ...grn, items: itemsWithDiscounts };
        setSelectedGRN(updatedGRN);
        console.log("Discounts calculated:", itemsWithDiscounts);
      } catch (error) {
        console.error("Error in handleGRNSelect:", error);
        // Keep the GRN selected even if discount calculation fails
        setSelectedGRN(grn);
      } finally {
        setCalculatingDiscounts(false);
      }
    } else {
      console.warn("Supplier not selected yet. Discounts will be calculated when supplier is selected.");
      setSelectedGRN(grn);
    }
  };

  // Calculate purchase discounts and points for items
  const calculatePurchaseDiscounts = async (items, supplierId) => {
    try {
      if (!items || items.length === 0) {
        console.warn("No items provided for discount calculation");
        return items;
      }

      if (!supplierId) {
        console.warn("No supplier ID provided for discount calculation");
        return items;
      }

      console.log("Calculating purchase discounts for items:", items);
      console.log("Supplier ID:", supplierId);

      // Fetch supplier details to get extra discounts
      let supplierExtraDiscounts = [];
      try {
        const supplierResponse = await apiService.getSupplier(supplierId);
        if (supplierResponse.success && supplierResponse.data?.extraDiscounts) {
          supplierExtraDiscounts = supplierResponse.data.extraDiscounts.filter(d => d.isActive !== false);
          console.log("🎯 Supplier extra discounts found:", supplierExtraDiscounts.length);
          supplierExtraDiscounts.forEach((discount, index) => {
            console.log(`  ${index + 1}. ${discount.targetType}: ${discount.targetName} - ${discount.discountPercentage}%`);
          });
        }
      } catch (error) {
        console.warn("Could not fetch supplier extra discounts:", error);
      }

      // Fetch approved purchase discount mappings using the new API
      const discountResponse = await apiService.getPurchaseDiscounts({
        status: 'Approved',
        isActive: true,
        limit: 1000 // Get all active discounts
      });

      let purchaseDiscountMappings = [];
      if (discountResponse.success && discountResponse.data) {
        purchaseDiscountMappings = discountResponse.data;
      }

      console.log("Purchase discount mappings found:", purchaseDiscountMappings.length);
      
      // Log all discount mappings for debugging
      if (purchaseDiscountMappings.length > 0) {
        console.log("📋 Available Purchase Discount Mappings:");
        purchaseDiscountMappings.forEach((mapping, index) => {
          console.log(`  ${index + 1}. ${mapping.brand?.name || mapping.brand} | ${mapping.category?.name || mapping.category} | ${mapping.subcategory?.name || mapping.subcategory}`, {
            mappingId: mapping._id,
            brandId: mapping.brand?._id || mapping.brand,
            categoryId: mapping.category?._id || mapping.category,
            subcategoryId: mapping.subcategory?._id || mapping.subcategory,
            levels: mapping.levels,
            validFrom: mapping.validFrom,
            validTo: mapping.validTo
          });
        });
      } else {
        console.warn("⚠️ No purchase discount mappings found. Please create purchase discount mappings in Dealer Discount Management.");
      }

      // First, fetch full product details for items that need it
      const itemsWithProducts = await Promise.all(
        items.map(async (item) => {
          // Handle both productId and product fields (invoice items might use 'product')
          let product = item.productId || item.product;
          
          // Check if we need to fetch full product details
          const needsFetch = 
            !product || 
            typeof product === 'string' || 
            !product.brand || 
            !product.category || 
            !product.subcategory ||
            (typeof product.brand === 'string') ||
            (typeof product.category === 'string') ||
            (typeof product.subcategory === 'string');
          
          if (needsFetch && product) {
            try {
              const productId = typeof product === 'string' ? product : (product._id || product);
              if (productId) {
                console.log(`📦 Fetching full product details for ID: ${productId}`);
                const productResponse = await apiService.getProduct(productId);
                if (productResponse && productResponse.product) {
                  product = productResponse.product;
                  console.log(`✅ Fetched product: ${product.itemName || product.productName}`, {
                    hasBrand: !!product.brand,
                    hasCategory: !!product.category,
                    hasSubcategory: !!product.subcategory
                  });
                } else if (productResponse && productResponse.itemName) {
                  // Response might be the product directly
                  product = productResponse;
                }
              }
            } catch (error) {
              console.warn(`⚠️ Failed to fetch product ${product._id || product}:`, error);
              // Continue with existing product data
            }
          }
          
          return {
            ...item,
            productId: product,
            product: product // Also set product field for compatibility
          };
        })
      );

      // Process each item to calculate discounts
      const itemsWithDiscounts = itemsWithProducts.map((item) => {
        // Extract product information - handle both populated and non-populated cases
        const product = item.productId;
        if (!product) {
          console.warn("Item has no product:", item);
          return item;
        }

        // Extract brand, category, subcategory IDs (handle both object and ID formats)
        const productBrandId = product.brand?._id || product.brand;
        const productCategoryId = product.category?._id || product.category;
        const productSubcategoryId = product.subcategory?._id || product.subcategory;

        // Log product details for debugging
        console.log(`Processing product: ${product.itemName || product.productName || 'Unknown'}`, {
          productId: product._id || product,
          brandId: productBrandId,
          brandName: product.brand?.name || 'N/A',
          categoryId: productCategoryId,
          categoryName: product.category?.name || 'N/A',
          subcategoryId: productSubcategoryId,
          subcategoryName: product.subcategory?.name || 'N/A'
        });

        if (!productBrandId || !productCategoryId || !productSubcategoryId) {
          const missingFields = [];
          if (!productBrandId) missingFields.push("Brand");
          if (!productCategoryId) missingFields.push("Category");
          if (!productSubcategoryId) missingFields.push("Subcategory");
          
          console.error("❌ Product missing classification data - Cannot apply discounts:", {
            product: product.itemName || product.productName || product.productCode,
            productId: product._id || product,
            missingFields: missingFields.join(", "),
            hasBrand: !!productBrandId,
            hasCategory: !!productCategoryId,
            hasSubcategory: !!productSubcategoryId,
            productData: product,
            suggestion: `Please ensure the product "${product.itemName || product.productName}" has Brand, Category, and Subcategory assigned in the Products module.`
          });
          return item;
        }

        // Find applicable discount mappings using hierarchical logic (like sales discounts)
        const applicableDiscounts = purchaseDiscountMappings.filter(mapping => {
          // Check if valid date range
          const now = new Date();
          const validFrom = mapping.validFrom ? new Date(mapping.validFrom) : null;
          const validTo = mapping.validTo ? new Date(mapping.validTo) : null;
          const isValidDate = (!validFrom || validFrom <= now) && (!validTo || validTo >= now);
          
          if (!isValidDate) {
            return false;
          }

          // Hierarchical matching logic (same as sales discounts)
          let matches = true;

          // Brand matching - if discount has brand set, product must have same brand
          if (mapping.brand) {
            const mappingBrandId = String(mapping.brand._id || mapping.brand).trim();
            const productBrandStr = String(productBrandId).trim();
            if (mappingBrandId !== productBrandStr) {
              matches = false;
            }
          }

          // Category matching - if discount has category set, product must have same category
          if (mapping.category && matches) {
            const mappingCategoryId = String(mapping.category._id || mapping.category).trim();
            const productCategoryStr = String(productCategoryId).trim();
            if (mappingCategoryId !== productCategoryStr) {
              matches = false;
            }
          }

          // Subcategory matching - if discount has subcategory set, product must have same subcategory
          if (mapping.subcategory && matches) {
            const mappingSubcategoryId = String(mapping.subcategory._id || mapping.subcategory).trim();
            const productSubcategoryStr = String(productSubcategoryId).trim();
            if (mappingSubcategoryId !== productSubcategoryStr) {
              matches = false;
            }
          }

          // Extended subcategory matching
          if (mapping.extendedSubcategory && matches) {
            const mappingExtendedSubcategoryId = String(mapping.extendedSubcategory._id || mapping.extendedSubcategory).trim();
            const productExtendedSubcategoryStr = String(product.extendedSubcategory?._id || product.extendedSubcategory || '').trim();
            if (mappingExtendedSubcategoryId !== productExtendedSubcategoryStr) {
              matches = false;
            }
          }

          // Global discount - if no hierarchy fields are set, it applies to all products
          if (!mapping.brand && !mapping.category && !mapping.subcategory && !mapping.extendedSubcategory) {
            matches = true;
          }

          if (matches) {
            console.log(`✓ Hierarchical match found for product: ${product.itemName || product.productName}`, {
              mappingId: mapping._id,
              mappingBrand: mapping.brand?.name || 'All',
              mappingCategory: mapping.category?.name || 'All',
              mappingSubcategory: mapping.subcategory?.name || 'All',
              directDiscount: mapping.directDiscountPercentage,
              floatingRange: mapping.floatingDiscountEnabled ? `${mapping.floatingDiscountMin}-${mapping.floatingDiscountMax}%` : 'None'
            });
          }

          return matches;
        });

        // Calculate discount from applicable mappings
        let directDiscountPercentage = 0;
        let floatingDiscountRange = null;
        let appliedDiscounts = [];

        if (applicableDiscounts.length > 0) {
          console.log(`Found ${applicableDiscounts.length} applicable discount mapping(s) for product`);
          
          // Process purchase discount mappings (different structure than dealer discounts)
          applicableDiscounts.forEach(discount => {
            // Purchase discounts use directDiscountPercentage, not levels
            const directDiscount = discount.directDiscountPercentage || discount.directDiscount || 0;
            
            if (directDiscount > directDiscountPercentage) {
              directDiscountPercentage = directDiscount;
            }
            
            // Check for floating discount
            if (discount.floatingDiscountEnabled) {
              floatingDiscountRange = {
                enabled: true,
                min: discount.floatingDiscountMin || 0,
                max: discount.floatingDiscountMax || 100
              };
            }
            
            appliedDiscounts.push({
              level: "Direct",
              percentage: directDiscount,
              discountId: discount._id,
              floatingRange: floatingDiscountRange
            });
          });

          console.log(`✓ Applied discount: ${directDiscountPercentage}% direct for product: ${product.itemName || product.productName}`);
          if (floatingDiscountRange) {
            console.log(`✓ Floating discount available: ${floatingDiscountRange.min}%-${floatingDiscountRange.max}%`);
          }
        } else {
          console.log(`✗ No matching discount found for product: ${product.itemName || product.productName}`, {
            productBrand: product.brand?.name || productBrandId,
            productCategory: product.category?.name || productCategoryId,
            productSubcategory: product.subcategory?.name || productSubcategoryId
          });
        }

        // Calculate amounts (only direct discount for now, floating will be applied in UI)
        const quantity = item.companyBillQuantity || item.acceptedQuantity || item.quantity || 0;
        const unitPrice = item.unitPrice || 0;
        const itemSubtotal = quantity * unitPrice;
        const directDiscountAmount = (itemSubtotal * directDiscountPercentage) / 100;
        let afterDirectDiscount = itemSubtotal - directDiscountAmount;

        // Apply supplier extra discounts
        let supplierExtraDiscountPercentage = 0;
        let supplierExtraDiscountAmount = 0;
        let appliedSupplierDiscounts = [];

        if (supplierExtraDiscounts.length > 0) {
          console.log(`🔍 Checking supplier extra discounts for product: ${product.itemName || product.productName}`);
          console.log(`🔍 Product hierarchy details:`, {
            productId: product._id,
            brandId: productBrandId,
            brandName: product.brand?.name,
            categoryId: productCategoryId,
            categoryName: product.category?.name,
            subcategoryId: productSubcategoryId,
            subcategoryName: product.subcategory?.name,
            extendedSubcategoryId: product.extendedSubcategory?._id || product.extendedSubcategory,
            extendedSubcategoryName: product.extendedSubcategory?.name
          });
          
          // Find applicable supplier extra discounts using hierarchical logic
          const applicableSupplierDiscounts = supplierExtraDiscounts.filter(discount => {
            if (!discount.isActive && discount.isActive !== undefined) {
              console.log(`⚠️ Skipping inactive discount: ${discount.targetType} - ${discount.targetName}`);
              return false;
            }

            let matches = false;

            switch (discount.targetType) {
              case 'brand':
                const productBrandStr = String(productBrandId || '').trim();
                const discountBrandStr = String(discount.targetId).trim();
                matches = productBrandStr === discountBrandStr;
                console.log(`🔍 Brand matching: Product(${productBrandStr}) vs Discount(${discountBrandStr}) = ${matches}`);
                break;
              
              case 'category':
                const productCategoryStr = String(productCategoryId || '').trim();
                const discountCategoryStr = String(discount.targetId).trim();
                matches = productCategoryStr === discountCategoryStr;
                console.log(`🔍 Category matching: Product(${productCategoryStr}) vs Discount(${discountCategoryStr}) = ${matches}`);
                break;
              
              case 'subcategory':
                const productSubcategoryStr = String(productSubcategoryId || '').trim();
                const discountSubcategoryStr = String(discount.targetId).trim();
                matches = productSubcategoryStr === discountSubcategoryStr;
                console.log(`🔍 Subcategory matching: Product(${productSubcategoryStr}) vs Discount(${discountSubcategoryStr}) = ${matches}`);
                break;
              
              case 'extendedSubcategory':
                const productExtendedStr = String(product.extendedSubcategory?._id || product.extendedSubcategory || '').trim();
                const discountExtendedStr = String(discount.targetId).trim();
                matches = productExtendedStr === discountExtendedStr;
                console.log(`🔍 Extended subcategory matching: Product(${productExtendedStr}) vs Discount(${discountExtendedStr}) = ${matches}`);
                break;
              
              case 'product':
                const productIdStr = String(product._id || product).trim();
                const discountProductStr = String(discount.targetId).trim();
                matches = productIdStr === discountProductStr;
                console.log(`🔍 Product matching: Product(${productIdStr}) vs Discount(${discountProductStr}) = ${matches}`);
                break;
            }

            if (matches) {
              console.log(`✅ Supplier extra discount match found: ${discount.targetType} - ${discount.targetName} (${discount.discountPercentage}%)`);
            } else {
              console.log(`❌ No match for discount: ${discount.targetType} - ${discount.targetName}`);
            }

            return matches;
          });

          // Apply the highest supplier extra discount
          if (applicableSupplierDiscounts.length > 0) {
            const bestSupplierDiscount = applicableSupplierDiscounts.reduce((best, current) => 
              current.discountPercentage > best.discountPercentage ? current : best
            );

            supplierExtraDiscountPercentage = bestSupplierDiscount.discountPercentage;
            // Apply supplier extra discount on top of regular discounts
            supplierExtraDiscountAmount = (afterDirectDiscount * supplierExtraDiscountPercentage) / 100;
            afterDirectDiscount = afterDirectDiscount - supplierExtraDiscountAmount;

            appliedSupplierDiscounts.push({
              type: "Supplier Extra Discount",
              targetType: bestSupplierDiscount.targetType,
              targetName: bestSupplierDiscount.targetName,
              percentage: supplierExtraDiscountPercentage,
              amount: supplierExtraDiscountAmount,
              description: bestSupplierDiscount.description
            });

            console.log(`✓ Applied supplier extra discount: ${supplierExtraDiscountPercentage}% (${supplierExtraDiscountAmount.toFixed(2)}) for product: ${product.itemName || product.productName}`);
          }
        }

        const result = {
          ...item,
          discountPercentage: directDiscountPercentage, // Legacy field
          discountAmount: directDiscountAmount, // Legacy field
          appliedDiscounts: appliedDiscounts,
          totalPriceAfterDiscount: afterDirectDiscount || item.totalPrice || itemSubtotal,
          // Purchase discount specific fields
          purchaseDiscount: {
            hasDiscount: directDiscountPercentage > 0 || (floatingDiscountRange && floatingDiscountRange.enabled),
            directDiscountPercentage: directDiscountPercentage,
            directDiscountAmount: directDiscountAmount,
            floatingDiscountRange: floatingDiscountRange,
            applicableDiscounts: appliedDiscounts
          },
          // Supplier extra discount fields
          supplierExtraDiscount: {
            hasExtraDiscount: supplierExtraDiscountPercentage > 0,
            extraDiscountPercentage: supplierExtraDiscountPercentage,
            extraDiscountAmount: supplierExtraDiscountAmount,
            appliedSupplierDiscounts: appliedSupplierDiscounts
          },
          // Combined totals
          totalDiscountPercentage: directDiscountPercentage + supplierExtraDiscountPercentage,
          totalDiscountAmount: directDiscountAmount + supplierExtraDiscountAmount
        };

        if (directDiscountPercentage > 0 || supplierExtraDiscountPercentage > 0) {
          console.log(`Discount calculation result:`, {
            product: product.itemName || product.productName,
            subtotal: itemSubtotal,
            directDiscountPercentage: directDiscountPercentage,
            directDiscountAmount: directDiscountAmount,
            supplierExtraDiscountPercentage: supplierExtraDiscountPercentage,
            supplierExtraDiscountAmount: supplierExtraDiscountAmount,
            totalDiscountPercentage: directDiscountPercentage + supplierExtraDiscountPercentage,
            totalDiscountAmount: directDiscountAmount + supplierExtraDiscountAmount,
            finalAmount: afterDirectDiscount,
            floatingDiscountRange: floatingDiscountRange,
            appliedSupplierDiscounts: appliedSupplierDiscounts
          });
        }

        return result;
      });

      // Summary log
      const totalItemsWithDiscount = itemsWithDiscounts.filter(item => item.discountPercentage > 0).length;
      const totalDiscountAmount = itemsWithDiscounts.reduce((sum, item) => sum + (item.discountAmount || 0), 0);

      console.log("=".repeat(50));
      console.log("DISCOUNT CALCULATION SUMMARY");
      console.log("=".repeat(50));
      console.log(`Total items processed: ${itemsWithDiscounts.length}`);
      console.log(`Items with discounts: ${totalItemsWithDiscount}`);
      console.log(`Total discount amount: ₹${totalDiscountAmount.toLocaleString()}`);
      console.log("=".repeat(50));

      return itemsWithDiscounts;
    } catch (error) {
      console.error("Error calculating purchase discounts:", error);
      console.error("Error details:", error.response?.data || error.message);
      // Return items without discounts if calculation fails
      return items;
    }
  };

  // Handle floating discount changes — only clamp on blur/slider, allow free typing
  const handleFloatingDiscountChange = (itemIndex, discountPercentage) => {
    // This is called by the range SLIDER — clamp immediately since slider can't go out of range
    const item = selectedGRN?.items?.[itemIndex];
    const floatingRange = item?.purchaseDiscount?.floatingDiscountRange;
    const minValue = floatingRange?.min ?? 0;
    const maxValue = floatingRange?.max ?? 100;
    const clamped = Math.max(minValue, Math.min(maxValue, parseFloat(discountPercentage) || 0));
    setFloatingDiscounts(prev => ({ ...prev, [itemIndex]: clamped }));
    setRawFloatingInputs(prev => ({ ...prev, [itemIndex]: String(clamped) }));
  };

  // Called on every keystroke in the number input — store raw value AND update calculations live
  const handleFloatingInputTyping = (itemIndex, rawValue) => {
    setRawFloatingInputs(prev => ({ ...prev, [itemIndex]: rawValue }));
    // Update floatingDiscounts immediately so calculations reflect live input
    const num = parseFloat(rawValue);
    if (!isNaN(num) && num >= 0) {
      setFloatingDiscounts(prev => ({ ...prev, [itemIndex]: num }));
    } else if (rawValue === '' || rawValue === '0') {
      setFloatingDiscounts(prev => ({ ...prev, [itemIndex]: 0 }));
    }
  };

  // Called on blur of the number input — clamp and commit
  const handleFloatingInputBlur = (itemIndex) => {
    const item = selectedGRN?.items?.[itemIndex];
    const floatingRange = item?.purchaseDiscount?.floatingDiscountRange;
    const minValue = floatingRange?.min ?? 0;
    const maxValue = floatingRange?.max ?? 100;
    const raw = rawFloatingInputs[itemIndex];
    const num = parseFloat(raw);
    const clamped = isNaN(num) ? minValue : Math.max(minValue, Math.min(maxValue, num));
    setFloatingDiscounts(prev => ({ ...prev, [itemIndex]: clamped }));
    setRawFloatingInputs(prev => ({ ...prev, [itemIndex]: String(clamped) }));
  };

  // Calculate total with floating discounts
  const calculateTotalWithFloatingDiscounts = () => {
    if (!selectedGRN || !selectedGRN.items) return { subtotal: 0, totalDiscount: 0, totalGst: 0, grandTotal: 0, serviceChargesSubtotal: 0, serviceChargesTax: 0, serviceChargesTotal: 0 };

    let subtotal = 0;
    let totalDirectDiscount = 0;
    let totalSupplierExtraDiscount = 0;
    let totalFloatingDiscount = 0;
    let totalGst = 0;

    selectedGRN.items.forEach((item, index) => {
      const quantity = item.companyBillQuantity || item.acceptedQuantity || item.quantity || 0;
      const unitPrice = item.unitPrice || 0;
      const itemSubtotal = quantity * unitPrice;
      
      // Direct discount (already applied)
      const directDiscountAmount = item.discountAmount || 0;
      
      // Supplier extra discount (already applied)
      const supplierExtraDiscountAmount = item.supplierExtraDiscount?.extraDiscountAmount || 0;
      
      // Floating discount (user-applied)
      const floatingDiscountPercentage = floatingDiscounts[index] || 0;
      const afterDirectDiscount = itemSubtotal - directDiscountAmount - supplierExtraDiscountAmount;
      const floatingDiscountAmount = (afterDirectDiscount * floatingDiscountPercentage) / 100;
      
      // Final amounts
      const afterAllDiscounts = afterDirectDiscount - floatingDiscountAmount;
      const gstPercentage = item.productId?.gst || item.gst || 0;
      // MRP already includes GST, extract GST from inclusive amount
      const gstAmount = gstPercentage > 0 ? afterAllDiscounts - afterAllDiscounts / (1 + gstPercentage / 100) : 0;

      subtotal += itemSubtotal;
      totalDirectDiscount += directDiscountAmount;
      totalSupplierExtraDiscount += supplierExtraDiscountAmount;
      totalFloatingDiscount += floatingDiscountAmount;
      totalGst += gstAmount;
    });

    const grandTotal = subtotal - totalDirectDiscount - totalSupplierExtraDiscount - totalFloatingDiscount; // MRP already includes GST

    // Service charges calculations — only rows tied to a selected master charge are persisted,
    // so incomplete rows must not inflate the totals either.
    const appliedServiceCharges = (formData.serviceCharges || []).filter(sc => sc && sc.serviceChargeId && sc.chargeName);
    const serviceChargesSubtotal = appliedServiceCharges.reduce((sum, sc) => sum + (Number(sc.amount) || 0), 0);
    const serviceChargesTax = appliedServiceCharges.reduce((sum, sc) => sum + (Number(sc.taxAmount) || 0), 0);
    const serviceChargesTotal = appliedServiceCharges.reduce((sum, sc) => sum + (Number(sc.totalAmount) || 0), 0);

    return {
      subtotal,
      totalDirectDiscount,
      totalSupplierExtraDiscount,
      totalFloatingDiscount,
      totalDiscount: totalDirectDiscount + totalSupplierExtraDiscount + totalFloatingDiscount,
      totalGst,
      grandTotal: grandTotal + serviceChargesTotal,
      serviceChargesSubtotal,
      serviceChargesTax,
      serviceChargesTotal
    };
  };

  const generatePDF = async (invoice) => {
    try {
      // Create a temporary div for PDF generation
      const pdfContent = document.createElement('div');
      pdfContent.style.position = 'absolute';
      pdfContent.style.left = '-9999px';
      pdfContent.style.top = '0';
      pdfContent.style.width = '800px';
      pdfContent.style.backgroundColor = 'white';
      pdfContent.style.padding = '40px';
      pdfContent.style.fontFamily = 'Arial, sans-serif';
      
      pdfContent.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px;">
          <img src="/logo.jpeg" alt="JAIN IMPEX LOGO" style="height: 80px; margin-bottom: 10px;" />
          <h1 style="color: #2563eb; margin: 0; font-size: 28px; font-weight: bold;">SUPPLIER INVOICE</h1>
        </div>
        
        <div style="display: flex; justify-content: space-between; margin-bottom: 30px;">
          <div>
            <h3 style="color: #374151; margin: 0 0 10px 0; font-size: 18px;">JAIN IMPEX PLUMBING SOLUTIONS</h3>
            <p style="margin: 2px 0; color: #6b7280;">123 Market Road, New Delhi - 110001</p>
            <p style="margin: 2px 0; color: #6b7280;">GSTIN: 07ABCDE1234F125</p>
            <p style="margin: 2px 0; color: #6b7280;">PAN: ABCDE1234F</p>
            <p style="margin: 2px 0; color: #6b7280;">Phone: +91 99999 88888</p>
            <p style="margin: 2px 0; color: #6b7280;">Email: info@jainimpex.com</p>
          </div>
          <div style="text-align: right;">
            <p style="margin: 2px 0; color: #374151;"><strong>Invoice No:</strong> ${invoice.invoiceNumber}</p>
            <p style="margin: 2px 0; color: #374151;"><strong>Date:</strong> ${new Date(invoice.invoiceDate).toLocaleDateString()}</p>
            <p style="margin: 2px 0; color: #374151;"><strong>GRN No:</strong> ${invoice.grnNumber}</p>
            <p style="margin: 2px 0; color: #374151;"><strong>Status:</strong> ${invoice.status}</p>
          </div>
        </div>
        
        <div style="margin-bottom: 30px;">
          <h3 style="color: #374151; margin: 0 0 10px 0; font-size: 16px;">Bill To:</h3>
          <div style="background: #f9fafb; padding: 15px; border-radius: 8px;">
            <p style="margin: 2px 0; color: #374151; font-weight: bold;">${invoice.supplierName}</p>
            <p style="margin: 2px 0; color: #6b7280;">${invoice.supplierAddress || 'Address not provided'}</p>
            <p style="margin: 2px 0; color: #6b7280;">Phone: ${invoice.supplierPhone || 'N/A'}</p>
            <p style="margin: 2px 0; color: #6b7280;">Email: ${invoice.supplierEmail || 'N/A'}</p>
            <p style="margin: 2px 0; color: #6b7280;">GST: ${invoice.supplierGSTIN || 'N/A'}</p>
          </div>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: left; color: #374151;">S.No</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: left; color: #374151;">Product</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: left; color: #374151;">HSN</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">Qty</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">Rate</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">Amount</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">Discount</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">GST</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">Total</th>
            </tr>
          </thead>
          <tbody>
            ${invoice.items.map((item, index) => {
              const quantity = item.quantity || 0;
              const unitPrice = item.unitPrice || 0;
              const itemSubtotal = quantity * unitPrice;
              // Recalculate sequentially from percentages
              const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
              const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
              const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
              const directAmt = (itemSubtotal * directPct) / 100;
              const afterDir = itemSubtotal - directAmt;
              const extraAmt = (afterDir * extraPct) / 100;
              const afterExt = afterDir - extraAmt;
              const floatingAmt = (afterExt * floatingPct) / 100;
              const totalDiscAmt = directAmt + extraAmt + floatingAmt;
              const discountPercentage = itemSubtotal > 0 ? ((totalDiscAmt / itemSubtotal) * 100).toFixed(2) : 0;
              const afterDiscount = itemSubtotal - totalDiscAmt;
              const gstPercentage = item.gst || 0;
              const itemTotal = afterDiscount;
              
              return `
              <tr>
                <td style="border: 1px solid #d1d5db; padding: 12px; color: #374151;">${index + 1}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; color: #374151;">${item.productName}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; color: #374151;">${item.HSNCode || 'N/A'}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">${quantity}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">₹${unitPrice.toLocaleString()}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">₹${itemSubtotal.toLocaleString()}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: ${totalDiscAmt > 0 ? '#10b981' : '#374151'};">${totalDiscAmt > 0 ? `-₹${totalDiscAmt.toLocaleString()} (${discountPercentage}%)` : '-'}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">${gstPercentage}%</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">₹${itemTotal.toLocaleString()}</td>
              </tr>
            `;
            }).join('')}
          </tbody>
        </table>
        
        <div style="display: flex; justify-content: flex-end; margin-bottom: 30px;">
          <div style="width: 350px;">
            ${(() => {
              // Calculate totals from items if not in invoice
              let calculatedSubtotal = invoice.subtotal;
              let calculatedTotalDiscount = invoice.totalDiscount;
              let calculatedTotalGst = invoice.totalGst;
              let calculatedTotalAmount = invoice.totalAmount;

              if (invoice.items && invoice.items.length > 0) {
                calculatedSubtotal = invoice.items.reduce((sum, item) => {
                  const qty = item.quantity || 0;
                  const price = item.unitPrice || 0;
                  return sum + (qty * price);
                }, 0);

                calculatedTotalDiscount = invoice.items.reduce((sum, item) => {
                  const qty = item.quantity || 0;
                  const price = item.unitPrice || 0;
                  const sub = qty * price;
                  const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                  const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                  const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                  const directAmt = (sub * directPct) / 100;
                  const afterDir = sub - directAmt;
                  const extraAmt = (afterDir * extraPct) / 100;
                  const afterExt = afterDir - extraAmt;
                  const floatingAmt = (afterExt * floatingPct) / 100;
                  return sum + directAmt + extraAmt + floatingAmt;
                }, 0);

                calculatedTotalGst = invoice.items.reduce((sum, item) => {
                  const qty = item.quantity || 0;
                  const price = item.unitPrice || 0;
                  const sub = qty * price;
                  const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                  const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                  const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                  const directAmt = (sub * directPct) / 100;
                  const afterDir = sub - directAmt;
                  const extraAmt = (afterDir * extraPct) / 100;
                  const afterExt = afterDir - extraAmt;
                  const floatingAmt = (afterExt * floatingPct) / 100;
                  const itemAfter = sub - directAmt - extraAmt - floatingAmt;
                  const gstPct = item.gst || 0;
                  return sum + (gstPct > 0 ? itemAfter - itemAfter / (1 + gstPct / 100) : 0);
                }, 0);

                calculatedTotalAmount = calculatedSubtotal - calculatedTotalDiscount; // MRP already includes GST
              }

              // Service charges stored on the invoice are part of the payable total
              const pdfServiceCharges = invoice.serviceCharges || [];
              const pdfServiceChargesTotal = Number(invoice.serviceChargesTotal) || 0;

              // Use supplier billed total if available
              const displayTotal = invoice.supplierBilledTotal || (calculatedTotalAmount + pdfServiceChargesTotal);

              // Build CGST/SGST breakdown for PDF
              const gstByRate = {};
              (invoice.items || []).forEach(item => {
                const qty = item.quantity || 0;
                const up = item.unitPrice || 0;
                const sub = qty * up;
                const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                const directAmt = (sub * directPct) / 100;
                const afterDir = sub - directAmt;
                const extraAmt = (afterDir * extraPct) / 100;
                const afterExt = afterDir - extraAmt;
                const floatingAmt = (afterExt * floatingPct) / 100;
                const after = sub - directAmt - extraAmt - floatingAmt;
                const gstRate = item.gst || 0;
                if (gstRate > 0) {
                  if (!gstByRate[gstRate]) gstByRate[gstRate] = 0;
                  gstByRate[gstRate] += after - after / (1 + gstRate / 100);
                }
              });
              const gstLines = Object.keys(gstByRate).sort((a, b) => Number(b) - Number(a)).map(rate => {
                const halfRate = (Number(rate) / 2);
                const halfRateStr = halfRate % 1 === 0 ? halfRate.toFixed(0) : halfRate.toFixed(1);
                const halfAmt = (gstByRate[rate] / 2).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
                return `
                  <div style="display: flex; justify-content: space-between; padding: 4px 0;">
                    <span style="color: #374151;">Input CGST @${halfRateStr}%</span>
                    <span style="color: #374151;">₹${halfAmt}</span>
                  </div>
                  <div style="display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid #e5e7eb;">
                    <span style="color: #374151;">Input SGST @${halfRateStr}%</span>
                    <span style="color: #374151;">₹${halfAmt}</span>
                  </div>
                `;
              }).join('');

              return `
                <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #d1d5db;">
                  <span style="color: #374151;">Subtotal:</span>
                  <span style="color: #374151;">₹${calculatedSubtotal.toLocaleString()}</span>
                </div>
                ${calculatedTotalDiscount > 0 ? `
                <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #d1d5db;">
                  <span style="color: #10b981;">Purchase Discount:</span>
                  <span style="color: #10b981; font-weight: 600;">-₹${calculatedTotalDiscount.toLocaleString()}</span>
                </div>` : ''}
                ${gstLines}
                ${pdfServiceCharges.length > 0 ? `
                <div style="padding-top: 8px; border-top: 1px solid #d1d5db;">
                  <div style="color: #7c3aed; font-weight: 600; font-size: 12px; text-transform: uppercase; margin-bottom: 6px;">Service Charges</div>
                  ${pdfServiceCharges.map(sc => `
                    <div style="display: flex; justify-content: space-between; padding: 4px 0;">
                      <span style="color: #7c3aed;">${sc.chargeName}${sc.sacCode ? ` (${sc.sacCode})` : ''}</span>
                      <span style="color: #374151;">₹${(Number(sc.amount) || 0).toLocaleString()}</span>
                    </div>
                    ${sc.taxApplicable ? `
                    <div style="display: flex; justify-content: space-between; padding: 0 0 4px 16px; font-size: 12px;">
                      <span style="color: #6b7280;">Tax (${sc.taxRate}%)</span>
                      <span style="color: #6b7280;">₹${(Number(sc.taxAmount) || 0).toFixed(2)}</span>
                    </div>` : ''}
                  `).join('')}
                  <div style="display: flex; justify-content: space-between; padding: 6px 0; border-top: 1px solid #e9d5ff; font-weight: 600;">
                    <span style="color: #7c3aed;">Service Charges Total:</span>
                    <span style="color: #7c3aed;">₹${pdfServiceChargesTotal.toLocaleString()}</span>
                  </div>
                </div>` : ''}
                <div style="display: flex; justify-content: space-between; padding: 12px 0; background: #f3f4f6; margin-top: 8px; border-radius: 4px;">
                  <span style="color: #374151; font-weight: bold; font-size: 16px;">Total Amount:</span>
                  <span style="color: #374151; font-weight: bold; font-size: 16px;">₹${displayTotal.toLocaleString()}</span>
                </div>
              `;
            })()}
          </div>
        </div>
        
        <div style="margin-top: 40px; text-align: center; color: #6b7280; font-size: 12px;">
          <p>Thank you for your business!</p>
          <p>This is a computer generated invoice.</p>
        </div>
      `;
      
      document.body.appendChild(pdfContent);
      
      // Wait for image to load
      await new Promise(resolve => {
        const img = pdfContent.querySelector('img');
        if (img.complete) {
          resolve();
        } else {
          img.onload = resolve;
        }
      });
      
      // Generate PDF
      const canvas = await html2canvas(pdfContent, {
        scale: 2,
        useCORS: true,
        allowTaint: true
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      
      let position = 0;
      
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      
      // Clean up
      document.body.removeChild(pdfContent);
      
      // Generate PDF blob to get file size
      const pdfBlob = pdf.output('blob');
      const fileName = `Supplier-Invoice-${invoice.invoiceNumber}.pdf`;
      
      // Download PDF
      pdf.save(fileName);
      
      // Log the download
      await logDownload(
        'Supplier Invoice',
        `Supplier Invoice - ${invoice.invoiceNumber}`,
        'PDF',
        pdfBlob.size,
        {
          filters: {
            invoiceNumber: invoice.invoiceNumber,
            supplierName: invoice.supplierName,
            supplierCode: invoice.supplierCode,
            totalAmount: invoice.totalAmount,
            status: invoice.status,
            invoiceDate: invoice.invoiceDate
          }
        }
      );
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF: ' + error.message);
    }
  };

  const validateForm = () => {
    const errors = {};
    
    if (!formData.grnId) errors.grnId = "GRN is required";
    if (!formData.supplierId) errors.supplierId = "Supplier is required";
    if (!formData.invoiceDate) errors.invoiceDate = "Invoice date is required";
    
    // Validate supplier bill amounts are entered for all items
    if (selectedGRN && selectedGRN.items) {
      const sortedItems = [...selectedGRN.items].sort((a, b) => (a.serialNo || 999) - (b.serialNo || 999));
      const missingBills = [];
      sortedItems.forEach((item, index) => {
        const val = Number(supplierPrices[index]);
        if (!val || val <= 0) {
          missingBills.push(index + 1);
        }
      });
      if (missingBills.length > 0) {
        errors.supplierPrices = `Supplier bill amount required for item${missingBills.length > 1 ? 's' : ''} #${missingBills.join(', #')}`;
      }
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Pagination handlers
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      setCurrentPage(page);
      fetchSupplierInvoices(page);
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    fetchSupplierInvoices(1);
  };

  const handleAddInvoice = () => {
    setCurrentInvoice(null);
    setSelectedGRN(null);
    setFloatingDiscounts({});
    setRawFloatingInputs({});
    setFormData({
      grnId: "",
      supplierId: "",
      invoiceDate: new Date().toISOString().split('T')[0],
      creditDays: 30,
      remarks: "",
      status: "Draft",
      paymentStatus: "Pending"
    });
    setFormErrors({});
    setSupplierSearch('');
    setGrnSearch('');
    setShowSupplierDropdown(false);
    setShowGrnDropdown(false);
    setShowModal(true);
    fetchAvailableGRNs();
  };

  const handleEditInvoice = async (invoice) => {
    setCurrentInvoice(invoice);
    setFormData({
      grnId: invoice.grn?._id || invoice.grn,
      supplierId: invoice.supplier?._id || invoice.supplier,
      invoiceDate: invoice.invoiceDate ? new Date(invoice.invoiceDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      creditDays: invoice.creditDays || 30,
      remarks: invoice.remarks || "",
      supplierInvoiceRef: invoice.supplierInvoiceRef || "",
      status: invoice.status || "Draft",
      paymentStatus: invoice.paymentStatus || "Pending",
      // serviceChargeId arrives populated as an object — flatten it to a plain id
      // so the dropdown can match the option value and the payload stays a valid ObjectId
      serviceCharges: (invoice.serviceCharges || []).map(sc => ({
        ...sc,
        serviceChargeId: sc.serviceChargeId?._id || sc.serviceChargeId || ''
      }))
    });
    // Pre-populate search states
    setSupplierSearch(invoice.supplierName || invoice.supplier?.name || '');
    setGrnSearch(invoice.grnNumber || invoice.grn?.grnNo || '');
    setFormErrors({});
    
    // Load GRN data for discount recalculation
    if (invoice.grn) {
      const grnData = typeof invoice.grn === 'object' ? invoice.grn : null;
      if (grnData && grnData.items) {
        setSelectedGRN(grnData);
        // Pre-populate floating discounts from stored invoice data
        if (invoice.items && invoice.items.length > 0) {
          const storedFloating = {};
          const storedSupplierPrices = {};
          invoice.items.forEach((item, index) => {
            storedFloating[index] = item.purchaseDiscount?.floatingDiscountPercentage || 0;
            if (item.supplierPrice != null) {
              storedSupplierPrices[index] = String(item.supplierPrice);
            }
          });
          setFloatingDiscounts(storedFloating);
          setRawFloatingInputs(Object.fromEntries(Object.entries(storedFloating).map(([k, v]) => [k, String(v)])));
          setSupplierPrices(storedSupplierPrices);
        }
        // Calculate discounts (this adds floatingDiscountRange for the slider)
        const supplierId = invoice.supplier?._id || invoice.supplier;
        if (supplierId) {
          try {
            setCalculatingDiscounts(true);
            const itemsWithDiscounts = await calculatePurchaseDiscounts(grnData.items, supplierId);
            setSelectedGRN({ ...grnData, items: itemsWithDiscounts });
          } catch (error) {
            console.error("Error calculating discounts for edit:", error);
          } finally {
            setCalculatingDiscounts(false);
          }
        }
      } else {
        // GRN not populated, use invoice items as fallback
        if (invoice.items && invoice.items.length > 0) {
          
          const grnLikeData = {
            _id: invoice.grn?._id || invoice.grn,
            grnNo: invoice.grnNumber,
            items: invoice.items.map((item, idx) => {
              return {
                productId: item.product || item.productId,
                productName: item.productName,
                productCode: item.productCode,
                HSNCode: item.HSNCode,
                acceptedQuantity: item.quantity,
                companyBillQuantity: item.billQuantity || item.quantity,
                quantity: item.quantity,
                unitPrice: item.unitPrice,
                gst: item.gst,
                discountAmount: item.purchaseDiscount?.directDiscountAmount || 0,
                discountPercentage: item.purchaseDiscount?.directDiscountPercentage || 0,
                supplierExtraDiscount: {
                  hasExtraDiscount: (item.purchaseDiscount?.supplierExtraDiscountPercentage || 0) > 0,
                  extraDiscountPercentage: item.purchaseDiscount?.supplierExtraDiscountPercentage || 0,
                  extraDiscountAmount: item.purchaseDiscount?.supplierExtraDiscountAmount || 0
                },
                purchaseDiscount: {
                  ...item.purchaseDiscount,
                  hasDiscount: (item.purchaseDiscount?.directDiscountPercentage || 0) > 0,
                  floatingDiscountRange: item.purchaseDiscount?.floatingDiscountPercentage > 0 ? { enabled: true, min: 0, max: 100 } : null
                },
                warehouseId: item.warehouse,
                warehouseName: item.warehouseName,
                billQuantity: item.billQuantity || item.quantity,
                supplierPrice: item.supplierPrice || null,
                ourMRP: item.ourMRP || null
              };
            })
          };
          setSelectedGRN(grnLikeData);
          
          // Set floating discounts and supplier prices from stored data
          const storedFloating = {};
          const storedSupplierPrices = {};
          invoice.items.forEach((item, index) => {
            storedFloating[index] = item.purchaseDiscount?.floatingDiscountPercentage || 0;
            if (item.supplierPrice != null) {
              storedSupplierPrices[index] = String(item.supplierPrice);
            }
          });
          setFloatingDiscounts(storedFloating);
          setRawFloatingInputs(Object.fromEntries(Object.entries(storedFloating).map(([k, v]) => [k, String(v)])));
          setSupplierPrices(storedSupplierPrices);
        }
      }
    }
    
    setShowModal(true);
  };

  const handleViewInvoice = async (invoice) => {
    // Pull fresh service charge data — the list payload can be stale for these fields
    try {
      const detailRes = await apiService.getSupplierInvoice(invoice._id);
      const fresh = detailRes?.supplierInvoice || detailRes?.data?.supplierInvoice;
      if (fresh) {
        invoice = {
          ...invoice,
          serviceCharges: fresh.serviceCharges || invoice.serviceCharges || [],
          serviceChargesSubtotal: fresh.serviceChargesSubtotal,
          serviceChargesTax: fresh.serviceChargesTax,
          serviceChargesTotal: fresh.serviceChargesTotal
        };
      }
    } catch (error) {
      console.error("Error loading service charges for invoice:", error);
    }

    // Check if invoice has discount data (either in items or at invoice level)
    const hasDiscountData = (
      (invoice.items && invoice.items.some(item => 
        (item.discountAmount && item.discountAmount > 0) || 
        (item.discountPercentage && item.discountPercentage > 0)
      )) ||
      (invoice.totalDiscount && invoice.totalDiscount > 0)
    );

    // Get supplier ID - handle both populated supplier object and direct supplierId
    const supplierId = invoice.supplier?._id || invoice.supplierId;
    
    console.log("Viewing invoice:", {
      invoiceNumber: invoice.invoiceNumber,
      hasDiscountData,
      supplierId,
      itemsCount: invoice.items?.length || 0,
      totalDiscount: invoice.totalDiscount,
      itemDiscounts: invoice.items?.map(item => ({
        product: item.productName,
        discountAmount: item.discountAmount,
        discountPercentage: item.discountPercentage
      }))
    });
    
    // If no discount data exists and invoice has items, try to recalculate
    if (!hasDiscountData && invoice.items && invoice.items.length > 0 && supplierId) {
      try {
        console.log("Recalculating discounts for invoice:", invoice.invoiceNumber, "Supplier ID:", supplierId);
        setCalculatingDiscounts(true);
        
        // Prepare items with product data
        const itemsWithDiscounts = await calculatePurchaseDiscounts(
          invoice.items, 
          supplierId
        );
        
        // Merge recalculated discount data with existing comparison fields
        const mergedItems = itemsWithDiscounts.map((item, idx) => {
          const original = invoice.items[idx];
          return {
            ...item,
            // Preserve comparison fields from saved data
            supplierPrice: item.supplierPrice ?? original?.supplierPrice ?? null,
            supplierBillAmount: item.supplierBillAmount ?? original?.supplierBillAmount ?? null,
            supplierMRP: item.supplierMRP ?? original?.supplierMRP ?? null,
            ourMRP: item.ourMRP ?? original?.ourMRP ?? null,
            poAmount: item.poAmount ?? original?.poAmount ?? null,
            amountDifference: item.amountDifference ?? original?.amountDifference ?? 0,
            differencePercentage: item.differencePercentage ?? original?.differencePercentage ?? 0,
            afterDiscountAmount: item.afterDiscountAmount ?? original?.afterDiscountAmount ?? null,
            afterDiscountCost: item.afterDiscountCost ?? original?.afterDiscountCost ?? null,
            ourDiscountExclGst: item.ourDiscountExclGst ?? original?.ourDiscountExclGst ?? null,
            ourDiscountInclGst: item.ourDiscountInclGst ?? original?.ourDiscountInclGst ?? null,
            supplierDiscountExclGst: item.supplierDiscountExclGst ?? original?.supplierDiscountExclGst ?? null,
            supplierDiscountInclGst: item.supplierDiscountInclGst ?? original?.supplierDiscountInclGst ?? null,
            billQuantity: item.billQuantity ?? original?.billQuantity ?? null
          };
        });
        
        // Update invoice with calculated discounts
        const updatedInvoice = {
          ...invoice,
          items: mergedItems,
          // Recalculate totals
          subtotal: mergedItems.reduce((sum, item) => {
            const quantity = item.quantity || 0;
            const unitPrice = item.unitPrice || 0;
            return sum + (item.subtotal || (quantity * unitPrice));
          }, 0),
          totalDiscount: mergedItems.reduce((sum, item) => {
            return sum + (item.discountAmount || 0);
          }, 0),
          totalGst: mergedItems.reduce((sum, item) => {
            const quantity = item.quantity || 0;
            const unitPrice = item.unitPrice || 0;
            const itemSubtotal = item.subtotal || (quantity * unitPrice);
            const itemDiscount = item.discountAmount || 0;
            const itemAfterDiscount = itemSubtotal - itemDiscount;
            const gstPercentage = item.gst || 0;
            return sum + (item.gstAmount || (itemAfterDiscount * gstPercentage / 100));
          }, 0)
        };
        
        updatedInvoice.totalAmount = updatedInvoice.subtotal - updatedInvoice.totalDiscount + (Number(updatedInvoice.serviceChargesTotal) || 0);

        setViewInvoice(updatedInvoice);
      } catch (error) {
        console.error("Error recalculating discounts for invoice:", error);
        setViewInvoice(invoice);
      } finally {
        setCalculatingDiscounts(false);
      }
    } else {
      // Invoice already has discount data or no supplier/items
      setViewInvoice(invoice);
    }
    
    setShowViewModal(true);
  };

  const handleDeleteInvoice = async (invoiceId) => {
    if (window.confirm("Are you sure you want to delete this invoice?")) {
      try {
        setLoading(true);
        const response = await apiService.deleteSupplierInvoice(invoiceId);
        
        if (response.success) {
          setSupplierInvoices(prev => prev.filter((invoice) => invoice._id !== invoiceId));
          fetchStats();
          fetchSupplierInvoices();
        }
      } catch (error) {
        console.error('Error deleting invoice:', error);
        alert('Failed to delete invoice: ' + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  // Service Charge Handlers
  const handleAddServiceCharge = () => {
    const newCharge = {
      serviceChargeId: '',
      chargeName: '',
      description: '',
      sacCode: '',
      amount: 0,
      taxApplicable: false,
      taxRate: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      taxAmount: 0,
      totalAmount: 0
    };
    setFormData(prev => ({
      ...prev,
      serviceCharges: [...prev.serviceCharges, newCharge]
    }));
  };

  const handleServiceChargeChange = (index, field, value) => {
    const updatedCharges = [...formData.serviceCharges];
    updatedCharges[index] = { ...updatedCharges[index], [field]: value };

    // If service charge is selected, populate details
    if (field === 'serviceChargeId' && value) {
      const charge = serviceCharges.find(sc => sc._id === value);
      if (charge) {
        updatedCharges[index] = {
          ...updatedCharges[index],
          serviceChargeId: charge._id,
          chargeName: charge.chargeName,
          description: charge.description || '',
          sacCode: charge.sacCode,
          taxApplicable: charge.taxApplicable,
          taxRate: charge.taxRate || 0
        };
      }
    }

    // Calculate tax when amount or taxRate changes
    if (field === 'amount' || field === 'taxRate' || field === 'serviceChargeId') {
      const charge = updatedCharges[index];
      const amount = Number(charge.amount) || 0;
      const taxRate = Number(charge.taxRate) || 0;
      
      if (charge.taxApplicable && taxRate > 0) {
        const taxAmount = (amount * taxRate) / 100;
        charge.cgst = taxAmount / 2;
        charge.sgst = taxAmount / 2;
        charge.igst = 0; // For now, only intra-state
        charge.taxAmount = taxAmount;
        charge.totalAmount = amount + taxAmount;
      } else {
        charge.cgst = 0;
        charge.sgst = 0;
        charge.igst = 0;
        charge.taxAmount = 0;
        charge.totalAmount = amount;
      }
    }

    setFormData(prev => ({ ...prev, serviceCharges: updatedCharges }));
  };

  const handleRemoveServiceCharge = (index) => {
    setFormData(prev => ({
      ...prev,
      serviceCharges: prev.serviceCharges.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setSubmitting(true);
      let response;

      if (currentInvoice) {
        // Update existing invoice - include discount data if GRN items available
        let updateData = { ...formData };
        
        if (selectedGRN && selectedGRN.items) {
          // Recalculate items with discount information
          const invoiceItems = [...selectedGRN.items].sort((a, b) => (a.serialNo || 999) - (b.serialNo || 999)).map((item, index) => {
            const quantity = item.companyBillQuantity || item.acceptedQuantity || item.quantity || 0;
            const unitPrice = item.unitPrice || 0;
            const itemSubtotal = quantity * unitPrice;
            
            const directDiscountAmount = item.discountAmount || 0;
            const directDiscountPercentage = item.discountPercentage || 0;
            const supplierExtraDiscountAmount = item.supplierExtraDiscount?.extraDiscountAmount || 0;
            
            const floatingDiscountPercentage = floatingDiscounts[index] || 0;
            const afterDirectDiscount = itemSubtotal - directDiscountAmount;
            const afterDirectAndExtra = afterDirectDiscount - supplierExtraDiscountAmount;
            const floatingDiscountAmount = (afterDirectAndExtra * floatingDiscountPercentage) / 100;
            
            const totalDiscountAmount = directDiscountAmount + supplierExtraDiscountAmount + floatingDiscountAmount;
            const afterAllDiscounts = itemSubtotal - totalDiscountAmount;
            const gstPercentage = item.productId?.gst || item.gst || 0;
            const gstAmount = gstPercentage > 0 ? afterAllDiscounts - afterAllDiscounts / (1 + gstPercentage / 100) : 0;

            const product = item.productId;
            const productId = product?._id || product;

            // Correct difference calculations
            const qty = item.companyBillQuantity || item.acceptedQuantity || quantity || 1;
            const ourTotalBeforeGst = afterAllDiscounts / (1 + (gstPercentage || 0) / 100);
            const supplierBillTotal = Number(supplierPrices[index]) || 0;
            const diffAmount = supplierBillTotal - ourTotalBeforeGst;
            const diffPercent = ourTotalBeforeGst > 0 ? ((diffAmount / ourTotalBeforeGst) * 100) : 0;

            // Our discount percentages
            const afterDiscountPerUnit = afterAllDiscounts / qty;
            const ourDiscIncl = item.unitPrice > 0 ? ((1 - afterDiscountPerUnit / item.unitPrice) * 100) : 0;
            const ourDiscExcl = 100 - ((100 - ourDiscIncl) / (1 + (gstPercentage || 0) / 100));

            // Supplier discount percentages
            const suppPerPieceExcl = supplierBillTotal > 0 ? supplierBillTotal / qty : 0;
            const suppPerPieceIncl = suppPerPieceExcl * (1 + (gstPercentage || 0) / 100);
            const suppDiscIncl = (item.unitPrice > 0 && suppPerPieceIncl > 0) ? ((1 - suppPerPieceIncl / item.unitPrice) * 100) : 0;
            const suppDiscExcl = supplierBillTotal > 0 ? (100 - ((100 - suppDiscIncl) / (1 + (gstPercentage || 0) / 100))) : 0;

            return {
              productId: productId,
              productName: product?.itemName || product?.productName || item.productName || 'Unknown',
              productCode: product?.productCode || item.productCode || '',
              HSNCode: product?.HSNCode || item.HSNCode || '',
              quantity: quantity,
              unitPrice: unitPrice,
              gst: gstPercentage,
              gstAmount: gstAmount,
              purchaseDiscount: {
                directDiscountPercentage: directDiscountPercentage,
                directDiscountAmount: directDiscountAmount,
                supplierExtraDiscountPercentage: item.supplierExtraDiscount?.extraDiscountPercentage || 0,
                supplierExtraDiscountAmount: supplierExtraDiscountAmount,
                floatingDiscountPercentage: floatingDiscountPercentage,
                floatingDiscountAmount: floatingDiscountAmount,
                totalDiscountPercentage: ((totalDiscountAmount / itemSubtotal) * 100) || 0,
                totalDiscountAmount: totalDiscountAmount,
                applicableDiscounts: item.purchaseDiscount?.applicableDiscounts || []
              },
              discountPercentage: ((totalDiscountAmount / itemSubtotal) * 100) || 0,
              discountAmount: totalDiscountAmount,
              appliedDiscounts: item.appliedDiscounts || [],
              subtotal: itemSubtotal,
              totalPrice: afterAllDiscounts,
              warehouseId: item.warehouseId?._id || item.warehouseId || selectedGRN?.warehouseId?._id || selectedGRN?.warehouseId,
              warehouseName: item.warehouseName || selectedGRN?.warehouseId?.name || '',
              billQuantity: qty,
              supplierPrice: supplierBillTotal || null,
              supplierBillAmount: supplierBillTotal || null,
              supplierMRP: supplierBillTotal ? supplierBillTotal * (1 + (gstPercentage || 0) / 100) : null,
              ourMRP: item.productId?.mrp || null,
              poAmount: qty * (item.unitPrice || 0),
              amountDifference: diffAmount,
              differencePercentage: diffPercent,
              discountAmountPO: totalDiscountAmount || 0,
              discountPercentagePO: itemSubtotal > 0 ? ((totalDiscountAmount / itemSubtotal) * 100) : 0,
              afterDiscountAmount: afterAllDiscounts,
              afterDiscountCost: afterAllDiscounts / qty,
              ourDiscountExclGst: ourDiscExcl,
              ourDiscountInclGst: ourDiscIncl,
              supplierDiscountExclGst: suppDiscExcl,
              supplierDiscountInclGst: suppDiscIncl
            };
          });

          // Calculate totals including floating discounts
          const totals = calculateTotalWithFloatingDiscounts();

          // Calculate supplier's actual billed total
          const sortedForSupplier = [...selectedGRN.items].sort((a, b) => (a.serialNo || 999) - (b.serialNo || 999));
          let supplierBilledTotal = 0;
          sortedForSupplier.forEach((item, idx) => {
            const sBill = Number(supplierPrices[idx]) || 0;
            const gst = item.productId?.gst || item.gst || 0;
            if (sBill > 0) supplierBilledTotal += sBill * (1 + gst / 100);
          });

          updateData = {
            ...updateData,
            items: invoiceItems,
            subtotal: totals.subtotal,
            totalDirectDiscount: totals.totalDirectDiscount,
            totalFloatingDiscount: totals.totalFloatingDiscount,
            totalDiscount: totals.totalDiscount,
            totalGst: totals.totalGst,
            totalAmount: totals.grandTotal,
            supplierBilledTotal: supplierBilledTotal > 0 ? supplierBilledTotal : null
          };
        }
        
        response = await apiService.updateSupplierInvoice(currentInvoice._id, updateData);
      } else {
        // Prepare invoice data with discount information from selectedGRN
        let invoiceData = { ...formData };

        if (selectedGRN && selectedGRN.items) {
          // Calculate totals including discounts
          const subtotal = selectedGRN.items.reduce((sum, item) => {
            const quantity = item.companyBillQuantity || item.acceptedQuantity || item.quantity || 0;
            const unitPrice = item.unitPrice || 0;
            return sum + (quantity * unitPrice);
          }, 0);

          const totalDiscount = selectedGRN.items.reduce((sum, item) => {
            return sum + (item.discountAmount || 0);
          }, 0);

          const afterDiscount = subtotal - totalDiscount;

          // Calculate GST on discounted amount
          const totalGst = selectedGRN.items.reduce((sum, item) => {
            const quantity = item.companyBillQuantity || item.acceptedQuantity || item.quantity || 0;
            const unitPrice = item.unitPrice || 0;
            const itemSubtotal = quantity * unitPrice;
            const itemDiscount = item.discountAmount || 0;
            const itemAfterDiscount = itemSubtotal - itemDiscount;
            const gstPercentage = item.productId?.gst || item.gst || 0;
            const itemGst = (itemAfterDiscount * gstPercentage) / 100;
            return sum + itemGst;
          }, 0);

          const totalAmount = afterDiscount; // MRP already includes GST

          // Prepare items with discount information including floating discounts
          const invoiceItems = [...selectedGRN.items].sort((a, b) => (a.serialNo || 999) - (b.serialNo || 999)).map((item, index) => {
            const quantity = item.companyBillQuantity || item.acceptedQuantity || item.quantity || 0;
            const unitPrice = item.unitPrice || 0;
            const itemSubtotal = quantity * unitPrice;
            
            // Direct discount (already applied)
            const directDiscountAmount = item.discountAmount || 0;
            const directDiscountPercentage = item.discountPercentage || 0;
            
            // Supplier extra discount
            const supplierExtraDiscountAmount = item.supplierExtraDiscount?.extraDiscountAmount || 0;
            
            // Floating discount (user-applied) — applied sequentially on amount after direct+extra
            const floatingDiscountPercentage = floatingDiscounts[index] || 0;
            const afterDirectDiscount = itemSubtotal - directDiscountAmount;
            const afterDirectAndExtra = afterDirectDiscount - supplierExtraDiscountAmount;
            const floatingDiscountAmount = (afterDirectAndExtra * floatingDiscountPercentage) / 100;
            
            // Total discount = direct + extra + floating (all sequential)
            const totalDiscountAmount = directDiscountAmount + supplierExtraDiscountAmount + floatingDiscountAmount;
            const afterAllDiscounts = itemSubtotal - totalDiscountAmount;
            const gstPercentage = item.productId?.gst || item.gst || 0;
            const gstAmount = gstPercentage > 0 ? afterAllDiscounts - afterAllDiscounts / (1 + gstPercentage / 100) : 0;
            const itemTotal = afterAllDiscounts;

            // Get product details
            const product = item.productId;
            const productId = product?._id || product;
            const productName = product?.itemName || product?.productName || item.productName || 'Unknown';
            const productCode = product?.productCode || item.productCode || '';
            const hsnCode = product?.HSNCode || item.HSNCode || '';

            // Correct difference calculations
            const qty = item.companyBillQuantity || item.acceptedQuantity || quantity || 1;
            const ourTotalBeforeGst = afterAllDiscounts / (1 + (gstPercentage || 0) / 100);
            const supplierBillTotal = Number(supplierPrices[index]) || 0;
            const diffAmount = supplierBillTotal - ourTotalBeforeGst;
            const diffPercent = ourTotalBeforeGst > 0 ? ((diffAmount / ourTotalBeforeGst) * 100) : 0;

            // Our discount percentages
            const afterDiscountPerUnit = afterAllDiscounts / qty;
            const ourDiscIncl = item.unitPrice > 0 ? ((1 - afterDiscountPerUnit / item.unitPrice) * 100) : 0;
            const ourDiscExcl = 100 - ((100 - ourDiscIncl) / (1 + (gstPercentage || 0) / 100));

            // Supplier discount percentages
            const suppPerPieceExcl = supplierBillTotal > 0 ? supplierBillTotal / qty : 0;
            const suppPerPieceIncl = suppPerPieceExcl * (1 + (gstPercentage || 0) / 100);
            const suppDiscIncl = (item.unitPrice > 0 && suppPerPieceIncl > 0) ? ((1 - suppPerPieceIncl / item.unitPrice) * 100) : 0;
            const suppDiscExcl = supplierBillTotal > 0 ? (100 - ((100 - suppDiscIncl) / (1 + (gstPercentage || 0) / 100))) : 0;

            return {
              productId: productId,
              productName: productName,
              productCode: productCode,
              HSNCode: hsnCode,
              quantity: quantity,
              unitPrice: unitPrice,
              gst: gstPercentage,
              gstAmount: gstAmount,
              // Purchase discount information (includes ALL discount types)
              purchaseDiscount: {
                directDiscountPercentage: directDiscountPercentage,
                directDiscountAmount: directDiscountAmount,
                supplierExtraDiscountPercentage: item.supplierExtraDiscount?.extraDiscountPercentage || 0,
                supplierExtraDiscountAmount: supplierExtraDiscountAmount,
                floatingDiscountPercentage: floatingDiscountPercentage,
                floatingDiscountAmount: floatingDiscountAmount,
                totalDiscountPercentage: ((totalDiscountAmount / itemSubtotal) * 100) || 0,
                totalDiscountAmount: totalDiscountAmount,
                applicableDiscounts: item.purchaseDiscount?.applicableDiscounts || []
              },
              // Legacy fields for backward compatibility
              discountPercentage: ((totalDiscountAmount / itemSubtotal) * 100) || 0,
              discountAmount: totalDiscountAmount,
              appliedDiscounts: item.appliedDiscounts || [],
              subtotal: itemSubtotal,
              totalPrice: itemTotal,
              warehouseId: item.warehouseId?._id || item.warehouseId || selectedGRN?.warehouseId?._id || selectedGRN?.warehouseId,
              warehouseName: item.warehouseName || selectedGRN?.warehouseId?.name || '',
              billQuantity: qty,
              supplierPrice: supplierBillTotal || null,
              supplierBillAmount: supplierBillTotal || null,
              supplierMRP: supplierBillTotal ? supplierBillTotal * (1 + (gstPercentage || 0) / 100) : null,
              ourMRP: item.productId?.mrp || item.unitPrice || null,
              poAmount: qty * (item.unitPrice || 0),
              amountDifference: diffAmount,
              differencePercentage: diffPercent,
              discountAmountPO: totalDiscountAmount || 0,
              discountPercentagePO: itemSubtotal > 0 ? ((totalDiscountAmount / itemSubtotal) * 100) : 0,
              afterDiscountAmount: itemTotal,
              afterDiscountCost: itemTotal / qty,
              ourDiscountExclGst: ourDiscExcl,
              ourDiscountInclGst: ourDiscIncl,
              supplierDiscountExclGst: suppDiscExcl,
              supplierDiscountInclGst: suppDiscIncl
            };
          });

          // Calculate totals including floating discounts
          const totals = calculateTotalWithFloatingDiscounts();

          // Calculate supplier's actual billed total (before GST + GST per item)
          const sortedForSupplier = [...selectedGRN.items].sort((a, b) => (a.serialNo || 999) - (b.serialNo || 999));
          let supplierBilledTotal = 0;
          sortedForSupplier.forEach((item, idx) => {
            const sBill = Number(supplierPrices[idx]) || 0;
            const gst = item.productId?.gst || item.gst || 0;
            if (sBill > 0) supplierBilledTotal += sBill * (1 + gst / 100);
          });

          // Include discount information in invoice data
          invoiceData = {
            ...formData,
            grnId: selectedGRN._id,
            items: invoiceItems,
            subtotal: totals.subtotal,
            totalDirectDiscount: totals.totalDirectDiscount,
            totalFloatingDiscount: totals.totalFloatingDiscount,
            totalDiscount: totals.totalDiscount,
            totalGst: totals.totalGst,
            totalAmount: totals.grandTotal,
            supplierBilledTotal: supplierBilledTotal > 0 ? supplierBilledTotal : null,
            // Purchase discount summary
            purchaseDiscountSummary: {
              directDiscountApplied: totals.totalDirectDiscount > 0,
              floatingDiscountApplied: totals.totalFloatingDiscount > 0,
              totalSavings: totals.totalDiscount,
              savingsPercentage: totals.subtotal > 0 ? ((totals.totalDiscount / totals.subtotal) * 100) : 0
            }
          };

          console.log("Creating invoice with discount data:", {
            subtotal: totals.subtotal,
            totalDirectDiscount: totals.totalDirectDiscount,
            totalFloatingDiscount: totals.totalFloatingDiscount,
            totalDiscount: totals.totalDiscount,
            totalGst: totals.totalGst,
            totalAmount: totals.grandTotal,
            itemsCount: invoiceItems.length,
            itemsWithDiscounts: invoiceItems.filter(item => item.discountAmount > 0).length
          });
        }

        // Debug: log what we're sending
        if (invoiceData.items && invoiceData.items.length > 0) {
          console.log('🔍 SUBMIT DEBUG - First item comparison fields:', {
            supplierPrice: invoiceData.items[0].supplierPrice,
            supplierBillAmount: invoiceData.items[0].supplierBillAmount,
            supplierMRP: invoiceData.items[0].supplierMRP,
            billQuantity: invoiceData.items[0].billQuantity,
            amountDifference: invoiceData.items[0].amountDifference,
            ourDiscountExclGst: invoiceData.items[0].ourDiscountExclGst,
            ourDiscountInclGst: invoiceData.items[0].ourDiscountInclGst,
            supplierPricesState: JSON.stringify(supplierPrices)
          });
        }

        // Create new invoice with discount data
        response = await apiService.createSupplierInvoice(invoiceData);
        
        // Auto-Apply Purchase Schemes if invoice creation is successful
        if (response.success && selectedGRN) {
          try {
            const invoiceData = {
              supplierId: formData.supplierId,
              items: selectedGRN.items.map(item => ({
                productId: item.productId?._id,
                category: item.productId?.category?._id,
                subcategory: item.productId?.subcategory?._id,
                brand: item.productId?.brand?._id,
                quantity: item.companyBillQuantity || item.acceptedQuantity,
                unitPrice: item.unitPrice,
                totalPrice: item.totalPrice
              })),
              totalAmount: selectedGRN.totalAmount,
              invoiceDate: formData.invoiceDate
            };

            const schemeResult = await schemeService.checkAndApplyPurchaseSchemes(invoiceData);
            
            if (schemeResult.appliedSchemes.length > 0) {
              setAppliedSchemes(schemeResult.appliedSchemes);
              setShowSchemeModal(true);
              
              // Log scheme applications
              await schemeService.logSchemeApplication({
                invoiceId: response.invoice?._id,
                supplierId: formData.supplierId,
                appliedSchemes: schemeResult.appliedSchemes,
                totalBenefits: schemeResult.totalBenefits,
                appliedAt: new Date().toISOString()
              });
            }
          } catch (schemeError) {
            console.error('Error applying purchase schemes:', schemeError);
            // Don't fail the invoice creation if scheme application fails
          }
        }
      }

      if (response.success) {
        setShowModal(false);
        await fetchSupplierInvoices();
        await fetchStats();
      }
    } catch (error) {
      console.error('Error saving invoice:', error);
      
      // Handle validation errors from backend
      if (error.response && error.response.data && error.response.data.errors) {
        const backendErrors = {};
        error.response.data.errors.forEach(err => {
          const field = err.path || 'general';
          backendErrors[field] = err.message;
        });
        setFormErrors(backendErrors);
      } else {
        alert('Failed to save invoice: ' + error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (invoiceId, newStatus) => {
    try {
      const response = await apiService.updateSupplierInvoiceStatus(invoiceId, { status: newStatus });
      if (response.success) {
        await fetchSupplierInvoices();
        await fetchStats();
      }
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status: ' + error.message);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setSupplierFilter("");
    setPaymentStatusFilter("");
  };

  const refreshData = () => {
    fetchSupplierInvoices();
    fetchSuppliers();
    fetchStats();
  };

  const getStatusColor = (status) => {
    const colors = {
      "Draft": "bg-gray-100 text-gray-800",
      "Pending": "bg-yellow-100 text-yellow-800",
      "Approved": "bg-blue-100 text-blue-800",
      "Paid": "bg-green-100 text-green-800",
      "Cancelled": "bg-red-100 text-red-800"
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getStatusIcon = (status) => {
    const icons = {
      "Draft": FileText,
      "Pending": Clock,
      "Approved": CheckCircle,
      "Paid": CheckCircle,
      "Cancelled": XCircle
    };
    const Icon = icons[status] || FileText;
    return <Icon size={16} />;
  };

  const getPaymentStatusColor = (status) => {
    const colors = {
      "Pending": "bg-yellow-100 text-yellow-800",
      "Partial": "bg-orange-100 text-orange-800",
      "Paid": "bg-green-100 text-green-800",
      "Overdue": "bg-red-100 text-red-800"
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const sendEmail = async (invoice) => {
    try {
      console.log("Sending email for invoice:", invoice.invoiceNumber);
      alert("Email feature will be implemented");
    } catch (error) {
      console.error('Error sending email:', error);
      alert('Failed to send email: ' + error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <h1 className="text-3xl font-bold text-gray-900">Supplier Invoice Management</h1>
              {loading && <Loader size={24} className="animate-spin text-blue-600" />}
            </div>
            <div className="flex gap-2">
              <button
                onClick={refreshData}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <RefreshCw size={20} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
              <button
                onClick={handleAddInvoice}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <Plus size={20} />
                Create Invoice
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Invoices</p>
                <p className="text-3xl font-bold text-gray-900">{dashboardStats.totalInvoices}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-full">
                <BarChart3 className="text-blue-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Value</p>
                <p className="text-2xl font-bold text-green-600">₹{dashboardStats.totalValue.toLocaleString()}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-full">
                <TrendingUp className="text-green-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Pending Invoices</p>
                <p className="text-3xl font-bold text-yellow-600">{dashboardStats.pendingInvoices}</p>
              </div>
              <div className="bg-yellow-100 p-3 rounded-full">
                <Clock className="text-yellow-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Paid Invoices</p>
                <p className="text-3xl font-bold text-purple-600">{dashboardStats.paidInvoices}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-full">
                <DollarSign className="text-purple-600" size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100">
          <div className="flex flex-col lg:flex-row gap-4 mb-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by invoice number, supplier, GRN, or PO... (Ctrl+F)"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={loading}
                />
              </div>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
              disabled={loading}
            >
              <Filter size={20} />
              Filters
            </button>
            <button
              onClick={clearFilters}
              className="bg-red-100 hover:bg-red-200 text-red-700 px-4 py-2 rounded-lg transition-colors"
              disabled={loading}
            >
              Clear All
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t border-gray-200">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="">All Status</option>
                <option value="Draft">Draft</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Paid">Paid</option>
                <option value="Cancelled">Cancelled</option>
              </select>

              <select
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="">All Suppliers</option>
                {suppliers.map(supplier => (
                  <option key={supplier._id} value={supplier._id}>{supplier.name}</option>
                ))}
              </select>

              <select
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="">All Payment Status</option>
                <option value="Pending">Pending</option>
                <option value="Partial">Partial</option>
                <option value="Paid">Paid</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Invoice #</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Supplier</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">GRN</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">PO</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Amount</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Date</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Status</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Payment</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center">
                      <div className="flex justify-center items-center">
                        <Loader size={24} className="animate-spin text-blue-600 mr-2" />
                        <span>Loading invoices...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center text-gray-500">
                      No invoices found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((invoice) => (
                    <tr key={invoice._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-blue-600">
                        {invoice.invoiceNumber}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="font-medium">{invoice.supplierName}</div>
                        <div className="text-gray-500 text-xs">{invoice.supplierCode}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {invoice.grnNumber}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {invoice.purchaseOrderNumber || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        ₹{(() => {
                          // Use supplier billed total if available (what actually goes to ledger)
                          if (invoice.supplierBilledTotal) {
                            return invoice.supplierBilledTotal.toLocaleString();
                          }
                          // Fallback: Recalculate from percentages sequentially
                          if (invoice.items && invoice.items.length > 0) {
                            let totalDiscount = 0;
                            let subtotal = 0;
                            invoice.items.forEach(item => {
                              const sub = (item.quantity || 0) * (item.unitPrice || 0);
                              subtotal += sub;
                              const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                              const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                              const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                              const directAmt = (sub * directPct) / 100;
                              const afterDir = sub - directAmt;
                              const extraAmt = (afterDir * extraPct) / 100;
                              const afterExt = afterDir - extraAmt;
                              const floatingAmt = (afterExt * floatingPct) / 100;
                              totalDiscount += directAmt + extraAmt + floatingAmt;
                            });
                            return (subtotal - totalDiscount).toLocaleString();
                          }
                          return invoice.totalAmount.toLocaleString();
                        })()}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(invoice.status)}`}>
                          {getStatusIcon(invoice.status)}
                          <span className="ml-1">{invoice.status}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${getPaymentStatusColor(invoice.paymentStatus)}`}>
                          {invoice.paymentStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleViewInvoice(invoice)}
                            className="text-blue-600 hover:text-blue-800 p-1 rounded transition-colors"
                            title="View & Print"
                            disabled={loading}
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => handleEditInvoice(invoice)}
                            className="text-green-600 hover:text-green-800 p-1 rounded transition-colors"
                            title="Edit"
                            disabled={loading || invoice.status === 'Approved' || invoice.status === 'Paid'}
                          >
                            <Edit2 size={16} />
                          </button>
                          {invoice.status === 'Draft' && (
                          <button
                            onClick={() => handleDeleteInvoice(invoice._id)}
                            className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                            title="Delete"
                            disabled={loading}
                          >
                            <Trash2 size={16} />
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="bg-white px-6 py-4 border-t border-gray-200">
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
            {/* Items per page selector */}
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600">Show:</label>
              <select
                value={itemsPerPage}
                onChange={(e) => handleItemsPerPageChange(parseInt(e.target.value))}
                className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-sm text-gray-600">entries</span>
            </div>

            {/* Pagination info */}
            <div className="text-sm text-gray-600">
              Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems} entries
            </div>

            {/* Pagination buttons */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(1)}
                disabled={currentPage === 1}
                className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                First
              </button>
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              
              {/* Page numbers */}
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }
                  
                  return (
                    <button
                      key={pageNum}
                      onClick={() => handlePageChange(pageNum)}
                      className={`px-3 py-1 text-sm border rounded ${
                        currentPage === pageNum
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>
              
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
              <button
                onClick={() => handlePageChange(totalPages)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Last
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Invoice Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-start justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl w-[96vw] max-w-none my-4 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-t-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white bg-opacity-20 rounded-lg">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {currentInvoice ? 'Edit Supplier Invoice' : 'Create Supplier Invoice'}
                  </h2>
                  <p className="text-blue-100 text-sm">Fill in the details below to {currentInvoice ? 'update' : 'create'} the invoice</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowModal(false);
                  setSelectedGRN(null);
                  setFloatingDiscounts({});
                  setRawFloatingInputs({});
                  setSupplierSearch('');
                  setGrnSearch('');
                  setShowSupplierDropdown(false);
                  setShowGrnDropdown(false);
                }}
                className="p-2 text-white hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6">
              {/* Top Section — 2 columns: left = Supplier+GRN, right = Invoice metadata */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">

                {/* Left column (2/3) — Supplier & GRN */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                      </svg>
                      Supplier & GRN
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Supplier *</label>
                        <SearchableDropdown
                          options={suppliers}
                          value={formData.supplierId}
                          onChange={async (value) => {
                            const selectedSupplier = suppliers.find(s => s._id === value);
                            setFormData({
                              ...formData,
                              supplierId: value,
                              creditDays: selectedSupplier?.creditDays || 30
                            });
                            fetchAvailableGRNs(value);
                            if (selectedGRN && value) {
                              try {
                                setCalculatingDiscounts(true);
                                const itemsWithDiscounts = await calculatePurchaseDiscounts(selectedGRN.items, value);
                                setSelectedGRN({ ...selectedGRN, items: itemsWithDiscounts });
                              } catch (error) {
                                console.error("Error recalculating discounts:", error);
                              } finally {
                                setCalculatingDiscounts(false);
                              }
                            }
                          }}
                          placeholder="Search suppliers..."
                          searchValue={supplierSearch}
                          onSearchChange={setSupplierSearch}
                          showDropdown={showSupplierDropdown}
                          setShowDropdown={setShowSupplierDropdown}
                          disabled={submitting}
                        />
                        {formErrors.supplierId && (
                          <p className="mt-1 text-sm text-red-600 flex items-center">
                            <AlertCircle size={14} className="mr-1" />
                            {formErrors.supplierId}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">GRN *</label>
                        <SearchableDropdown
                          options={availableGRNs}
                          value={formData.grnId}
                          onChange={(value) => handleGRNSelect(value)}
                          placeholder="Search GRNs..."
                          searchValue={grnSearch}
                          onSearchChange={setGrnSearch}
                          showDropdown={showGrnDropdown}
                          setShowDropdown={setShowGrnDropdown}
                          disabled={submitting}
                        />
                        {formErrors.grnId && (
                          <p className="mt-1 text-sm text-red-600 flex items-center">
                            <AlertCircle size={14} className="mr-1" />
                            {formErrors.grnId}
                          </p>
                        )}
                        {selectedGRN && (
                          <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                            GRN selected — {selectedGRN.items?.length || 0} items
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right column (1/3) — Invoice metadata */}
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      Invoice Details
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Invoice Date *</label>
                        <input
                          type="date"
                          value={formData.invoiceDate}
                          onChange={(e) => setFormData({ ...formData, invoiceDate: e.target.value })}
                          className={`w-full border ${formErrors.invoiceDate ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-sm`}
                          disabled={submitting}
                        />
                        {formErrors.invoiceDate && (
                          <p className="mt-1 text-xs text-red-600 flex items-center"><AlertCircle size={12} className="mr-1" />{formErrors.invoiceDate}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Supplier Inv. No.</label>
                        <input
                          type="text"
                          value={formData.supplierInvoiceRef || ''}
                          onChange={(e) => setFormData({ ...formData, supplierInvoiceRef: e.target.value })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-sm"
                          placeholder="Supplier's invoice number"
                          disabled={submitting}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Credit Days</label>
                        <input
                          type="number"
                          value={formData.creditDays}
                          onChange={(e) => setFormData({ ...formData, creditDays: parseInt(e.target.value) || 30 })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-sm"
                          min="0"
                          disabled={submitting}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Status</label>
                        <select
                          value={formData.status}
                          onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-sm"
                          disabled={submitting}
                        >
                          <option value="Draft">Draft</option>
                          <option value="Pending">Pending</option>
                          <option value="Approved">Approved</option>
                          <option value="Paid">Paid</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Payment Status</label>
                        <select
                          value={formData.paymentStatus}
                          onChange={(e) => setFormData({ ...formData, paymentStatus: e.target.value })}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-sm"
                          disabled={submitting}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Partial">Partial</option>
                          <option value="Paid">Paid</option>
                          <option value="Overdue">Overdue</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">Remarks</label>
                        <textarea
                          value={formData.remarks}
                          onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                          rows={3}
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 text-sm resize-none"
                          placeholder="Additional notes or remarks"
                          disabled={submitting}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom section — Discount Banner + Items (full width) */}
              <div className="space-y-4">

                {/* Discount Summary Banner */}
                {selectedGRN && (() => {
                  const totalDirectDiscount = selectedGRN.items.reduce((sum, item) => sum + (item.discountAmount || 0), 0);
                  const totalSupplierExtraDiscount = selectedGRN.items.reduce((sum, item) => sum + (item.supplierExtraDiscount?.extraDiscountAmount || 0), 0);
                  const totalDiscount = totalDirectDiscount + totalSupplierExtraDiscount;
                  const subtotal = selectedGRN.items.reduce((sum, item) => sum + (item.totalPrice || 0), 0);
                  
                  if (totalDiscount > 0) {
                    return (
                      <div>
                        <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-300 rounded-lg p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <div className="bg-green-100 p-3 rounded-full">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              </div>
                              <div>
                                <div className="text-sm font-medium text-gray-600">Total Discounts Applied</div>
                                <div className="text-2xl font-bold text-green-700">
                                  ₹{totalDiscount.toLocaleString()}
                                  <span className="text-lg text-gray-600 ml-2">
                                    ({((totalDiscount / subtotal) * 100).toFixed(1)}% off)
                                  </span>
                                </div>
                                <div className="text-xs text-gray-600 mt-1 space-x-4">
                                  {totalDirectDiscount > 0 && (
                                    <span>Purchase: ₹{totalDirectDiscount.toLocaleString()}</span>
                                  )}
                                  {totalSupplierExtraDiscount > 0 && (
                                    <span>Supplier Extra: ₹{totalSupplierExtraDiscount.toLocaleString()}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="text-xs text-gray-600 mb-1">You're Saving</div>
                              <div className="text-lg font-semibold text-green-700">
                                ₹{totalDiscount.toLocaleString()}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* GRN Items Preview */}
                {selectedGRN && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="block text-sm font-semibold text-gray-700 flex items-center gap-2">
                        <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                        GRN Items with Purchase Discounts
                        <span className="text-xs font-normal text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                          {selectedGRN.items?.length || 0} items
                        </span>
                      </label>
                      {calculatingDiscounts && (
                        <div className="flex items-center text-sm text-blue-600 gap-1.5">
                          <Loader className="w-4 h-4 animate-spin" />
                          Calculating discounts...
                        </div>
                      )}
                    </div>
                    <div className="bg-gray-50 rounded-xl p-4 max-h-[500px] overflow-y-auto border border-gray-200">
                      <div className="space-y-4">
                        {/* Summary Header */}
                        <div className="bg-white p-4 rounded-lg border-2 border-blue-200">
                          <div className="flex justify-between items-center">
                            <div className="font-semibold text-gray-900">GRN: {selectedGRN.grnNo}</div>
                            <div className="text-right">
                              {(() => {
                                const totals = calculateTotalWithFloatingDiscounts();
                                
                                return (
                                  <div className="space-y-2">
                                    <div className="text-sm text-gray-600">
                                      <span className="font-medium">Subtotal:</span> ₹{totals.subtotal.toLocaleString()}
                                    </div>
                                    {totals.totalDirectDiscount > 0 && (
                                      <div className="text-sm text-green-600">
                                        <span className="font-medium">Direct Discount:</span> -₹{totals.totalDirectDiscount.toLocaleString()}
                                      </div>
                                    )}
                                    {totals.totalSupplierExtraDiscount > 0 && (
                                      <div className="text-sm text-purple-600">
                                        <span className="font-medium">Supplier Extra:</span> -₹{totals.totalSupplierExtraDiscount.toLocaleString()}
                                      </div>
                                    )}
                                    {totals.totalFloatingDiscount > 0 && (
                                      <div className="text-sm text-blue-600">
                                        <span className="font-medium">Floating Discount:</span> -₹{totals.totalFloatingDiscount.toLocaleString()}
                                      </div>
                                    )}
                                    {totals.totalDiscount > 0 && (
                                      <div className="text-sm text-gray-600 border-t border-gray-200 pt-1">
                                        <span className="font-medium">Total Discount:</span> -₹{totals.totalDiscount.toLocaleString()}
                                      </div>
                                    )}
                                    <div className="text-sm text-gray-600">
                                      <span className="font-medium">GST:</span> +₹{totals.totalGst.toLocaleString()}
                                    </div>
                                    {formData.serviceCharges.length > 0 && (
                                      <>
                                        <div className="text-sm text-purple-600 border-t border-purple-200 pt-2 mt-2">
                                          <span className="font-medium">Service Charges:</span> +₹{totals.serviceChargesSubtotal.toLocaleString()}
                                        </div>
                                        <div className="text-sm text-purple-600">
                                          <span className="font-medium">Service Tax:</span> +₹{totals.serviceChargesTax.toFixed(2)}
                                        </div>
                                        <div className="text-sm text-purple-700 font-medium">
                                          <span className="font-medium">Service Total:</span> +₹{totals.serviceChargesTotal.toFixed(2)}
                                        </div>
                                      </>
                                    )}
                                    <div className="text-lg font-bold text-blue-600 border-t-2 border-blue-200 pt-2">
                                      Grand Total: ₹{totals.grandTotal.toLocaleString()}
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        </div>

                        {/* No Discounts Message */}
                        {!calculatingDiscounts && formData.supplierId && (() => {
                          const totalDiscount = selectedGRN.items.reduce((sum, item) => sum + (item.discountAmount || 0), 0);
                          if (totalDiscount === 0) {
                            return (
                              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                <div className="flex items-start">
                                  <AlertCircle className="w-5 h-5 text-yellow-600 mr-2 mt-0.5" />
                                  <div className="flex-1">
                                    <div className="text-sm font-medium text-yellow-800">No Purchase Discounts Available</div>
                                    <div className="text-xs text-yellow-700 mt-1">
                                      No active purchase discount mappings found for this supplier and product combination. 
                                      To apply discounts, create purchase discount mappings in the Dealer Discount Management section.
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          }
                          return null;
                        })()}

                        {/* Items List */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-[10px]">
                            <thead className="sticky top-0 z-10">
                              <tr className="bg-gray-800 text-[10px] font-semibold text-gray-100 uppercase tracking-wider">
                                <th className="px-1.5 py-2 text-center w-6">#</th>
                                <th className="px-1.5 py-2 text-left min-w-[130px]">Product</th>
                                <th className="px-1.5 py-2 text-center w-10">Qty</th>
                                <th className="px-1.5 py-2 text-right w-16">MRP</th>
                                <th className="px-1.5 py-2 text-right w-16">excl.GST</th>
                                <th className="px-1.5 py-2 text-center min-w-[120px]">Disc</th>
                                <th className="px-1.5 py-2 text-right w-16">After</th>
                                <th className="px-1.5 py-2 text-center min-w-[80px]">Supp.Bill</th>
                                <th className="px-1.5 py-2 text-right w-18">S+GST</th>
                                <th className="px-1.5 py-2 text-right w-18">Our excl.</th>
                                <th className="px-1.5 py-2 text-center w-16">Diff₹</th>
                                <th className="px-1.5 py-2 text-center w-14">Diff%</th>
                                <th className="px-1.5 py-2 text-center w-14">Our%excl</th>
                                <th className="px-1.5 py-2 text-center w-14">Our%incl</th>
                                <th className="px-1.5 py-2 text-center w-14">Sup%excl</th>
                                <th className="px-1.5 py-2 text-center w-14">Sup%incl</th>
                                <th className="px-1.5 py-2 text-right w-20">Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                          {(() => {
                            // Sort items by serialNo and use sorted index for all state references
                            const sortedItems = [...selectedGRN.items].sort((a, b) => (a.serialNo || 999) - (b.serialNo || 999));
                            return sortedItems.map((item, index) => {
                            const itemSubtotal = (item.companyBillQuantity || item.acceptedQuantity || 0) * (item.unitPrice || 0);
                            const directDiscountAmount = item.discountAmount || 0;
                            const directDiscountPercentage = item.discountPercentage || 0;
                            
                            // Sequential discount calculations
                            const supplierExtraAmount = item.supplierExtraDiscount?.extraDiscountAmount || 0;
                            const afterDirectDiscount = itemSubtotal - directDiscountAmount;
                            const afterSupplierExtra = afterDirectDiscount - supplierExtraAmount;
                            const floatingDiscountPercentage = floatingDiscounts[index] || 0;
                            const floatingDiscountAmount = (afterSupplierExtra * floatingDiscountPercentage) / 100;
                            const afterAllDiscounts = afterSupplierExtra - floatingDiscountAmount;
                            
                            const gstPercentage = item.productId?.gst || item.gst || 0;
                            const gstAmount = gstPercentage > 0 ? afterAllDiscounts - afterAllDiscounts / (1 + gstPercentage / 100) : 0;
                            const itemTotal = afterAllDiscounts;
                            
                            // Check if floating discount is available
                            const hasFloatingDiscount = item.purchaseDiscount?.floatingDiscountRange?.enabled;
                            const floatingDiscountRange = item.purchaseDiscount?.floatingDiscountRange;
                            
                            const currentFloatingDiscount = floatingDiscounts[index] || 0;
                            const minFloating = floatingDiscountRange?.min || 0;
                            const maxFloating = floatingDiscountRange?.max || 100;

                            // Per-unit calculations
                            const qty = item.companyBillQuantity || item.acceptedQuantity || 1;
                            const afterDiscountPerUnit = afterAllDiscounts / qty;
                            
                            // Our MRP per unit excl GST
                            const ourMrpExclGst = (item.unitPrice || 0) / (1 + (gstPercentage || 0) / 100);
                            
                            // Our total before GST (after all discounts, excl GST)
                            const ourTotalBeforeGst = afterAllDiscounts / (1 + (gstPercentage || 0) / 100);
                            
                            // Supplier bill = TOTAL before-GST amount from supplier's bill for this line
                            const supplierBillTotal = Number(supplierPrices[index]) || 0;
                            const supplierPlusGst = supplierBillTotal * (1 + (gstPercentage || 0) / 100);
                            
                            // Difference calculations
                            const diffAmount = supplierBillTotal - ourTotalBeforeGst;
                            const diffPercent = ourTotalBeforeGst > 0 ? ((diffAmount / ourTotalBeforeGst) * 100) : 0;
                            
                            // Our discount percentages
                            // Incl GST = (1 - afterDiscPerUnit/MRP) × 100
                            const ourDiscIncl = item.unitPrice > 0 ? ((1 - afterDiscountPerUnit / item.unitPrice) * 100) : 0;
                            // Excl GST = 100 - ((100 - ourDiscIncl) / (1 + GST/100))
                            const ourDiscExcl = 100 - ((100 - ourDiscIncl) / (1 + (gstPercentage || 0) / 100));

                            // Supplier discount percentages (only if supplier bill entered)
                            const suppPerPieceExcl = supplierBillTotal > 0 ? supplierBillTotal / qty : 0;
                            const suppPerPieceIncl = suppPerPieceExcl * (1 + (gstPercentage || 0) / 100);
                            // Supplier incl = (1 - suppPerPieceIncl / MRP) × 100
                            const suppDiscIncl = (item.unitPrice > 0 && suppPerPieceIncl > 0) ? ((1 - suppPerPieceIncl / item.unitPrice) * 100) : 0;
                            // Supplier excl = 100 - ((100 - suppDiscIncl) / (1 + GST/100))
                            const suppDiscExcl = supplierBillTotal > 0 ? (100 - ((100 - suppDiscIncl) / (1 + (gstPercentage || 0) / 100))) : 0;

                            return (
                              <tr key={index} className="hover:bg-blue-50/40 transition-colors text-[11px]">
                                {/* # */}
                                <td className="px-1.5 py-1.5 text-center text-gray-400 font-medium">{index + 1}</td>
                                
                                {/* Product */}
                                <td className="px-1.5 py-1.5">
                                  <div className="font-medium text-gray-900 truncate max-w-[160px] text-[10px]">{item.productId?.itemName || 'Product'}</div>
                                  <div className="text-[9px] text-gray-400">{item.productId?.productCode || 'N/A'}</div>
                                </td>
                                
                                {/* Qty */}
                                <td className="px-1.5 py-1.5 text-center font-medium text-gray-700">{item.companyBillQuantity || item.acceptedQuantity}</td>
                                
                                {/* MRP (unit price incl GST) */}
                                <td className="px-1.5 py-1.5 text-right text-gray-700">₹{(item.unitPrice || 0).toFixed(2)}</td>
                                
                                {/* excl.GST (per unit before GST) */}
                                <td className="px-1.5 py-1.5 text-right text-gray-600">₹{ourMrpExclGst.toFixed(2)}</td>
                                
                                {/* Discounts */}
                                <td className="px-1.5 py-1.5 text-center">
                                  <div className="flex items-center justify-center gap-0.5 flex-wrap">
                                    {directDiscountPercentage > 0 && (
                                      <span className="text-green-700 text-[10px]">{directDiscountPercentage}%</span>
                                    )}
                                    {item.supplierExtraDiscount?.hasExtraDiscount && (
                                      <>
                                        {directDiscountPercentage > 0 && <span className="text-gray-400 text-[9px]">+</span>}
                                        <span className="text-purple-700 text-[10px]">{item.supplierExtraDiscount.extraDiscountPercentage}%</span>
                                      </>
                                    )}
                                    {hasFloatingDiscount && (
                                      <>
                                        {(directDiscountPercentage > 0 || item.supplierExtraDiscount?.hasExtraDiscount) && <span className="text-gray-400 text-[9px]">+</span>}
                                        <input
                                          type="number"
                                          min={floatingDiscountRange?.min || 0}
                                          max={floatingDiscountRange?.max || 100}
                                          step="0.1"
                                          value={rawFloatingInputs[index] !== undefined ? rawFloatingInputs[index] : floatingDiscountPercentage}
                                          onChange={(e) => handleFloatingInputTyping(index, e.target.value)}
                                          onBlur={() => handleFloatingInputBlur(index)}
                                          className="w-10 px-0.5 py-0.5 text-[10px] border border-blue-300 rounded text-center focus:ring-1 focus:ring-blue-500"
                                          title={`Floating: ${floatingDiscountRange?.min || 0}%-${floatingDiscountRange?.max || 100}%`}
                                        />
                                        <span className="text-blue-600 text-[9px]">%</span>
                                      </>
                                    )}
                                    {!directDiscountPercentage && !item.supplierExtraDiscount?.hasExtraDiscount && !hasFloatingDiscount && (
                                      <span className="text-gray-400">—</span>
                                    )}
                                  </div>
                                </td>
                                
                                {/* After Discount (per unit) */}
                                <td className="px-1.5 py-1.5 text-right font-medium text-gray-800">₹{afterDiscountPerUnit.toFixed(2)}</td>
                                
                                {/* Supplier Bill (TOTAL before-GST amount input) */}
                                <td className="px-1.5 py-1.5 text-center">
                                  <input
                                    type="number"
                                    placeholder="Total"
                                    value={supplierPrices[index] ?? ""}
                                    onChange={(e) => setSupplierPrices(prev => ({ ...prev, [index]: e.target.value }))}
                                    className="w-20 px-1.5 py-0.5 border border-slate-300 rounded text-[11px] text-right focus:ring-1 focus:ring-blue-400"
                                    title="Supplier's total before-GST amount for this line"
                                  />
                                </td>
                                
                                {/* S+GST (supplier bill + GST) */}
                                <td className="px-1.5 py-1.5 text-right text-gray-700">
                                  {supplierBillTotal > 0 ? `₹${supplierPlusGst.toFixed(2)}` : <span className="text-gray-300">—</span>}
                                </td>
                                
                                {/* Our excl. (our total before GST) */}
                                <td className="px-1.5 py-1.5 text-right text-gray-700">₹{ourTotalBeforeGst.toFixed(2)}</td>
                                
                                {/* Diff₹ */}
                                <td className="px-1.5 py-1.5 text-center">
                                  {supplierBillTotal > 0 ? (
                                    <span className={`font-bold ${diffAmount > 0 ? 'text-red-600' : diffAmount < 0 ? 'text-green-600' : 'text-gray-500'}`}>
                                      {diffAmount > 0 ? '↑' : diffAmount < 0 ? '↓' : '='}{Math.abs(diffAmount).toFixed(0)}
                                    </span>
                                  ) : <span className="text-gray-300">—</span>}
                                </td>
                                
                                {/* Diff% */}
                                <td className="px-1.5 py-1.5 text-center">
                                  {supplierBillTotal > 0 ? (
                                    <span className={`font-bold ${diffAmount > 0 ? 'text-red-600' : diffAmount < 0 ? 'text-green-600' : 'text-gray-500'}`}>
                                      {diffPercent.toFixed(1)}%
                                    </span>
                                  ) : <span className="text-gray-300">—</span>}
                                </td>
                                
                                {/* Our Disc% excl GST */}
                                <td className="px-1.5 py-1.5 text-center text-[10px] font-medium text-green-700">{ourDiscExcl.toFixed(2)}%</td>

                                {/* Our Disc% incl GST */}
                                <td className="px-1.5 py-1.5 text-center text-[10px] font-medium text-green-600">{ourDiscIncl.toFixed(2)}%</td>

                                {/* Supplier Disc% excl GST */}
                                <td className="px-1.5 py-1.5 text-center text-[10px] font-medium">{supplierBillTotal > 0 ? <span className="text-blue-700">{suppDiscExcl.toFixed(2)}%</span> : <span className="text-gray-300">—</span>}</td>

                                {/* Supplier Disc% incl GST */}
                                <td className="px-1.5 py-1.5 text-center text-[10px] font-medium">{supplierBillTotal > 0 ? <span className="text-blue-600">{suppDiscIncl.toFixed(2)}%</span> : <span className="text-gray-300">—</span>}</td>

                                {/* Total (our calculated) */}
                                <td className="px-1.5 py-1.5 text-right font-bold text-blue-700">₹{afterAllDiscounts.toLocaleString()}</td>
                              </tr>
                            );
                          });
                          })()}
                            </tbody>
                            {/* Summary footer row */}
                            <tfoot>
                              {(() => {
                                const sortedItems = [...selectedGRN.items].sort((a, b) => (a.serialNo || 999) - (b.serialNo || 999));
                                let supplierTotalBeforeGst = 0;
                                let supplierTotalWithGst = 0;
                                let totalDiffPositive = 0; // red - supplier charging more
                                let totalDiffNegative = 0; // green - supplier charging less
                                
                                sortedItems.forEach((item, index) => {
                                  const supplierBill = Number(supplierPrices[index]) || 0;
                                  const gst = item.productId?.gst || item.gst || 0;
                                  if (supplierBill > 0) {
                                    supplierTotalBeforeGst += supplierBill;
                                    supplierTotalWithGst += supplierBill * (1 + gst / 100);
                                  }
                                  // Calculate diff for this item
                                  const qty = item.companyBillQuantity || item.acceptedQuantity || 1;
                                  const itemSubtotal = qty * (item.unitPrice || 0);
                                  const directDisc = item.discountAmount || 0;
                                  const extraDisc = item.supplierExtraDiscount?.extraDiscountAmount || 0;
                                  const afterDE = itemSubtotal - directDisc - extraDisc;
                                  const floatPct = floatingDiscounts[index] || 0;
                                  const floatAmt = (afterDE * floatPct) / 100;
                                  const afterAll = afterDE - floatAmt;
                                  const ourBeforeGst = afterAll / (1 + gst / 100);
                                  if (supplierBill > 0) {
                                    const diff = supplierBill - ourBeforeGst;
                                    if (diff > 0) totalDiffPositive += diff;
                                    else totalDiffNegative += diff;
                                  }
                                });

                                return (
                                  <tr className="bg-gray-100 border-t-2 border-gray-300 text-[11px] font-bold">
                                    <td colSpan={7} className="px-1.5 py-2 text-right text-gray-700">Supplier Total:</td>
                                    <td className="px-1.5 py-2 text-center text-gray-900">₹{supplierTotalBeforeGst.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                                    <td className="px-1.5 py-2 text-right text-gray-900">₹{supplierTotalWithGst.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                                    <td className="px-1.5 py-2"></td>
                                    <td className="px-1.5 py-2 text-center">
                                      {totalDiffPositive > 0 && <div className="text-red-600">↑₹{Math.abs(totalDiffPositive).toFixed(0)}</div>}
                                      {totalDiffNegative < 0 && <div className="text-green-600">↓₹{Math.abs(totalDiffNegative).toFixed(0)}</div>}
                                    </td>
                                    <td colSpan={5} className="px-1.5 py-2"></td>
                                    <td className="px-1.5 py-2 text-right text-blue-700">
                                      ₹{calculateTotalWithFloatingDiscounts().grandTotal.toLocaleString()}
                                    </td>
                                  </tr>
                                );
                              })()}
                            </tfoot>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

              </div>{/* end bottom space-y-4 */}

              {/* Service Charges Section */}
              {selectedGRN && (
                <div className="bg-white rounded-lg border border-gray-200 p-4 mt-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-800">Service Charges</h3>
                    <button
                      type="button"
                      onClick={handleAddServiceCharge}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center text-sm transition-colors"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      Add Service Charge
                    </button>
                  </div>

                  {formData.serviceCharges.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>No service charges added yet</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {formData.serviceCharges.map((charge, index) => (
                        <div key={index} className="bg-gray-50 rounded-lg border border-gray-200 p-4">
                          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                            {/* Service Charge Dropdown */}
                            <div className="md:col-span-2">
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Service Charge
                              </label>
                              <select
                                value={charge.serviceChargeId}
                                onChange={(e) => handleServiceChargeChange(index, 'serviceChargeId', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                              >
                                <option value="">Select Service Charge</option>
                                {serviceCharges.map(sc => (
                                  <option key={sc._id} value={sc._id}>
                                    {sc.chargeName} - {sc.sacCode} {sc.taxApplicable ? `(${sc.taxRate}% GST)` : '(No Tax)'}
                                  </option>
                                ))}
                              </select>
                              {charge.description && (
                                <p className="text-xs text-gray-500 mt-1">{charge.description}</p>
                              )}
                            </div>

                            {/* Amount */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Amount (₹)
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={charge.amount}
                                onChange={(e) => handleServiceChargeChange(index, 'amount', Number(e.target.value))}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                                placeholder="0.00"
                              />
                            </div>

                            {/* Tax Amount */}
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Tax Amount
                              </label>
                              <div className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg text-sm text-gray-700">
                                ₹{(charge.taxAmount || 0).toFixed(2)}
                                {charge.taxApplicable && (
                                  <div className="text-xs text-gray-500 mt-0.5">
                                    CGST: ₹{(charge.cgst || 0).toFixed(2)} | SGST: ₹{(charge.sgst || 0).toFixed(2)}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Total */}
                            <div className="flex items-end gap-2">
                              <div className="flex-1">
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Total Amount
                                </label>
                                <div className="px-3 py-2 bg-purple-50 border border-purple-300 rounded-lg text-sm font-semibold text-purple-900">
                                  ₹{(charge.totalAmount || 0).toFixed(2)}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveServiceCharge(index)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Remove Service Charge"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-6 mt-6 border-t border-gray-200">
                <div className="text-sm text-gray-500">
                  {formErrors.supplierPrices ? (
                    <span className="flex items-center gap-1 text-red-600 font-medium">
                      <AlertCircle size={16} />
                      {formErrors.supplierPrices}
                    </span>
                  ) : selectedGRN ? (
                    <span className="flex items-center gap-1 text-green-600 font-medium">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                      Ready to create — {selectedGRN.items?.length || 0} items from GRN {selectedGRN.grnNo}
                    </span>
                  ) : (
                    <span className="text-gray-400">Select a supplier and GRN to continue</span>
                  )}
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowModal(false);
                      setSelectedGRN(null);
                      setFloatingDiscounts({});
                      setRawFloatingInputs({});
                      setSupplierSearch('');
                      setGrnSearch('');
                      setShowSupplierDropdown(false);
                      setShowGrnDropdown(false);
                    }}
                    disabled={submitting}
                    className="px-6 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 font-medium transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed flex items-center gap-2 shadow-sm"
                  >
                    {submitting && <Loader size={16} className="animate-spin" />}
                    {currentInvoice ? 'Update Invoice' : 'Create Invoice'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Invoice Modal */}
      {showViewModal && viewInvoice && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl w-[96vw] max-w-none max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-bold text-gray-900">Invoice Details - {viewInvoice.invoiceNumber}</h2>
                {calculatingDiscounts && (
                  <div className="flex items-center gap-2 text-blue-600">
                    <Loader size={20} className="animate-spin" />
                    <span className="text-sm">Recalculating discounts...</span>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => generatePDF(viewInvoice)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                  disabled={calculatingDiscounts}
                >
                  <Download size={16} />
                  Download PDF
                </button>
                <button
                  onClick={async () => {
                    if (!viewInvoice || viewInvoice.status === "Approved") { alert("Only Draft invoices can be edited"); return; }
                    const newDate = prompt("Invoice Date (YYYY-MM-DD):", viewInvoice.invoiceDate?.split("T")[0] || "");
                    const newCreditDays = prompt("Credit Days:", viewInvoice.creditDays || 30);
                    const newRemarks = prompt("Remarks:", viewInvoice.remarks || "");
                    if (newDate !== null) {
                      try {
                        const res = await apiService.updateSupplierInvoice(viewInvoice._id, {
                          invoiceDate: newDate || viewInvoice.invoiceDate,
                          creditDays: parseInt(newCreditDays) || 30,
                          remarks: newRemarks || "",
                        });
                        if (res.success) { alert("Invoice updated"); setViewInvoice(res.invoice || res.data || viewInvoice); fetchSupplierInvoices(); }
                        else { alert("Update failed: " + (res.message || "Unknown error")); }
                      } catch (err) { alert("Error: " + err.message); }
                    }
                  }}
                  className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                  disabled={calculatingDiscounts || viewInvoice?.status === "Approved"}
                >
                  ✏️
                  Edit
                </button>
                <button
                  onClick={() => setShowViewModal(false)}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
                  disabled={calculatingDiscounts}
                >
                  Close
                </button>
              </div>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <Building size={18} className="mr-2" />
                    Supplier Information
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Supplier Name:</span>
                      <span className="text-sm">{viewInvoice.supplierName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Supplier Code:</span>
                      <span className="text-sm font-medium text-blue-600">{viewInvoice.supplierCode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">GSTIN:</span>
                      <span className="text-sm font-mono">{viewInvoice.supplierGSTIN || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Phone:</span>
                      <span className="text-sm">{viewInvoice.supplierPhone || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Email:</span>
                      <span className="text-sm">{viewInvoice.supplierEmail || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Address:</span>
                      <span className="text-sm text-right">{viewInvoice.supplierAddress || 'N/A'}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <FileText size={18} className="mr-2" />
                    Invoice Information
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Invoice Number:</span>
                      <span className="text-sm font-medium text-blue-600">{viewInvoice.invoiceNumber}</span>
                    </div>
                    {viewInvoice.supplierInvoiceRef && (
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Supplier Inv. No.:</span>
                        <span className="text-sm font-medium text-purple-600">{viewInvoice.supplierInvoiceRef}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">GRN Number:</span>
                      <span className="text-sm">{viewInvoice.grnNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">PO Number:</span>
                      <span className="text-sm">{viewInvoice.purchaseOrderNumber || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Invoice Date:</span>
                      <span className="text-sm">{viewInvoice.invoiceDate ? new Date(viewInvoice.invoiceDate).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Due Date:</span>
                      <span className="text-sm">{viewInvoice.dueDate ? new Date(viewInvoice.dueDate).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Credit Days:</span>
                      <span className="text-sm">{viewInvoice.creditDays} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Status:</span>
                      <span className={`text-sm font-medium ${getStatusColor(viewInvoice.status)} px-2 py-1 rounded-full`}>
                        {viewInvoice.status}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Payment Status:</span>
                      <span className={`text-sm font-medium ${getPaymentStatusColor(viewInvoice.paymentStatus)} px-2 py-1 rounded-full`}>
                        {viewInvoice.paymentStatus}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Created By:</span>
                      <span className="text-sm font-medium text-gray-900">
                        {viewInvoice.createdBy?.name || viewInvoice.createdBy?.email || 'N/A'}
                      </span>
                    </div>
                    {viewInvoice.approvedBy && (
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Approved By:</span>
                        <span className="text-sm font-medium text-emerald-700">
                          {viewInvoice.approvedBy?.name || viewInvoice.approvedBy?.email || 'N/A'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold mb-4 text-gray-900">Invoice Items</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 text-[11px]">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-2 py-2 text-left font-medium text-gray-900">Product</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Qty</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Unit Price</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Subtotal</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Discount</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">After Disc.</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">GST</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Total</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Bill Qty</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Supp.Bill</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">S+GST</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Our excl.</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Diff₹</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Diff%</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Our%e</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Our%i</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Sup%e</th>
                        <th className="px-2 py-2 text-right font-medium text-gray-900">Sup%i</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {viewInvoice.items && viewInvoice.items.length > 0 ? (
                        viewInvoice.items.map((item, index) => {
                          const quantity = item.quantity || 0;
                          const unitPrice = item.unitPrice || 0;
                          const itemSubtotal = quantity * unitPrice;
                          
                          // Use stored values directly — don't recalculate
                          const totalDiscountAmount = item.purchaseDiscount?.totalDiscountAmount || item.discountAmount || 0;
                          const discountPercentage = item.purchaseDiscount?.totalDiscountPercentage || item.discountPercentage || 0;
                          const afterDiscount = item.totalPrice || (itemSubtotal - totalDiscountAmount);
                          const gstPercentage = item.gst || 0;
                          const gstAmount = item.gstAmount || 0;
                          const itemTotal = item.totalPrice || afterDiscount; // MRP already includes GST

                          // New comparison columns
                          const billQty = item.billQuantity;
                          const supplierBill = item.supplierPrice;
                          const sGst = item.supplierMRP != null ? item.supplierMRP : (supplierBill != null && gstPercentage > 0 ? supplierBill * (1 + gstPercentage / 100) : null);
                          const ourExcl = item.afterDiscountCost != null ? item.afterDiscountCost : (item.poAmount != null && billQty && gstPercentage > 0 ? item.poAmount / billQty / (1 + gstPercentage / 100) : null);
                          const diffRs = item.amountDifference;
                          const diffPct = item.differencePercentage;
                          const ourPctE = item.ourDiscountExclGst;
                          const ourPctI = item.ourDiscountInclGst;
                          const supPctE = item.supplierDiscountExclGst;
                          const supPctI = item.supplierDiscountInclGst;

                          // Helper to format numbers
                          const fmt = (val, decimals = 2) => val != null && !isNaN(val) ? Number(val).toFixed(decimals) : '—';
                          const fmtCurr = (val) => val != null && !isNaN(val) ? '₹' + Number(val).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';

                          // Color helpers for diff columns
                          const diffColor = (val) => {
                            if (val == null || isNaN(val)) return 'text-gray-400';
                            return Number(val) > 0 ? 'text-red-600 font-semibold' : Number(val) < 0 ? 'text-green-600 font-semibold' : 'text-gray-700';
                          };
                          
                          return (
                            <tr key={index} className="hover:bg-gray-50">
                              <td className="px-2 py-1.5 text-gray-900">
                                <div>
                                  <div className="font-medium truncate max-w-[140px]" title={item.productName}>{item.productName}</div>
                                  <div className="text-gray-500 text-[10px]">{item.productCode}</div>
                                  {item.appliedDiscounts && item.appliedDiscounts.length > 0 && (
                                    <div className="mt-0.5">
                                      {item.appliedDiscounts.map((discount, idx) => (
                                        <span key={idx} className="text-[9px] text-green-600 bg-green-50 px-1 py-0 rounded inline-block mr-0.5">
                                          {discount.level}: {discount.percentage}%
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="px-2 py-1.5 text-right text-gray-900">{quantity}</td>
                              <td className="px-2 py-1.5 text-right text-gray-900">₹{unitPrice.toLocaleString()}</td>
                              <td className="px-2 py-1.5 text-right text-gray-900">₹{itemSubtotal.toLocaleString()}</td>
                              <td className="px-2 py-1.5 text-right">
                                {totalDiscountAmount > 0 ? (
                                  <div>
                                    <div className="text-green-600 font-medium">-₹{totalDiscountAmount.toLocaleString()}</div>
                                    <div className="text-[9px] text-gray-500">({discountPercentage.toFixed(1)}%)</div>
                                  </div>
                                ) : (
                                  <span className="text-gray-400">—</span>
                                )}
                              </td>
                              <td className="px-2 py-1.5 text-right text-gray-900">₹{afterDiscount.toLocaleString()}</td>
                              <td className="px-2 py-1.5 text-right text-gray-900">
                                <div>
                                  <div>{gstPercentage}%</div>
                                  <div className="text-[9px] text-gray-500">₹{gstAmount.toLocaleString()}</div>
                                </div>
                              </td>
                              <td className="px-2 py-1.5 text-right font-medium text-gray-900">₹{itemTotal.toLocaleString()}</td>
                              {/* New comparison columns */}
                              <td className="px-2 py-1.5 text-right text-gray-700">{billQty != null ? billQty : '—'}</td>
                              <td className="px-2 py-1.5 text-right text-gray-700">{fmtCurr(supplierBill)}</td>
                              <td className="px-2 py-1.5 text-right text-gray-700">{fmtCurr(sGst)}</td>
                              <td className="px-2 py-1.5 text-right text-gray-700">{fmtCurr(ourExcl)}</td>
                              <td className={`px-2 py-1.5 text-right ${diffColor(diffRs)}`}>{fmtCurr(diffRs)}</td>
                              <td className={`px-2 py-1.5 text-right ${diffColor(diffPct)}`}>{diffPct != null && !isNaN(diffPct) ? fmt(diffPct) + '%' : '—'}</td>
                              <td className="px-2 py-1.5 text-right text-green-600 font-medium">{ourPctE != null && !isNaN(ourPctE) ? fmt(ourPctE) + '%' : '—'}</td>
                              <td className="px-2 py-1.5 text-right text-green-600 font-medium">{ourPctI != null && !isNaN(ourPctI) ? fmt(ourPctI) + '%' : '—'}</td>
                              <td className="px-2 py-1.5 text-right text-blue-600 font-medium">{supPctE != null && !isNaN(supPctE) ? fmt(supPctE) + '%' : '—'}</td>
                              <td className="px-2 py-1.5 text-right text-blue-600 font-medium">{supPctI != null && !isNaN(supPctI) ? fmt(supPctI) + '%' : '—'}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="18" className="px-4 py-2 text-sm text-gray-500 text-center">
                            No items in this invoice
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Summary */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-900">Invoice Summary</h3>
                {(() => {
                  // Calculate totals from items if not in invoice
                  let calculatedSubtotal = viewInvoice.subtotal;
                  let calculatedTotalDiscount = viewInvoice.totalDiscount;
                  let calculatedTotalGst = viewInvoice.totalGst;
                  let calculatedTotalAmount = viewInvoice.totalAmount;

                  if (viewInvoice.items && viewInvoice.items.length > 0) {
                    // Calculate from items
                calculatedSubtotal = viewInvoice.items.reduce((sum, item) => {
                  const quantity = item.quantity || 0;
                  const unitPrice = item.unitPrice || 0;
                  return sum + (quantity * unitPrice); // Always use qty * MRP as subtotal
                }, 0);

                calculatedTotalDiscount = viewInvoice.items.reduce((sum, item) => {
                  // Recalculate sequentially from percentages
                  const qty = item.quantity || 0;
                  const up = item.unitPrice || 0;
                  const sub = qty * up;
                  const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                  const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                  const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                  const directAmt = (sub * directPct) / 100;
                  const afterDir = sub - directAmt;
                  const extraAmt = (afterDir * extraPct) / 100;
                  const afterExt = afterDir - extraAmt;
                  const floatingAmt = (afterExt * floatingPct) / 100;
                  return sum + directAmt + extraAmt + floatingAmt;
                }, 0);

                calculatedTotalGst = viewInvoice.items.reduce((sum, item) => {
                  const qty = item.quantity || 0;
                  const up = item.unitPrice || 0;
                  const sub = qty * up;
                  const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                  const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                  const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                  const directAmt = (sub * directPct) / 100;
                  const afterDir = sub - directAmt;
                  const extraAmt = (afterDir * extraPct) / 100;
                  const afterExt = afterDir - extraAmt;
                  const floatingAmt = (afterExt * floatingPct) / 100;
                  const after = sub - directAmt - extraAmt - floatingAmt;
                  const gst = item.gst || 0;
                  return sum + (gst > 0 ? after - after / (1 + gst / 100) : 0);
                }, 0);

                    calculatedTotalAmount = calculatedSubtotal - calculatedTotalDiscount; // MRP already includes GST
                  }

                  // Service charges stored on the invoice form part of the payable total
                  const serviceCharges = viewInvoice.serviceCharges || [];
                  const serviceChargesTotal = Number(viewInvoice.serviceChargesTotal) || 0;

                  return (
                    <div className="space-y-3">
                      <div className="flex justify-between items-center pb-3 border-b">
                        <span className="text-gray-600">Subtotal:</span>
                        <span className="font-medium">₹{calculatedSubtotal.toLocaleString()}</span>
                      </div>
                      {calculatedTotalDiscount > 0 && (
                        <div className="flex justify-between items-center pb-3 border-b">
                          <span className="text-gray-600">Total Purchase Discount:</span>
                          <span className="font-medium text-green-600">-₹{calculatedTotalDiscount.toLocaleString()}</span>
                        </div>
                      )}
                      {/* CGST/SGST Breakdown by rate */}
                      {(() => {
                        const gstByRate = {};
                        (viewInvoice.items || []).forEach(item => {
                          const qty = item.quantity || 0;
                          const up = item.unitPrice || 0;
                          const sub = qty * up;
                          const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                          const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                          const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                          const directAmt = (sub * directPct) / 100;
                          const afterDir = sub - directAmt;
                          const extraAmt = (afterDir * extraPct) / 100;
                          const afterExt = afterDir - extraAmt;
                          const floatingAmt = (afterExt * floatingPct) / 100;
                          const after = sub - directAmt - extraAmt - floatingAmt;
                          const gstRate = item.gst || 0;
                          if (gstRate > 0) {
                            const gstAmt = after - after / (1 + gstRate / 100);
                            if (!gstByRate[gstRate]) gstByRate[gstRate] = 0;
                            gstByRate[gstRate] += gstAmt;
                          }
                        });
                        const rates = Object.keys(gstByRate).sort((a, b) => Number(b) - Number(a));
                        return rates.map(rate => {
                          const halfRate = (Number(rate) / 2).toFixed(rate % 2 === 0 ? 0 : 1);
                          const halfAmt = gstByRate[rate] / 2;
                          return (
                            <div key={rate}>
                              <div className="flex justify-between items-center py-1">
                                <span className="text-gray-600 text-sm">Input CGST @{halfRate}%</span>
                                <span className="font-medium text-sm">₹{halfAmt.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                              </div>
                              <div className="flex justify-between items-center py-1 pb-2 border-b">
                                <span className="text-gray-600 text-sm">Input SGST @{halfRate}%</span>
                                <span className="font-medium text-sm">₹{halfAmt.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                              </div>
                            </div>
                          );
                        });
                      })()}
                      {serviceCharges.length > 0 && (
                        <div className="pt-2 border-t">
                          <div className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-2">Service Charges</div>
                          {serviceCharges.map((sc, idx) => (
                            <div key={idx} className="mb-1">
                              <div className="flex justify-between text-sm text-gray-600">
                                <span className="text-purple-700">{sc.chargeName} ({sc.sacCode})</span>
                                <span className="font-medium text-gray-900">₹{(Number(sc.amount) || 0).toLocaleString()}</span>
                              </div>
                              {sc.taxApplicable && (
                                <div className="flex justify-between text-xs text-gray-500 ml-4">
                                  <span>Tax ({sc.taxRate}%)</span>
                                  <span>₹{(Number(sc.taxAmount) || 0).toFixed(2)}</span>
                                </div>
                              )}
                            </div>
                          ))}
                          <div className="flex justify-between text-sm text-purple-700 font-medium border-t border-purple-200 pt-1 mt-1">
                            <span>Service Charges Total</span>
                            <span>₹{serviceChargesTotal.toLocaleString()}</span>
                          </div>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-2">
                        <span className="text-gray-900 font-semibold text-lg">Total Amount:</span>
                        <span className="font-bold text-xl text-blue-600">₹{(viewInvoice.supplierBilledTotal || (calculatedTotalAmount + serviceChargesTotal)).toLocaleString()}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {viewInvoice.remarks && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold mb-2 text-gray-900">Remarks</h3>
                  <p className="text-gray-700">{viewInvoice.remarks}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Scheme Application Modal */}
      {showSchemeModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                <CheckCircle size={24} className="mr-2 text-green-600" />
                Purchase Schemes Applied
              </h2>
            </div>

            <div className="p-6">
              <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800 font-medium">
                  🎉 Great! Your invoice qualifies for purchase schemes. The following benefits have been automatically applied:
                </p>
              </div>

              <div className="space-y-4">
                {appliedSchemes.map((scheme, index) => (
                  <div key={index} className="bg-gray-50 p-4 rounded-lg border">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">{scheme.schemeName}</h3>
                        <p className="text-sm text-gray-600 mt-1">{scheme.benefitDescription}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          Applied: {new Date(scheme.appliedAt).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-green-600">
                          {scheme.benefitType === 'points' ? `${scheme.benefitAmount} Points` : 
                           scheme.benefitType === 'discount' ? `₹${scheme.benefitAmount.toLocaleString()} Discount` :
                           scheme.benefitType === 'cashback' ? `₹${scheme.benefitAmount.toLocaleString()} Cashback` :
                           scheme.benefitType === 'extra_quantity' ? `${scheme.benefitAmount} Extra Units` :
                           `₹${scheme.benefitAmount.toLocaleString()}`}
                        </div>
                        <div className="text-xs text-gray-500">Auto-Applied</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h4 className="font-semibold text-blue-900 mb-2">What happens next?</h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Benefits are automatically credited to your account</li>
                  <li>• You can view all applied schemes in the Purchasing Points section</li>
                  <li>• Points can be redeemed for future purchases</li>
                </ul>
              </div>

              <div className="flex gap-4 mt-6">
                <button
                  onClick={() => {
                    setShowSchemeModal(false);
                    setAppliedSchemes([]);
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SupplierInvoice;