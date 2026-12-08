import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Trash2,
  ShoppingCart,
  TrendingUp,
  Award,
  Zap,
  Star,
  Loader,
  RefreshCw,
  Calendar,
  Percent,
  Package,
  Gift,
  DollarSign,
  Target,
  Settings,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  Edit,
  Save,
  Building2,
  CheckCircle2,
  Clock,
  IndianRupee
} from "lucide-react";
import apiService from "../services/api";
import PointsSchemeForm from "./PointsSchemeForm";
import { rewardSummary } from "./pointsSlabHelpers";

// Edit Scheme Form Component
const EditSchemeForm = ({
  scheme,
  onUpdate,
  onCancel,
  loading,
  categories,
  subcategories,
  brands,
  activeTab,
}) => {
  const [formData, setFormData] = useState({
    type: scheme.type || "purchase",
    brand: scheme.brand?._id || scheme.brand || "",
    category: scheme.category?._id || scheme.category || "",
    subcategory: scheme.subcategory?._id || scheme.subcategory || "",
    calculationType: scheme.calculationType || "amount",
    inputValue: scheme.inputValue || 0,
    benefitType: scheme.benefitType || "points",
    points: scheme.points || 0,
    extraQuantity: scheme.extraQuantity || 0,
    discountPercentage: scheme.discountPercentage || 0,
    cashbackAmount: scheme.cashbackAmount || 0,
    validFrom: scheme.validFrom
      ? new Date(scheme.validFrom).toISOString().split("T")[0]
      : new Date().toISOString().split("T")[0],
    validTo: scheme.validTo
      ? new Date(scheme.validTo).toISOString().split("T")[0]
      : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
    autoApplyGRN: scheme.autoApplyGRN || false,
    autoApplySupplierInvoice: scheme.autoApplySupplierInvoice || false,
    description: scheme.description || "",
  });

  const [errors, setErrors] = useState({});

  const validateForm = () => {
    const newErrors = {};

    if (!formData.category) newErrors.category = "Category is required";
    if (!formData.subcategory)
      newErrors.subcategory = "Subcategory is required";
    if (!formData.brand) newErrors.brand = "Brand is required";
    if (!formData.inputValue || formData.inputValue <= 0)
      newErrors.inputValue = "Valid threshold value is required";

    // Validate benefit value based on benefit type
    if (
      formData.benefitType === "points" &&
      (!formData.points || formData.points <= 0)
    ) {
      newErrors.benefitValue = "Valid points value is required";
    } else if (
      formData.benefitType === "extraQuantity" &&
      (!formData.extraQuantity || formData.extraQuantity <= 0)
    ) {
      newErrors.benefitValue = "Valid extra quantity value is required";
    } else if (
      formData.benefitType === "discount" &&
      (!formData.discountPercentage || formData.discountPercentage <= 0)
    ) {
      newErrors.benefitValue = "Valid discount percentage is required";
    } else if (
      formData.benefitType === "cashback" &&
      (!formData.cashbackAmount || formData.cashbackAmount <= 0)
    ) {
      newErrors.benefitValue = "Valid cashback amount is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      onUpdate(formData);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  // Filter categories based on selected brand (brand-first hierarchy)
  const filteredCategories = categories.filter((cat) => {
    if (!formData.brand) return true;
    const brandId = typeof cat.brand === "object" ? cat.brand._id : cat.brand;
    return brandId === formData.brand;
  });

  // Filter subcategories based on selected brand and category (brand-first hierarchy)
  const filteredSubcategories = subcategories.filter((sub) => {
    if (!formData.brand) return false; // No subcategories without brand
    const brandId = typeof sub.brand === "object" ? sub.brand._id : sub.brand;
    const categoryId =
      typeof sub.category === "object" ? sub.category._id : sub.category;

    if (formData.category) {
      return brandId === formData.brand && categoryId === formData.category;
    }
    return brandId === formData.brand;
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Brand Selection - First in brand-first hierarchy */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Select Brand *
          </label>
          <select
            value={formData.brand}
            onChange={(e) => {
              handleInputChange("brand", e.target.value);
              handleInputChange("category", "");
              handleInputChange("subcategory", "");
            }}
            className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm hover:border-gray-300 transition-colors ${
              errors.brand ? "border-red-300" : "border-gray-200"
            }`}
          >
            <option value="">Choose Brand</option>
            {brands.map((brand) => (
              <option key={brand._id} value={brand._id}>
                {brand.name}
              </option>
            ))}
          </select>
          {errors.brand && (
            <p className="text-red-500 text-sm mt-1">{errors.brand}</p>
          )}
        </div>

        {/* Category Selection */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Select Category *
          </label>
          <select
            value={formData.category}
            onChange={(e) => {
              handleInputChange("category", e.target.value);
              handleInputChange("subcategory", "");
            }}
            className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm hover:border-gray-300 transition-colors ${
              errors.category ? "border-red-300" : "border-gray-200"
            }`}
            disabled={!formData.brand}
          >
            <option value="">Choose Category</option>
            {filteredCategories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>
          {errors.category && (
            <p className="text-red-500 text-sm mt-1">{errors.category}</p>
          )}
        </div>

        {/* Subcategory Selection */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Select Subcategory *
          </label>
          <select
            value={formData.subcategory}
            onChange={(e) => handleInputChange("subcategory", e.target.value)}
            className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm hover:border-gray-300 transition-colors ${
              errors.subcategory ? "border-red-300" : "border-gray-200"
            }`}
            disabled={!formData.brand}
          >
            <option value="">Choose Subcategory</option>
            {filteredSubcategories.map((subcategory) => (
              <option key={subcategory._id} value={subcategory._id}>
                {subcategory.name}
              </option>
            ))}
          </select>
          {errors.subcategory && (
            <p className="text-red-500 text-sm mt-1">{errors.subcategory}</p>
          )}
        </div>

        {/* Calculation Type */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Calculation Type *
          </label>
          <div className="flex space-x-6">
            <label className="flex items-center cursor-pointer group">
              <input
                type="radio"
                value="amount"
                checked={formData.calculationType === "amount"}
                onChange={(e) =>
                  handleInputChange("calculationType", e.target.value)
                }
                className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
              />
              <span className="ml-3 text-gray-700 group-hover:text-blue-600 font-medium">
                Amount Based
              </span>
            </label>
            <label className="flex items-center cursor-pointer group">
              <input
                type="radio"
                value="units"
                checked={formData.calculationType === "units"}
                onChange={(e) =>
                  handleInputChange("calculationType", e.target.value)
                }
                className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
              />
              <span className="ml-3 text-gray-700 group-hover:text-blue-600 font-medium">
                Units Based
              </span>
            </label>
          </div>
        </div>

        {/* Benefit Type Selection */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Benefit Type *
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="flex items-center cursor-pointer group p-3 border-2 border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-colors">
              <input
                type="radio"
                value="points"
                checked={formData.benefitType === "points"}
                onChange={(e) =>
                  handleInputChange("benefitType", e.target.value)
                }
                className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
              />
              <div className="ml-3">
                <span className="text-gray-700 group-hover:text-blue-600 font-medium">
                  Points
                </span>
                <p className="text-xs text-gray-500">Earn loyalty points</p>
              </div>
            </label>
            <label className="flex items-center cursor-pointer group p-3 border-2 border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-colors">
              <input
                type="radio"
                value="extraQuantity"
                checked={formData.benefitType === "extraQuantity"}
                onChange={(e) =>
                  handleInputChange("benefitType", e.target.value)
                }
                className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
              />
              <div className="ml-3">
                <span className="text-gray-700 group-hover:text-blue-600 font-medium">
                  Extra Quantity
                </span>
                <p className="text-xs text-gray-500">Get extra units</p>
              </div>
            </label>
            <label className="flex items-center cursor-pointer group p-3 border-2 border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-colors">
              <input
                type="radio"
                value="discount"
                checked={formData.benefitType === "discount"}
                onChange={(e) =>
                  handleInputChange("benefitType", e.target.value)
                }
                className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
              />
              <div className="ml-3">
                <span className="text-gray-700 group-hover:text-blue-600 font-medium">
                  Discount
                </span>
                <p className="text-xs text-gray-500">Get percentage discount</p>
              </div>
            </label>
            <label className="flex items-center cursor-pointer group p-3 border-2 border-gray-200 rounded-xl hover:border-blue-300 hover:bg-blue-50 transition-colors">
              <input
                type="radio"
                value="cashback"
                checked={formData.benefitType === "cashback"}
                onChange={(e) =>
                  handleInputChange("benefitType", e.target.value)
                }
                className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
              />
              <div className="ml-3">
                <span className="text-gray-700 group-hover:text-blue-600 font-medium">
                  Cashback
                </span>
                <p className="text-xs text-gray-500">Get cash back</p>
              </div>
            </label>
          </div>
        </div>

        {/* Threshold Value */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            {formData.calculationType === "amount"
              ? "Threshold Value (₹)"
              : "Threshold Quantity"}{" "}
            *
          </label>
          <div className="relative">
            {formData.calculationType === "amount" && (
              <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 font-medium">
                ₹
              </span>
            )}
            <input
              type="number"
              value={formData.inputValue}
              onChange={(e) =>
                handleInputChange("inputValue", parseFloat(e.target.value) || 0)
              }
              className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm hover:border-gray-300 transition-colors ${
                formData.calculationType === "amount" ? "pl-8" : ""
              } ${errors.inputValue ? "border-red-300" : "border-gray-200"}`}
              min="0"
              step={formData.calculationType === "amount" ? "0.01" : "1"}
            />
          </div>
          {errors.inputValue && (
            <p className="text-red-500 text-sm mt-1">{errors.inputValue}</p>
          )}
        </div>

        {/* Benefit Value */}
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            {formData.benefitType === "points" && "Points to Award"}
            {formData.benefitType === "extraQuantity" &&
              "Extra Quantity to Receive"}
            {formData.benefitType === "discount" && "Discount Percentage"}
            {formData.benefitType === "cashback" && "Cashback Amount"} *
          </label>
          <div className="relative">
            {(formData.benefitType === "discount" ||
              formData.benefitType === "cashback") && (
              <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500 font-medium">
                {formData.benefitType === "discount" ? "%" : "₹"}
              </span>
            )}
            <input
              type="number"
              value={
                formData.benefitType === "points"
                  ? formData.points
                  : formData.benefitType === "extraQuantity"
                  ? formData.extraQuantity
                  : formData.benefitType === "discount"
                  ? formData.discountPercentage
                  : formData.cashbackAmount
              }
              onChange={(e) => {
                const value = parseFloat(e.target.value) || 0;
                if (formData.benefitType === "points") {
                  handleInputChange("points", value);
                } else if (formData.benefitType === "extraQuantity") {
                  handleInputChange("extraQuantity", value);
                } else if (formData.benefitType === "discount") {
                  handleInputChange("discountPercentage", value);
                } else if (formData.benefitType === "cashback") {
                  handleInputChange("cashbackAmount", value);
                }
              }}
              className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm hover:border-gray-300 transition-colors ${
                formData.benefitType === "discount" ||
                formData.benefitType === "cashback"
                  ? "pl-8"
                  : ""
              } ${errors.benefitValue ? "border-red-300" : "border-gray-200"}`}
              min="0"
              step={
                formData.benefitType === "discount"
                  ? "0.01"
                  : formData.benefitType === "cashback"
                  ? "0.01"
                  : "1"
              }
            />
          </div>
          {errors.benefitValue && (
            <p className="text-red-500 text-sm mt-1">{errors.benefitValue}</p>
          )}
        </div>
      </div>

      {/* Validity Period */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Valid From *
          </label>
          <input
            type="date"
            value={formData.validFrom}
            onChange={(e) => handleInputChange("validFrom", e.target.value)}
            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm hover:border-gray-300 transition-colors"
            min={new Date().toISOString().split("T")[0]}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-3">
            Valid To *
          </label>
          <input
            type="date"
            value={formData.validTo}
            onChange={(e) => handleInputChange("validTo", e.target.value)}
            className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm hover:border-gray-300 transition-colors"
            min={formData.validFrom || new Date().toISOString().split("T")[0]}
          />
        </div>
      </div>

      {/* Auto-Apply Options */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-3">
          Auto-Apply On
        </label>
        <div className="space-y-3">
          <label className="flex items-center cursor-pointer group">
            <input
              type="checkbox"
              checked={formData.autoApplyGRN}
              onChange={(e) =>
                handleInputChange("autoApplyGRN", e.target.checked)
              }
              className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
            />
            <span className="ml-3 text-gray-700 group-hover:text-blue-600 font-medium">
              GRN (Goods Receipt Note)
            </span>
          </label>
          <label className="flex items-center cursor-pointer group">
            <input
              type="checkbox"
              checked={formData.autoApplySupplierInvoice}
              onChange={(e) =>
                handleInputChange("autoApplySupplierInvoice", e.target.checked)
              }
              className="w-4 h-4 text-blue-600 border-2 border-gray-300 focus:ring-blue-500 focus:ring-2"
            />
            <span className="ml-3 text-gray-700 group-hover:text-blue-600 font-medium">
              Supplier Invoice
            </span>
          </label>
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-3">
          Description
        </label>
        <textarea
          value={formData.description}
          onChange={(e) => handleInputChange("description", e.target.value)}
          placeholder="Enter scheme description (optional)"
          rows={3}
          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm hover:border-gray-300 transition-colors resize-none"
        />
      </div>

      {/* Action Buttons */}
      <div className="flex gap-4 pt-6 border-t border-gray-200">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-3 rounded-lg font-medium transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {loading ? (
            <>
              <Loader className="w-4 h-4 mr-2 animate-spin" />
              Updating...
            </>
          ) : (
            <>
              <Edit className="w-4 h-4 mr-2" />
              Update Scheme
            </>
          )}
        </button>
      </div>
    </form>
  );
};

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
  setShowDropdown,
}) => {
  const filteredOptions = useMemo(
    () =>
      options.filter((option) =>
        option.name?.toLowerCase().includes(searchValue.toLowerCase())
      ),
    [options, searchValue]
  );

  const handleInputChange = useCallback(
    (e) => {
      onSearchChange(e.target.value);
      setShowDropdown(true);
    },
    [onSearchChange, setShowDropdown]
  );

  const handleFocus = useCallback(() => {
    setShowDropdown(true);
  }, [setShowDropdown]);

  const handleOptionClick = useCallback(
    (option) => {
      onChange(option._id);
      onSearchChange(option.name);
      setShowDropdown(false);
    },
    [onChange, onSearchChange, setShowDropdown]
  );

  const handleClear = useCallback(() => {
    onChange("");
    onSearchChange("");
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
          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm hover:border-gray-300 transition-colors"
          disabled={disabled}
        />
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <svg
            className="h-4 w-4 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>
      </div>

      {/* Show dropdown when focused or when there are options */}
      {showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option) => (
              <button
                key={option._id}
                type="button"
                onClick={() => handleOptionClick(option)}
                className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-gray-900">
                      {option.name}
                    </div>
                    {option.description && (
                      <div className="text-sm text-gray-500">
                        {option.description}
                      </div>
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
            <div className="px-4 py-3 text-gray-500 text-center">
              No options found
            </div>
          )}
        </div>
      )}

      {/* Show selected value below the input */}
      {value && (
        <div className="mt-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
            {options.find((opt) => opt._id === value)?.name}
            <button
              type="button"
              onClick={handleClear}
              className="ml-2 text-blue-600 hover:text-blue-800"
            >
              <svg
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </span>
        </div>
      )}
    </div>
  );
};

// ProductSearchDropdown — server-side search + infinite scroll
// Searches as user types (debounced 350ms), loads 20 at a time,
// more items loaded when user scrolls to bottom of the dropdown list.
const ProductSearchDropdown = ({ value, onChange, initialName, onSelectName, filterBrand, filterCategory, filterSubcategory }) => {
  const [query, setQuery] = useState(initialName || "");
  const [results, setResults] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = React.useRef(null);
  const pageRef = React.useRef(1);
  const loadingRef = React.useRef(false);
  const queryRef = React.useRef("");
  const hasMoreRef = React.useRef(false);
  // store current filters in refs so scroll handler always reads latest
  const filterBrandRef       = React.useRef(filterBrand       || "");
  const filterCategoryRef    = React.useRef(filterCategory    || "");
  const filterSubcategoryRef = React.useRef(filterSubcategory || "");
  const PAGE_SIZE = 100;

  // When editing: sync query if initialName changes (async fetch resolves)
  React.useEffect(() => {
    if (initialName) setQuery(initialName);
  }, [initialName]);

  const doSearch = React.useCallback(async (q, pg, append = false, fBrand, fCategory, fSubcategory) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      setSearching(true);
      const params = {
        search: q || undefined,
        page: pg,
        limit: PAGE_SIZE,
      };
      if (fBrand)       params.brand       = fBrand;
      if (fCategory)    params.category    = fCategory;
      if (fSubcategory) params.subcategory = fSubcategory;
      const res = await apiService.getProducts(params);
      const items = res?.products || res?.data || [];
      // API returns total count in res.pagination.totalItems
      const total = res?.pagination?.totalItems ?? res?.total ?? res?.totalProducts ?? 9999;
      setResults(prev => append ? [...prev, ...items] : items);
      const moreAvailable = items.length === PAGE_SIZE && (pg * PAGE_SIZE) < total;
      setHasMore(moreAvailable);
      hasMoreRef.current = moreAvailable;
      pageRef.current = pg;
    } catch (e) {
      console.error("Product search error:", e);
    } finally {
      setSearching(false);
      loadingRef.current = false;
    }
  }, []);

  // Re-search when brand/category/subcategory filters change
  React.useEffect(() => {
    filterBrandRef.current       = filterBrand       || "";
    filterCategoryRef.current    = filterCategory    || "";
    filterSubcategoryRef.current = filterSubcategory || "";
    pageRef.current = 1;
    hasMoreRef.current = false;
    setResults([]);
    setHasMore(false);
    doSearch(queryRef.current, 1, false, filterBrand || "", filterCategory || "", filterSubcategory || "");
  }, [filterBrand, filterCategory, filterSubcategory, doSearch]);

  const handleInputChange = (e) => {
    const q = e.target.value;
    setQuery(q);
    queryRef.current = q;
    setOpen(true);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      pageRef.current = 1;
      doSearch(q, 1, false, filterBrandRef.current, filterCategoryRef.current, filterSubcategoryRef.current);
    }, 350);
  };

  const handleFocus = () => {
    setOpen(true);
    if (results.length === 0) {
      pageRef.current = 1;
      doSearch(queryRef.current, 1, false, filterBrandRef.current, filterCategoryRef.current, filterSubcategoryRef.current);
    }
  };

  const handleSelect = (product) => {
    onChange(product._id);
    const name = product.itemName || product.name || "";
    setQuery(name);
    queryRef.current = name;
    if (onSelectName) onSelectName(name);
    setOpen(false);
  };

  const handleClear = () => {
    onChange("");
    setQuery("");
    queryRef.current = "";
    setResults([]);
    setHasMore(false);
    hasMoreRef.current = false;
    pageRef.current = 1;
    if (onSelectName) onSelectName("");
  };

  // Infinite scroll — use refs so handler always sees latest page/query/hasMore
  const handleListScroll = (e) => {
    const el = e.target;
    if (loadingRef.current || !hasMoreRef.current) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) {
      doSearch(queryRef.current, pageRef.current + 1, true, filterBrandRef.current, filterCategoryRef.current, filterSubcategoryRef.current);
    }
  };

  // Close on outside click
  React.useEffect(() => {
    const handler = (e) => {
      if (!e.target.closest(".product-search-dd")) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative product-search-dd">
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={handleFocus}
          placeholder="Type to search products..."
          className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm hover:border-gray-300 transition-colors"
        />
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          {searching
            ? <svg className="w-4 h-4 text-gray-400 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/></svg>
            : <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
          }
        </div>
      </div>

      {open && (
        <div
          onScroll={handleListScroll}
          className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto"
        >
          {results.length === 0 && !searching && (
            <div className="px-4 py-3 text-gray-500 text-center text-sm">
              {query ? "No products found" : "Type to search products"}
            </div>
          )}
          {results.map((p) => (
            <button
              key={p._id}
              type="button"
              onClick={() => handleSelect(p)}
              className="w-full px-4 py-2.5 text-left hover:bg-gray-100 border-b border-gray-100 last:border-b-0 flex items-center justify-between"
            >
              <div>
                <div className="font-medium text-gray-900 text-sm">{p.itemName || p.name}</div>
                {p.productCode && <div className="text-xs text-gray-500">{p.productCode}</div>}
              </div>
            </button>
          ))}
          {hasMore && (
            <div className="px-4 py-2 text-center text-xs text-gray-400">
              {searching ? "Loading more..." : "Scroll for more"}
            </div>
          )}
        </div>
      )}

      {value && (
        <div className="mt-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
            {query}
            <button type="button" onClick={handleClear} className="ml-2 text-blue-600 hover:text-blue-800">
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </span>
        </div>
      )}
    </div>
  );
};

const PurchasingPoints = () => {
  const [activeTab, setActiveTab] = useState("purchase");

  // The Purchase/Sale form state used to live here. It is now owned entirely by
  // <PointsSchemeForm /> (Scope -> Condition -> Slabs -> Reward), so this
  // component only keeps the list, stats, pagination and tab state.

  // Data from API
  const [suppliers, setSuppliers] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);

  // Schemes data from API. Purchase-only: dealer offers live in the separate
  // "Schemes & Rewards" module, so there is no sale-side list here any more.
  const [purchaseSchemes, setPurchaseSchemes] = useState([]);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // View modal states
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedScheme, setSelectedScheme] = useState(null);

  // Edit modal states
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingScheme, setEditingScheme] = useState(null);

  // Loading states
  const [loading, setLoading] = useState({
    suppliers: false,
    dealers: false,
    brands: false,
    categories: false,
    subcategories: false,
    schemes: false,
    adding: false,
  });

  const [stats, setStats] = useState({
    purchase: { totalSchemes: 0, activeSchemes: 0, totalBenefits: 0 },
    sale: { totalSchemes: 0, activeSchemes: 0, totalBenefits: 0 },
    overall: { totalSchemes: 0, activeSchemes: 0, totalBenefits: 0 },
  });

  // ── Turnover Discount state ──────────────────────────────────────────────
  const PERIOD_META = {
    monthly:   { label: "Monthly",   color: "bg-blue-100 text-blue-700 border-blue-200"   },
    quarterly: { label: "Quarterly", color: "bg-purple-100 text-purple-700 border-purple-200" },
    yearly:    { label: "Yearly",    color: "bg-teal-100 text-teal-700 border-teal-200"   },
  };

  const emptyTurnoverForm = () => ({
    supplier: "",
    targetType: "all",
    brand: "",
    category: "",
    subcategory: "",
    product: "",
    validFrom: new Date().toISOString().split("T")[0],
    validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "",
    isActive: true,
    periods: {
      monthly:   { enabled: false, targetAmount: "", discountPercentage: "" },
      quarterly: { enabled: false, targetAmount: "", discountPercentage: "" },
      yearly:    { enabled: false, targetAmount: "", discountPercentage: "" },
      custom:    { enabled: false, targetAmount: "", discountPercentage: "", customStartDate: "", customEndDate: "" },
    },
  });

  const [turnoverItems, setTurnoverItems]           = useState([]);
  const [turnoverLoading, setTurnoverLoading]       = useState(false);
  const [turnoverSupplierFilter, setTurnoverSupplierFilter] = useState("");
  const [showTurnoverModal, setShowTurnoverModal]   = useState(false);
  const [turnoverEditingId, setTurnoverEditingId]   = useState(null);
  const [turnoverForm, setTurnoverForm]             = useState(emptyTurnoverForm());
  const [turnoverSaving, setTurnoverSaving]         = useState(false);
  const [turnoverErrors, setTurnoverErrors]         = useState({});
  const [turnoverViewItem, setTurnoverViewItem]     = useState(null);
  const [turnoverDeleteId, setTurnoverDeleteId]     = useState(null);
  // Searchable dropdown states for turnover modal
  const [tSupplierSearch, setTSupplierSearch]       = useState("");
  const [tBrandSearch, setTBrandSearch]             = useState("");
  const [tCategorySearch, setTCategorySearch]       = useState("");
  const [tSubcategorySearch, setTSubcategorySearch] = useState("");
  const [showTSupplierDD, setShowTSupplierDD]       = useState(false);
  const [showTBrandDD, setShowTBrandDD]             = useState(false);
  const [showTCategoryDD, setShowTCategoryDD]       = useState(false);
  const [showTSubcategoryDD, setShowTSubcategoryDD] = useState(false);
  // turnoverProductName: display name for the selected product (set when editing)
  const [turnoverProductName, setTurnoverProductName] = useState("");
  // product-scope hierarchy filters (brand/category/subcategory to narrow product search)
  const [tProdBrand, setTProdBrand]           = useState("");
  const [tProdCategory, setTProdCategory]     = useState("");
  const [tProdSubcategory, setTProdSubcategory] = useState("");
  const [tProdBrandSearch, setTProdBrandSearch]     = useState("");
  const [tProdCatSearch, setTProdCatSearch]         = useState("");
  const [tProdSubSearch, setTProdSubSearch]         = useState("");
  const [showTProdBrandDD, setShowTProdBrandDD]     = useState(false);
  const [showTProdCatDD, setShowTProdCatDD]         = useState(false);
  const [showTProdSubDD, setShowTProdSubDD]         = useState(false);

  const fetchTurnoverProgress = async () => {
    try {
      setTurnoverLoading(true);
      const res = await apiService.getTurnoverProgress();
      if (res?.success) setTurnoverItems(res.data || []);
    } catch (e) {
      console.error("Turnover progress error:", e);
    } finally {
      setTurnoverLoading(false);
    }
  };

  const openTurnoverCreate = () => {
    setTurnoverForm(emptyTurnoverForm());
    setTurnoverEditingId(null);
    setTurnoverErrors({});
    setTSupplierSearch(""); setTBrandSearch(""); setTCategorySearch(""); setTSubcategorySearch("");
    setTurnoverProductName("");
    setTProdBrand(""); setTProdCategory(""); setTProdSubcategory("");
    setTProdBrandSearch(""); setTProdCatSearch(""); setTProdSubSearch("");
    setShowTurnoverModal(true);
  };

  const openTurnoverEdit = (td) => {
    const periods = {
      monthly:   { enabled: false, targetAmount: "", discountPercentage: "" },
      quarterly: { enabled: false, targetAmount: "", discountPercentage: "" },
      yearly:    { enabled: false, targetAmount: "", discountPercentage: "" },
    };
    (td.periods || []).forEach((p) => {
      if (periods[p.periodType]) {
        periods[p.periodType] = { enabled: true, targetAmount: String(p.targetAmount ?? ""), discountPercentage: String(p.discountPercentage ?? "") };
      }
    });
    setTurnoverForm({
      supplier:    td.supplier?._id || td.supplier || "",
      targetType:  td.targetType || "all",
      brand:       td.brand?._id || td.brand || "",
      category:    td.category?._id || td.category || "",
      subcategory: td.subcategory?._id || td.subcategory || "",
      product:     td.product?._id || td.product || "",
      validFrom:   td.validFrom ? new Date(td.validFrom).toISOString().split("T")[0] : "",
      validTo:     td.validTo   ? new Date(td.validTo).toISOString().split("T")[0]   : "",
      description: td.description || "",
      isActive:    td.isActive !== false,
      periods,
    });
    setTurnoverEditingId(td._id);
    setTurnoverErrors({});
    // Pre-fill search boxes with existing values
    const sup = suppliers.find(s => s._id === (td.supplier?._id || td.supplier));
    const br  = brands.find(b => b._id === (td.brand?._id || td.brand));
    const cat = categories.find(c => c._id === (td.category?._id || td.category));
    const sub = subcategories.find(s => s._id === (td.subcategory?._id || td.subcategory));
    setTSupplierSearch(sup?.supplierName || sup?.name || "");
    setTBrandSearch(br?.name || "");
    setTCategorySearch(cat?.name || "");
    setTSubcategorySearch(sub?.name || "");
    // For product scope: pre-fill name from populated field or fetch by ID
    const productId = td.product?._id || td.product;
    if (productId) {
      const populated = td.product?.itemName;
      if (populated) {
        setTurnoverProductName(populated);
      } else {
        // fetch name async, ProductSearchDropdown will handle it via initialName prop
        apiService.getProduct(productId)
          .then(r => setTurnoverProductName(r?.itemName || r?.data?.itemName || ""))
          .catch(() => setTurnoverProductName(""));
      }
    } else {
      setTurnoverProductName("");
    }
    setShowTurnoverModal(true);
  };

  const setTurnoverField = (field, value) => {
    setTurnoverForm((prev) => ({ ...prev, [field]: value }));
    setTurnoverErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const setTurnoverPeriod = (type, key, value) => {
    setTurnoverForm((prev) => ({
      ...prev,
      periods: { ...prev.periods, [type]: { ...prev.periods[type], [key]: value } },
    }));
  };

  const computeTurnoverTargetName = (f) => {
    if (f.targetType === "all")         return "All Products";
    if (f.targetType === "brand")       return brands.find((b) => b._id === f.brand)?.name || "Brand";
    if (f.targetType === "category")    return categories.find((c) => c._id === f.category)?.name || "Category";
    if (f.targetType === "subcategory") return subcategories.find((s) => s._id === f.subcategory)?.name || "Subcategory";
    if (f.targetType === "product")     return turnoverProductName || "Product";
    return "All Products";
  };

  const validateTurnoverForm = () => {
    const e = {};
    if (turnoverForm.targetType === "brand"       && !turnoverForm.brand)       e.brand       = "Select a brand";
    if (turnoverForm.targetType === "category"    && !turnoverForm.category)    e.category    = "Select a category";
    if (turnoverForm.targetType === "subcategory" && !turnoverForm.subcategory) e.subcategory = "Select a subcategory";
    if (turnoverForm.targetType === "product"     && !turnoverForm.product)     e.product     = "Select a product";
    const enabled = Object.entries(turnoverForm.periods).filter(([, p]) => p.enabled);
    if (enabled.length === 0) e.periods = "Enable at least one period (Monthly / Quarterly / Yearly)";
    for (const [type, p] of enabled) {
      if (!p.targetAmount || Number(p.targetAmount) <= 0)         e[`${type}_amt`]  = "Target amount required";
      if (!p.discountPercentage || Number(p.discountPercentage) <= 0) e[`${type}_disc`] = "Discount % required";
    }
    setTurnoverErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleTurnoverSave = async () => {
    if (!validateTurnoverForm()) return;
    try {
      setTurnoverSaving(true);
      const periods = Object.entries(turnoverForm.periods)
        .filter(([, p]) => p.enabled)
        .map(([periodType, p]) => ({
          periodType,
          targetAmount: Number(p.targetAmount),
          discountPercentage: Number(p.discountPercentage),
          ...(periodType === 'custom' ? { customStartDate: p.customStartDate || null, customEndDate: p.customEndDate || null } : {}),
        }));
      const payload = {
        supplier:    turnoverForm.supplier || null,
        targetType:  turnoverForm.targetType,
        brand:       turnoverForm.targetType === "brand"       ? (turnoverForm.brand       || null) : null,
        category:    turnoverForm.targetType === "category"    ? (turnoverForm.category    || null) : null,
        subcategory: turnoverForm.targetType === "subcategory" ? (turnoverForm.subcategory || null) : null,
        product:     turnoverForm.targetType === "product"     ? (turnoverForm.product     || null) : null,
        targetName:  computeTurnoverTargetName(turnoverForm),
        periods,
        validFrom:   turnoverForm.validFrom,
        validTo:     turnoverForm.validTo,
        description: turnoverForm.description,
        isActive:    turnoverForm.isActive,
      };
      if (turnoverEditingId) {
        await apiService.updateTurnoverDiscount(turnoverEditingId, payload);
      } else {
        await apiService.addTurnoverDiscount(payload);
      }
      setShowTurnoverModal(false);
      await fetchTurnoverProgress();
    } catch (e) {
      console.error("Save turnover error:", e);
      alert(e?.response?.data?.message || e.message || "Failed to save");
    } finally {
      setTurnoverSaving(false);
    }
  };

  const handleTurnoverDelete = async () => {
    if (!turnoverDeleteId) return;
    try {
      await apiService.deleteTurnoverDiscount(turnoverDeleteId);
      setTurnoverDeleteId(null);
      await fetchTurnoverProgress();
    } catch (e) {
      console.error("Delete turnover error:", e);
    }
  };
  // ── End turnover state ───────────────────────────────────────────────────

  // ── Dealer Turnover state ─────────────────────────────────────────────────
  const emptyDealerTurnoverForm = () => ({
    targetType: "all",
    dealer: "", dealerCategory: "", route: "",
    validFrom: new Date().toISOString().split("T")[0],
    validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    description: "", isActive: true,
    periods: {
      monthly:   { enabled: false, targetAmount: "", discountPercentage: "" },
      quarterly: { enabled: false, targetAmount: "", discountPercentage: "" },
      yearly:    { enabled: false, targetAmount: "", discountPercentage: "" },
      custom:    { enabled: false, targetAmount: "", discountPercentage: "", customStartDate: "", customEndDate: "" },
    },
  });

  const [dealerTurnoverItems,   setDealerTurnoverItems]   = useState([]);
  const [dealerTurnoverLoading, setDealerTurnoverLoading] = useState(false);
  const [showDTModal,  setShowDTModal]  = useState(false);
  const [dtEditingId,  setDtEditingId]  = useState(null);
  const [dtForm,       setDtForm]       = useState(emptyDealerTurnoverForm());
  const [dtSaving,     setDtSaving]     = useState(false);
  const [dtErrors,     setDtErrors]     = useState({});
  const [dtViewItem,   setDtViewItem]   = useState(null);
  const [dtDeleteId,   setDtDeleteId]   = useState(null);
  const [dtDealerFilter, setDtDealerFilter] = useState("");
  // Lookup data for dealer turnover
  const [dealerCategoriesList, setDealerCategoriesList] = useState([]);
  const [routesList,            setRoutesList]           = useState([]);
  // Searchable dropdown states for dealer turnover modal
  const [dtDealerSearch,  setDtDealerSearch]  = useState("");
  const [dtCatSearch,     setDtCatSearch]     = useState("");
  const [dtRouteSearch,   setDtRouteSearch]   = useState("");
  const [showDtDealerDD,  setShowDtDealerDD]  = useState(false);
  const [showDtCatDD,     setShowDtCatDD]     = useState(false);
  const [showDtRouteDD,   setShowDtRouteDD]   = useState(false);

  const fetchDealerTurnoverProgress = async () => {
    try {
      setDealerTurnoverLoading(true);
      const res = await apiService.getDealerTurnoverProgress();
      if (res?.success) setDealerTurnoverItems(res.data || []);
    } catch (e) { console.error("Dealer turnover progress error:", e); }
    finally { setDealerTurnoverLoading(false); }
  };

  const setDtField = (k, v) => { setDtForm(p => ({ ...p, [k]: v })); setDtErrors(p => ({ ...p, [k]: "" })); };
  const setDtPeriod = (type, key, value) => setDtForm(p => ({ ...p, periods: { ...p.periods, [type]: { ...p.periods[type], [key]: value } } }));

  const computeDtTargetName = (f) => {
    if (f.targetType === "dealer")         return dealers.find(d => d._id === f.dealer)?.name || "Dealer";
    if (f.targetType === "dealerCategory") return dealerCategoriesList.find(c => c._id === f.dealerCategory)?.name || "Category";
    if (f.targetType === "route")          return routesList.find(r => r._id === f.route)?.name || "Route";
    return "All Dealers";
  };

  const validateDtForm = () => {
    const e = {};
    if (dtForm.targetType === "dealer"         && !dtForm.dealer)         e.dealer         = "Select a dealer";
    if (dtForm.targetType === "dealerCategory" && !dtForm.dealerCategory) e.dealerCategory = "Select a dealer category";
    if (dtForm.targetType === "route"          && !dtForm.route)          e.route          = "Select a route";
    const enabled = Object.entries(dtForm.periods).filter(([, p]) => p.enabled);
    if (enabled.length === 0) e.periods = "Enable at least one period";
    for (const [type, p] of enabled) {
      if (!p.targetAmount    || Number(p.targetAmount)    <= 0) e[`${type}_amt`]  = "Target amount required";
      if (!p.discountPercentage || Number(p.discountPercentage) <= 0) e[`${type}_disc`] = "Discount % required";
    }
    setDtErrors(e);
    return Object.keys(e).length === 0;
  };

  const openDtCreate = () => {
    setDtForm(emptyDealerTurnoverForm());
    setDtEditingId(null); setDtErrors({});
    setDtDealerSearch(""); setDtCatSearch(""); setDtRouteSearch("");
    setShowDTModal(true);
  };

  const openDtEdit = (td) => {
    const periods = {
      monthly:   { enabled: false, targetAmount: "", discountPercentage: "" },
      quarterly: { enabled: false, targetAmount: "", discountPercentage: "" },
      yearly:    { enabled: false, targetAmount: "", discountPercentage: "" },
    };
    (td.periods || []).forEach(p => {
      if (periods[p.periodType]) periods[p.periodType] = { enabled: true, targetAmount: String(p.targetAmount ?? ""), discountPercentage: String(p.discountPercentage ?? "") };
    });
    setDtForm({
      targetType:     td.targetType || "all",
      dealer:         td.dealer?._id         || td.dealer         || "",
      dealerCategory: td.dealerCategory?._id || td.dealerCategory || "",
      route:          td.route?._id          || td.route          || "",
      validFrom: td.validFrom ? new Date(td.validFrom).toISOString().split("T")[0] : "",
      validTo:   td.validTo   ? new Date(td.validTo).toISOString().split("T")[0]   : "",
      description: td.description || "", isActive: td.isActive !== false, periods,
    });
    setDtEditingId(td._id); setDtErrors({});
    const dlr = dealers.find(d => d._id === (td.dealer?._id || td.dealer));
    const cat = dealerCategoriesList.find(c => c._id === (td.dealerCategory?._id || td.dealerCategory));
    const rte = routesList.find(r => r._id === (td.route?._id || td.route));
    setDtDealerSearch(dlr?.name || ""); setDtCatSearch(cat?.name || ""); setDtRouteSearch(rte?.name || "");
    setShowDTModal(true);
  };

  const handleDtSave = async () => {
    if (!validateDtForm()) return;
    try {
      setDtSaving(true);
      const periods = Object.entries(dtForm.periods).filter(([, p]) => p.enabled)
        .map(([periodType, p]) => ({
          periodType,
          targetAmount: Number(p.targetAmount),
          discountPercentage: Number(p.discountPercentage),
          ...(periodType === 'custom' ? { customStartDate: p.customStartDate || null, customEndDate: p.customEndDate || null } : {}),
        }));
      const payload = {
        targetType:     dtForm.targetType,
        dealer:         dtForm.targetType === "dealer"         ? (dtForm.dealer         || null) : null,
        dealerCategory: dtForm.targetType === "dealerCategory" ? (dtForm.dealerCategory || null) : null,
        route:          dtForm.targetType === "route"          ? (dtForm.route          || null) : null,
        targetName: computeDtTargetName(dtForm),
        periods, validFrom: dtForm.validFrom, validTo: dtForm.validTo,
        description: dtForm.description, isActive: dtForm.isActive,
      };
      if (dtEditingId) await apiService.updateDealerTurnoverDiscount(dtEditingId, payload);
      else             await apiService.addDealerTurnoverDiscount(payload);
      setShowDTModal(false);
      await fetchDealerTurnoverProgress();
    } catch (e) {
      alert(e?.response?.data?.message || e.message || "Failed to save");
    } finally { setDtSaving(false); }
  };

  const handleDtDelete = async () => {
    if (!dtDeleteId) return;
    try {
      await apiService.deleteDealerTurnoverDiscount(dtDeleteId);
      setDtDeleteId(null);
      await fetchDealerTurnoverProgress();
    } catch (e) { console.error("Delete dealer turnover error:", e); }
  };
  // ── End dealer turnover state ─────────────────────────────────────────────

  // Fetch data on component mount
  useEffect(() => {
    fetchSuppliers();
    fetchDealers();
    fetchBrands();
    fetchCategories();
    fetchSubcategories();
    fetchSchemes();
    fetchStats();
    fetchTurnoverProgress();
    // Load dealer turnover lookups
    apiService.getDealerCategories({ page: 1, limit: 200 })
      .then(r => setDealerCategoriesList(r?.dealerCategories || r?.data || []))
      .catch(() => {});
    apiService.getRoutes({ page: 1, limit: 200 })
      .then(r => setRoutesList(r?.routes || r?.data || []))
      .catch(() => {});
    fetchDealerTurnoverProgress();
  }, []);

  // Fetch schemes when tab changes or pagination changes
  useEffect(() => {
    if (activeTab === "turnover") return; // turnover tab manages its own data
    if (activeTab === "dealerTurnover") return;
    setCurrentPage(1); // Reset to first page when tab changes
    fetchSchemes(1);
  }, [activeTab, itemsPerPage]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".searchable-dropdown")) {
        // The points-scheme brand/category/subcategory dropdown states were
        // removed with the old inline form; only the turnover dropdowns remain.
        // Turnover modal dropdowns
        setShowTSupplierDD(false);
        setShowTBrandDD(false);
        setShowTCategoryDD(false);
        setShowTSubcategoryDD(false);
        setShowTProdBrandDD(false);
        setShowTProdCatDD(false);
        setShowTProdSubDD(false);
        // Dealer turnover modal dropdowns
        setShowDtDealerDD(false);
        setShowDtCatDD(false);
        setShowDtRouteDD(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const fetchSuppliers = async () => {
    try {
      setLoading((prev) => ({ ...prev, suppliers: true }));
      const response = await apiService.getSuppliers({ page: 1, limit: 100 });

      // Handle different response structures
      if (response.success) {
        setSuppliers(response.data || response.suppliers || []);
      } else {
        console.error("Suppliers fetch failed:", response);
        setSuppliers([]);
      }
    } catch (error) {
      console.error("Error fetching suppliers:", error);
      setSuppliers([]);
      alert("Error fetching suppliers: " + error.message);
    } finally {
      setLoading((prev) => ({ ...prev, suppliers: false }));
    }
  };

  const fetchDealers = async () => {
    try {
      setLoading((prev) => ({ ...prev, dealers: true }));
      const response = await apiService.getDealers({ page: 1, limit: 100 });

      // Handle different response structures
      if (response.success) {
        setDealers(response.dealers || response.data || []);
      } else {
        console.error("Dealers fetch failed:", response);
        setDealers([]);
      }
    } catch (error) {
      console.error("Error fetching dealers:", error);
      setDealers([]);
    } finally {
      setLoading((prev) => ({ ...prev, dealers: false }));
    }
  };

  const fetchBrands = async () => {
    try {
      setLoading((prev) => ({ ...prev, brands: true }));
      const response = await apiService.getBrands({ page: 1, limit: 100 });

      // Handle different response structures
      if (response.success) {
        setBrands(response.brands || response.data || []);
      } else {
        console.error("Brands fetch failed:", response);
        setBrands([]);
      }
    } catch (error) {
      console.error("Error fetching brands:", error);
      setBrands([]);
    } finally {
      setLoading((prev) => ({ ...prev, brands: false }));
    }
  };

  const fetchCategories = async () => {
    try {
      setLoading((prev) => ({ ...prev, categories: true }));
      const response = await apiService.getCategories({ page: 1, limit: 100 });

      // Handle different response structures
      if (response.success) {
        setCategories(response.categories || response.data || []);
      } else {
        console.error("Categories fetch failed:", response);
        setCategories([]);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
      setCategories([]);
    } finally {
      setLoading((prev) => ({ ...prev, categories: false }));
    }
  };

  const fetchSubcategories = async () => {
    try {
      setLoading((prev) => ({ ...prev, subcategories: true }));
      const response = await apiService.getSubcategories({
        page: 1,
        limit: 100,
      });

      // Handle different response structures
      if (response.success) {
        const subcategoriesData = response.subcategories || response.data || [];
        setSubcategories(subcategoriesData);
      } else {
        console.error("Subcategories fetch failed:", response);
        setSubcategories([]);
      }
    } catch (error) {
      console.error("Error fetching subcategories:", error);
      setSubcategories([]);
    } finally {
      setLoading((prev) => ({ ...prev, subcategories: false }));
    }
  };

  const fetchSchemes = async (page = 1) => {
    if (activeTab === "turnover" || activeTab === "dealerTurnover") return;
    try {
      setLoading((prev) => ({ ...prev, schemes: true }));
      // This screen is purchase-only. Dealer-facing offers live in the
      // separate "Schemes & Rewards" module (the `Scheme` model), so there is
      // exactly one place to configure each direction.
      const response = await apiService.getPoints({
        type: "purchase",
        page: page,
        limit: itemsPerPage,
      });

      setPurchaseSchemes(response.points || []);

      // Update pagination state
      if (response.pagination) {
        setCurrentPage(response.pagination.currentPage || 1);
        setTotalPages(response.pagination.totalPages || 1);
        setTotalItems(response.pagination.totalItems || 0);
      }
    } catch (error) {
      console.error("Error fetching schemes:", error);
      alert("Error fetching schemes: " + error.message);
    } finally {
      setLoading((prev) => ({ ...prev, schemes: false }));
    }
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.getPointsStats();
      const pointsStats = response.stats || {};

      // Map points stats to scheme stats format
      setStats({
        purchase: {
          totalSchemes: pointsStats.purchase?.count || 0,
          activeSchemes: pointsStats.purchase?.count || 0,
          totalBenefits: pointsStats.purchase?.totalPoints || 0,
        },
        sale: {
          totalSchemes: pointsStats.sale?.count || 0,
          activeSchemes: pointsStats.sale?.count || 0,
          totalBenefits: pointsStats.sale?.totalPoints || 0,
        },
        overall: {
          totalSchemes: pointsStats.overall?.totalEntries || 0,
          activeSchemes: pointsStats.overall?.totalEntries || 0,
          totalBenefits: pointsStats.overall?.totalPoints || 0,
        },
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  // Creating a scheme is now handled by <PointsSchemeForm />; this component
  // no longer needs a submit handler of its own.


  const handleDeleteScheme = async (id) => {
    if (!confirm("Are you sure you want to delete this points entry?")) {
      return;
    }

    try {
      await apiService.deletePoints(id);

      // Update local state
      setPurchaseSchemes((prev) => prev.filter((scheme) => scheme._id !== id));

      // Refresh stats
      await fetchStats();

      alert("Points entry deleted successfully!");
    } catch (error) {
      console.error("Error deleting points:", error);
      alert("Error deleting points: " + error.message);
    }
  };

  /**
   * Called by the shared slab builder after a successful create/update.
   * The form owns the request; this only refreshes the list, the stats and
   * clears the flow state.
   */
  const handleSlabFormSaved = async (action) => {
    setEditingScheme(null);
    setShowEditModal(false);
    await Promise.all([fetchSchemes(action === "created" ? 1 : currentPage), fetchStats()]);
    if (action === "created") setCurrentPage(1);
  };

  const handleRefresh = async () => {
    await Promise.all([fetchSchemes(currentPage), fetchStats()]);
  };

  // Pagination handlers
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      setCurrentPage(page);
      fetchSchemes(page);
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    fetchSchemes(1);
  };

  // View scheme details
  const handleViewScheme = (scheme) => {
    setSelectedScheme(scheme);
    setShowViewModal(true);
  };

  // Edit scheme
  const handleEditScheme = (scheme) => {
    setEditingScheme(scheme);
    setShowEditModal(true);
  };

  const getCurrentSchemes = () => purchaseSchemes;

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const getBenefitTypeIcon = (benefitType) => {
    switch (benefitType) {
      case "points":
        return <Award className="w-4 h-4" />;
      case "extraQuantity":
        return <Package className="w-4 h-4" />;
      case "discount":
        return <Percent className="w-4 h-4" />;
      case "cashback":
        return <IndianRupee className="w-4 h-4" />;
      default:
        return <Gift className="w-4 h-4" />;
    }
  };

  const getBenefitTypeColor = (benefitType) => {
    switch (benefitType) {
      case "points":
        return "text-blue-600 bg-blue-100";
      case "extraQuantity":
        return "text-green-600 bg-green-100";
      case "discount":
        return "text-purple-600 bg-purple-100";
      case "cashback":
        return "text-orange-600 bg-orange-100";
      default:
        return "text-gray-600 bg-gray-100";
    }
  };

  const getSchemeStatus = (scheme) => {
    const now = new Date();
    const validFrom = new Date(scheme.validFrom);
    const validTo = new Date(scheme.validTo);

    if (now < validFrom)
      return { status: "upcoming", color: "text-yellow-600 bg-yellow-100" };
    if (now > validTo)
      return { status: "expired", color: "text-red-600 bg-red-100" };
    return { status: "active", color: "text-green-600 bg-green-100" };
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-4">
      <div className="w-full">
        {/* Header Section */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-3 rounded-xl shadow-lg">
              <Award className="w-8 h-8 text-white" />
            </div>
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent mb-2">
            Purchase Schemes &amp; Turnover
          </h1>
          <p className="text-gray-600 text-lg">
            Slab-based schemes for what you buy from suppliers, plus supplier and
            dealer turnover targets
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg border border-blue-100 p-6 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">
                  Purchase Schemes
                </p>
                <p className="text-2xl font-bold text-blue-600">
                  {stats.purchase.totalSchemes}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {stats.purchase.totalBenefits} total points
                </p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <ShoppingCart className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-purple-100 p-6 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">
                  Total Entries
                </p>
                <p className="text-2xl font-bold text-purple-600">
                  {stats.overall.totalSchemes}
                </p>
                <p className="text-sm text-gray-500 mt-1">All points entries</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-lg">
                <Zap className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg border border-orange-100 p-6 hover:shadow-xl transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 font-medium">
                  Total Points
                </p>
                <p className="text-2xl font-bold text-orange-600">
                  {stats.overall.totalBenefits}
                </p>
                <p className="text-sm text-gray-500 mt-1">Points awarded</p>
              </div>
              <div className="bg-orange-100 p-3 rounded-lg">
                <Star className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          {/* Tab Navigation */}
          <div className="bg-gradient-to-r from-gray-50 to-blue-50 border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setActiveTab("purchase")}
                className={`flex-1 py-6 px-8 text-center font-semibold text-lg transition-all duration-300 relative ${
                  activeTab === "purchase"
                    ? "bg-white text-blue-600 shadow-lg border-b-4 border-blue-500"
                    : "text-gray-600 hover:text-gray-800 hover:bg-white/50"
                }`}
              >
                <div className="flex items-center justify-center">
                  <ShoppingCart className="w-6 h-6 mr-3" />
                  Purchase Management
                </div>
              </button>
              <button
                onClick={() => setActiveTab("turnover")}
                className={`flex-1 py-6 px-8 text-center font-semibold text-lg transition-all duration-300 relative ${
                  activeTab === "turnover"
                    ? "bg-white text-teal-600 shadow-lg border-b-4 border-teal-500"
                    : "text-gray-600 hover:text-gray-800 hover:bg-white/50"
                }`}
              >
                <div className="flex items-center justify-center">
                  <Target className="w-6 h-6 mr-3" />
                  Turnover Discount
                </div>
              </button>
              <button
                onClick={() => setActiveTab("dealerTurnover")}
                className={`flex-1 py-6 px-8 text-center font-semibold text-lg transition-all duration-300 relative ${
                  activeTab === "dealerTurnover"
                    ? "bg-white text-indigo-600 shadow-lg border-b-4 border-indigo-500"
                    : "text-gray-600 hover:text-gray-800 hover:bg-white/50"
                }`}
              >
                <div className="flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 mr-3" />
                  Dealer Turnover
                </div>
              </button>
            </div>
          </div>

          {(activeTab !== "turnover" && activeTab !== "dealerTurnover") && (
          <div className="p-8">
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-8">
              {/* Left Column - Form (3/5 width) */}
              <div className="xl:col-span-3 space-y-8">
                <div className="bg-gradient-to-br from-gray-50 to-blue-50 rounded-2xl p-8 border border-gray-100">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center">
                      <div className="p-2 rounded-lg mr-3 bg-blue-100">
                        <ShoppingCart className="w-5 h-5 text-blue-600" />
                      </div>
                      <h3 className="text-xl font-bold text-gray-800">
                        Add Purchase Points
                      </h3>
                    </div>
                    <button
                      onClick={handleRefresh}
                      className="p-2 text-gray-500 hover:text-gray-700 hover:bg-white rounded-lg transition-colors"
                      title="Refresh data"
                    >
                      <RefreshCw className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Notice */}
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                    <div className="flex items-start">
                      <div className="flex-shrink-0">
                        <Settings className="w-5 h-5 text-yellow-600" />
                      </div>
                      <div className="ml-3">
                        <h4 className="text-sm font-medium text-yellow-800">
                          Purchase Schemes
                        </h4>
                        <p className="text-sm text-yellow-700 mt-1">
                          Schemes are built as{" "}
                          <strong>Scope → Condition → Slabs → Reward</strong>.
                          Pick what you buy (brand / category / subcategory), then
                          the basis (invoice value or quantity), then add slab
                          tiers — each tier carries its own reward of points,
                          extra quantity, discount and/or cashback.
                          <br />
                          When a value qualifies for more than one tier, the{" "}
                          <strong>highest qualifying slab wins</strong>; tiers
                          never stack. Purchase schemes can auto-apply on{" "}
                          <strong>GRN / Supplier Invoice</strong>.
                          <br />
                          Selling to dealers is configured separately in{" "}
                          <strong>Schemes &amp; Rewards</strong>.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    {/* Shared slab builder — Scope -> Condition -> Slabs -> Reward.
                        Replaces the old single-threshold form for BOTH tabs so
                        Purchase and Sale behave identically. */}
                    <PointsSchemeForm
                      key={`purchase-${editingScheme?._id || "new"}`}
                      type="purchase"
                      scheme={editingScheme}
                      masters={{ brands, categories, subcategories }}
                      onSaved={handleSlabFormSaved}
                      onError={(m) => console.error("Scheme form error:", m)}
                    />

                  </div>
                </div>
              </div>

              {/* Right Column - Schemes List (2/5 width) */}
              <div className="xl:col-span-2 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-gray-800">
                    Purchase Points History
                  </h3>
                  <div className="flex items-center space-x-3">
                    <div className="px-4 py-2 rounded-xl font-semibold text-white shadow-lg bg-gradient-to-r from-blue-500 to-blue-600">
                      Total: {totalItems} entries
                    </div>
                    <button
                      onClick={handleRefresh}
                      className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                      title="Refresh data"
                    >
                      <RefreshCw className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-4 max-h-[600px] overflow-y-auto custom-scrollbar">
                  {loading.schemes ? (
                    <div className="text-center py-12 bg-gradient-to-br from-gray-50 to-blue-50 rounded-2xl border-2 border-dashed border-gray-200">
                      <Loader className="w-8 h-8 animate-spin text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500 font-medium">
                        Loading points...
                      </p>
                    </div>
                  ) : getCurrentSchemes().length === 0 ? (
                    <div className="text-center py-12 bg-gradient-to-br from-gray-50 to-blue-50 rounded-2xl border-2 border-dashed border-gray-200">
                      <div className="bg-gray-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Award className="w-8 h-8 text-gray-400" />
                      </div>
                      <p className="text-gray-500 font-medium">
                        No points entries yet
                      </p>
                      <p className="text-sm text-gray-400 mt-1">
                        Start adding points to see them here
                      </p>
                    </div>
                  ) : (
                    getCurrentSchemes().map((scheme) => {
                      // Map points data to scheme display format
                      return (
                        <div
                          key={scheme._id}
                          className="bg-white border-2 border-gray-100 rounded-2xl p-6 shadow-lg hover:shadow-xl transition-all duration-300 hover:border-blue-200 group"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center justify-between mb-3 gap-2">
                                <div className="min-w-0">
                                  <span className="font-bold text-gray-800 text-lg block truncate">
                                    {scheme.schemeName ||
                                      scheme.brand?.name ||
                                      "Untitled scheme"}
                                  </span>
                                  <span className="text-xs text-gray-500 truncate block">
                                    {scheme.brand?.name || "—"}
                                    {scheme.category?.name
                                      ? ` · ${scheme.category.name}`
                                      : ""}
                                    {scheme.subcategory?.name
                                      ? ` · ${scheme.subcategory.name}`
                                      : ""}
                                  </span>
                                </div>
                                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-600 flex-shrink-0">
                                  Active
                                </span>
                              </div>

                              <div className="grid grid-cols-1 gap-3 mb-4">
                                <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                                  <span className="text-sm font-semibold text-gray-600">
                                    Scheme Code:
                                  </span>
                                  <span className="font-mono text-sm font-bold text-blue-700">
                                    {scheme.schemeCode || "—"}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
                                  <span className="text-sm font-semibold text-gray-600">
                                    Basis:
                                  </span>
                                  <span className="font-bold text-gray-800 capitalize">
                                    {scheme.calculationType === "amount"
                                      ? "Invoice Value"
                                      : "Quantity"}
                                  </span>
                                </div>

                                {/* Slab ladder — `effectiveSlabs` normalises
                                    legacy single-threshold rows into one tier,
                                    so every card renders the same way. */}
                                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-3">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-semibold text-gray-600">
                                      Slabs:
                                    </span>
                                    <span className="text-xs font-bold text-blue-700">
                                      {(scheme.effectiveSlabs || []).length} tier
                                      {(scheme.effectiveSlabs || []).length === 1
                                        ? ""
                                        : "s"}
                                    </span>
                                  </div>
                                  <div className="space-y-1.5">
                                    {(scheme.effectiveSlabs || []).map(
                                      (slab, si) => (
                                        <div
                                          key={si}
                                          className="flex items-center justify-between gap-2 rounded bg-white/70 px-2 py-1.5"
                                        >
                                          <span className="text-xs font-medium text-gray-700 truncate">
                                            {slab.label ||
                                              `${slab.from}${
                                                slab.to === null ||
                                                slab.to === undefined
                                                  ? "+"
                                                  : `–${slab.to}`
                                              }`}
                                          </span>
                                          <span className="text-xs font-bold text-emerald-700 flex-shrink-0">
                                            {rewardSummary(slab.reward)}
                                          </span>
                                        </div>
                                      )
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                                <div className="flex justify-between">
                                  <span className="font-medium">
                                    Created: {formatDate(scheme.createdAt)}
                                  </span>
                                </div>
                                <div className="mt-1">
                                  <span className="text-gray-400">
                                    By: {scheme.createdBy?.name}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => handleViewScheme(scheme)}
                                className="text-gray-400 hover:text-blue-500 p-2 rounded-lg hover:bg-blue-50 transition-all duration-200 group-hover:opacity-100 opacity-60"
                                title="View details"
                              >
                                <Eye className="w-5 h-5" />
                              </button>
                              <button
                                onClick={() => handleEditScheme(scheme)}
                                className="text-gray-400 hover:text-green-500 p-2 rounded-lg hover:bg-green-50 transition-all duration-200 group-hover:opacity-100 opacity-60"
                                title="Edit scheme"
                              >
                                <Edit className="w-5 h-5" />
                              </button>
                              <button
                                onClick={() => handleDeleteScheme(scheme._id)}
                                className="text-gray-400 hover:text-red-500 p-2 rounded-lg hover:bg-red-50 transition-all duration-200 group-hover:opacity-100 opacity-60"
                                title="Delete entry"
                              >
                                <Trash2 className="w-5 h-5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="bg-white rounded-lg shadow-md p-6 mt-6">
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                      {/* Items per page selector */}
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600">Show:</span>
                        <select
                          value={itemsPerPage}
                          onChange={(e) =>
                            handleItemsPerPageChange(parseInt(e.target.value))
                          }
                          className="px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value={5}>5 per page</option>
                          <option value={10}>10 per page</option>
                          <option value={25}>25 per page</option>
                          <option value={50}>50 per page</option>
                        </select>
                      </div>

                      {/* Pagination info */}
                      <div className="text-sm text-gray-600">
                        Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                        {Math.min(currentPage * itemsPerPage, totalItems)} of{" "}
                        {totalItems} entries
                      </div>

                      {/* Pagination buttons */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handlePageChange(currentPage - 1)}
                          disabled={currentPage === 1}
                          className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                        >
                          <ChevronLeft className="w-4 h-4 mr-1" />
                          Previous
                        </button>

                        {/* Page numbers */}
                        <div className="flex items-center gap-1">
                          {Array.from(
                            { length: Math.min(5, totalPages) },
                            (_, i) => {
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
                                  className={`px-3 py-2 text-sm font-medium rounded-lg ${
                                    currentPage === pageNum
                                      ? "bg-blue-600 text-white"
                                      : "text-gray-500 bg-white border border-gray-300 hover:bg-gray-50"
                                  }`}
                                >
                                  {pageNum}
                                </button>
                              );
                            }
                          )}
                        </div>

                        <button
                          onClick={() => handlePageChange(currentPage + 1)}
                          disabled={currentPage === totalPages}
                          className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                        >
                          Next
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          )}

          {activeTab === "turnover" && (() => {
            const PERIOD_META = {
              monthly:   { label: "Monthly",   color: "bg-blue-100 text-blue-700 border-blue-200" },
              quarterly: { label: "Quarterly", color: "bg-purple-100 text-purple-700 border-purple-200" },
              yearly:    { label: "Yearly",    color: "bg-teal-100 text-teal-700 border-teal-200" },
              custom:    { label: "Custom",    color: "bg-orange-100 text-orange-700 border-orange-200" },
            };
            const inr = (n) => `₹${Math.round(Number(n)||0).toLocaleString("en-IN")}`;
            const sName = (s) => s?.supplierName || s?.name || "Unknown";

            const ProgressBar = ({ p }) => {
              const pct = Math.min(100, Number(p.progressPct)||0);
              return (
                <div className="mb-2 last:mb-0">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${PERIOD_META[p.periodType]?.color}`}>
                      {PERIOD_META[p.periodType]?.label} · {p.periodLabel}
                    </span>
                    <span className={`font-semibold ${p.achieved ? "text-emerald-600" : "text-slate-600"}`}>
                      {inr(p.achievedAmount)} / {inr(p.targetAmount)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${p.achieved ? "bg-emerald-500" : "bg-blue-500"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-1 text-slate-500">
                    <span>{pct.toFixed(0)}% · {p.discountPercentage}% discount</span>
                    {p.achieved
                      ? <span className="text-emerald-600 font-medium flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Achieved — {p.discountPercentage}% = {inr(p.achievedAmount * p.discountPercentage / 100)}</span>
                      : <span className="text-amber-600">{inr(p.remainingAmount)} to go</span>
                    }
                  </div>
                </div>
              );
            };

            const tfilt = turnoverSupplierFilter
              ? turnoverItems.filter(i => (i.supplier?._id || i.supplier) === turnoverSupplierFilter)
              : turnoverItems;

            return (
              <div className="p-6">
                {/* Top bar */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                      <Target className="w-5 h-5 text-teal-600" /> Turnover Discount Targets
                    </h3>
                    <p className="text-sm text-slate-500 mt-0.5">
                      Supplier-promised discounts based on purchase volume. Tracked from supplier invoice final amounts.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select value={turnoverSupplierFilter} onChange={e => setTurnoverSupplierFilter(e.target.value)}
                      className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
                      <option value="">All Suppliers</option>
                      {suppliers.map(s => <option key={s._id} value={s._id}>{sName(s)}</option>)}
                    </select>
                    <button onClick={fetchTurnoverProgress} className="p-2 rounded-lg border border-slate-300 hover:bg-slate-50" title="Refresh">
                      <RefreshCw className={`w-4 h-4 ${turnoverLoading ? "animate-spin" : ""}`} />
                    </button>
                    <button onClick={openTurnoverCreate}
                      className="bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2">
                      <Plus className="w-4 h-4" /> New Target
                    </button>
                  </div>
                </div>

                {/* List */}
                {turnoverLoading && turnoverItems.length === 0 ? (
                  <div className="flex items-center justify-center py-16 text-slate-400">
                    <Loader className="w-5 h-5 animate-spin mr-2" /> Loading...
                  </div>
                ) : tfilt.length === 0 ? (
                  <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-xl">
                    <Target className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">No turnover discount targets yet.</p>
                    <button onClick={openTurnoverCreate} className="mt-3 text-teal-600 font-medium text-sm">+ Create your first target</button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {tfilt.map(td => {
                      const anyAchieved = (td.progress || []).some(p => p.achieved);
                      return (
                        <div key={td._id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition">
                          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                            <div className="min-w-[200px]">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Building2 className="w-4 h-4 text-slate-400" />
                                <span className="font-semibold text-slate-800">
                                  {td.supplierName || (td.supplier ? sName(td.supplier) : "All Suppliers")}
                                </span>
                                {anyAchieved && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-medium">Target Met</span>}
                                {td.isActive === false && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[11px]">Inactive</span>}
                              </div>
                              <div className="text-xs text-slate-500 mt-1">
                                Scope: <span className="font-medium text-slate-700">{td.targetName}</span>
                                <span className="ml-1 uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{td.targetType}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {td.validFrom ? new Date(td.validFrom).toLocaleDateString() : "-"} → {td.validTo ? new Date(td.validTo).toLocaleDateString() : "-"}
                              </div>
                            </div>
                            <div className="flex-1 min-w-[240px]">
                              {(td.progress||[]).map(p => <ProgressBar key={p.periodType} p={p} />)}
                            </div>
                            <div className="flex lg:flex-col gap-2">
                              <button onClick={() => setTurnoverViewItem(td)} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600" title="View"><Eye className="w-4 h-4" /></button>
                              <button onClick={() => openTurnoverEdit(td)} className="p-2 rounded-lg border border-slate-200 hover:bg-blue-50 text-blue-600" title="Edit"><Edit className="w-4 h-4" /></button>
                              <button onClick={() => setTurnoverDeleteId(td._id)} className="p-2 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600" title="Delete"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {activeTab === "dealerTurnover" && (() => {
            const DT_PERIOD_META = {
              monthly:   { label: "Monthly",   color: "bg-blue-100 text-blue-700 border-blue-200" },
              quarterly: { label: "Quarterly", color: "bg-purple-100 text-purple-700 border-purple-200" },
              yearly:    { label: "Yearly",    color: "bg-teal-100 text-teal-700 border-teal-200" },
              custom:    { label: "Custom",    color: "bg-orange-100 text-orange-700 border-orange-200" },
            };
            const inr = (n) => `₹${Math.round(Number(n)||0).toLocaleString("en-IN")}`;
            const dtName = (td) => td.targetName || td.dealer?.name || td.dealerCategory?.name || td.route?.name || "All Dealers";

            const DtProgressBar = ({ p }) => {
              const pct = Math.min(100, Number(p.progressPct)||0);
              return (
                <div className="mb-2 last:mb-0">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${DT_PERIOD_META[p.periodType]?.color}`}>
                      {DT_PERIOD_META[p.periodType]?.label} · {p.periodLabel}
                    </span>
                    <span className={`font-semibold ${p.achieved ? "text-emerald-600" : "text-slate-600"}`}>
                      {inr(p.achievedAmount)} / {inr(p.targetAmount)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${p.achieved ? "bg-emerald-500" : "bg-indigo-500"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] mt-1 text-slate-500">
                    <span>{pct.toFixed(0)}% · {p.discountPercentage}% discount</span>
                    {p.achieved
                      ? <span className="text-emerald-600 font-medium flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Achieved — apply {p.discountPercentage}%</span>
                      : <span className="text-amber-600">{inr(p.remainingAmount)} to go</span>
                    }
                  </div>
                </div>
              );
            };

            const dtFilt = dtDealerFilter
              ? dealerTurnoverItems.filter(i => (i.dealer?._id || i.dealer) === dtDealerFilter)
              : dealerTurnoverItems;

            const dtPeriodRow = (type) => {
              const p = dtForm.periods[type];
              const meta = DT_PERIOD_META[type];
              return (
                <div key={type} className={`border rounded-lg p-3 transition ${p.enabled ? "border-indigo-300 bg-indigo-50/40" : "border-slate-200"}`}>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={p.enabled} onChange={e => setDtPeriod(type,"enabled",e.target.checked)} className="w-4 h-4 accent-indigo-600" />
                    <span className={`font-medium text-sm px-2 py-0.5 rounded-full border ${meta.color}`}>{meta.label}</span>
                  </label>
                  {p.enabled && (
                    <div className="grid grid-cols-2 gap-3 mt-3">
                      <div>
                        <label className="text-[11px] text-slate-500">Target Amount (₹)</label>
                        <input type="number" value={p.targetAmount} onChange={e => setDtPeriod(type,"targetAmount",e.target.value)} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" placeholder="e.g. 200000" />
                        {dtErrors[`${type}_amt`] && <p className="text-[11px] text-red-500 mt-0.5">{dtErrors[`${type}_amt`]}</p>}
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500">Discount %</label>
                        <input type="number" value={p.discountPercentage} onChange={e => setDtPeriod(type,"discountPercentage",e.target.value)} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" placeholder="e.g. 3" />
                        {dtErrors[`${type}_disc`] && <p className="text-[11px] text-red-500 mt-0.5">{dtErrors[`${type}_disc`]}</p>}
                      </div>
                    </div>
                  )}
                </div>
              );
            };

            return (
              <div className="p-6">
                {/* Top bar */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-5">
                  <div>
                    <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-indigo-600" /> Dealer Turnover Targets
                    </h3>
                    <p className="text-sm text-slate-500 mt-0.5">Sales-volume discount targets for dealers. Tracked from approved dealer invoices.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select value={dtDealerFilter} onChange={e => setDtDealerFilter(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm">
                      <option value="">All Dealers</option>
                      {dealers.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                    </select>
                    <button onClick={fetchDealerTurnoverProgress} className="p-2 rounded-lg border border-slate-300 hover:bg-slate-50" title="Refresh">
                      <RefreshCw className={`w-4 h-4 ${dealerTurnoverLoading ? "animate-spin" : ""}`} />
                    </button>
                    <button onClick={openDtCreate} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2">
                      <Plus className="w-4 h-4" /> New Target
                    </button>
                  </div>
                </div>

                {/* List */}
                {dealerTurnoverLoading && dealerTurnoverItems.length === 0 ? (
                  <div className="flex items-center justify-center py-16 text-slate-400"><Loader className="w-5 h-5 animate-spin mr-2" /> Loading...</div>
                ) : dtFilt.length === 0 ? (
                  <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-xl">
                    <TrendingUp className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">No dealer turnover targets yet.</p>
                    <button onClick={openDtCreate} className="mt-3 text-indigo-600 font-medium text-sm">+ Create your first target</button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {dtFilt.map(td => {
                      const anyAchieved = (td.progress || []).some(p => p.achieved);
                      return (
                        <div key={td._id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:shadow-md transition">
                          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                            <div className="min-w-[200px]">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Building2 className="w-4 h-4 text-slate-400" />
                                <span className="font-semibold text-slate-800">{dtName(td)}</span>
                                {anyAchieved && <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-medium">Target Met</span>}
                                {td.isActive === false && <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[11px]">Inactive</span>}
                              </div>
                              <div className="text-xs text-slate-500 mt-1">
                                Scope: <span className="font-medium text-slate-700">{td.targetName}</span>
                                <span className="ml-1 uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{td.targetType}</span>
                              </div>
                              <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {td.validFrom ? new Date(td.validFrom).toLocaleDateString() : "-"} → {td.validTo ? new Date(td.validTo).toLocaleDateString() : "-"}
                              </div>
                            </div>
                            <div className="flex-1 min-w-[240px]">
                              {(td.progress||[]).map(p => <DtProgressBar key={p.periodType} p={p} />)}
                            </div>
                            <div className="flex lg:flex-col gap-2">
                              <button onClick={() => setDtViewItem(td)} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600" title="View"><Eye className="w-4 h-4" /></button>
                              <button onClick={() => openDtEdit(td)} className="p-2 rounded-lg border border-slate-200 hover:bg-blue-50 text-blue-600" title="Edit"><Edit className="w-4 h-4" /></button>
                              <button onClick={() => setDtDeleteId(td._id)} className="p-2 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600" title="Delete"><Trash2 className="w-4 h-4" /></button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

        </div>
      </div>

      {/* Dealer Turnover Create/Edit Modal */}
      {showDTModal && (() => {
        return (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-2xl">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-indigo-600" />
                  {dtEditingId ? "Edit Dealer Turnover Target" : "New Dealer Turnover Target"}
                </h2>
                <button onClick={() => setShowDTModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-500" /></button>
              </div>
              <div className="p-6 space-y-5">
                {/* Scope */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Apply To (Scope)</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[["all","All Dealers"],["dealer","Dealer"],["dealerCategory","Dealer Category"],["route","Route"]].map(([val,lbl]) => (
                        <label key={val} className={`flex items-center gap-2 cursor-pointer p-2 rounded-lg border-2 transition ${dtForm.targetType===val?"border-indigo-500 bg-indigo-50":"border-gray-200 hover:border-indigo-300"}`}>
                          <input type="radio" value={val} checked={dtForm.targetType===val}
                            onChange={e => { setDtField("targetType",e.target.value); setDtField("dealer",""); setDtField("dealerCategory",""); setDtField("route",""); setDtDealerSearch(""); setDtCatSearch(""); setDtRouteSearch(""); }}
                            className="w-3 h-3 accent-indigo-600" />
                          <span className="text-sm text-gray-700">{lbl}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-3">
                    {dtForm.targetType === "dealer" && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Dealer *</label>
                        <SearchableDropdown
                          options={dealers.map(d => ({ ...d, name: d.name }))}
                          value={dtForm.dealer}
                          onChange={v => setDtField("dealer", v)}
                          placeholder="Search dealers..." searchValue={dtDealerSearch} onSearchChange={setDtDealerSearch}
                          showDropdown={showDtDealerDD} setShowDropdown={setShowDtDealerDD} />
                        {dtErrors.dealer && <p className="text-xs text-red-500 mt-1">{dtErrors.dealer}</p>}
                      </div>
                    )}
                    {dtForm.targetType === "dealerCategory" && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Dealer Category *</label>
                        <SearchableDropdown
                          options={dealerCategoriesList}
                          value={dtForm.dealerCategory}
                          onChange={v => setDtField("dealerCategory", v)}
                          placeholder="Search categories..." searchValue={dtCatSearch} onSearchChange={setDtCatSearch}
                          showDropdown={showDtCatDD} setShowDropdown={setShowDtCatDD} />
                        {dtErrors.dealerCategory && <p className="text-xs text-red-500 mt-1">{dtErrors.dealerCategory}</p>}
                      </div>
                    )}
                    {dtForm.targetType === "route" && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Route *</label>
                        <SearchableDropdown
                          options={routesList}
                          value={dtForm.route}
                          onChange={v => setDtField("route", v)}
                          placeholder="Search routes..." searchValue={dtRouteSearch} onSearchChange={setDtRouteSearch}
                          showDropdown={showDtRouteDD} setShowDropdown={setShowDtRouteDD} />
                        {dtErrors.route && <p className="text-xs text-red-500 mt-1">{dtErrors.route}</p>}
                      </div>
                    )}
                  </div>
                </div>
                {/* Periods */}
                <div>
                  <label className="text-sm font-semibold text-gray-700 flex items-center gap-2 mb-1">
                    Period Targets — enable one or more
                  </label>
                  <p className="text-xs text-slate-400 mb-2">Dealer gets this discount % if their total purchase amount reaches target within the period.</p>
                  <div className="space-y-3">
                    {["monthly","quarterly","yearly","custom"].map(t => {
                      const p = dtForm.periods[t];
                      const meta = { monthly:{label:"Monthly",color:"bg-blue-100 text-blue-700 border-blue-200"}, quarterly:{label:"Quarterly",color:"bg-purple-100 text-purple-700 border-purple-200"}, yearly:{label:"Yearly",color:"bg-teal-100 text-teal-700 border-teal-200"}, custom:{label:"Custom",color:"bg-orange-100 text-orange-700 border-orange-200"} }[t];
                      return (
                        <div key={t} className={`border rounded-lg p-3 transition ${p.enabled ? "border-indigo-300 bg-indigo-50/40" : "border-slate-200"}`}>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={p.enabled} onChange={e => setDtPeriod(t,"enabled",e.target.checked)} className="w-4 h-4 accent-indigo-600" />
                            <span className={`font-medium text-sm px-2 py-0.5 rounded-full border ${meta.color}`}>{meta.label}</span>
                          </label>
                          {p.enabled && (
                            <div className="space-y-3 mt-3">
                              {t === 'custom' && (
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-[11px] text-slate-500">Start Date</label>
                                    <input type="date" value={p.customStartDate || ""} onChange={e => setDtPeriod(t,"customStartDate",e.target.value)} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" />
                                  </div>
                                  <div>
                                    <label className="text-[11px] text-slate-500">End Date</label>
                                    <input type="date" value={p.customEndDate || ""} onChange={e => setDtPeriod(t,"customEndDate",e.target.value)} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" />
                                  </div>
                                </div>
                              )}
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="text-[11px] text-slate-500">Target Amount (₹)</label>
                                  <input type="number" value={p.targetAmount} onChange={e => setDtPeriod(t,"targetAmount",e.target.value)} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" placeholder="e.g. 200000" />
                                  {dtErrors[`${t}_amt`] && <p className="text-[11px] text-red-500 mt-0.5">{dtErrors[`${t}_amt`]}</p>}
                                </div>
                                <div>
                                  <label className="text-[11px] text-slate-500">Discount %</label>
                                  <input type="number" value={p.discountPercentage} onChange={e => setDtPeriod(t,"discountPercentage",e.target.value)} className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" placeholder="e.g. 3" />
                                  {dtErrors[`${t}_disc`] && <p className="text-[11px] text-red-500 mt-0.5">{dtErrors[`${t}_disc`]}</p>}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {dtErrors.periods && <p className="text-xs text-red-500 mt-1">{dtErrors.periods}</p>}
                </div>
                {/* Validity */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-semibold text-gray-700">Valid From</label>
                    <input type="date" value={dtForm.validFrom} onChange={e => setDtField("validFrom",e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mt-1" />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-gray-700">Valid To</label>
                    <input type="date" value={dtForm.validTo} onChange={e => setDtField("validTo",e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mt-1" />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-semibold text-gray-700">Notes</label>
                  <textarea value={dtForm.description} onChange={e => setDtField("description",e.target.value)} rows={2} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mt-1" placeholder="e.g. Dealer gets 3% off if monthly purchase exceeds ₹2L" />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={dtForm.isActive} onChange={e => setDtField("isActive",e.target.checked)} className="w-4 h-4 accent-indigo-600" /> Active
                </label>
              </div>
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100">
                <button onClick={() => setShowDTModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-gray-600 hover:bg-slate-50">Cancel</button>
                <button onClick={handleDtSave} disabled={dtSaving}
                  className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium flex items-center gap-2 disabled:opacity-60">
                  {dtSaving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {dtEditingId ? "Update" : "Create"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dealer Turnover View Modal */}
      {dtViewItem && (() => {
        const td = dtViewItem;
        const inr2 = n => `₹${Math.round(Number(n)||0).toLocaleString("en-IN")}`;
        const PM = { monthly:{label:"Monthly",color:"bg-blue-100 text-blue-700 border-blue-200"}, quarterly:{label:"Quarterly",color:"bg-purple-100 text-purple-700 border-purple-200"}, yearly:{label:"Yearly",color:"bg-teal-100 text-teal-700 border-teal-200"}, custom:{label:"Custom",color:"bg-orange-100 text-orange-700 border-orange-200"} };
        return (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Eye className="w-5 h-5 text-indigo-600" /> Dealer Turnover Details</h2>
                <button onClick={() => setDtViewItem(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-500" /></button>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><p className="text-slate-400 text-xs">Scope</p><p className="font-medium text-slate-800">{td.targetName} <span className="text-xs text-slate-400">({td.targetType})</span></p></div>
                  <div><p className="text-slate-400 text-xs">Valid Period</p><p className="font-medium text-slate-800">{td.validFrom?new Date(td.validFrom).toLocaleDateString():"-"} → {td.validTo?new Date(td.validTo).toLocaleDateString():"-"}</p></div>
                </div>
                {td.description && <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-600">{td.description}</div>}
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2">Progress by Period</p>
                  <div className="space-y-3">
                    {(td.progress||[]).map(p => (
                      <div key={p.periodType} className="border border-slate-200 rounded-lg p-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${PM[p.periodType]?.color}`}>{PM[p.periodType]?.label} · {p.periodLabel}</span>
                          <span className={`font-semibold ${p.achieved?"text-emerald-600":"text-slate-600"}`}>{inr2(p.achievedAmount)} / {inr2(p.targetAmount)}</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div className={`h-full rounded-full ${p.achieved?"bg-emerald-500":"bg-indigo-500"}`} style={{width:`${Math.min(100,Number(p.progressPct)||0)}%`}} />
                        </div>
                        <div className="flex items-center justify-between text-[11px] mt-1 text-slate-500">
                          <span>{(Math.min(100,Number(p.progressPct)||0)).toFixed(0)}% · {p.discountPercentage}% discount</span>
                          {p.achieved
                            ? <span className="text-emerald-600 font-medium flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Achieved — {p.discountPercentage}% = {inr2(p.achievedAmount * p.discountPercentage / 100)}</span>
                            : <span className="text-amber-600">{inr2(p.remainingAmount)} to go</span>
                          }
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 text-sm text-indigo-800">
                  {(td.progress||[]).some(p=>p.achieved)
                    ? <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Target(s) achieved — apply the promised discount to this dealer.</span>
                    : <span className="flex items-center gap-2"><Clock className="w-4 h-4" /> Keep selling to reach the target. You will be notified when achieved.</span>
                  }
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Dealer Turnover Delete Confirm */}
      {dtDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-full bg-red-100"><Trash2 className="w-5 h-5 text-red-600" /></div>
              <h3 className="text-lg font-bold text-slate-800">Delete Target?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-5">This will remove the dealer turnover target and its history. Cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDtDeleteId(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-gray-600 hover:bg-slate-50">Cancel</button>
              <button onClick={handleDtDelete} className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* Turnover Create/Edit Modal */}
      {showTurnoverModal && (() => {
        const tPeriodRow = (type, meta) => {
          const p = turnoverForm.periods[type];
          return (
            <div key={type} className={`border rounded-lg p-3 transition ${p.enabled ? "border-teal-300 bg-teal-50/40" : "border-slate-200"}`}>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={p.enabled} onChange={e => setTurnoverPeriod(type,"enabled",e.target.checked)} className="w-4 h-4 accent-teal-600" />
                <span className={`font-medium text-sm px-2 py-0.5 rounded-full border ${meta.color}`}>{meta.label}</span>
              </label>
              {p.enabled && (
                <div className="space-y-3 mt-3">
                  {type === 'custom' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-slate-500">Start Date</label>
                        <input type="date" value={p.customStartDate || ""} onChange={e => setTurnoverPeriod(type,"customStartDate",e.target.value)}
                          className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500">End Date</label>
                        <input type="date" value={p.customEndDate || ""} onChange={e => setTurnoverPeriod(type,"customEndDate",e.target.value)}
                          className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" />
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-slate-500">Target Amount (₹)</label>
                      <input type="number" value={p.targetAmount} onChange={e => setTurnoverPeriod(type,"targetAmount",e.target.value)}
                        className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" placeholder="e.g. 500000" />
                      {turnoverErrors[`${type}_amt`] && <p className="text-[11px] text-red-500 mt-0.5">{turnoverErrors[`${type}_amt`]}</p>}
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-500">Discount %</label>
                      <input type="number" value={p.discountPercentage} onChange={e => setTurnoverPeriod(type,"discountPercentage",e.target.value)}
                        className="w-full border border-slate-300 rounded-md px-2 py-1.5 text-sm" placeholder="e.g. 5" />
                      {turnoverErrors[`${type}_disc`] && <p className="text-[11px] text-red-500 mt-0.5">{turnoverErrors[`${type}_disc`]}</p>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        };
        const tCats = categories.filter(c => !turnoverForm.brand || (typeof c.brand==="object"?c.brand._id:c.brand)===turnoverForm.brand);
        const tSubs = subcategories.filter(s => {
          const bId = typeof s.brand==="object"?s.brand._id:s.brand;
          const cId = typeof s.category==="object"?s.category._id:s.category;
          if (!turnoverForm.brand) return true;
          return bId===turnoverForm.brand && (!turnoverForm.category||cId===turnoverForm.category);
        });
        return (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-2xl">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  <Target className="w-5 h-5 text-teal-600" />
                  {turnoverEditingId ? "Edit Turnover Target" : "New Turnover Target"}
                </h2>
                <button onClick={() => setShowTurnoverModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-500" /></button>
              </div>
              <div className="p-6 space-y-5">
                {/* Supplier (optional) */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Supplier (optional)</label>
                  <SearchableDropdown
                    options={suppliers.map(s => ({ ...s, name: s.supplierName || s.name }))}
                    value={turnoverForm.supplier}
                    onChange={v => setTurnoverField("supplier", v)}
                    placeholder="Search suppliers... (leave blank for all)"
                    searchValue={tSupplierSearch}
                    onSearchChange={setTSupplierSearch}
                    showDropdown={showTSupplierDD}
                    setShowDropdown={setShowTSupplierDD}
                  />
                </div>
                {/* Scope */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Apply To (Family Scope)</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[["all","All Products"],["brand","Brand"],["category","Category"],["subcategory","Subcategory"],["product","Product"]].map(([val,lbl]) => (
                        <label key={val} className={`flex items-center gap-2 cursor-pointer p-2 rounded-lg border-2 transition ${turnoverForm.targetType===val?"border-teal-500 bg-teal-50":"border-gray-200 hover:border-teal-300"}`}>
                          <input type="radio" value={val} checked={turnoverForm.targetType===val}
                            onChange={e => {
                              setTurnoverField("targetType", e.target.value);
                              setTurnoverField("brand",""); setTurnoverField("category","");
                              setTurnoverField("subcategory",""); setTurnoverField("product","");
                              setTBrandSearch(""); setTCategorySearch(""); setTSubcategorySearch("");
                              setTurnoverProductName("");
                              setTProdBrand(""); setTProdCategory(""); setTProdSubcategory("");
                              setTProdBrandSearch(""); setTProdCatSearch(""); setTProdSubSearch("");
                            }}
                            className="w-3 h-3 accent-teal-600" />
                          <span className="text-sm text-gray-700">{lbl}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-3">
                    {(turnoverForm.targetType==="brand"||turnoverForm.targetType==="category"||turnoverForm.targetType==="subcategory") && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Brand *</label>
                        <SearchableDropdown options={brands} value={turnoverForm.brand}
                          onChange={v => { setTurnoverField("brand",v); setTurnoverField("category",""); setTurnoverField("subcategory",""); setTCategorySearch(""); setTSubcategorySearch(""); }}
                          placeholder="Search brands..." searchValue={tBrandSearch} onSearchChange={setTBrandSearch} showDropdown={showTBrandDD} setShowDropdown={setShowTBrandDD} />
                        {turnoverErrors.brand && <p className="text-xs text-red-500 mt-1">{turnoverErrors.brand}</p>}
                      </div>
                    )}
                    {(turnoverForm.targetType==="category"||turnoverForm.targetType==="subcategory") && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Category *</label>
                        <SearchableDropdown options={tCats} value={turnoverForm.category}
                          onChange={v => { setTurnoverField("category",v); setTurnoverField("subcategory",""); setTSubcategorySearch(""); }}
                          placeholder={turnoverForm.brand?"Search categories...":"Select brand first"} searchValue={tCategorySearch} onSearchChange={setTCategorySearch}
                          showDropdown={showTCategoryDD} setShowDropdown={setShowTCategoryDD} disabled={!turnoverForm.brand} />
                        {turnoverErrors.category && <p className="text-xs text-red-500 mt-1">{turnoverErrors.category}</p>}
                      </div>
                    )}
                    {turnoverForm.targetType==="subcategory" && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">Subcategory *</label>
                        <SearchableDropdown options={tSubs} value={turnoverForm.subcategory}
                          onChange={v => setTurnoverField("subcategory",v)}
                          placeholder={turnoverForm.brand?"Search subcategories...":"Select brand first"} searchValue={tSubcategorySearch} onSearchChange={setTSubcategorySearch}
                          showDropdown={showTSubcategoryDD} setShowDropdown={setShowTSubcategoryDD} disabled={!turnoverForm.brand} />
                        {turnoverErrors.subcategory && <p className="text-xs text-red-500 mt-1">{turnoverErrors.subcategory}</p>}
                      </div>
                    )}
                    {turnoverForm.targetType==="product" && (
                      <div className="space-y-3">
                        {/* Hierarchy filters to narrow product list */}
                        <div className="bg-slate-50 rounded-lg p-3 space-y-2">
                          <p className="text-xs text-slate-500 font-medium">Filter by hierarchy (optional)</p>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Brand</label>
                            <SearchableDropdown options={brands} value={tProdBrand}
                              onChange={v => { setTProdBrand(v); setTProdCategory(""); setTProdSubcategory(""); setTProdCatSearch(""); setTProdSubSearch(""); setTurnoverField("product",""); setTurnoverProductName(""); }}
                              placeholder="All brands" searchValue={tProdBrandSearch} onSearchChange={setTProdBrandSearch}
                              showDropdown={showTProdBrandDD} setShowDropdown={setShowTProdBrandDD} />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Category</label>
                            <SearchableDropdown
                              options={categories.filter(c => !tProdBrand || (typeof c.brand==="object"?c.brand._id:c.brand)===tProdBrand)}
                              value={tProdCategory}
                              onChange={v => { setTProdCategory(v); setTProdSubcategory(""); setTProdSubSearch(""); setTurnoverField("product",""); setTurnoverProductName(""); }}
                              placeholder={tProdBrand?"All categories":"Select brand first"} searchValue={tProdCatSearch} onSearchChange={setTProdCatSearch}
                              showDropdown={showTProdCatDD} setShowDropdown={setShowTProdCatDD} disabled={!tProdBrand} />
                          </div>
                          <div>
                            <label className="block text-xs text-slate-600 mb-1">Subcategory</label>
                            <SearchableDropdown
                              options={subcategories.filter(s => {
                                const bId = typeof s.brand==="object"?s.brand._id:s.brand;
                                const cId = typeof s.category==="object"?s.category._id:s.category;
                                return (!tProdBrand||bId===tProdBrand) && (!tProdCategory||cId===tProdCategory);
                              })}
                              value={tProdSubcategory}
                              onChange={v => { setTProdSubcategory(v); setTurnoverField("product",""); setTurnoverProductName(""); }}
                              placeholder={tProdBrand?"All subcategories":"Select brand first"} searchValue={tProdSubSearch} onSearchChange={setTProdSubSearch}
                              showDropdown={showTProdSubDD} setShowDropdown={setShowTProdSubDD} disabled={!tProdBrand} />
                          </div>
                        </div>
                        {/* Product search with active filters */}
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-1">Product *</label>
                          <ProductSearchDropdown
                            value={turnoverForm.product}
                            onChange={v => setTurnoverField("product", v)}
                            initialName={turnoverProductName}
                            onSelectName={name => setTurnoverProductName(name)}
                            filterBrand={tProdBrand || undefined}
                            filterCategory={tProdCategory || undefined}
                            filterSubcategory={tProdSubcategory || undefined}
                          />
                          {turnoverErrors.product && <p className="text-xs text-red-500 mt-1">{turnoverErrors.product}</p>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                {/* Periods */}
                <div>
                  <label className="text-sm font-semibold text-gray-700 flex items-center gap-2 mb-1">
                    Period Targets — enable one or more
                  </label>
                  <p className="text-xs text-slate-400 mb-2">Supplier promises this discount % if purchase amount reaches target within the period.</p>
                  <div className="space-y-3">
                    {tPeriodRow("monthly",  {label:"Monthly",   color:"bg-blue-100 text-blue-700 border-blue-200"})}
                    {tPeriodRow("quarterly",{label:"Quarterly", color:"bg-purple-100 text-purple-700 border-purple-200"})}
                    {tPeriodRow("yearly",   {label:"Yearly",    color:"bg-teal-100 text-teal-700 border-teal-200"})}
                    {tPeriodRow("custom",   {label:"Custom",    color:"bg-orange-100 text-orange-700 border-orange-200"})}
                  </div>
                  {turnoverErrors.periods && <p className="text-xs text-red-500 mt-1">{turnoverErrors.periods}</p>}
                </div>
                {/* Validity */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-semibold text-gray-700">Valid From</label>
                    <input type="date" value={turnoverForm.validFrom} onChange={e => setTurnoverField("validFrom",e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mt-1" />
                  </div>
                  <div>
                    <label className="text-sm font-semibold text-gray-700">Valid To</label>
                    <input type="date" value={turnoverForm.validTo} onChange={e => setTurnoverField("validTo",e.target.value)} className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mt-1" />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-semibold text-gray-700">Notes</label>
                  <textarea value={turnoverForm.description} onChange={e => setTurnoverField("description",e.target.value)} rows={2}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm mt-1" placeholder="e.g. Supplier promised extra discount on yearly turnover" />
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input type="checkbox" checked={turnoverForm.isActive} onChange={e => setTurnoverField("isActive",e.target.checked)} className="w-4 h-4 accent-teal-600" /> Active
                </label>
              </div>
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100">
                <button onClick={() => setShowTurnoverModal(false)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-gray-600 hover:bg-slate-50">Cancel</button>
                <button onClick={handleTurnoverSave} disabled={turnoverSaving}
                  className="px-5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium flex items-center gap-2 disabled:opacity-60">
                  {turnoverSaving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {turnoverEditingId ? "Update" : "Create"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Turnover View Modal */}
      {turnoverViewItem && (() => {
        const td = turnoverViewItem;
        const sName2 = (s) => s?.supplierName || s?.name || "Unknown";
        const PMETA = { monthly:{label:"Monthly",color:"bg-blue-100 text-blue-700 border-blue-200"}, quarterly:{label:"Quarterly",color:"bg-purple-100 text-purple-700 border-purple-200"}, yearly:{label:"Yearly",color:"bg-teal-100 text-teal-700 border-teal-200"}, custom:{label:"Custom",color:"bg-orange-100 text-orange-700 border-orange-200"} };
        const inr2 = (n) => `₹${Math.round(Number(n)||0).toLocaleString("en-IN")}`;
        return (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center overflow-y-auto p-4">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl my-8">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2"><Eye className="w-5 h-5 text-teal-600" /> Turnover Target Details</h2>
                <button onClick={() => setTurnoverViewItem(null)} className="p-1.5 rounded-lg hover:bg-slate-100"><X className="w-5 h-5 text-slate-500" /></button>
              </div>
              <div className="p-6 space-y-5">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><p className="text-slate-400 text-xs">Supplier</p><p className="font-medium text-slate-800">{td.supplierName || (td.supplier ? sName2(td.supplier) : "All Suppliers")}</p></div>
                  <div><p className="text-slate-400 text-xs">Scope</p><p className="font-medium text-slate-800">{td.targetName} <span className="text-xs text-slate-400">({td.targetType})</span></p></div>
                  <div><p className="text-slate-400 text-xs">Valid Period</p><p className="font-medium text-slate-800">{td.validFrom?new Date(td.validFrom).toLocaleDateString():"-"} → {td.validTo?new Date(td.validTo).toLocaleDateString():"-"}</p></div>
                  <div><p className="text-slate-400 text-xs">Status</p><p className="font-medium text-slate-800">{td.isActive===false?"Inactive":"Active"}</p></div>
                </div>
                {td.description && <div className="bg-slate-50 rounded-lg p-3 text-sm text-slate-600">{td.description}</div>}
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2"><Percent className="w-4 h-4 text-teal-600" /> Progress by Period</p>
                  <div className="space-y-3">
                    {(td.progress||[]).map(p => (
                      <div key={p.periodType} className="border border-slate-200 rounded-lg p-3">
                        <div className="mb-2 last:mb-0">
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className={`px-2 py-0.5 rounded-full border text-[11px] font-medium ${PMETA[p.periodType]?.color}`}>{PMETA[p.periodType]?.label} · {p.periodLabel}</span>
                            <span className={`font-semibold ${p.achieved?"text-emerald-600":"text-slate-600"}`}>{inr2(p.achievedAmount)} / {inr2(p.targetAmount)}</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div className={`h-full rounded-full ${p.achieved?"bg-emerald-500":"bg-blue-500"}`} style={{width:`${Math.min(100,Number(p.progressPct)||0)}%`}} />
                          </div>
                          <div className="flex items-center justify-between text-[11px] mt-1 text-slate-500">
                            <span>{(Math.min(100,Number(p.progressPct)||0)).toFixed(0)}% · {p.discountPercentage}% discount</span>
                            {p.achieved
                              ? <span className="text-emerald-600 font-medium flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Achieved — claim {p.discountPercentage}% = {inr2(p.achievedAmount * p.discountPercentage / 100)}</span>
                              : <span className="text-amber-600">{inr2(p.remainingAmount)} to go</span>
                            }
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-teal-50 border border-teal-100 rounded-lg p-3 text-sm text-teal-800">
                  {(td.progress||[]).some(p=>p.achieved)
                    ? <span className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Target(s) achieved — ask this supplier for the promised discount now.</span>
                    : <span className="flex items-center gap-2"><Clock className="w-4 h-4" /> Keep purchasing to reach the target. You will be notified when achieved.</span>
                  }
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Turnover Delete Confirm */}
      {turnoverDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-full bg-red-100"><Trash2 className="w-5 h-5 text-red-600" /></div>
              <h3 className="text-lg font-bold text-slate-800">Delete Target?</h3>
            </div>
            <p className="text-sm text-slate-500 mb-5">This will remove the turnover discount target and its history. Cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setTurnoverDeleteId(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm text-gray-600 hover:bg-slate-50">Cancel</button>
              <button onClick={handleTurnoverDelete} className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium">Delete</button>
            </div>
          </div>
        </div>
      )}

      {/* View Scheme Details Modal */}
      {showViewModal && selectedScheme && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                  <Eye size={24} className="mr-2 text-blue-600" />
                  Scheme Details
                </h2>
                <button
                  onClick={() => {
                    setShowViewModal(false);
                    setSelectedScheme(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Basic Information */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-2">
                    Basic Information
                  </h3>

                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Scheme Type:
                      </span>
                      <span className="font-semibold text-gray-900 capitalize">
                        {selectedScheme.type}
                      </span>
                    </div>

                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Brand:
                      </span>
                      <span className="font-semibold text-gray-900">
                        {selectedScheme.brand?.name || "N/A"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Category:
                      </span>
                      <span className="font-semibold text-gray-900">
                        {selectedScheme.category?.name || "N/A"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Subcategory:
                      </span>
                      <span className="font-semibold text-gray-900">
                        {selectedScheme.subcategory?.name || "N/A"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Calculation Details */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-2">
                    Calculation Details
                  </h3>

                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Scheme Code:
                      </span>
                      <span className="font-mono font-semibold text-blue-700">
                        {selectedScheme.schemeCode || "—"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Scheme Name:
                      </span>
                      <span className="font-semibold text-gray-900">
                        {selectedScheme.schemeName || "N/A"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Basis:
                      </span>
                      <span className="font-semibold text-gray-900">
                        {selectedScheme.calculationType === "amount"
                          ? "Invoice Value"
                          : "Quantity"}
                      </span>
                    </div>

                    <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-600">
                        Validity:
                      </span>
                      <span className="font-semibold text-gray-900">
                        {formatDate(selectedScheme.validFrom)} →{" "}
                        {formatDate(selectedScheme.validTo)}
                      </span>
                    </div>

                    {selectedScheme.type === "purchase" && (
                      <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                        <span className="text-sm font-medium text-gray-600">
                          Auto-Apply:
                        </span>
                        <span className="font-semibold text-gray-900">
                          {[
                            selectedScheme.autoApplyGRN && "GRN",
                            selectedScheme.autoApplySupplierInvoice && "Supplier Inv.",
                          ]
                            .filter(Boolean)
                            .join(", ") || "Manual"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Slab Ladder */}
              <div className="mt-6">
                <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-2 mb-3 flex items-center">
                  <Layers className="w-5 h-5 mr-2 text-blue-600" />
                  Slab Ladder
                  <span className="ml-2 text-sm font-normal text-gray-500">
                    (highest qualifying slab wins — tiers never stack)
                  </span>
                </h3>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                        <th className="px-3 py-2 rounded-l-lg">#</th>
                        <th className="px-3 py-2">Slab</th>
                        <th className="px-3 py-2">Range</th>
                        <th className="px-3 py-2 rounded-r-lg">Reward</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedScheme.effectiveSlabs || []).map((slab, si) => (
                        <tr key={si} className="border-b border-gray-100">
                          <td className="px-3 py-2.5 font-semibold text-gray-500">
                            {si + 1}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-gray-800">
                            {slab.label || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-gray-700">
                            {slab.from}
                            {slab.to === null || slab.to === undefined
                              ? " and above"
                              : ` – ${slab.to}`}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-emerald-700">
                            {rewardSummary(slab.reward)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Additional Information */}
              <div className="mt-6 space-y-4">
                <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-2">
                  Additional Information
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm font-medium text-gray-600">
                      Created Date:
                    </span>
                    <span className="font-semibold text-gray-900">
                      {formatDate(selectedScheme.createdAt)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm font-medium text-gray-600">
                      Created Time:
                    </span>
                    <span className="font-semibold text-gray-900">
                      {formatTime(selectedScheme.createdAt)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm font-medium text-gray-600">
                      Created By:
                    </span>
                    <span className="font-semibold text-gray-900">
                      {selectedScheme.createdBy?.name || "System"}
                    </span>
                  </div>

                  <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <span className="text-sm font-medium text-gray-600">
                      Status:
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-600">
                      Active
                    </span>
                  </div>
                </div>
              </div>

              {/* Description */}
              {selectedScheme.description && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold text-gray-800 border-b border-gray-200 pb-2 mb-3">
                    Description
                  </h3>
                  <div className="p-4 bg-gray-50 rounded-lg">
                    <p className="text-gray-700">
                      {selectedScheme.description}
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-4 mt-6 pt-6 border-t border-gray-200">
                <button
                  onClick={() => {
                    setShowViewModal(false);
                    setSelectedScheme(null);
                  }}
                  className="flex-1 bg-gray-600 hover:bg-gray-700 text-white py-3 rounded-lg font-medium transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    setShowViewModal(false);
                    setSelectedScheme(null);
                    handleEditScheme(selectedScheme);
                  }}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors flex items-center justify-center"
                >
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Scheme
                </button>
                <button
                  onClick={() => {
                    if (
                      window.confirm(
                        "Are you sure you want to delete this scheme?"
                      )
                    ) {
                      handleDeleteScheme(selectedScheme._id);
                      setShowViewModal(false);
                      setSelectedScheme(null);
                    }
                  }}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-medium transition-colors"
                >
                  Delete Scheme
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Scheme Modal */}
      {showEditModal && editingScheme && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                  <Edit size={24} className="mr-2 text-green-600" />
                  Edit Scheme
                </h2>
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingScheme(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6">
              <PointsSchemeForm
                type="purchase"
                scheme={editingScheme}
                masters={{ brands, categories, subcategories }}
                onSaved={async () => {
                  setShowEditModal(false);
                  setEditingScheme(null);
                  await Promise.all([fetchSchemes(currentPage), fetchStats()]);
                }}
                onCancel={() => {
                  setShowEditModal(false);
                  setEditingScheme(null);
                }}
              />
            </div>
          </div>
        </div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f5f9;
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #cbd5e1;
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
    </div>
  );
};

export default PurchasingPoints;
