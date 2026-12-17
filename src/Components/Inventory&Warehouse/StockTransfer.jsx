
import React, { useState, useEffect, useRef } from "react";
import {
  Truck,
  Package,
  Search,
  ArrowRight,
  CheckCircle,
  XCircle,
  Eye,
  Edit,
  Trash2,
  X,
  Plus,
  Minus,
  Calendar,
  Warehouse,
} from "lucide-react";
import apiService from "../../services/api";
import { matchesProductSearch } from "../../utils/productSearch.js";
import { useTallyShortcuts } from "../../hooks/useTallyShortcuts.js";

const StockTransfer = () => {
  const [transferData, setTransferData] = useState({
    fromWarehouse: "",
    toWarehouse: "",
    items: [],
    stockId: "",
    transferDate: new Date().toISOString().split("T")[0],
    notes: "",
    status: "pending",
  });
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onSave: () => {
      const form = document.querySelector('form[data-stock-transfer-form]');
      if (!form) return false;
      form.requestSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      loadTransfers(1);
    },
    onEscape: () => {
      if (viewingTransfer) setViewingTransfer(null);
    },
  });
  const [selectedItems, setSelectedItems] = useState([]);
  const [quantityMap, setQuantityMap] = useState({});
  const transferRequestKeyRef = useRef(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState(null);
  const [transfers, setTransfers] = useState([]);
  const [editingTransfer, setEditingTransfer] = useState(null);
  const [viewingTransfer, setViewingTransfer] = useState(null);
  const [trackingDetails, setTrackingDetails] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [warehouses, setWarehouses] = useState([]);
  const [availableStock, setAvailableStock] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // Transfer pagination states
  const [transferCurrentPage, setTransferCurrentPage] = useState(1);
  const [transferTotalPages, setTransferTotalPages] = useState(1);
  const [transferTotalRecords, setTransferTotalRecords] = useState(0);
  const [transferLoading, setTransferLoading] = useState(false);

  // Expanded mock inventory items
  const inventoryItems = [
    { id: "ITEM001", name: "Premium Laptops", sku: "ITM-001", currentStock: 150, hsn: "8471", basePrice: 65000 },
    { id: "ITEM002", name: "Office Chairs", sku: "FUR-101", currentStock: 75, hsn: "9403", basePrice: 12500 },
    { id: "ITEM003", name: "Software Licenses", sku: "ITM-003", currentStock: 42, hsn: "8523", basePrice: 4200 },
    { id: "ITEM004", name: "Printers", sku: "EQP-001", currentStock: 210, hsn: "8467", basePrice: 28000 },
    { id: "ITEM005", name: "Mobile Phones", sku: "MOB-001", currentStock: 90, hsn: "8517", basePrice: 35000 },
    { id: "ITEM006", name: "Office Stationery", sku: "STA-001", currentStock: 120, hsn: "4820", basePrice: 2500 },
    { id: "ITEM007", name: "Network Equipment", sku: "NET-001", currentStock: 65, hsn: "8517", basePrice: 85000 },
    { id: "ITEM008", name: "Projectors", sku: "AV-001", currentStock: 180, hsn: "8521", basePrice: 45000 },
    { id: "ITEM009", name: "Tablets", sku: "TAB-001", currentStock: 50, hsn: "8471", basePrice: 25000 },
    { id: "ITEM010", name: "Keyboards", sku: "ACC-001", currentStock: 300, hsn: "8471", basePrice: 1500 },
    { id: "ITEM011", name: "Mouse", sku: "ACC-002", currentStock: 95, hsn: "8471", basePrice: 800 },
    { id: "ITEM012", name: "Monitors", sku: "DSP-001", currentStock: 70, hsn: "8528", basePrice: 15000 },
    { id: "ITEM013", name: "Webcams", sku: "CAM-001", currentStock: 85, hsn: "8525", basePrice: 3500 },
    { id: "ITEM014", name: "Speakers", sku: "AUD-001", currentStock: 110, hsn: "8518", basePrice: 2200 },
    { id: "ITEM015", name: "Hard Drives", sku: "STG-001", currentStock: 60, hsn: "8471", basePrice: 5500 },
  ];

  // A changed payload is a new transfer; an unchanged retry after a timeout
  // reuses the same key and receives the original movement set.
  useEffect(() => {
    transferRequestKeyRef.current = null;
  }, [transferData, selectedItems, quantityMap]);

  // Load warehouses and stock data
  useEffect(() => {
    loadWarehouses();
    loadTransfers();
  }, []);

  useEffect(() => {
    if (transferData.fromWarehouse) {
      loadAvailableStock(transferData.fromWarehouse);
    }
  }, [transferData.fromWarehouse]);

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

  const loadAvailableStock = async (warehouseId) => {
    try {
      setLoading(true);
      const response = await apiService.getStock({ warehouseId });
      if (response.success) {
        setAvailableStock(response.data || []);
      }
    } catch (error) {
      console.error('Error loading available stock:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTransfers = async (page = transferCurrentPage) => {
    try {
      setTransferLoading(true);
      const response = await apiService.getStockTransfers({
        page,
        limit: 10
      });
      if (response.success) {
        setTransfers(response.data || []);
        setTransferTotalPages(response.pagination?.totalPages || 1);
        setTransferTotalRecords(response.pagination?.totalRecords || 0);
        setTransferCurrentPage(response.pagination?.currentPage || 1);
      }
    } catch (error) {
      console.error('Error loading transfers:', error);
    } finally {
      setTransferLoading(false);
    }
  };

  // Handle form changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setTransferData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Generate unique stock transfer ID
  const generateStockId = () => {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    return `ST-${timestamp}-${random}`;
  };

  // Handle Create Stock ID button click
  const handleCreateStockId = () => {
    const newStockId = generateStockId();
    setTransferData((prev) => ({
      ...prev,
      stockId: newStockId,
      transferDate: new Date().toISOString().split("T")[0],
    }));
    setTrackingDetails({
      stockId: newStockId,
      createdAt: new Date().toLocaleString("en-IN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }),
      fromWarehouse: transferData.fromWarehouse
        ? warehouses.find((wh) => wh._id === transferData.fromWarehouse)
        : null,
      toWarehouse: transferData.toWarehouse
        ? warehouses.find((wh) => wh._id === transferData.toWarehouse)
        : null,
    });
  };

  // Add item to transfer
  const addItemToTransfer = (item) => {
    if (!selectedItems.some((i) => i.productId === item.productId)) {
      setSelectedItems([...selectedItems, item]);
      setQuantityMap({
        ...quantityMap,
        [item.productId]: 1,
      });
    }
  };

  // Remove item from transfer
  const removeItem = (itemId) => {
    setSelectedItems(selectedItems.filter((item) => item.productId !== itemId));
    const newQuantityMap = { ...quantityMap };
    delete newQuantityMap[itemId];
    setQuantityMap(newQuantityMap);
  };

  // Update quantity for an item
  const updateQuantity = (itemId, value) => {
    const numValue = parseInt(value) || 0;
    const item = selectedItems.find((i) => i.productId === itemId);

    if (item && numValue <= item.netStock && numValue > 0) {
      setQuantityMap({
        ...quantityMap,
        [itemId]: numValue,
      });
    }
  };

  // Increment quantity
  const incrementQuantity = (itemId) => {
    const currentQty = quantityMap[itemId] || 0;
    const item = selectedItems.find((i) => i.productId === itemId);
    
    if (item && currentQty < item.netStock) {
      setQuantityMap({
        ...quantityMap,
        [itemId]: currentQty + 1,
      });
    }
  };

  // Decrement quantity
  const decrementQuantity = (itemId) => {
    const currentQty = quantityMap[itemId] || 0;
    
    if (currentQty > 0) {
      setQuantityMap({
        ...quantityMap,
        [itemId]: currentQty - 1,
      });
    }
  };

  // Submit transfer
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const transferItems = selectedItems.map((item) => ({
        productId: item.productId,
        quantity: quantityMap[item.productId] || 0,
      }));

      if (!transferRequestKeyRef.current) {
        transferRequestKeyRef.current = globalThis.crypto?.randomUUID?.()
          || `transfer-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }
      const transferPayload = {
        fromWarehouse: transferData.fromWarehouse,
        toWarehouse: transferData.toWarehouse,
        items: transferItems,
        transferDate: transferData.transferDate,
        notes: transferData.notes,
        status: "pending",
        idempotencyKey: transferRequestKeyRef.current
      };

      const response = await apiService.createStockTransfer(transferPayload);

      if (response.success) {
        setTransferSuccess("created");
        // Reload transfers and available stock
        await loadTransfers();
        await loadAvailableStock(transferData.fromWarehouse);
        
        // Notify parent component to refresh stock data
        if (window.refreshStockData) {
          window.refreshStockData();
        }
        
        // Reset form
        setTimeout(() => {
          setTransferData({
            fromWarehouse: "",
            toWarehouse: "",
            items: [],
            stockId: "",
            transferDate: new Date().toISOString().split("T")[0],
            notes: "",
            status: "pending",
          });
          setSelectedItems([]);
          setQuantityMap({});
          setEditingTransfer(null);
          setTransferSuccess(null);
          setTrackingDetails(null);
        }, 3000);
      } else {
        alert(response.message || 'Failed to create transfer');
      }
    } catch (error) {
      console.error('Error creating transfer:', error);
      alert('Failed to create transfer');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete transfer
  const handleDeleteTransfer = (transferId) => {
    if (window.confirm("Are you sure you want to delete this transfer?")) {
      setTransfers(transfers.filter((transfer) => transfer.id !== transferId));
    }
  };

  // Edit transfer
  const handleEditTransfer = (transfer) => {
    setEditingTransfer(transfer);
    setTransferData({
      fromWarehouse: transfer.fromWarehouse || "",
      toWarehouse: transfer.toWarehouse,
      items: transfer.items,
      stockId: transfer.stockId,
      transferDate: transfer.transferDate,
      notes: transfer.notes || "",
      status: transfer.status,
    });

    setSelectedItems(transfer.items);
    const quantities = {};
    transfer.items.forEach((item) => {
      quantities[item.id] = item.quantity;
    });
    setQuantityMap(quantities);

    setTrackingDetails({
      stockId: transfer.stockId,
      createdAt: transfer.createdAt ? new Date(transfer.createdAt).toLocaleString("en-IN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }) : new Date().toLocaleString("en-IN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      }),
      fromWarehouse: warehouses.find((wh) => wh.id === transfer.fromWarehouse),
      toWarehouse: warehouses.find((wh) => wh.id === transfer.toWarehouse),
    });

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // View transfer details
  const handleViewTransfer = (transfer) => {
    setViewingTransfer(transfer);
  };

  // Close view modal
  const closeViewModal = () => {
    setViewingTransfer(null);
  };

  // Cancel edit
  const cancelEdit = () => {
    setEditingTransfer(null);
    setTransferData({
      fromWarehouse: "",
      toWarehouse: "",
      items: [],
      stockId: "",
      transferDate: new Date().toISOString().split("T")[0],
      notes: "",
      status: "pending",
    });
    setSelectedItems([]);
    setQuantityMap({});
    setTrackingDetails(null);
  };

  // Filter inventory items based on search
  const filteredItems = availableStock.filter((item) =>
    matchesProductSearch(item, searchTerm)
  );

  // Pagination logic
  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = filteredItems.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Get warehouse name by ID
  const getWarehouseName = (id) => {
    const warehouse = warehouses.find((wh) => wh._id === id);
    if (warehouse) {
      // Try to get location from address.city, then address.state, then just show name
      let location = '';
      if (warehouse.address?.city) {
        location = warehouse.address.city;
        if (warehouse.address?.state) {
          location += `, ${warehouse.address.state}`;
        }
      } else if (warehouse.address?.state) {
        location = warehouse.address.state;
      } else {
        // If no address info, just show the warehouse name without location
        return warehouse.name;
      }
      return `${warehouse.name} (${location})`;
    }
    return "Unknown Warehouse";
  };

  // Calculate total items in a transfer
  const calculateTotalItems = (transfer) => {
    return transfer.items.reduce((total, item) => total + item.quantity, 0);
  };

  // Get base price from product rate slabs
  const getBasePrice = (product) => {
    if (!product?.rateSlabs || product.rateSlabs.length === 0) {
      return 0;
    }
    // Return the rate from the first rate slab (usually the base rate)
    return product.rateSlabs[0]?.rate || 0;
  };

  return (
    <div className="max-w-full min-h-screen p-6 mx-auto bg-gray-50">
      {/* Header */}
      <div className="p-6 mb-6 bg-white rounded-lg shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Truck className="text-blue-600" size={24} />
            <div>
              <h1 className="text-2xl font-bold text-gray-800">
                {editingTransfer ? "Edit Stock Transfer" : "Stock Transfer Module"}
              </h1>
              <p className="text-gray-600">Manage inventory transfers between warehouses efficiently</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCreateStockId}
              className="flex items-center px-6 py-3 text-white transition-all rounded-lg shadow-md bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
            >
              <Package className="mr-2" size={18} />
              Create Transfer ID
            </button>
            {editingTransfer && (
              <button
                onClick={cancelEdit}
                className="px-4 py-2 text-gray-600 transition-colors bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Success/Error Messages */}
      {transferSuccess === "created" && (
        <div className="flex items-center p-4 mb-6 text-green-800 border border-green-200 rounded-lg bg-green-50">
          <CheckCircle className="mr-2" size={20} />
          Transfer created successfully! Stock ID: {transferData.stockId}
        </div>
      )}

      {transferSuccess === "updated" && (
        <div className="flex items-center p-4 mb-6 text-green-800 border border-green-200 rounded-lg bg-green-50">
          <CheckCircle className="mr-2" size={20} />
          Transfer updated successfully! Stock ID: {transferData.stockId}
        </div>
      )}

      <form onSubmit={handleSubmit} data-stock-transfer-form className="space-y-6">
        {/* Transfer Details */}
        {trackingDetails && (
          <div className="p-6 bg-white rounded-lg shadow-sm">
            <h2 className="flex items-center gap-2 mb-4 text-lg font-semibold text-gray-800">
              <Warehouse className="text-blue-600" size={20} />
              Transfer Details
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  Transfer ID
                </label>
                <input
                  type="text"
                  name="stockId"
                  value={transferData.stockId}
                  readOnly
                  className="w-full p-3 bg-gray-100 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  Transfer Date
                </label>
                <div className="relative">
                  <Calendar className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
                  <input
                    type="date"
                    name="transferDate"
                    value={transferData.transferDate}
                    onChange={handleChange}
                    className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  From Warehouse *
                </label>
                <select
                  name="fromWarehouse"
                  value={transferData.fromWarehouse}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Select Warehouse</option>
                  {warehouses.map((wh) => (
                    <option key={wh._id} value={wh._id}>
                      {getWarehouseName(wh._id)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  To Warehouse *
                </label>
                <select
                  name="toWarehouse"
                  value={transferData.toWarehouse}
                  onChange={handleChange}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Select Warehouse</option>
                  {warehouses
                    .filter((wh) => wh._id !== transferData.fromWarehouse)
                    .map((wh) => (
                      <option key={wh._id} value={wh._id}>
                        {getWarehouseName(wh._id)}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {/* Item Selection */}
            {transferData.fromWarehouse && (
              <div className="mt-6">
                <h3 className="flex items-center gap-2 mb-4 text-lg font-semibold text-gray-800">
                  <Package className="text-blue-600" size={20} />
                  Select Products
                </h3>
                <div className="mb-4">
                  <div className="relative">
                    <Search className="absolute w-5 h-5 text-gray-400 transform -translate-y-1/2 left-3 top-1/2" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      placeholder="Search products by name, SKU, or HSN... (Ctrl+F)"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full p-3 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Available Items Table */}
                <div className="overflow-x-auto border border-gray-200 rounded-lg">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                          Product
                        </th>
                        <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                          SKU
                        </th>
                        <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                          HSN
                        </th>
                        <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                          Base Price
                        </th>
                        <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                          Available Stock
                        </th>
                        <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {paginatedItems.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="px-6 py-4 text-center text-gray-500">
                            No products found
                          </td>
                        </tr>
                      ) : (
                        paginatedItems.map((item) => (
                          <tr key={item.productId} className="hover:bg-gray-50">
                            <td className="px-6 py-4 text-sm text-gray-900 whitespace-nowrap">
                              {item.itemName}
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                              {item.productCode}
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                              {item.hsnCode}
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                              ₹{item.basePrice?.toLocaleString() || 0}
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                              {item.netStock}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <button
                                onClick={() => addItemToTransfer(item)}
                                disabled={selectedItems.some((i) => i.productId === item.productId)}
                                className={`px-3 py-1 text-sm text-white rounded-lg ${
                                  selectedItems.some((i) => i.productId === item.productId)
                                    ? "bg-gray-400 cursor-not-allowed"
                                    : "bg-blue-600 hover:bg-blue-700"
                                }`}
                              >
                                Add
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex justify-between mt-4">
                    <button
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <span className="text-sm text-gray-600">
                      Page {currentPage} of {totalPages}
                    </span>
                    <button
                      onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Selected Items */}
            {selectedItems.length > 0 && (
              <div className="mt-6">
                <h3 className="flex items-center gap-2 mb-4 text-lg font-semibold text-gray-800">
                  <Package className="text-blue-600" size={20} />
                  Selected Products
                </h3>
                <div className="border border-gray-200 rounded-lg">
                  {selectedItems.map((item) => (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between p-3 border-b border-gray-200 last:border-b-0"
                    >
                      <div className="flex items-center">
                        <div className="flex items-center justify-center w-8 h-8 mr-3 bg-blue-100 rounded-md">
                          <Package className="text-blue-600" size={14} />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{item.itemName}</div>
                          <div className="text-sm text-gray-500">
                            SKU: {item.productCode} | HSN: {item.hsnCode} | Base Price: ₹{item.basePrice?.toLocaleString() || 0} | Stock: {item.netStock}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center border border-gray-300 rounded-md">
                          <button
                            type="button"
                            onClick={() => decrementQuantity(item.productId)}
                            className="p-1 bg-gray-100 hover:bg-gray-200 rounded-l-md"
                          >
                            <Minus size={14} />
                          </button>
                          <input
                            type="number"
                            min="1"
                            max={item.netStock}
                            value={quantityMap[item.productId] || 0}
                            onChange={(e) => updateQuantity(item.productId, e.target.value)}
                            className="w-16 p-1 text-center border-t border-b border-gray-300"
                          />
                          <button
                            type="button"
                            onClick={() => incrementQuantity(item.productId)}
                            className="p-1 bg-gray-100 hover:bg-gray-200 rounded-r-md"
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.productId)}
                          className="p-2 text-red-500 transition-colors rounded-lg bg-red-50 hover:bg-red-100"
                          title="Remove product"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Notes */}
        {selectedItems.length > 0 && (
          <div className="p-6 bg-white rounded-lg shadow-sm">
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Transfer Notes (Optional)
            </label>
            <textarea
              name="notes"
              value={transferData.notes}
              onChange={handleChange}
              rows={3}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Any special instructions or notes about this transfer..."
            />
          </div>
        )}

        {/* Submit Button */}
        {selectedItems.length > 0 && (
          <div className="p-6 bg-white rounded-lg shadow-sm">
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  selectedItems.length === 0 ||
                  !transferData.fromWarehouse ||
                  !transferData.toWarehouse ||
                  !transferData.stockId
                }
                className="flex items-center px-8 py-3 text-white transition-all rounded-lg shadow-md bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <svg className="w-5 h-5 mr-3 -ml-1 text-white animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing Transfer...
                  </>
                ) : (
                  <>
                    <ArrowRight className="mr-2" size={18} />
                    {editingTransfer ? "Update Transfer" : "Create Transfer"}
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Transfers History Table */}
      <div className="p-6 mt-8 bg-white rounded-lg shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-800">
            Transfer History
          </h2>
          <button
            onClick={() => loadTransfers(transferCurrentPage)}
            disabled={transferLoading}
            className="flex items-center px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className={`w-4 h-4 mr-2 ${transferLoading ? 'animate-spin' : ''}`} xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Refresh
          </button>
        </div>
        {transfers.length === 0 ? (
          <div className="py-12 text-center text-gray-500 rounded-lg bg-gray-50">
            <Package className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p className="text-lg font-medium">No transfers created yet</p>
            <p className="text-sm">Create your first transfer above to get started</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto border border-gray-200 rounded-lg">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">TRANSFER ID</th>
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">From Warehouse</th>
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">To Warehouse</th>
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Transfer Date</th>
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Total Items</th>
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {transferLoading ? (
                    <tr>
                      <td colSpan="7" className="px-6 py-8 text-center">
                        <div className="flex items-center justify-center">
                          <svg className="w-6 h-6 mr-3 text-blue-600 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Loading transfers...
                        </div>
                      </td>
                    </tr>
                  ) : (
                    transfers.map((transfer) => (
                  <tr key={transfer.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm font-medium text-blue-600 whitespace-nowrap">{transfer.stockId}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{getWarehouseName(transfer.fromWarehouse)}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{getWarehouseName(transfer.toWarehouse)}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                      {new Date(transfer.transferDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{transfer.totalItems || 0} items</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full 
                        ${transfer.status === "in_transit" ? "bg-yellow-100 text-yellow-800" : 
                          transfer.status === "completed" ? "bg-green-100 text-green-800" : 
                          "bg-blue-100 text-blue-800"}`}
                      >
                        {transfer.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm font-medium whitespace-nowrap">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleViewTransfer(transfer)}
                          className="p-2 text-blue-600 transition-colors rounded-lg hover:text-blue-800 hover:bg-blue-50"
                          title="View Details"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => handleEditTransfer(transfer)}
                          className="p-2 text-indigo-600 transition-colors rounded-lg hover:text-indigo-800 hover:bg-indigo-50"
                          title="Edit Transfer"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteTransfer(transfer.id)}
                          className="p-2 text-red-600 transition-colors rounded-lg hover:text-red-800 hover:bg-red-50"
                          title="Delete Transfer"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            {/* Pagination Controls */}
            {transferTotalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-gray-200">
                <div className="flex items-center text-sm text-gray-700">
                  <span>
                    Showing {((transferCurrentPage - 1) * 10) + 1} to {Math.min(transferCurrentPage * 10, transferTotalRecords)} of {transferTotalRecords} transfers
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => {
                      const newPage = transferCurrentPage - 1;
                      setTransferCurrentPage(newPage);
                      loadTransfers(newPage);
                    }}
                    disabled={transferCurrentPage === 1 || transferLoading}
                    className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  
                  {/* Page Numbers */}
                  <div className="flex space-x-1">
                    {Array.from({ length: Math.min(5, transferTotalPages) }, (_, i) => {
                      let pageNum;
                      if (transferTotalPages <= 5) {
                        pageNum = i + 1;
                      } else if (transferCurrentPage <= 3) {
                        pageNum = i + 1;
                      } else if (transferCurrentPage >= transferTotalPages - 2) {
                        pageNum = transferTotalPages - 4 + i;
                      } else {
                        pageNum = transferCurrentPage - 2 + i;
                      }
                      
                      return (
                        <button
                          key={pageNum}
                          onClick={() => {
                            setTransferCurrentPage(pageNum);
                            loadTransfers(pageNum);
                          }}
                          disabled={transferLoading}
                          className={`px-3 py-2 text-sm font-medium rounded-md ${
                            pageNum === transferCurrentPage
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
                      const newPage = transferCurrentPage + 1;
                      setTransferCurrentPage(newPage);
                      loadTransfers(newPage);
                    }}
                    disabled={transferCurrentPage === transferTotalPages || transferLoading}
                    className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* View Transfer Modal */}
      {viewingTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="w-full max-w-4xl bg-white rounded-lg shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-800">Transfer Details</h2>
                <button
                  onClick={closeViewModal}
                  className="p-1 text-gray-500 rounded-lg hover:bg-gray-100"
                >
                  <X size={24} />
                </button>
              </div>
              
              <div className="grid grid-cols-1 gap-4 mb-6 md:grid-cols-2">
                <div className="p-4 rounded-lg bg-blue-50">
                  <strong className="block text-sm text-blue-800">Stock ID</strong>
                  <span className="font-medium text-blue-900">{viewingTransfer.stockId}</span>
                </div>
                <div className="p-4 rounded-lg bg-yellow-50">
                  <strong className="block text-sm text-yellow-800">Status</strong>
                  <span className={`px-3 py-1 text-xs rounded-full ${
                    viewingTransfer.status === "in_transit" ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"
                  }`}>
                    {viewingTransfer.status.replace("_", " ")}
                  </span>
                </div>
                <div className="p-4 rounded-lg bg-gray-50">
                  <strong className="block text-sm text-gray-700">From Warehouse</strong>
                  <span>{getWarehouseName(viewingTransfer.fromWarehouse)}</span>
                </div>
                <div className="p-4 rounded-lg bg-gray-50">
                  <strong className="block text-sm text-gray-700">To Warehouse</strong>
                  <span>{getWarehouseName(viewingTransfer.toWarehouse)}</span>
                </div>
                <div className="p-4 rounded-lg bg-gray-50">
                  <strong className="block text-sm text-gray-700">Transfer Date</strong>
                  <span>{new Date(viewingTransfer.transferDate).toLocaleDateString()}</span>
                </div>
                <div className="p-4 rounded-lg bg-gray-50">
                  <strong className="block text-sm text-gray-700">Total Items</strong>
                  <span>{viewingTransfer.totalItems || 0} items</span>
                </div>
              </div>
              
              {viewingTransfer.notes && (
                <div className="mb-4">
                  <strong className="block mb-1 text-sm text-gray-700">Notes</strong>
                  <p className="p-3 rounded-lg bg-gray-50">{viewingTransfer.notes}</p>
                </div>
              )}
              
              <div>
                <strong className="block mb-2 text-sm text-gray-700">Products</strong>
                <div className="border border-gray-200 divide-y divide-gray-200 rounded-lg">
                  {viewingTransfer.items.map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-3">
                      <div className="flex items-center">
                        <div className="flex items-center justify-center w-8 h-8 mr-3 bg-blue-100 rounded-md">
                          <Package className="text-blue-600" size={14} />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{item.productId?.itemName || 'Unknown Product'}</div>
                          <div className="text-sm text-gray-500">
                            SKU: {item.productId?.productCode || 'N/A'} | HSN: {item.productId?.HSNCode || 'N/A'} | Base Price: ₹{getBasePrice(item.productId).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm text-gray-700">Qty: {item.quantity}</div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="flex justify-end mt-6">
                <button
                  onClick={closeViewModal}
                  className="px-4 py-2 text-gray-700 transition-colors bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StockTransfer;
