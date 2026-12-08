// COMPREHENSIVE DEALER PRODUCT PRICING ENHANCEMENT
// This enhanced version shows both purchase and sales discounts with margin analysis
import React, { useState, useEffect, useMemo } from 'react';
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
  Info,
  BarChart3
} from 'lucide-react';
import apiService from '../../services/api';
import { downloadExcelWithLogging } from '../../utils/downloadLogger.js';
import { matchesProductSearch } from '../../utils/productSearch.js';
import { toast } from 'react-toastify';

const DealerProductPricingEnhanced = () => {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [pricingData, setPricingData] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  // Enhanced state for comprehensive features
  const [activeTab, setActiveTab] = useState('comprehensive'); // 'comprehensive', 'bulk', 'scheduled', 'history'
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

  // Dropdown states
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

  // Selected product for detailed view
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  
  // Bulk operations state
  const [bulkOperations, setBulkOperations] = useState({
    selectedProducts: [],
    operation: '', // 'price_update', 'discount_update', 'schedule_change'
    priceChange: { type: 'percentage', value: 0 },
    scheduleDate: '',
    bulkPreview: []
  });
  
  // Scheduled pricing state
  const [scheduledChanges, setScheduledChanges] = useState([]);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    productId: '',
    newPrice: '',
    effectiveDate: '',
    reason: ''
  });
  
  // Price history state
  const [priceHistory, setPriceHistory] = useState([]);
  const [historyFilters, setHistoryFilters] = useState({
    search: '',
    changeType: '',
    dateFrom: '',
    dateTo: ''
  });
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Price validation warnings state
  const [validationWarnings, setValidationWarnings] = useState([]);
  const [showWarningsModal, setShowWarningsModal] = useState(false);
  const [warningsLoading, setWarningsLoading] = useState(false);

  // Load initial data
  useEffect(() => {
    loadProducts();
    loadFilterOptions();
    loadScheduledChanges();
    loadPriceHistory();
    loadValidationWarnings();
  }, []);

  // Filter products when filters change
  useEffect(() => {
    filterProducts();
  }, [products, filters]);

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await apiService.get('/dealer-pricing/comprehensive');
      if (response.data && response.data.success) {
        setProducts(response.data.data || []);
      } else {
        throw new Error(response.data?.message || 'Failed to load products');
      }
    } catch (error) {
      console.error('Error loading products:', error);
      setError('Failed to load products: ' + (error.response?.data?.message || error.message));
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  const loadFilterOptions = async () => {
    try {
      const [brandsRes, categoriesRes, subcategoriesRes] = await Promise.all([
        apiService.get('/brands'),
        apiService.get('/categories'),
        apiService.get('/subcategories')
      ]);

      setFilterOptions({
        brands: brandsRes.data?.data || [],
        categories: categoriesRes.data?.data || [],
        subcategories: subcategoriesRes.data?.data || []
      });
    } catch (error) {
      console.error('Error loading filter options:', error);
    }
  };

  const loadScheduledChanges = async () => {
    try {
      const response = await apiService.get('/dealer-pricing/scheduled-changes');
      if (response.data && response.data.success) {
        setScheduledChanges(response.data.data || []);
      }
    } catch (error) {
      console.error('Error loading scheduled changes:', error);
    }
  };

  const loadPriceHistory = async () => {
    try {
      const response = await apiService.get('/dealer-pricing/all-price-history');
      if (response.data && response.data.success) {
        setPriceHistory(response.data.data || []);
      }
    } catch (error) {
      console.error('Error loading price history:', error);
    }
  };

  const loadValidationWarnings = async () => {
    try {
      setWarningsLoading(true);
      const response = await apiService.get('/dealer-pricing/validation-warnings');
      if (response.data && response.data.success) {
        setValidationWarnings(response.data.data.warnings || []);
      }
    } catch (error) {
      console.error('Error loading validation warnings:', error);
    } finally {
      setWarningsLoading(false);
    }
  };

  const runComprehensiveValidation = async () => {
    try {
      setLoading(true);
      toast.info('Running comprehensive price validation and auto-sync...');
      
      const response = await apiService.post('/dealer-pricing/validate-and-sync-all');
      if (response.data && response.data.success) {
        const results = response.data.data;
        
        toast.success(
          `Validation completed! Processed ${results.totalProducts} products, ` +
          `corrected ${results.correctedProducts}, created ${results.newProductsCreated} new records`
        );
        
        // Reload data to show updated information
        await Promise.all([
          loadProducts(),
          loadValidationWarnings(),
          loadPriceHistory()
        ]);
        
        // Show detailed results
        console.log('Comprehensive validation results:', results);
        
      } else {
        throw new Error(response.data?.message || 'Validation failed');
      }
    } catch (error) {
      console.error('Error running comprehensive validation:', error);
      toast.error('Validation failed: ' + (error.response?.data?.message || error.message));
    } finally {
      setLoading(false);
    }
  };

  const filterProducts = () => {
    let filtered = [...products];

    // Text search
    if (filters.search) {
      filtered = filtered.filter(product =>
        matchesProductSearch(product, filters.search, {
          extraFields: ['brandName']
        })
      );
    }

    // Brand filter
    if (filters.brandId) {
      filtered = filtered.filter(product => product.brandId === filters.brandId);
    }

    // Category filter
    if (filters.categoryId) {
      filtered = filtered.filter(product => product.categoryId === filters.categoryId);
    }

    // Subcategory filter
    if (filters.subcategoryId) {
      filtered = filtered.filter(product => product.subcategoryId === filters.subcategoryId);
    }

    // Scheduled change filter
    if (filters.hasScheduledChange) {
      const hasScheduled = filters.hasScheduledChange === 'true';
      filtered = filtered.filter(product => product.hasScheduledChange === hasScheduled);
    }

    // Direct discount filter
    if (filters.hasDirectDiscount) {
      const hasDiscount = filters.hasDirectDiscount === 'true';
      filtered = filtered.filter(product => product.hasDirectDiscount === hasDiscount);
    }

    // Purchase discount filter
    if (filters.hasPurchaseDiscount) {
      const hasPurchaseDiscount = filters.hasPurchaseDiscount === 'true';
      filtered = filtered.filter(product => 
        product.purchaseDiscountInfo?.hasDirectDiscount === hasPurchaseDiscount
      );
    }

    setFilteredProducts(filtered);
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handlePriceChange = (productId, field, value) => {
    setPricingData(prev => ({
      ...prev,
      [productId]: {
        ...prev[productId],
        [field]: parseFloat(value) || 0
      }
    }));
  };

  const savePricing = async (productId) => {
    try {
      setSaving(true);
      const data = pricingData[productId];
      
      if (!data) {
        throw new Error('No pricing data to save');
      }

      const response = await apiService.put(`/dealer-pricing/${productId}`, data);
      
      if (response.data && response.data.success) {
        setSuccess('Pricing updated successfully');
        toast.success('Pricing updated successfully');
        setEditingId(null);
        loadProducts(); // Reload to get updated data
      } else {
        throw new Error(response.data?.message || 'Failed to update pricing');
      }
    } catch (error) {
      console.error('Error saving pricing:', error);
      setError('Failed to save pricing: ' + (error.response?.data?.message || error.message));
      toast.error('Failed to save pricing');
    } finally {
      setSaving(false);
    }
  };

  const exportToExcel = async () => {
    try {
      const exportData = filteredProducts.map(product => ({
        'Product Code': product.productCode,
        'Product Name': product.productName,
        'Brand': product.brandName,
        'Category': product.categoryName,
        'Purchase Price': product.purchasePrice,
        'Selling Price': product.sellingPrice,
        'Gross Margin %': product.grossMargin?.toFixed(2),
        'Net Margin %': product.netMargin?.toFixed(2),
        'Sales Discount %': product.directDiscountPercentage,
        'Purchase Discount %': product.purchaseDiscountInfo?.directDiscountPercentage || 0,
        'Effective Purchase Price': product.effectivePurchasePrice,
        'Has Scheduled Change': product.hasScheduledChange ? 'Yes' : 'No',
        'Next Scheduled Price': product.nextScheduledPrice || '',
        'Next Scheduled Date': product.nextScheduledDate || ''
      }));

      await downloadExcelWithLogging(
        exportData,
        'dealer-product-pricing-comprehensive',
        'Dealer Product Pricing - Comprehensive Export'
      );
      
      toast.success('Export completed successfully');
    } catch (error) {
      console.error('Error exporting data:', error);
      toast.error('Failed to export data');
    }
  };

  // Pagination
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentProducts = filteredProducts.slice(startIndex, endIndex);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'comprehensive':
        return renderComprehensiveView();
      case 'bulk':
        return renderBulkOperationsView();
      case 'scheduled':
        return renderScheduledChangesView();
      case 'history':
        return renderPriceHistoryView();
      default:
        return renderComprehensiveView();
    }
  };

  const renderComprehensiveView = () => (
    <div className="comprehensive-view">
      {/* Enhanced Filters */}
      <div className="bg-white p-4 rounded-lg shadow-sm mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search products..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
            />
          </div>

          {/* Brand Filter */}
          <div className="relative">
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={filters.brandId}
              onChange={(e) => handleFilterChange('brandId', e.target.value)}
            >
              <option value="">All Brands</option>
              {filterOptions.brands.map(brand => (
                <option key={brand._id} value={brand._id}>{brand.name}</option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={filters.categoryId}
              onChange={(e) => handleFilterChange('categoryId', e.target.value)}
            >
              <option value="">All Categories</option>
              {filterOptions.categories.map(category => (
                <option key={category._id} value={category._id}>{category.name}</option>
              ))}
            </select>
          </div>

          {/* Subcategory Filter */}
          <div className="relative">
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={filters.subcategoryId}
              onChange={(e) => handleFilterChange('subcategoryId', e.target.value)}
            >
              <option value="">All Subcategories</option>
              {filterOptions.subcategories.map(subcategory => (
                <option key={subcategory._id} value={subcategory._id}>{subcategory.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Additional Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <select
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={filters.hasScheduledChange}
            onChange={(e) => handleFilterChange('hasScheduledChange', e.target.value)}
          >
            <option value="">All Products</option>
            <option value="true">Has Scheduled Changes</option>
            <option value="false">No Scheduled Changes</option>
          </select>

          <select
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={filters.hasDirectDiscount}
            onChange={(e) => handleFilterChange('hasDirectDiscount', e.target.value)}
          >
            <option value="">All Products</option>
            <option value="true">Has Sales Discount</option>
            <option value="false">No Sales Discount</option>
          </select>

          <select
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={filters.hasPurchaseDiscount}
            onChange={(e) => handleFilterChange('hasPurchaseDiscount', e.target.value)}
          >
            <option value="">All Products</option>
            <option value="true">Has Purchase Discount</option>
            <option value="false">No Purchase Discount</option>
          </select>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-between items-center mt-4">
          <div className="text-sm text-gray-600">
            Showing {filteredProducts.length} of {products.length} products
          </div>
          <div className="flex gap-2">
            <button
              onClick={loadProducts}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </button>
            <button
              onClick={exportToExcel}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Product Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Purchase Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Sales Info
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Effective Prices
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Margin Analysis
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Discount Sources
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {currentProducts.map((product) => (
                <tr key={product._id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <div className="text-sm font-medium text-gray-900">
                        {product.productName}
                      </div>
                      <div className="text-sm text-gray-500">
                        {product.productCode}
                      </div>
                      <div className="text-xs text-gray-400">
                        {product.brandName} • {product.categoryName}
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
                      <div className="text-sm font-medium text-gray-900">
                        ₹{product.purchasePrice?.toFixed(2) || '0.00'}
                      </div>
                      {product.purchaseDiscountInfo?.hasDirectDiscount && (
                        <div className="flex items-center gap-1">
                          <Truck className="w-3 h-3 text-blue-500" />
                          <span className="text-xs text-blue-600">
                            -{product.purchaseDiscountInfo.directDiscountPercentage}%
                          </span>
                        </div>
                      )}
                      {product.purchaseDiscountInfo?.hasFloatingDiscount && (
                        <div className="text-xs text-blue-500">
                          Float: {product.purchaseDiscountInfo.floatingDiscountMin}%-{product.purchaseDiscountInfo.floatingDiscountMax}%
                        </div>
                      )}
                      <div className="text-xs text-gray-400">
                        Source: {product.purchasePriceSource || 'manual'}
                      </div>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      {editingId === product._id ? (
                        <input
                          type="number"
                          step="0.01"
                          className="w-24 px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          value={pricingData[product._id]?.sellingPrice || product.sellingPrice}
                          onChange={(e) => handlePriceChange(product._id, 'sellingPrice', e.target.value)}
                        />
                      ) : (
                        <div className="text-sm font-medium text-gray-900">
                          ₹{product.sellingPrice?.toFixed(2) || '0.00'}
                        </div>
                      )}
                      {product.hasDirectDiscount && (
                        <div className="flex items-center gap-1">
                          <ShoppingCart className="w-3 h-3 text-green-500" />
                          <span className="text-xs text-green-600">
                            -{product.directDiscountPercentage}%
                          </span>
                        </div>
                      )}
                      {product.maxDiscountPercentage > 0 && (
                        <div className="text-xs text-gray-500">
                          Max: {product.maxDiscountPercentage}%
                        </div>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <div className="text-sm text-gray-900">
                        <span className="font-medium">P:</span> ₹{product.effectivePurchasePrice?.toFixed(2) || '0.00'}
                      </div>
                      <div className="text-sm text-gray-900">
                        <span className="font-medium">S:</span> ₹{product.effectiveSellingPrice?.toFixed(2) || '0.00'}
                      </div>
                      <div className="text-xs text-gray-500">
                        After discounts
                      </div>
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col">
                      <div className="text-sm">
                        <span className="text-gray-600">Gross:</span>
                        <span className={`ml-1 font-medium ${product.grossMargin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {product.grossMargin?.toFixed(1) || '0.0'}%
                        </span>
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-600">Net:</span>
                        <span className={`ml-1 font-medium ${product.netMargin >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {product.netMargin?.toFixed(1) || '0.0'}%
                        </span>
                      </div>
                      {product.marginRange && (product.marginRange.min !== product.marginRange.max) && (
                        <div className="text-xs text-gray-500">
                          Range: {product.marginRange.min?.toFixed(1)}% - {product.marginRange.max?.toFixed(1)}%
                        </div>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      {product.purchaseDiscountInfo?.discountSource && (
                        <div className="flex items-center gap-1">
                          <Truck className="w-3 h-3 text-blue-500" />
                          <span className="text-xs text-blue-600">
                            P: {product.purchaseDiscountInfo.discountSourceName}
                          </span>
                        </div>
                      )}
                      {product.salesDiscountSource && (
                        <div className="flex items-center gap-1">
                          <ShoppingCart className="w-3 h-3 text-green-500" />
                          <span className="text-xs text-green-600">
                            S: {product.salesDiscountSourceName}
                          </span>
                        </div>
                      )}
                      {!product.purchaseDiscountInfo?.discountSource && !product.salesDiscountSource && (
                        <span className="text-xs text-gray-400">No discounts</span>
                      )}
                    </div>
                  </td>
                  
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center gap-2">
                      {editingId === product._id ? (
                        <>
                          <button
                            onClick={() => savePricing(product._id)}
                            disabled={saving}
                            className="text-green-600 hover:text-green-900 disabled:opacity-50"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setEditingId(product._id);
                              setPricingData(prev => ({
                                ...prev,
                                [product._id]: {
                                  sellingPrice: product.sellingPrice,
                                  purchasePrice: product.purchasePrice
                                }
                              }));
                            }}
                            className="text-blue-600 hover:text-blue-900"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedProduct(product);
                              setShowDetailModal(true);
                            }}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              // Show price history for this product
                              const productHistory = priceHistory.filter(h => h.productId === product._id);
                              console.log('Product history:', productHistory);
                            }}
                            className="text-purple-600 hover:text-purple-900"
                          >
                            <History className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">{startIndex + 1}</span> to{' '}
                  <span className="font-medium">{Math.min(endIndex, filteredProducts.length)}</span> of{' '}
                  <span className="font-medium">{filteredProducts.length}</span> results
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  {[...Array(totalPages)].map((_, i) => (
                    <button
                      key={i + 1}
                      onClick={() => setCurrentPage(i + 1)}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                        currentPage === i + 1
                          ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                          : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  const renderBulkOperationsView = () => (
    <div className="bulk-operations-view">
      <div className="bg-white p-6 rounded-lg shadow-sm">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Bulk Operations</h3>
        <p className="text-gray-600 mb-4">Select products and perform bulk price updates, discount changes, or schedule future pricing.</p>
        
        {/* Bulk operations will be implemented here */}
        <div className="text-center py-8 text-gray-500">
          <Settings className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p>Bulk operations functionality coming soon...</p>
        </div>
      </div>
    </div>
  );

  const renderScheduledChangesView = () => (
    <div className="scheduled-changes-view">
      <div className="bg-white p-6 rounded-lg shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium text-gray-900">Scheduled Price Changes</h3>
          <button
            onClick={() => setShowScheduleModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Schedule Change
          </button>
        </div>
        
        {scheduledChanges.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Current Price
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    New Price
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Effective Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {scheduledChanges.map((change) => (
                  <tr key={change._id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{change.productName}</div>
                      <div className="text-sm text-gray-500">{change.productCode}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      ₹{change.currentPrice?.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      ₹{change.newPrice?.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(change.effectiveDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        change.status === 'Applied' 
                          ? 'bg-green-100 text-green-800'
                          : change.status === 'Pending'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {change.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      {change.status === 'Pending' && (
                        <button className="text-red-600 hover:text-red-900">
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No scheduled price changes found</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderPriceHistoryView = () => (
    <div className="price-history-view">
      <div className="bg-white p-6 rounded-lg shadow-sm">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Price History</h3>
        
        {/* History Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search products..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={historyFilters.search}
              onChange={(e) => setHistoryFilters(prev => ({ ...prev, search: e.target.value }))}
            />
          </div>
          
          <select
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={historyFilters.changeType}
            onChange={(e) => setHistoryFilters(prev => ({ ...prev, changeType: e.target.value }))}
          >
            <option value="">All Change Types</option>
            <option value="manual">Manual</option>
            <option value="scheduled">Scheduled</option>
            <option value="bulk">Bulk Update</option>
          </select>
          
          <input
            type="date"
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={historyFilters.dateFrom}
            onChange={(e) => setHistoryFilters(prev => ({ ...prev, dateFrom: e.target.value }))}
            placeholder="From Date"
          />
          
          <input
            type="date"
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            value={historyFilters.dateTo}
            onChange={(e) => setHistoryFilters(prev => ({ ...prev, dateTo: e.target.value }))}
            placeholder="To Date"
          />
        </div>
        
        {priceHistory.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Product
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Change Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Old Price
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    New Price
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Change %
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Reason
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {priceHistory.map((history) => (
                  <tr key={history._id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{history.productName}</div>
                      <div className="text-sm text-gray-500">{history.productCode}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        history.changeType === 'manual' 
                          ? 'bg-blue-100 text-blue-800'
                          : history.changeType === 'scheduled'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {history.changeType}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      ₹{history.oldPrice?.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      ₹{history.newPrice?.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className={history.changePercentage >= 0 ? 'text-green-600' : 'text-red-600'}>
                        {history.changePercentage >= 0 ? '+' : ''}{history.changePercentage?.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(history.changeDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {history.reason || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <BarChart3 className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No price history found</p>
          </div>
        )}
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Dealer Product Pricing - Enhanced
          </h1>
          <p className="text-gray-600">
            Comprehensive pricing management with purchase & sales discounts, margin analysis, and automated workflows
          </p>
        </div>

        {/* Error/Success Messages */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg flex items-center gap-2">
            <CheckCircle className="w-5 h-5" />
            {success}
          </div>
        )}

        {/* Tab Navigation */}
        <div className="mb-6">
          <nav className="flex space-x-8">
            {[
              { id: 'comprehensive', label: 'Comprehensive View', icon: Package },
              { id: 'bulk', label: 'Bulk Operations', icon: Settings },
              { id: 'scheduled', label: 'Scheduled Changes', icon: Calendar },
              { id: 'history', label: 'Price History', icon: History }
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {renderTabContent()}
      </div>
    </div>
  );
};

export default DealerProductPricingEnhanced;