import { useState, useEffect, useRef } from "react";
import { useAuth } from "../Context/AuthContext";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Printer,
  Save,
  X,
  Package,
  FileText,
  Calculator,
  MapPin,
  Eye,
  Send,
  RefreshCw,
  Filter,
  Download
} from 'lucide-react';
import apiService from "../services/api";

const DealerInvoiceSystemFixed = () => {
  const { user, authLoading, isAuthenticated } = useAuth();
  
  // State management
  const [dealers, setDealers] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [stock, setStock] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  
  // Form states
  const [selectedDealer, setSelectedDealer] = useState(null);
  const [selectedSalesOrder, setSelectedSalesOrder] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentView, setCurrentView] = useState("invoices");
  
  // Print states
  const [printInvoice, setPrintInvoice] = useState(null);
  const [printSettings, setPrintSettings] = useState({
    layout: "portrait",
    pages: "all",
    pageRange: "",
  });
  
  // Form data
  const [formData, setFormData] = useState({
    dealerId: "",
    salesOrderId: "",
    customerInfo: {
      name: "",
      address: "",
      phone: "",
      email: "",
      gst: ""
    },
    items: [],
    creditDays: 30,
    remarks: "",
    internalNotes: ""
  });
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  
  const printRef = useRef();
  
  // Load initial data
  useEffect(() => {
    if (isAuthenticated) {
      loadInitialData();
    }
  }, [isAuthenticated]);
  
  // Recalculate totals when items change
  useEffect(() => {
    // This will trigger recalculation when formData.items changes
  }, [formData.items]);
  
  const loadInitialData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [dealersRes, productsRes, warehousesRes, stockRes, invoicesRes] = await Promise.all([
        apiService.getDealers({ limit: 1000 }),
        apiService.getProducts({ limit: 1000 }),
        apiService.getWarehouses({ limit: 1000 }),
        apiService.getStock({ limit: 1000 }),
        apiService.getDealerInvoices({ limit: 100 })
      ]);
      
      if (dealersRes.success) setDealers(dealersRes.dealers || []);
      if (productsRes.success) setProducts(productsRes.products || []);
      if (warehousesRes.success) setWarehouses(warehousesRes.warehouses || []);
      if (stockRes.success) setStock(stockRes.stock || []);
      if (invoicesRes.success) setInvoices(invoicesRes.invoices || []);
      
    } catch (error) {
      console.error("Error loading initial data:", error);
      setError("Failed to load data. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  
  // Load dealer's sales orders
  const loadDealerSalesOrders = async (dealerId) => {
    try {
      setLoading(true);
      const response = await apiService.getDealerSalesOrders(dealerId, { status: "Delivered" });
      if (response.success) {
        setSalesOrders(response.salesOrders || []);
      }
    } catch (error) {
      console.error("Error loading sales orders:", error);
      setError("Failed to load sales orders.");
    } finally {
      setLoading(false);
    }
  };
  
  // Calculate discounts and points for items
  const calculateDiscountsAndPoints = async (items, dealerId) => {
    try {
      const response = await apiService.calculateDiscountsAndPoints({
        items: items.map(item => ({
          productId: item.product,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          warehouseId: item.warehouse,
          warehouseName: item.warehouseName,
          selectedDiscountLevel: item.selectedDiscountLevel // Pass selected level
        })),
        dealerId
      });
      
      if (response.success) {
        return response.items.map((responseItem, index) => {
          const originalItem = items[index];
          
          return {
            ...originalItem, // Keep original data
            ...responseItem, // Merge with API response
            // Preserve user selections
            selectedDiscountLevel: originalItem.selectedDiscountLevel,
            isFromSalesOrder: originalItem.isFromSalesOrder || false
          };
        });
      }
      return items;
    } catch (error) {
      console.error("Error calculating discounts:", error);
      return items;
    }
  };
  
  // Handle dealer selection
  const handleDealerSelect = async (dealerId) => {
    const dealer = dealers.find(d => d._id === dealerId);
    if (dealer) {
      setSelectedDealer(dealer);
      setFormData(prev => ({
        ...prev,
        dealerId,
        customerInfo: {
          name: dealer.name,
          address: dealer.address,
          phone: dealer.phone,
          email: dealer.email,
          gst: dealer.gst
        }
      }));
      
      // Load dealer's sales orders
      await loadDealerSalesOrders(dealerId);
    }
  };
  
  // Handle sales order selection
  const handleSalesOrderSelect = async (salesOrderId) => {
    const salesOrder = salesOrders.find(so => so._id === salesOrderId);
    if (salesOrder) {
      setSelectedSalesOrder(salesOrder);
      
      // Convert sales order products to invoice items
      const invoiceItems = salesOrder.products.map(product => ({
        product: product.product._id,
        productCode: product.productCode,
        productName: product.productName,
        HSNCode: product.HSNCode,
        quantity: product.quantity,
        unitPrice: product.unitPrice,
        gst: product.gst,
        warehouse: product.warehouse,
        warehouseName: product.warehouseName,
        discountPercentage: 0,
        discountAmount: 0,
        appliedDiscounts: [],
        pointsEarned: 0,
        totalPrice: product.totalPrice,
        isFromSalesOrder: true // Mark items from sales order
      }));
      
      // Calculate discounts and points
      const processedItems = await calculateDiscountsAndPoints(invoiceItems, formData.dealerId);
      
      setFormData(prev => ({
        ...prev,
        salesOrderId,
        items: processedItems
      }));
    }
  };
  
  // Add new item
  const addItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [
        ...prev.items,
        {
          product: "",
          productCode: "",
          productName: "",
          HSNCode: "",
          quantity: 1,
          unitPrice: 0,
          gst: 0,
          warehouse: "",
          warehouseName: "",
          discountPercentage: 0,
          discountAmount: 0,
          appliedDiscounts: [],
          pointsEarned: 0,
          totalPrice: 0,
          isFromSalesOrder: false // Manual items
        }
      ]
    }));
  };
  
  // Handle item change
  const handleItemChange = async (index, field, value) => {
    const item = formData.items[index];
    
    // Don't allow changes to items from sales order
    if (item.isFromSalesOrder) {
      return;
    }
    
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    
    // If product is changed, populate product details
    if (field === 'product' && value) {
      const product = products.find(p => p._id === value);
      if (product) {
        updatedItems[index] = {
          ...updatedItems[index],
          productCode: product.productCode,
          productName: product.itemName,
          HSNCode: product.HSNCode,
          gst: product.gst || 0,
          unitPrice: product.rateSlabs?.[0]?.rate || 0
        };
      }
    }
    
    // If warehouse is changed, update warehouse name
    if (field === 'warehouse' && value) {
      const warehouse = warehouses.find(w => w._id === value);
      if (warehouse) {
        updatedItems[index].warehouseName = warehouse.name;
      }
    }
    
    setFormData(prev => ({ ...prev, items: updatedItems }));
    
    // Recalculate discounts and points if product, quantity, or price changed
    if (['product', 'quantity', 'unitPrice'].includes(field)) {
      const processedItems = await calculateDiscountsAndPoints(updatedItems, formData.dealerId);
      setFormData(prev => ({ ...prev, items: processedItems }));
    }
  };
  
  // Remove item
  const removeItem = (index) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };
  
  // Handle discount level selection
  const handleDiscountLevelChange = (index, levelName) => {
    const updatedItems = [...formData.items];
    const item = updatedItems[index];
    
    // Find the discount with levels
    const levelDiscount = item.appliedDiscounts?.find(
      d => d.discountType === 'level_based' || d.discountType === 'both'
    );
    
    if (levelDiscount && levelDiscount.levels) {
      const selectedLevel = levelDiscount.levels.find(l => l.levelName === levelName);
      
      if (selectedLevel) {
        // Calculate total discount
        let totalDiscount = 0;
        
        // Add direct discount if exists (for "both" type)
        if (levelDiscount.discountType === 'both') {
          totalDiscount += levelDiscount.directDiscountPercentage || 0;
        }
        
        // Add level discount
        totalDiscount += selectedLevel.discountPercentage;
        
        // Calculate discount amount
        const quantity = Number(item.quantity) || 0;
        const unitPrice = Number(item.unitPrice) || 0;
        const itemSubtotal = quantity * unitPrice;
        const discountAmount = (itemSubtotal * totalDiscount) / 100;
        
        // Update item
        updatedItems[index] = {
          ...item,
          selectedDiscountLevel: levelName,
          discountPercentage: totalDiscount,
          discountAmount: discountAmount
        };
        
        setFormData(prev => ({ ...prev, items: updatedItems }));
      }
    }
  };
  
  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.dealerId || formData.items.length === 0) {
      setError("Please select a dealer and add at least one item.");
      return;
    }
    
    try {
      setLoading(true);
      setError(null);
      
      // ✅ ADDED: Check credit limit before creating invoice
      const { checkDealerCredit, formatCreditCheckMessage } = await import('../utils/creditCheck');
      const invoiceTotal = calculateTotals().totalAmount;
      
      const creditCheck = await checkDealerCredit(formData.dealerId, invoiceTotal);
      
      if (!creditCheck.allowed) {
        setError(formatCreditCheckMessage(creditCheck));
        setLoading(false);
        return;
      }
      
      // Show warning if approaching credit limit
      if (creditCheck.warning) {
        const message = formatCreditCheckMessage(creditCheck);
        const proceed = window.confirm(
          message + '\n\nDo you want to proceed with creating this invoice?'
        );
        
        if (!proceed) {
          setLoading(false);
          return;
        }
      }
      
      const invoiceData = {
        dealerId: formData.dealerId,
        salesOrderId: formData.salesOrderId || null,
        customerInfo: formData.customerInfo,
        items: formData.items,
        creditDays: formData.creditDays,
        remarks: formData.remarks,
        internalNotes: formData.internalNotes
      };
      
      const response = await apiService.createDealerInvoice(invoiceData);
      
      if (response.success) {
        setInvoices(prev => [response.invoice, ...prev]);
        resetForm();
        setShowModal(false);
        alert("Invoice created successfully!");
      } else {
        setError(response.message || "Failed to create invoice.");
      }
    } catch (error) {
      console.error("Error creating invoice:", error);
      setError("Failed to create invoice. Please try again.");
    } finally {
      setLoading(false);
    }
  };
  
  // Reset form
  const resetForm = () => {
    setFormData({
      dealerId: "",
      salesOrderId: "",
      customerInfo: {
        name: "",
        address: "",
        phone: "",
        email: "",
        gst: ""
      },
      items: [],
      creditDays: 30,
      remarks: "",
      internalNotes: ""
    });
    setSelectedDealer(null);
    setSelectedSalesOrder(null);
    setSalesOrders([]);
  };
  
  // Calculate totals
  const calculateTotals = () => {
    const subtotal = formData.items.reduce((sum, item) => {
      const quantity = Number(item.quantity) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      return sum + (quantity * unitPrice);
    }, 0);
    
    const totalDiscount = formData.items.reduce((sum, item) => {
      const quantity = Number(item.quantity) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      const discountPercentage = Number(item.discountPercentage) || 0;
      const itemSubtotal = quantity * unitPrice;
      const discountAmount = (itemSubtotal * discountPercentage) / 100;
      return sum + discountAmount;
    }, 0);
    
    const totalGst = formData.items.reduce((sum, item) => {
      const quantity = Number(item.quantity) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      const discountPercentage = Number(item.discountPercentage) || 0;
      const gstPercentage = Number(item.gst) || 0;
      const itemSubtotal = quantity * unitPrice;
      const discountAmount = (itemSubtotal * discountPercentage) / 100;
      const amountAfterDiscount = itemSubtotal - discountAmount;
      const gstAmount = (amountAfterDiscount * gstPercentage) / 100;
      return sum + gstAmount;
    }, 0);
    
    const totalAmount = subtotal - totalDiscount + totalGst;
    const totalPoints = formData.items.reduce((sum, item) => sum + (Number(item.pointsEarned) || 0), 0);
    
    return { subtotal, totalDiscount, totalGst, totalAmount, totalPoints };
  };
  
  // Calculate individual item total
  const calculateItemTotal = (item) => {
    const quantity = Number(item.quantity) || 0;
    const unitPrice = Number(item.unitPrice) || 0;
    const discountPercentage = Number(item.discountPercentage) || 0;
    const gstPercentage = Number(item.gst) || 0;
    
    const itemSubtotal = quantity * unitPrice;
    const discountAmount = (itemSubtotal * discountPercentage) / 100;
    const amountAfterDiscount = itemSubtotal - discountAmount;
    const gstAmount = (amountAfterDiscount * gstPercentage) / 100;
    const total = amountAfterDiscount + gstAmount;
    
    return {
      subtotal: itemSubtotal,
      discountAmount,
      gstAmount,
      total
    };
  };

  const totals = calculateTotals();
  
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h2>
          <p className="text-gray-600">Please log in to access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Dealer Invoice Management</h1>
              <p className="text-gray-600 mt-2">Create and manage dealer invoices with automatic discount and points calculation</p>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  resetForm();
                  setShowModal(true);
                }}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 flex items-center"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create Invoice
              </button>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex">
              <div className="flex-shrink-0">
                <X className="h-5 w-5 text-red-400" />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <div className="mt-2 text-sm text-red-700">{error}</div>
              </div>
            </div>
          </div>
        )}

        {/* Create Invoice Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-20 mx-auto p-5 border w-11/12 max-w-6xl shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-gray-900">Create New Invoice</h3>
                  <button
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Dealer Selection */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Select Dealer *
                      </label>
                      <select
                        value={formData.dealerId}
                        onChange={(e) => handleDealerSelect(e.target.value)}
                        required
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Choose a dealer...</option>
                        {dealers.map((dealer) => (
                          <option key={dealer._id} value={dealer._id}>
                            {dealer.name} ({dealer.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Credit Days
                      </label>
                      <input
                        type="number"
                        value={formData.creditDays}
                        onChange={(e) => setFormData(prev => ({ ...prev, creditDays: Number(e.target.value) }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Sales Order Selection */}
                  {selectedDealer && salesOrders.length > 0 && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Select Sales Order (Optional)
                      </label>
                      <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-300 rounded-lg p-3">
                        {salesOrders.map((order) => (
                          <div
                            key={order._id}
                            className={`flex items-center justify-between p-3 border rounded cursor-pointer transition-colors ${
                              selectedSalesOrder?._id === order._id 
                                ? 'border-blue-500 bg-blue-50' 
                                : 'border-gray-200 hover:bg-gray-50'
                            }`}
                            onClick={() => handleSalesOrderSelect(order._id)}
                          >
                            <div>
                              <div className="font-medium">{order.orderNumber}</div>
                              <div className="text-sm text-gray-600">
                                {order.products.length} items • ₹{order.totalAmount?.toLocaleString()}
                              </div>
                              <div className="text-xs text-gray-500 mt-1">
                                Products: {order.products.map(p => p.productName).join(', ')}
                              </div>
                            </div>
                            <div className="text-sm text-gray-500">
                              {new Date(order.orderDate).toLocaleDateString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Customer Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Name
                      </label>
                      <input
                        type="text"
                        value={formData.customerInfo.name}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, name: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Phone
                      </label>
                      <input
                        type="text"
                        value={formData.customerInfo.phone}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, phone: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Email
                      </label>
                      <input
                        type="email"
                        value={formData.customerInfo.email}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, email: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer GST
                      </label>
                      <input
                        type="text"
                        value={formData.customerInfo.gst}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, gst: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Address
                      </label>
                      <textarea
                        value={formData.customerInfo.address}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, address: e.target.value }
                        }))}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Items */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-lg font-medium text-gray-900">Invoice Items</h4>
                      <button
                        type="button"
                        onClick={addItem}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Item
                      </button>
                    </div>

                    <div className="space-y-4">
                      {formData.items.map((item, index) => (
                        <div key={index} className={`border rounded-lg p-4 ${
                          item.isFromSalesOrder ? 'border-green-200 bg-green-50' : 'border-gray-200'
                        }`}>
                          {item.isFromSalesOrder && (
                            <div className="text-xs text-green-600 font-medium mb-2">
                              ✓ From Sales Order: {selectedSalesOrder?.orderNumber}
                            </div>
                          )}
                          
                          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Product *
                              </label>
                              <select
                                value={item.product}
                                onChange={(e) => handleItemChange(index, 'product', e.target.value)}
                                required
                                disabled={item.isFromSalesOrder}
                                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                  item.isFromSalesOrder ? 'bg-gray-100 cursor-not-allowed' : ''
                                }`}
                              >
                                <option value="">Select product...</option>
                                {products.map((product) => (
                                  <option key={product._id} value={product._id}>
                                    {product.itemName} ({product.productCode})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Quantity *
                              </label>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => handleItemChange(index, 'quantity', Number(e.target.value))}
                                required
                                disabled={item.isFromSalesOrder}
                                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                  item.isFromSalesOrder ? 'bg-gray-100 cursor-not-allowed' : ''
                                }`}
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Unit Price *
                              </label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unitPrice}
                                onChange={(e) => handleItemChange(index, 'unitPrice', Number(e.target.value))}
                                required
                                disabled={item.isFromSalesOrder}
                                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                  item.isFromSalesOrder ? 'bg-gray-100 cursor-not-allowed' : ''
                                }`}
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Warehouse
                              </label>
                              <select
                                value={item.warehouse}
                                onChange={(e) => handleItemChange(index, 'warehouse', e.target.value)}
                                disabled={item.isFromSalesOrder}
                                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                  item.isFromSalesOrder ? 'bg-gray-100 cursor-not-allowed' : ''
                                }`}
                              >
                                <option value="">Select warehouse...</option>
                                {warehouses.map((warehouse) => (
                                  <option key={warehouse._id} value={warehouse._id}>
                                    {warehouse.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">
                                Discount %
                              </label>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.01"
                                value={item.discountPercentage}
                                onChange={(e) => handleItemChange(index, 'discountPercentage', Number(e.target.value))}
                                disabled={item.isFromSalesOrder}
                                className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                  item.isFromSalesOrder ? 'bg-gray-100 cursor-not-allowed' : ''
                                }`}
                              />
                            </div>

                            <div className="flex items-end">
                              <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="w-full bg-red-600 text-white px-3 py-2 rounded-lg hover:bg-red-700 flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Applied Discounts Display */}
                          {item.appliedDiscounts && item.appliedDiscounts.length > 0 && (
                            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                              <div className="text-xs font-medium text-green-800 mb-2">🎁 Applied Discounts:</div>
                              <div className="space-y-2">
                                {item.appliedDiscounts.map((discount, idx) => (
                                  <div key={idx} className="flex items-center gap-2 text-sm">
                                    <span className="px-2 py-1 bg-green-100 text-green-800 rounded font-medium">
                                      {discount.discountName}
                                    </span>
                                    {discount.discountType === 'direct' && (
                                      <span className="text-green-700">
                                        {discount.directDiscountPercentage}% Direct Discount
                                      </span>
                                    )}
                                    {discount.discountType === 'level_based' && (
                                      <span className="text-blue-700">
                                        Level-based discount available
                                      </span>
                                    )}
                                    {discount.discountType === 'both' && (
                                      <span className="text-purple-700">
                                        {discount.directDiscountPercentage}% Direct + Level discount
                                      </span>
                                    )}
                                  </div>
                                ))}
                              </div>
                              
                              {/* Level Selection Dropdown */}
                              {item.appliedDiscounts.some(d => d.discountType === 'level_based' || d.discountType === 'both') && (
                                <div className="mt-3">
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Select Discount Level
                                  </label>
                                  <select
                                    value={item.selectedDiscountLevel || ''}
                                    onChange={(e) => handleDiscountLevelChange(index, e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    disabled={item.isFromSalesOrder}
                                  >
                                    <option value="">Select level...</option>
                                    {item.appliedDiscounts
                                      .find(d => d.discountType === 'level_based' || d.discountType === 'both')
                                      ?.levels?.map(level => (
                                        <option key={level.levelName} value={level.levelName}>
                                          {level.levelName} - {level.discountPercentage}% off
                                        </option>
                                      ))}
                                  </select>
                                  {item.selectedDiscountLevel && (
                                    <div className="mt-1 text-xs text-green-600">
                                      ✓ {item.selectedDiscountLevel} level selected
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Item Details */}
                          <div className="mt-3 grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                            <div>
                              <span className="text-gray-600">HSN Code:</span>
                              <span className="ml-2 font-medium">{item.HSNCode}</span>
                            </div>
                            <div>
                              <span className="text-gray-600">GST:</span>
                              <span className="ml-2 font-medium">{item.gst}%</span>
                            </div>
                            <div>
                              <span className="text-gray-600">Discount:</span>
                              <span className="ml-2 font-medium text-green-600">
                                {item.discountPercentage > 0 && (
                                  <>
                                    {item.discountPercentage}%
                                    {item.selectedDiscountLevel && (
                                      <span className="text-xs ml-1">({item.selectedDiscountLevel})</span>
                                    )}
                                    {' = '}
                                  </>
                                )}
                                ₹{calculateItemTotal(item).discountAmount.toLocaleString()}
                              </span>
                            </div>
                            <div>
                              <span className="text-gray-600">Points:</span>
                              <span className="ml-2 font-medium">{item.pointsEarned}</span>
                            </div>
                            <div>
                              <span className="text-gray-600">Total:</span>
                              <span className="ml-2 font-medium">₹{calculateItemTotal(item).total.toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Totals */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Subtotal:</span>
                        <div className="font-medium">₹{totals.subtotal.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">Discount:</span>
                        <div className="font-medium">₹{totals.totalDiscount.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">GST:</span>
                        <div className="font-medium">₹{totals.totalGst.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">Total Points:</span>
                        <div className="font-medium">{totals.totalPoints}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">Total Amount:</span>
                        <div className="font-bold text-lg">₹{totals.totalAmount.toLocaleString()}</div>
                      </div>
                    </div>
                  </div>

                  {/* Remarks */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Remarks
                      </label>
                      <textarea
                        value={formData.remarks}
                        onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Internal Notes
                      </label>
                      <textarea
                        value={formData.internalNotes}
                        onChange={(e) => setFormData(prev => ({ ...prev, internalNotes: e.target.value }))}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Form Actions */}
                  <div className="flex items-center justify-end space-x-3 pt-6 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        setShowModal(false);
                        resetForm();
                      }}
                      className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loading || formData.items.length === 0}
                      className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                    >
                      {loading ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4 mr-2" />
                          Create Invoice
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DealerInvoiceSystemFixed;
