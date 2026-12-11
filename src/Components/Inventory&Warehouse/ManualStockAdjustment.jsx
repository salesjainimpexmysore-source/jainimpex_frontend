import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  Search, 
  Plus, 
  Minus, 
  Package, 
  Save, 
  X, 
  AlertTriangle, 
  CheckCircle2, 
  Eye, 
  Download,
  ChevronLeft,
  ChevronRight,
  FileText,
  Warehouse,
  Calendar,
  User,
  TrendingUp,
  TrendingDown,
  RotateCcw
} from "lucide-react";
import apiService from "../../services/api";
import { useAuth } from "../../Context/AuthContext";
import { matchesProductSearch } from "../../utils/productSearch.js";

const ManualStockAdjustment = () => {
  const { user } = useAuth();
  
  // State management
  const isSuperAdmin = user?.role === 'super_admin' || user?.isSuperAdmin === true;
  const [warehouseStockMap, setWarehouseStockMap] = useState({});
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewingAdjustment, setViewingAdjustment] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  
  // Data states
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [adjustments, setAdjustments] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [productSearchTerm, setProductSearchTerm] = useState("");
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [limit] = useState(10);
  
  // Stats
  const [stats, setStats] = useState({
    totalAdjustments: 0,
    monthlyAdjustments: 0,
    positiveAdjustments: 0,
    negativeAdjustments: 0,
    totalValueImpact: 0
  });
  
  // Form state
  const [formData, setFormData] = useState({
    warehouseId: "",
    adjustmentType: "ADD", // ADD or REMOVE
    reason: "",
    remarks: "",
    items: []
  });
  const adjustmentRequestKeyRef = useRef(null);

  // A changed payload is a new operation; an unchanged retry after a timeout
  // reuses the same key and receives the original adjustment.
  useEffect(() => {
    adjustmentRequestKeyRef.current = null;
  }, [formData]);
  
  // Product selection modal state
  const [showProductModal, setShowProductModal] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState([]);

  // Load initial data
  useEffect(() => {
    loadWarehouses();
    loadProducts();
    loadAdjustments();
    loadStats();
  }, [currentPage, searchTerm, statusFilter]);

  // Keep live warehouse stock synchronized for item currentStock preview
  useEffect(() => {
    let active = true;
    const fetchWarehouseStock = async () => {
      if (!formData.warehouseId) {
        setWarehouseStockMap({});
        return;
      }
      try {
        const res = await apiService.getStock({ warehouseId: formData.warehouseId, limit: 1000 });
        if (!active || !res?.success) return;
        const map = {};
        for (const row of res.data || []) {
          const pid = row.productId?._id || row.productId;
          if (pid) {
            map[String(pid)] = Number(row.netStock ?? row.currentStock ?? 0);
          }
        }
        setWarehouseStockMap(map);
        setFormData((prev) => ({
          ...prev,
          items: prev.items.map((item) => ({
            ...item,
            currentStock: map[String(item.productId)] ?? 0
          }))
        }));
      } catch (err) {
        console.error('Error loading warehouse stock:', err);
      }
    };
    fetchWarehouseStock();
    return () => { active = false; };
  }, [formData.warehouseId]);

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

  const loadProducts = async () => {
    try {
      const response = await apiService.getProducts({ limit: 1000 });
      if (response.success) {
        setProducts(response.products || []);
      }
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const loadAdjustments = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit,
        search: searchTerm,
        ...(statusFilter ? { status: statusFilter } : {})
      };
      
      const response = await apiService.getStockAdjustments(params);
      if (response.success) {
        setAdjustments(response.data || []);
        setTotalPages(response.pagination?.totalPages || 1);
        setTotalRecords(response.pagination?.totalRecords || 0);
      }
    } catch (error) {
      console.error('Error loading adjustments:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await apiService.getStockAdjustmentStats();
      if (response.success) {
        setStats(response.data || {
          totalAdjustments: 0,
          monthlyAdjustments: 0,
          positiveAdjustments: 0,
          negativeAdjustments: 0,
          totalValueImpact: 0
        });
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  // Filter products based on search
  const filteredProducts = useMemo(() => {
    if (!productSearchTerm) return products;
    return products.filter(product =>
      matchesProductSearch(product, productSearchTerm)
    );
  }, [products, productSearchTerm]);

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.warehouseId) {
      alert("Please select a warehouse");
      return;
    }
    
    if (!formData.reason.trim()) {
      alert("Please provide a reason for adjustment");
      return;
    }
    
    if (formData.items.length === 0) {
      alert("Please add at least one product");
      return;
    }
    
    // Validate quantities
    for (const item of formData.items) {
      if (!item.quantity || item.quantity <= 0) {
        alert("All quantities must be greater than 0");
        return;
      }
    }

    try {
      setSubmitting(true);
      
      if (!adjustmentRequestKeyRef.current) {
        adjustmentRequestKeyRef.current = globalThis.crypto?.randomUUID?.()
          || `adjustment-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }
      const adjustmentData = {
        ...formData,
        adjustmentDate: new Date().toISOString(),
        idempotencyKey: adjustmentRequestKeyRef.current
      };
      
      const response = await apiService.createStockAdjustment(adjustmentData);
      
      if (response.success) {
        alert(
          response.message || (
            isSuperAdmin
              ? "Stock adjustment created and applied successfully!"
              : "Stock adjustment submitted for Super Admin approval!"
          )
        );
        resetForm();
        setShowCreateModal(false);
        loadAdjustments();
        loadStats();
      } else {
        alert(response.message || "Failed to create stock adjustment");
      }
    } catch (error) {
      console.error('Error creating adjustment:', error);
      alert(error?.response?.data?.message || "Error creating stock adjustment. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      warehouseId: "",
      adjustmentType: "ADD",
      reason: "",
      remarks: "",
      items: []
    });
    setSelectedProducts([]);
  };

  const addProductToAdjustment = async (product) => {
    const existingItem = formData.items.find(item => item.productId === product._id);
    
    if (existingItem) {
      alert("Product already added to adjustment");
      return;
    }

    let liveStock = warehouseStockMap[String(product._id)] ?? 0;
    if (formData.warehouseId && !(String(product._id) in warehouseStockMap)) {
      try {
        const res = await apiService.getProductStock(product._id, { warehouseId: formData.warehouseId });
        if (res?.success && res?.data?.currentStock !== undefined) {
          liveStock = Number(res.data.currentStock || 0);
        }
      } catch (err) {
        console.error('Error fetching product live stock:', err);
      }
    }
    
    const newItem = {
      productId: product._id,
      productCode: product.productCode,
      itemName: product.itemName,
      currentStock: liveStock,
      quantity: 1,
      unitPrice: product.unitPrice || 0,
      remarks: ""
    };
    
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, newItem]
    }));
    
    setSelectedProducts(prev => [...prev, product]);
    setShowProductModal(false);
  };

  const removeProductFromAdjustment = (productId) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter(item => item.productId !== productId)
    }));
    
    setSelectedProducts(prev => prev.filter(p => p._id !== productId));
  };

  const updateItemQuantity = (productId, quantity) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.productId === productId
          ? { ...item, quantity: Math.max(0, parseInt(quantity) || 0) }
          : item
      )
    }));
  };

  const handleApproveAdjustment = async (adjustment) => {
    if (!window.confirm(`Approve adjustment ${adjustment.adjustmentNo} and apply stock changes?`)) return;
    try {
      const response = await apiService.approveStockAdjustment(adjustment._id);
      if (response.success) {
        alert(response.message || 'Stock adjustment approved and applied.');
        setShowViewModal(false);
        loadAdjustments();
        loadStats();
      } else {
        alert(response.message || 'Failed to approve adjustment');
      }
    } catch (error) {
      alert(error?.response?.data?.message || 'Error approving adjustment');
    }
  };

  const handleRejectAdjustment = async (adjustment) => {
    const rejectionReason = window.prompt(`Enter reason for rejecting ${adjustment.adjustmentNo}:`, '');
    if (rejectionReason === null) return;
    if (!rejectionReason.trim()) {
      alert('Rejection reason is required');
      return;
    }
    try {
      const response = await apiService.rejectStockAdjustment(adjustment._id, { rejectionReason });
      if (response.success) {
        alert(response.message || 'Stock adjustment rejected.');
        setShowViewModal(false);
        loadAdjustments();
        loadStats();
      } else {
        alert(response.message || 'Failed to reject adjustment');
      }
    } catch (error) {
      alert(error?.response?.data?.message || 'Error rejecting adjustment');
    }
  };

  const handleExportAdjustments = () => {
    if (!adjustments.length) {
      alert('No adjustments to export');
      return;
    }
    const headers = ['Adjustment No', 'Date', 'Warehouse', 'Type', 'Status', 'Reason', 'Items Count', 'Created By'];
    const escapeCell = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = adjustments.map((adj) => [
      adj.adjustmentNo,
      adj.adjustmentDate ? new Date(adj.adjustmentDate).toLocaleDateString() : '',
      adj.warehouseId?.name || '',
      adj.adjustmentType || '',
      adj.status || 'Completed',
      adj.reason || '',
      adj.items?.length || 0,
      adj.createdBy?.name || ''
    ].map(escapeCell).join(','));
    const csvContent = `\uFEFF${headers.map(escapeCell).join(',')}\n${rows.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stock-adjustments-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const updateItemRemarks = (productId, remarks) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.map(item =>
        item.productId === productId
          ? { ...item, remarks }
          : item
      )
    }));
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
        <div className="text-sm text-gray-700">
          Showing {((currentPage - 1) * limit) + 1} to {Math.min(currentPage * limit, totalRecords)} of {totalRecords} entries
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

  // Product Selection Modal
  const ProductSelectionModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Select Products</h2>
          <button
            onClick={() => setShowProductModal(false)}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-3.5 h-5 w-5 text-gray-500" />
            <input
              type="text"
              placeholder="Search products by name, code, or HSN..."
              value={productSearchTerm}
              onChange={(e) => setProductSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              autoFocus
            />
          </div>
        </div>

        {/* Product Grid */}
        <div className="grid grid-cols-1 gap-4 max-h-96 overflow-y-auto">
          {filteredProducts.map((product) => {
            const isSelected = selectedProducts.some(p => p._id === product._id);
            return (
              <div
                key={product._id}
                onClick={() => !isSelected && addProductToAdjustment(product)}
                className={`p-4 border rounded-lg cursor-pointer transition-all ${
                  isSelected
                    ? "border-green-500 bg-green-50 cursor-not-allowed"
                    : "border-gray-200 hover:border-blue-300 hover:bg-blue-50"
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-gray-900">
                      {product.itemName}
                    </h3>
                    <div className="grid grid-cols-2 gap-2 mt-2 text-sm text-gray-600">
                      <div>
                        <span className="font-medium">Code:</span> {product.productCode}
                      </div>
                      <div>
                        <span className="font-medium">HSN:</span> {product.HSNCode}
                      </div>
                      <div>
                        <span className="font-medium">Price:</span> ₹{product.unitPrice?.toLocaleString() || 0}
                      </div>
                      <div>
                        <span className="font-medium">GST:</span> {product.gst}%
                      </div>
                    </div>
                    {product.description && (
                      <p className="text-sm text-gray-500 mt-2">{product.description}</p>
                    )}
                  </div>
                  <div className="ml-4">
                    {isSelected ? (
                      <div className="flex items-center text-green-600">
                        <CheckCircle2 className="w-5 h-5 mr-1" />
                        <span className="text-sm font-medium">Added</span>
                      </div>
                    ) : (
                      <div className="text-blue-600">
                        <Plus className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {filteredProducts.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <Package className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No products found</p>
            <p className="text-sm">Try a different search term</p>
          </div>
        )}
      </div>
    </div>
  );

  // Create Adjustment Modal
  const CreateAdjustmentModal = () => (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-6xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Create Stock Adjustment</h2>
          <button
            onClick={() => {
              setShowCreateModal(false);
              resetForm();
            }}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Basic Information */}
          <div className="bg-blue-50 p-6 rounded-lg mb-6">
            <h3 className="text-lg font-semibold text-blue-800 mb-4">Adjustment Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Warehouse *
                </label>
                <select
                  value={formData.warehouseId}
                  onChange={(e) => setFormData(prev => ({ ...prev, warehouseId: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Select Warehouse</option>
                  {warehouses.map(warehouse => (
                    <option key={warehouse._id} value={warehouse._id}>
                      {warehouse.name}
                    </option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Adjustment Type *
                </label>
                <select
                  value={formData.adjustmentType}
                  onChange={(e) => setFormData(prev => ({ ...prev, adjustmentType: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="ADD">Add Stock (+)</option>
                  <option value="REMOVE">Remove Stock (-)</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason *
                </label>
                <select
                  value={formData.reason}
                  onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Select Reason</option>
                  <option value="Opening Stock">Opening Stock</option>
                  <option value="Stock Found">Stock Found</option>
                  <option value="Damaged Stock">Damaged Stock</option>
                  <option value="Expired Stock">Expired Stock</option>
                  <option value="Theft/Loss">Theft/Loss</option>
                  <option value="Manual Correction">Manual Correction</option>
                  <option value="Physical Count Adjustment">Physical Count Adjustment</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            
            <div className="mt-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Additional Remarks
              </label>
              <textarea
                value={formData.remarks}
                onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                rows={3}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="Any additional notes about this adjustment..."
              />
            </div>
          </div>

          {/* Products Section */}
          <div className="bg-white border rounded-lg p-6 mb-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Products</h3>
              <button
                type="button"
                onClick={() => setShowProductModal(true)}
                className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                Add Products
              </button>
            </div>

            {formData.items.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Product</th>
                      <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Code</th>
                      <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Current Stock</th>
                      <th className="border border-gray-300 px-4 py-3 text-center font-semibold">
                        {formData.adjustmentType === 'ADD' ? 'Add Quantity' : 'Remove Quantity'}
                      </th>
                      <th className="border border-gray-300 px-4 py-3 text-left font-semibold">Item Remarks</th>
                      <th className="border border-gray-300 px-4 py-3 text-center font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {formData.items.map((item, index) => (
                      <tr key={item.productId} className="hover:bg-gray-50">
                        <td className="border border-gray-300 px-4 py-3">
                          <div>
                            <div className="font-medium">{item.itemName}</div>
                            <div className="text-sm text-gray-500">₹{item.unitPrice?.toLocaleString() || 0}</div>
                          </div>
                        </td>
                        <td className="border border-gray-300 px-4 py-3 font-mono text-sm">
                          {item.productCode}
                        </td>
                        <td className="border border-gray-300 px-4 py-3 text-center">
                          <span className="font-medium">{item.currentStock}</span>
                        </td>
                        <td className="border border-gray-300 px-4 py-3 text-center">
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateItemQuantity(item.productId, e.target.value)}
                            className="w-20 border border-gray-300 rounded px-2 py-1 text-center focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          />
                        </td>
                        <td className="border border-gray-300 px-4 py-3">
                          <input
                            type="text"
                            value={item.remarks}
                            onChange={(e) => updateItemRemarks(item.productId, e.target.value)}
                            className="w-full border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="Optional remarks for this item"
                          />
                        </td>
                        <td className="border border-gray-300 px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => removeProductFromAdjustment(item.productId)}
                            className="text-red-600 hover:text-red-800 p-1"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Package className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                <p>No products added yet</p>
                <p className="text-sm">Click "Add Products" to start</p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          {!isSuperAdmin && (
            <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
              Adjustments created by your account are submitted as <strong>Pending</strong> and require Super Admin approval before stock quantities change.
            </div>
          )}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setShowCreateModal(false);
                resetForm();
              }}
              className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || formData.items.length === 0}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Processing...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {isSuperAdmin ? 'Create Adjustment' : 'Submit for Approval'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return (
    <div className="max-w-full min-h-screen p-6 mx-auto bg-gray-50">
      {/* Header */}
      <div className="p-6 mb-6 bg-white rounded-lg shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <RotateCcw className="text-blue-600" size={24} />
            </div>
            <h1 className="text-2xl font-bold text-gray-800">Manual Stock Adjustment</h1>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700"
            disabled={loading}
          >
            <Plus size={16} />
            Create Adjustment
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-4 mb-6 md:grid-cols-5">
          <div className="p-4 rounded-lg bg-blue-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600">Total Adjustments</p>
                <p className="text-2xl font-bold text-blue-800">{stats.totalAdjustments}</p>
              </div>
              <FileText className="text-blue-600" size={24} />
            </div>
          </div>
          
          <div className="p-4 rounded-lg bg-green-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600">This Month</p>
                <p className="text-2xl font-bold text-green-800">{stats.monthlyAdjustments}</p>
              </div>
              <Calendar className="text-green-600" size={24} />
            </div>
          </div>
          
          <div className="p-4 rounded-lg bg-emerald-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-emerald-600">Stock Added</p>
                <p className="text-2xl font-bold text-emerald-800">{stats.positiveAdjustments}</p>
              </div>
              <TrendingUp className="text-emerald-600" size={24} />
            </div>
          </div>
          
          <div className="p-4 rounded-lg bg-red-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-600">Stock Removed</p>
                <p className="text-2xl font-bold text-red-800">{stats.negativeAdjustments}</p>
              </div>
              <TrendingDown className="text-red-600" size={24} />
            </div>
          </div>
          
          <div className="p-4 rounded-lg bg-purple-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-purple-600">Value Impact</p>
                <p className="text-2xl font-bold text-purple-800">
                  ₹{Math.abs(stats.totalValueImpact || 0).toLocaleString()}
                </p>
              </div>
              <Package className="text-purple-600" size={24} />
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-col sm:flex-row items-start justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search adjustments..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          
          <div className="flex items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending Approval ({stats.pendingAdjustments || 0})</option>
              <option value="Completed">Completed</option>
              <option value="Rejected">Rejected</option>
            </select>
            <button
              onClick={handleExportAdjustments}
              className="flex items-center gap-2 px-4 py-2 text-green-600 bg-green-50 rounded-lg hover:bg-green-100"
            >
              <Download size={16} />
              Export
            </button>
          </div>
        </div>
      </div>

      {/* Adjustments Table */}
      <div className="overflow-hidden bg-white rounded-lg shadow-sm">
        {loading && (
          <div className="p-4 text-center">Loading adjustments...</div>
        )}
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Adjustment No
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Date
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Warehouse
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Type
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Reason
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Items
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Created By
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Status
                </th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {adjustments.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-8 text-center text-gray-500">
                    {loading ? 'Loading...' : 'No adjustments found'}
                  </td>
                </tr>
              ) : (
                adjustments.map((adjustment) => (
                  <tr key={adjustment._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      {adjustment.adjustmentNo}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {new Date(adjustment.adjustmentDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {adjustment.warehouseId?.name}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        adjustment.adjustmentType === 'ADD' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {adjustment.adjustmentType === 'ADD' ? (
                          <><TrendingUp className="w-3 h-3 mr-1" /> Add</>
                        ) : (
                          <><TrendingDown className="w-3 h-3 mr-1" /> Remove</>
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {adjustment.reason}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {adjustment.items?.length || 0} items
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {adjustment.createdBy?.name}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        adjustment.status === 'Pending'
                          ? 'bg-amber-100 text-amber-800'
                          : adjustment.status === 'Rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {adjustment.status || 'Completed'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setViewingAdjustment(adjustment);
                            setShowViewModal(true);
                          }}
                          className="text-blue-600 hover:text-blue-900"
                          title="View Details"
                        >
                          <Eye size={16} />
                        </button>
                        {isSuperAdmin && adjustment.status === 'Pending' && (
                          <>
                            <button
                              onClick={() => handleApproveAdjustment(adjustment)}
                              className="text-green-600 hover:text-green-800"
                              title="Approve Adjustment"
                            >
                              <CheckCircle2 size={16} />
                            </button>
                            <button
                              onClick={() => handleRejectAdjustment(adjustment)}
                              className="text-red-600 hover:text-red-800"
                              title="Reject Adjustment"
                            >
                              <X size={16} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {adjustments.length > 0 && renderPagination()}
      </div>

      {/* Modals */}
      {showCreateModal && <CreateAdjustmentModal />}
      {showProductModal && <ProductSelectionModal />}
      
      {/* View Adjustment Modal */}
      {showViewModal && viewingAdjustment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800">
                Adjustment Details - {viewingAdjustment.adjustmentNo}
              </h2>
              <button
                onClick={() => setShowViewModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Adjustment Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="text-lg font-semibold text-blue-800 mb-3">Basic Information</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="font-medium">Adjustment No:</span>
                    <span className="text-blue-600 font-bold">{viewingAdjustment.adjustmentNo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Date:</span>
                    <span>{new Date(viewingAdjustment.adjustmentDate).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Warehouse:</span>
                    <span>{viewingAdjustment.warehouseId?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Type:</span>
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${
                      viewingAdjustment.adjustmentType === 'ADD' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {viewingAdjustment.adjustmentType}
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-green-50 p-4 rounded-lg">
                <h3 className="text-lg font-semibold text-green-800 mb-3">Additional Details</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="font-medium">Reason:</span>
                    <span>{viewingAdjustment.reason}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Created By:</span>
                    <span>{viewingAdjustment.createdBy?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Total Items:</span>
                    <span className="font-bold">{viewingAdjustment.items?.length || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Status:</span>
                    <span className="font-semibold">{viewingAdjustment.status || 'Completed'}</span>
                  </div>
                  {viewingAdjustment.rejectionReason && (
                    <div>
                      <span className="font-medium text-red-700">Rejection Reason:</span>
                      <p className="text-sm text-red-600 mt-1">{viewingAdjustment.rejectionReason}</p>
                    </div>
                  )}
                  {viewingAdjustment.remarks && (
                    <div>
                      <span className="font-medium">Remarks:</span>
                      <p className="text-sm mt-1">{viewingAdjustment.remarks}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Items Table */}
            <div className="mb-6">
              <h3 className="text-xl font-semibold text-gray-800 mb-4">Adjusted Items</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full border border-gray-300 rounded-lg">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                        Product Code
                      </th>
                      <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                        Item Name
                      </th>
                      <th className="px-4 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b border-gray-300">
                        Quantity
                      </th>
                      <th className="px-4 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b border-gray-300">
                        Remarks
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {viewingAdjustment.items?.map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm border-b border-gray-200 font-mono">
                          {item.productCode}
                        </td>
                        <td className="px-4 py-3 text-sm border-b border-gray-200">
                          {item.itemName}
                        </td>
                        <td className="px-4 py-3 text-sm border-b border-gray-200 text-center">
                          <span className={`font-medium ${
                            viewingAdjustment.adjustmentType === 'ADD' ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {viewingAdjustment.adjustmentType === 'ADD' ? '+' : '-'}{item.quantity}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm border-b border-gray-200">
                          {item.remarks || 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              {isSuperAdmin && viewingAdjustment.status === 'Pending' && (
                <>
                  <button
                    onClick={() => handleApproveAdjustment(viewingAdjustment)}
                    className="px-5 py-3 text-white bg-green-600 rounded-lg hover:bg-green-700 font-medium"
                  >
                    Approve & Apply
                  </button>
                  <button
                    onClick={() => handleRejectAdjustment(viewingAdjustment)}
                    className="px-5 py-3 text-white bg-red-600 rounded-lg hover:bg-red-700 font-medium"
                  >
                    Reject
                  </button>
                </>
              )}
              <button
                onClick={() => setShowViewModal(false)}
                className="px-6 py-3 text-gray-600 bg-gray-200 rounded-lg hover:bg-gray-300 font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManualStockAdjustment;