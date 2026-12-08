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

const DamagedExpiredGoods = () => {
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
    </div>
  );
};

export default DamagedExpiredGoods;
