import React, { useState, useEffect } from "react";
import {
  AlertTriangle,
  Calendar,
  Package,
  Search,
  Trash2,
  CheckCircle,
  XCircle,
  Info,
} from "lucide-react";
import { matchesProductSearch } from "../../utils/productSearch.js";
import apiService from "../../services/api.js";

const DamagedExpiredGoods = () => {
  const [activeTab, setActiveTab] = useState("quarantine"); // 'quarantine' | 'manual'
  const [damagedReturns, setDamagedReturns] = useState([]);
  const [quarantineLoading, setQuarantineLoading] = useState(false);
  const [quarantineStatus, setQuarantineStatus] = useState("all");
  const [quarantineSearch, setQuarantineSearch] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  // State for form data
  const [formData, setFormData] = useState({
    entryType: "damaged", // 'damaged' or 'expired'
    productId: "",
    quantity: "",
    location: "",
    reason: "",
    dateIdentified: new Date().toISOString().split("T")[0],
    actionTaken: "quarantine", // 'quarantine', 'dispose', 'return'
    notes: "",
  });

  // State for inventory items
  const [inventoryItems, setInventoryItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [submissionStatus, setSubmissionStatus] = useState(null);

  const fetchDamagedReturns = async (statusFilter = quarantineStatus, search = quarantineSearch) => {
    setQuarantineLoading(true);
    try {
      const res = await apiService.getDamagedReturns({
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      });
      if (res?.success) {
        setDamagedReturns(res.damagedReturns || []);
      }
    } catch (e) {
      console.error("Failed to fetch damaged returns:", e);
    } finally {
      setQuarantineLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "quarantine") {
      fetchDamagedReturns(quarantineStatus, quarantineSearch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, quarantineStatus]);

  const handleResolveDamaged = async (id, nextStatus) => {
    let supplierClaimRef = "";
    if (nextStatus === "Claimed from Supplier") {
      const entered = window.prompt("Enter Supplier Claim / Debit Note Ref (optional):", "");
      if (entered === null) return;
      supplierClaimRef = entered;
    }
    setUpdatingId(id);
    try {
      const res = await apiService.updateDamagedReturnStatus(id, {
        status: nextStatus,
        supplierClaimRef,
      });
      if (res?.success) {
        setDamagedReturns((prev) =>
          prev.map((row) => (row._id === id ? { ...row, ...res.damagedReturn } : row))
        );
      }
    } catch (e) {
      alert(e?.message || "Failed to update damaged return status");
    } finally {
      setUpdatingId(null);
    }
  };

  // Mock data fetch - replace with actual API call
  useEffect(() => {
    const fetchInventory = async () => {
      setLoading(true);
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 800));

      // Mock data
      const mockData = [
        {
          id: "ITEM001",
          name: "Premium Widget X200",
          sku: "PW-X200-BL",
          category: "Widgets",
          currentStock: 150,
          locations: [
            { warehouse: "WH001", zone: "A1", quantity: 80 },
            { warehouse: "WH001", zone: "B2", quantity: 70 },
          ],
          expiryDate: "2023-12-31",
        },
        {
          id: "ITEM002",
          name: "Industrial Gizmo Pro",
          sku: "IG-PRO-45",
          category: "Gizmos",
          currentStock: 75,
          locations: [{ warehouse: "WH002", zone: "C3", quantity: 75 }],
          expiryDate: "2024-06-30",
        },
        {
          id: "ITEM003",
          name: "Deluxe Component Kit",
          sku: "DC-KIT-88",
          category: "Components",
          currentStock: 42,
          locations: [{ warehouse: "WH003", zone: "D4", quantity: 42 }],
          expiryDate: "2023-09-15",
        },
        {
          id: "ITEM004",
          name: "Basic Connector Pack",
          sku: "BC-PACK-10",
          category: "Parts",
          currentStock: 210,
          locations: [
            { warehouse: "WH001", zone: "E5", quantity: 100 },
            { warehouse: "WH003", zone: "F6", quantity: 110 },
          ],
          expiryDate: "2025-01-01",
        },
      ];

      setInventoryItems(mockData);
      setLoading(false);
    };

    fetchInventory();
  }, []);

  // Filter inventory items based on search
  const filteredItems = inventoryItems.filter((item) =>
    matchesProductSearch(item, searchTerm)
  );

  // Handle form changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle product selection
  const handleProductSelect = (product) => {
    setFormData((prev) => ({
      ...prev,
      productId: product.id,
      location:
        product.locations.length > 0
          ? `${product.locations[0].warehouse}-${product.locations[0].zone}`
          : "",
    }));
  };

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmissionStatus("processing");

    // Simulate API call
    setTimeout(() => {
      console.log("Form submitted:", formData);
      setSubmissionStatus("success");

      // Reset form after successful submission
      setTimeout(() => {
        setFormData({
          entryType: "damaged",
          productId: "",
          quantity: "",
          location: "",
          reason: "",
          dateIdentified: new Date().toISOString().split("T")[0],
          actionTaken: "quarantine",
          notes: "",
        });
        setSubmissionStatus(null);
      }, 3000);
    }, 1500);
  };

  // Get selected product details
  const selectedProduct = inventoryItems.find(
    (item) => item.id === formData.productId
  );

  return (
    <div className="max-w-6xl mx-auto p-6 bg-gray-50 rounded-lg">
      <div className="flex items-center mb-6">
        <AlertTriangle className="text-yellow-600 mr-3" size={24} />
        <h1 className="text-2xl font-bold text-gray-800">
          Damaged/Expired Goods Entry
        </h1>
      </div>

      {/* Tab Switcher */}
      <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("quarantine")}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
            activeTab === "quarantine"
              ? "bg-orange-600 text-white shadow-sm"
              : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          Dealer Damaged Returns (Quarantine)
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("manual")}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
            activeTab === "manual"
              ? "bg-orange-600 text-white shadow-sm"
              : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"
          }`}
        >
          Manual Entry
        </button>
      </div>

      {activeTab === "quarantine" ? (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-800">Dealer Damaged Returns</h2>
              <p className="text-xs text-gray-500">
                Damaged items returned via Credit Notes are held here instead of sellable stock.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Search CN, dealer, product..."
                  value={quarantineSearch}
                  onChange={(e) => setQuarantineSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") fetchDamagedReturns(quarantineStatus, quarantineSearch);
                  }}
                  className="pl-9 pr-3 py-1.5 text-sm border border-gray-300 rounded-lg"
                />
              </div>
              <select
                value={quarantineStatus}
                onChange={(e) => setQuarantineStatus(e.target.value)}
                className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="Pending Action">Pending Action</option>
                <option value="Claimed from Supplier">Claimed from Supplier</option>
                <option value="Scrapped">Scrapped</option>
              </select>
              <button
                type="button"
                onClick={() => fetchDamagedReturns(quarantineStatus, quarantineSearch)}
                className="px-3 py-1.5 text-sm font-medium bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700"
              >
                Refresh
              </button>
            </div>
          </div>

          {quarantineLoading ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600"></div>
            </div>
          ) : damagedReturns.length === 0 ? (
            <div className="text-center py-12 text-sm text-gray-500">
              No dealer damaged returns found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm border rounded-lg overflow-hidden">
                <thead className="bg-gray-50 text-xs uppercase text-gray-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Credit Note</th>
                    <th className="px-3 py-2 text-left">Dealer</th>
                    <th className="px-3 py-2 text-left">Product</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Value (₹)</th>
                    <th className="px-3 py-2 text-left">Status</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {damagedReturns.map((row) => (
                    <tr key={row._id} className="hover:bg-gray-50">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-gray-900">{row.creditNoteNumber}</div>
                        <div className="text-xs text-gray-500">
                          {row.returnDate ? new Date(row.returnDate).toLocaleDateString("en-IN") : "-"}
                          {row.returnMode === "manual" ? " • Manual" : row.originalInvoiceNumber ? ` • ${row.originalInvoiceNumber}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="text-gray-900">{row.dealerName}</div>
                        <div className="text-xs text-gray-500">{row.dealerCode}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-gray-900">{row.productName}</div>
                        <div className="text-xs text-gray-500">{row.productCode}</div>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{row.quantity}</td>
                      <td className="px-3 py-2 text-right">₹{Number(row.totalValue || 0).toLocaleString("en-IN")}</td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex px-2 py-0.5 text-xs font-semibold rounded-full ${
                            row.status === "Claimed from Supplier"
                              ? "bg-blue-100 text-blue-800"
                              : row.status === "Scrapped"
                              ? "bg-gray-200 text-gray-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {row.status}
                        </span>
                        {row.supplierClaimRef ? (
                          <div className="text-[11px] text-gray-500 mt-0.5">Ref: {row.supplierClaimRef}</div>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-right space-x-2">
                        {row.status === "Pending Action" ? (
                          <>
                            <button
                              type="button"
                              disabled={updatingId === row._id}
                              onClick={() => handleResolveDamaged(row._id, "Claimed from Supplier")}
                              className="px-2.5 py-1 text-xs font-medium bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                            >
                              Supplier Claim
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === row._id}
                              onClick={() => handleResolveDamaged(row._id, "Scrapped")}
                              className="px-2.5 py-1 text-xs font-medium bg-gray-600 text-white rounded hover:bg-gray-700 disabled:opacity-50"
                            >
                              Scrap
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingId === row._id}
                            onClick={() => handleResolveDamaged(row._id, "Pending Action")}
                            className="px-2 py-1 text-xs text-gray-500 hover:text-gray-800 underline"
                          >
                            Reopen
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
      ) : (
        <>
      {/* Submission Status */}
      {submissionStatus === "processing" && (
        <div className="mb-6 p-4 bg-[#EF7F1B]/10 text-blue-800 rounded-lg flex items-center">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-800 mr-3"></div>
          Processing your entry...
        </div>
      )}

      {submissionStatus === "success" && (
        <div className="mb-6 p-4 bg-green-100 text-green-800 rounded-lg flex items-center">
          <CheckCircle className="mr-3" size={20} />
          Entry successfully recorded! Adjustment has been applied to inventory.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Product Selection Panel */}
        <div className="lg:col-span-1 bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
            <Package className="mr-2" size={18} />
            Select Product
          </h2>

          <div className="mb-4 relative">
            <Search
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
              size={18}
            />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {loading ? (
            <div className="flex justify-center items-center h-40">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleProductSelect(item)}
                  className={`p-3 border rounded-md cursor-pointer transition-colors ${
                    formData.productId === item.id
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  <div className="font-medium">{item.name}</div>
                  <div className="text-sm text-gray-500">SKU: {item.sku}</div>
                  <div className="text-sm text-gray-500 mt-1">
                    Stock: {item.currentStock} • Expires: {item.expiryDate}
                  </div>
                  <div className="text-xs text-gray-400 mt-1">
                    Locations:{" "}
                    {item.locations
                      .map((loc) => `${loc.warehouse}-${loc.zone}`)
                      .join(", ")}
                  </div>
                </div>
              ))}
              {filteredItems.length === 0 && (
                <div className="text-center text-gray-500 py-6">
                  No products found matching your search
                </div>
              )}
            </div>
          )}
        </div>

        {/* Entry Form */}
        <div className="lg:col-span-2 bg-white p-6 rounded-lg shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
            {formData.entryType === "damaged" ? (
              <AlertTriangle className="mr-2 text-yellow-600" size={18} />
            ) : (
              <Calendar className="mr-2 text-red-600" size={18} />
            )}
            {formData.entryType === "damaged"
              ? "Damaged Goods"
              : "Expired Goods"}{" "}
            Entry
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Entry Type Toggle */}
            <div className="flex items-center space-x-4 mb-4">
              <label className="inline-flex items-center">
                <input
                  type="radio"
                  name="entryType"
                  value="damaged"
                  checked={formData.entryType === "damaged"}
                  onChange={handleChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-gray-700">Damaged Goods</span>
              </label>
              <label className="inline-flex items-center">
                <input
                  type="radio"
                  name="entryType"
                  value="expired"
                  checked={formData.entryType === "expired"}
                  onChange={handleChange}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-gray-700">Expired Goods</span>
              </label>
            </div>

            {/* Selected Product Info */}
            {selectedProduct && (
              <div className="p-3 bg-gray-50 rounded-md border border-gray-200 mb-4">
                <div className="font-medium">{selectedProduct.name}</div>
                <div className="text-sm text-gray-500">
                  SKU: {selectedProduct.sku}
                </div>
                <div className="text-sm text-gray-500 mt-1">
                  Current Stock: {selectedProduct.currentStock}
                  {formData.entryType === "expired" && (
                    <span> • Expiry Date: {selectedProduct.expiryDate}</span>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Quantity */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Quantity <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  min="1"
                  max={selectedProduct?.currentStock || ""}
                  required
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Enter quantity"
                />
              </div>

              {/* Location */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location <span className="text-red-500">*</span>
                </label>
                <select
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  required
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select location</option>
                  {selectedProduct?.locations.map((loc, index) => (
                    <option key={index} value={`${loc.warehouse}-${loc.zone}`}>
                      {loc.warehouse}-{loc.zone} ({loc.quantity} available)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date Identified */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date Identified <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Calendar
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                  size={18}
                />
                <input
                  type="date"
                  name="dateIdentified"
                  value={formData.dateIdentified}
                  onChange={handleChange}
                  required
                  className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {formData.entryType === "damaged"
                  ? "Damage Reason"
                  : "Expiration Details"}{" "}
                <span className="text-red-500">*</span>
              </label>
              <select
                name="reason"
                value={formData.reason}
                onChange={handleChange}
                required
                className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">
                  Select{" "}
                  {formData.entryType === "damaged" ? "reason" : "details"}
                </option>
                {formData.entryType === "damaged" ? (
                  <>
                    <option value="transport">Transport Damage</option>
                    <option value="handling">Handling Damage</option>
                    <option value="storage">Storage Damage</option>
                    <option value="quality">Quality Issue</option>
                    <option value="other">Other</option>
                  </>
                ) : (
                  <>
                    <option value="expired">Past Expiry Date</option>
                    <option value="near_expiry">Near Expiry (90%)</option>
                    <option value="recall">Product Recall</option>
                    <option value="other">Other</option>
                  </>
                )}
              </select>
            </div>

            {/* Action Taken */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Action Taken <span className="text-red-500">*</span>
              </label>
              <select
                name="actionTaken"
                value={formData.actionTaken}
                onChange={handleChange}
                required
                className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="quarantine">Quarantine</option>
                <option value="dispose">Dispose</option>
                <option value="return">Return to Supplier</option>
                <option value="salvage">Salvage/Repurpose</option>
              </select>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Additional Notes
              </label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows={3}
                className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                placeholder="Enter any additional details..."
              />
            </div>

            {/* Warning for expired goods */}
            {formData.entryType === "expired" && selectedProduct && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 flex items-start">
                <Info className="mr-2 mt-0.5 flex-shrink-0" size={18} />
                <div>
                  <strong>Warning:</strong> This product expires on{" "}
                  {selectedProduct.expiryDate}. Any remaining stock after this
                  date must be removed from saleable inventory.
                </div>
              </div>
            )}

            {/* Submit Button */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={
                  !formData.productId || submissionStatus === "processing"
                }
                className={`px-6 py-3 rounded-md font-medium ${
                  formData.entryType === "damaged"
                    ? "bg-yellow-600 hover:bg-yellow-700 text-white"
                    : "bg-red-600 hover:bg-red-700 text-white"
                } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {submissionStatus === "processing" ? (
                  <span className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Processing...
                  </span>
                ) : (
                  `Record ${
                    formData.entryType === "damaged" ? "Damaged" : "Expired"
                  } Goods`
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
        </>
      )}
    </div>
  );
};

export default DamagedExpiredGoods;
