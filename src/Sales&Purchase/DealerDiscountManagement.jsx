import React, { useState, useCallback, useMemo, useEffect } from "react";
import RefreshButton from "../Components/RefreshButton.jsx";
import * as XLSX from "xlsx";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  Filter,
  Download,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Star,
  Sparkles,
  Heart,
  X,
  Lock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import apiService from "../services/api";
import { useAuth } from "../Context/AuthContext";
import { matchesProductSearch } from "../utils/productSearch.js";

// Date formatting helper - DD/MM/YYYY format
const formatDate = (date) => {
  if (!date) return "";
  const d = new Date(date);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

// Konami Code Easter Egg Hook
const useKonamiCode = (callback) => {
  const konamiCode = [
    "ArrowUp",
    "ArrowUp",
    "ArrowDown",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
    "KeyB",
    "KeyA",
  ];
  const [sequence, setSequence] = useState([]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const newSequence = [...sequence, event.code];

      if (newSequence.length > konamiCode.length) {
        newSequence.shift();
      }

      setSequence(newSequence);

      if (JSON.stringify(newSequence) === JSON.stringify(konamiCode)) {
        callback();
        setSequence([]);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sequence, callback]);
};

// Floating hearts animation component
const FloatingHearts = () => {
  const hearts = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    left: Math.random() * 100,
    delay: Math.random() * 3,
    duration: 3 + Math.random() * 2,
  }));

  return (
    <div className="fixed inset-0 z-50 overflow-hidden pointer-events-none">
      {hearts.map((heart) => (
        <div
          key={heart.id}
          className="absolute text-red-500 animate-bounce"
          style={{
            left: `${heart.left}%`,
            animationDelay: `${heart.delay}s`,
            animationDuration: `${heart.duration}s`,
            bottom: "-20px",
          }}
        >
          <Heart size={20} fill="currentColor" />
        </div>
      ))}
    </div>
  );
};

// Approval Modal
const ApprovalModal = ({ mapping, onClose, onApprove }) => {
  const [action, setAction] = useState("approve");
  const [approvalRemarks, setApprovalRemarks] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = useCallback(async () => {
    setLoading(true);
    try {
      await onApprove(mapping._id, action, approvalRemarks);
      onClose();
    } catch (error) {
      console.error("Approval error:", error);
    } finally {
      setLoading(false);
    }
  }, [mapping._id, action, approvalRemarks, onApprove, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="w-full max-w-md p-6 bg-white rounded-lg">
        <h3 className="mb-4 text-lg font-semibold">
          {action === "approve" ? "Approve" : "Reject"} Discount Mapping
        </h3>

        <div className="space-y-4">
          <div className="p-3 rounded bg-gray-50">
            <p>
              <strong>Target Type:</strong>{" "}
              <span className="capitalize">{mapping.targetType}</span>
            </p>
            {mapping.product && (
              <p>
                <strong>Product:</strong> {mapping.product?.itemName}
              </p>
            )}
            {mapping.brand && (
              <p>
                <strong>Brand:</strong> {mapping.brand?.name}
              </p>
            )}
            {mapping.category && (
              <p>
                <strong>Category:</strong> {mapping.category?.name}
              </p>
            )}
            {mapping.subcategory && (
              <p>
                <strong>Subcategory:</strong> {mapping.subcategory?.name}
              </p>
            )}
            <p>
              <strong>Discount Type:</strong> {mapping.discountType}
            </p>
            {mapping.discountType === "direct" && (
              <p>
                <strong>Direct Discount:</strong>{" "}
                {mapping.directDiscountPercentage}%
              </p>
            )}
            {mapping.discountType === "both" && (
              <>
                <p>
                  <strong>Direct Discount:</strong>{" "}
                  {mapping.directDiscountPercentage}%
                </p>
                <p>
                  <strong>Additional Levels:</strong>
                  <ul className="ml-4 list-disc">
                    {mapping.levels?.map((level, index) => (
                      <li key={index}>
                        {level.levelName}: {level.discountPercentage}%
                      </li>
                    ))}
                  </ul>
                </p>
              </>
            )}
            {mapping.discountType === "level_based" && (
              <p>
                <strong>Levels:</strong>
                <ul className="ml-4 list-disc">
                  {mapping.levels?.map((level, index) => (
                    <li key={index}>
                      {level.levelName}: {level.discountPercentage}%
                    </li>
                  ))}
                </ul>
              </p>
            )}
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Action *
            </label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="approve">Approve</option>
              <option value="reject">Reject</option>
            </select>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Remarks {action === "reject" ? "*" : "(Optional)"}
            </label>
            <textarea
              rows="3"
              placeholder="Enter approval/rejection remarks..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={approvalRemarks}
              onChange={(e) => setApprovalRemarks(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end mt-6 space-x-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || (action === "reject" && !approvalRemarks)}
            className={`px-4 py-2 rounded-lg text-white ${
              action === "approve"
                ? "bg-green-600 hover:bg-green-700"
                : "bg-red-600 hover:bg-red-700"
            } disabled:opacity-50`}
          >
            {loading
              ? "Processing..."
              : action === "approve"
              ? "Approve"
              : "Reject"}
          </button>
        </div>
      </div>
    </div>
  );
};

// View Details Modal
const ViewModal = ({ mapping, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-lg shadow-xl">
        {/* Header - Fixed */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Discount Mapping Details</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content - Scrollable */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
          <div className="space-y-6">
            {/* Basic Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-blue-50 rounded-lg">
                <label className="block text-sm font-medium text-blue-700 mb-1">
                  Mapping Type
                </label>
                <p className="text-lg font-semibold text-blue-900 capitalize">{mapping.mappingType}</p>
              </div>
              <div className="p-4 bg-purple-50 rounded-lg">
                <label className="block text-sm font-medium text-purple-700 mb-1">
                  Target Type
                </label>
                <p className="text-lg font-semibold text-purple-900 capitalize">{mapping.targetType}</p>
              </div>
            </div>

            {/* Target Information */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="text-md font-semibold text-gray-800 mb-3">Target Information</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mapping.product && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Product
                    </label>
                    <p className="text-gray-900 font-medium">{mapping.product?.itemName}</p>
                    {mapping.product?.productCode && (
                      <p className="text-sm text-gray-500">Code: {mapping.product.productCode}</p>
                    )}
                  </div>
                )}
                {mapping.brand && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Brand
                    </label>
                    <p className="text-gray-900 font-medium">{mapping.brand?.name}</p>
                  </div>
                )}
                {mapping.category && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Category
                    </label>
                    <p className="text-gray-900 font-medium">{mapping.category?.name}</p>
                  </div>
                )}
                {mapping.subcategory && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Subcategory
                    </label>
                    <p className="text-gray-900 font-medium">{mapping.subcategory?.name}</p>
                  </div>
                )}
                {mapping.extendedSubcategory1 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Extended Level 1
                    </label>
                    <p className="text-gray-900 font-medium">{mapping.extendedSubcategory1?.name}</p>
                  </div>
                )}
                {mapping.extendedSubcategory2 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Extended Level 2
                    </label>
                    <p className="text-gray-900 font-medium">{mapping.extendedSubcategory2?.name}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Validity Period */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-green-50 rounded-lg">
                <label className="block text-sm font-medium text-green-700 mb-1">
                  Valid From
                </label>
                <p className="text-lg font-semibold text-green-900">{formatDate(mapping.validFrom)}</p>
              </div>
              <div className="p-4 bg-red-50 rounded-lg">
                <label className="block text-sm font-medium text-red-700 mb-1">
                  Valid To
                </label>
                <p className="text-lg font-semibold text-red-900">{formatDate(mapping.validTo)}</p>
              </div>
            </div>

            {/* Sales discount caps */}
            {mapping.mappingType === "sales" && (() => {
              const effectiveMasterCap = mapping.masterDiscountCap ?? mapping.maxDiscountPercentage;
              const combinedLevelCap = mapping.combinedLevelDiscountCap ?? mapping.maxDiscountPercentage;
              const supportsLevels = mapping.discountType === "level_based" || mapping.discountType === "both";
              return (
                <div className={`grid grid-cols-1 gap-4 ${supportsLevels ? "md:grid-cols-2" : ""}`}>
                  <div className={`p-4 border rounded-lg ${effectiveMasterCap == null ? "bg-gray-50 border-gray-200" : "bg-red-50 border-red-200"}`}>
                    <label className={`block text-sm font-medium mb-1 ${effectiveMasterCap == null ? "text-gray-700" : "text-red-700"}`}>
                      Master Effective Discount Cap
                    </label>
                    <p className={`text-2xl font-bold ${effectiveMasterCap == null ? "text-gray-700" : "text-red-900"}`}>
                      {effectiveMasterCap == null ? "Not set" : `${effectiveMasterCap}%`}
                    </p>
                    <p className={`mt-1 text-xs ${effectiveMasterCap == null ? "text-gray-600" : "text-red-700"}`}>
                      Maximum actual reducing-basis result including direct discount, every selected level, and dealer extra
                    </p>
                  </div>
                  {supportsLevels && (
                    <div className={`p-4 border rounded-lg ${combinedLevelCap == null ? "bg-gray-50 border-gray-200" : "bg-amber-50 border-amber-200"}`}>
                      <label className={`block text-sm font-medium mb-1 ${combinedLevelCap == null ? "text-gray-700" : "text-amber-700"}`}>
                        Combined Selected-Level Discount Cap
                      </label>
                      <p className={`text-2xl font-bold ${combinedLevelCap == null ? "text-gray-700" : "text-amber-900"}`}>
                        {combinedLevelCap == null ? "Not set" : `${combinedLevelCap}%`}
                      </p>
                      <p className={`mt-1 text-xs ${combinedLevelCap == null ? "text-gray-600" : "text-amber-700"}`}>
                        Arithmetic sum of selected level discounts only; direct and dealer extra are excluded
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Discount Details */}
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Discount Configuration
              </label>

              {mapping.mappingType === "purchase" ? (
                // Purchase Discount Configuration
                <div className="space-y-3">
                  {/* Description */}
                  {mapping.description && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <label className="block text-sm font-medium text-blue-700 mb-1">
                        Description
                      </label>
                      <p className="text-gray-900">{mapping.description}</p>
                    </div>
                  )}

                  {/* Suppliers */}
                  {mapping.suppliers && mapping.suppliers.length > 0 && (
                    <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                      <label className="block text-sm font-medium text-green-700 mb-2">
                        Applicable Suppliers
                      </label>
                      <div className="space-y-1">
                        {mapping.suppliers.map((supplier, index) => (
                          <div key={index} className="flex items-center justify-between p-2 bg-white rounded border">
                            <span className="font-medium text-gray-700">{supplier.name}</span>
                            {supplier.code && (
                              <span className="text-sm text-gray-500">Code: {supplier.code}</span>
                            )}
                          </div>
                        ))}
                      </div>
                      <p className="text-sm text-green-600 mt-2">
                        Discount applies to purchases from these suppliers
                      </p>
                    </div>
                  )}

                  {/* Direct Discount */}
                  {mapping.directDiscountPercentage > 0 && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-blue-700">Direct Discount:</span>
                        <span className="text-xl font-bold text-blue-900">
                          {mapping.directDiscountPercentage}%
                        </span>
                      </div>
                      <p className="text-sm text-blue-600 mt-1">
                        Applied automatically to purchase orders
                      </p>
                    </div>
                  )}

                  {/* Floating Discount */}
                  {mapping.floatingDiscountEnabled && (
                    <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                      <div className="flex justify-between items-center mb-2">
                        <span className="font-medium text-purple-700">Floating Discount:</span>
                        <span className="text-lg font-bold text-purple-900">
                          {mapping.floatingDiscountMin}% - {mapping.floatingDiscountMax}%
                        </span>
                      </div>
                      <p className="text-sm text-purple-600">
                        Users can apply flexible discount within this range during supplier invoice creation
                      </p>
                    </div>
                  )}

                  {/* Summary */}
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <span className="font-medium text-gray-700">Configuration Type:</span>{" "}
                    <span className="capitalize font-semibold text-gray-900">Purchase Discount</span>
                    <p className="text-sm text-gray-600 mt-1">
                      Simplified discount structure for supplier purchases
                    </p>
                  </div>
                </div>
              ) : (
                // Sales Discount Configuration (existing)
                <div className="space-y-3">
                  <div className="p-3 bg-gray-50 rounded-lg">
                    <span className="font-medium text-gray-700">Type:</span>{" "}
                    <span className="capitalize font-semibold text-gray-900">{mapping.discountType}</span>
                  </div>

                  {mapping.discountType === "direct" && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <div className="flex justify-between items-center">
                        <span className="font-medium text-blue-700">Direct Discount:</span>
                        <span className="text-xl font-bold text-blue-900">
                          {mapping.directDiscountPercentage}%
                        </span>
                      </div>
                      <p className="text-sm text-blue-600 mt-1">Applied automatically to all qualifying orders</p>
                    </div>
                  )}

                  {mapping.discountType === "both" && (
                    <>
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex justify-between items-center">
                          <span className="font-medium text-green-700">
                            Direct Discount (Auto-Applied):
                          </span>
                          <span className="text-xl font-bold text-green-900">
                            {mapping.directDiscountPercentage}%
                          </span>
                        </div>
                        <p className="text-sm text-green-600 mt-1">Applied automatically to all qualifying orders</p>
                      </div>
                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <span className="font-medium text-blue-700 block mb-2">
                          Additional Level-Based Discounts:
                        </span>
                        <div className="space-y-2">
                          {mapping.levels?.map((level, index) => (
                            <div key={index} className="flex justify-between items-center p-2 bg-white rounded border">
                              <span className="font-medium text-gray-700">{level.levelName}</span>
                              <span className="font-bold text-blue-900">{level.discountPercentage}%</span>
                            </div>
                          ))}
                        </div>
                        <p className="text-sm text-blue-600 mt-2">User can select additional discount level during sales order</p>
                      </div>
                    </>
                  )}

                  {mapping.discountType === "level_based" && (
                    <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                      <span className="font-medium text-purple-700 block mb-2">Level-Based Discounts:</span>
                      <div className="space-y-2">
                        {mapping.levels?.map((level, index) => (
                          <div key={index} className="flex justify-between items-center p-2 bg-white rounded border">
                            <span className="font-medium text-gray-700">{level.levelName}</span>
                            <span className="font-bold text-purple-900">{level.discountPercentage}%</span>
                          </div>
                        ))}
                      </div>
                      <p className="text-sm text-purple-600 mt-2">User selects discount level during sales order</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Status and Approval */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status
                </label>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                    mapping.status === "Approved"
                      ? "bg-green-100 text-green-800"
                      : mapping.status === "Pending Approval"
                      ? "bg-yellow-100 text-yellow-800"
                      : "bg-red-100 text-red-800"
                  }`}
                >
                  {mapping.status}
                </span>
              </div>

              {mapping.remarks && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Remarks
                  </label>
                  <p className="text-gray-900 bg-gray-50 p-2 rounded">{mapping.remarks}</p>
                </div>
              )}
            </div>

            {/* Creation and Approval Information */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="text-md font-semibold text-gray-800 mb-3">Audit Information</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Created By
                  </label>
                  <p className="text-gray-900 font-medium">{mapping.createdBy?.name || 'Unknown'}</p>
                  <p className="text-sm text-gray-500">{formatDate(mapping.createdAt)}</p>
                </div>

                {mapping.approvedBy && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Approved By
                    </label>
                    <p className="text-gray-900 font-medium">{mapping.approvedBy?.name}</p>
                    <p className="text-sm text-gray-500">{formatDate(mapping.approvedDate)}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer - Fixed */}
        <div className="flex justify-end p-6 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="px-6 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

// Confirmation Modal
const ConfirmationModal = ({
  isOpen,
  onClose,
  onSubmit,
  formData,
  brands,
  categories,
  subcategories,
}) => {
  if (!isOpen) return null;

  const selectedBrand = brands.find((b) => b._id === formData.brand);
  const selectedCategory = categories.find((c) => c._id === formData.category);
  const selectedSubcategory = subcategories.find(
    (s) => s._id === formData.subcategory
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="w-full max-w-lg p-6 bg-white rounded-lg">
        <h3 className="mb-4 text-lg font-semibold">Confirm Submission</h3>

        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-gray-50">
            <h4 className="mb-2 font-medium">Review Your Discount Mapping</h4>

            <div className="space-y-2 text-sm">
              <p>
                <strong>Type:</strong>{" "}
                {formData.mappingType === "sales" ? "Sales" : "Purchase"}{" "}
                Discount Mapping
              </p>
              <p>
                <strong>Brand:</strong> {selectedBrand?.name || "Not selected"}
              </p>
              <p>
                <strong>Category:</strong>{" "}
                {selectedCategory?.name || "Not selected"}
              </p>
              <p>
                <strong>Subcategory:</strong>{" "}
                {selectedSubcategory?.name || "Not selected"}
              </p>
              <p>
                <strong>Valid From:</strong> {formatDate(formData.validFrom)}
              </p>
              <p>
                <strong>Valid To:</strong> {formatDate(formData.validTo)}
              </p>
              <div>
                <strong>Levels:</strong>
                <ul className="ml-4 list-disc">
                  {formData.discountType === "direct" && (
                    <li>Direct: {formData.directDiscountPercentage}%</li>
                  )}
                  {formData.discountType === "both" && (
                    <>
                      <li>Direct: {formData.directDiscountPercentage}%</li>
                      {formData.levels.map((level, index) => (
                        <li key={index}>
                          {level.levelName}: {level.discountPercentage}%
                        </li>
                      ))}
                    </>
                  )}
                  {formData.discountType === "level_based" &&
                    formData.levels.map((level, index) => (
                      <li key={index}>
                        {level.levelName}: {level.discountPercentage}%
                      </li>
                    ))}
                </ul>
              </div>
              {formData.remarks && (
                <p>
                  <strong>Remarks:</strong> {formData.remarks}
                </p>
              )}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-blue-50">
            <p className="text-sm text-blue-800">
              <strong>Note:</strong> This discount mapping will be submitted for
              Super Admin approval. It will only be active after approval.
            </p>
          </div>
        </div>

        <div className="flex justify-end mt-6 space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={onSubmit}
            className="px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            Submit for Approval
          </button>
        </div>
      </div>
    </div>
  );
};

// Level Input Component
const LevelInput = ({
  level,
  discountPercentage,
  onLevelChange,
  onDiscountPercentageChange,
  index,
}) => {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <label className="block mb-2 text-sm font-medium text-gray-700">
          Level {index + 1} *
        </label>
        <input
          type="text"
          placeholder="e.g. Level 1"
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          value={level}
          onChange={(e) => onLevelChange(index, e.target.value)}
        />
      </div>
      <div>
        <label className="block mb-2 text-sm font-medium text-gray-700">
          Discount Percentage *
        </label>
        <div className="relative">
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            placeholder="00"
            className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            value={discountPercentage}
            onChange={(e) => onDiscountPercentageChange(index, e.target.value)}
          />
          <span className="absolute text-gray-500 right-3 top-2">%</span>
        </div>
      </div>
    </div>
  );
};

// Discount Percentage Input Component
const DiscountPercentageInput = ({
  discountPercentage,
  onDiscountPercentageChange,
}) => {
  return (
    <div>
      <label className="block mb-2 text-sm font-medium text-gray-700">
        Discount Percentage *
      </label>
      <div className="relative">
        <input
          type="number"
          min="0"
          max="100"
          step="0.01"
          placeholder="Direct Discount"
          className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          value={discountPercentage}
          onChange={(e) => onDiscountPercentageChange(e.target.value)}
        />
        <span className="absolute text-gray-500 right-3 top-2">%</span>
      </div>
    </div>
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
  searchMatcher,
}) => {
  const filteredOptions = useMemo(
    () =>
      options.filter((option) =>
        searchMatcher
          ? searchMatcher(option, searchValue)
          : option.name?.toLowerCase().includes(searchValue.toLowerCase()) ||
            option.itemName?.toLowerCase().includes(searchValue.toLowerCase()) ||
            option.productCode?.toLowerCase().includes(searchValue.toLowerCase())
      ),
    [options, searchValue, searchMatcher]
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
      onSearchChange(option.name || option.itemName);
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
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
                className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-gray-900">
                      {option.name || option.itemName}
                    </div>
                    {option.description && (
                      <div className="text-sm text-gray-500">
                        {option.description}
                      </div>
                    )}
                    {option.productCode && (
                      <div className="text-sm text-gray-500">
                        {option.productCode}
                      </div>
                    )}
                  </div>
                  {(option.code || option.productCode) && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {option.code || option.productCode}
                    </span>
                  )}
                </div>
              </button>
            ))
          ) : (
            <div className="px-3 py-2 text-gray-500 text-center">
              No options found
            </div>
          )}
        </div>
      )}

      {/* Show selected value below the input */}
      {value && (
        <div className="mt-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
            {options.find((opt) => opt._id === value)?.name ||
              options.find((opt) => opt._id === value)?.itemName}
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

// Separate DiscountMappingForm component
const DiscountMappingForm = ({
  formData,
  onInputChange,
  onCancel,
  onSubmit,
  isEditing,
  mappingToEdit,
  brands,
  categories,
  subcategories,
  extendedSubcategories,
  products,
  suppliers,
  loading,
  // Search states
  brandSearch,
  setBrandSearch,
  categorySearch,
  setCategorySearch,
  subcategorySearch,
  setSubcategorySearch,
  extendedSubcategorySearch,
  setExtendedSubcategorySearch,
  extendedSubcategory2Search,
  setExtendedSubcategory2Search,
  productSearch,
  setProductSearch,
  // Dropdown visibility states
  showBrandDropdown,
  setShowBrandDropdown,
  showCategoryDropdown,
  setShowCategoryDropdown,
  showSubcategoryDropdown,
  setShowSubcategoryDropdown,
  showExtendedSubcategoryDropdown,
  setShowExtendedSubcategoryDropdown,
  showExtendedSubcategory2Dropdown,
  setShowExtendedSubcategory2Dropdown,
  showProductDropdown,
  setShowProductDropdown,
}) => {
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [useDirectDiscount, setUseDirectDiscount] = useState(
    formData.levels.length === 1 && !formData.levels[0].levelName
  );

  // Filter categories based on selected brand (brand-first hierarchy)
  const filteredCategories = useMemo(() => {
    if (formData.brand) {
      return categories.filter(
        (cat) =>
          cat.brand === formData.brand ||
          (cat.brand && cat.brand._id === formData.brand)
      );
    }
    return categories; // Show all categories if no brand selected
  }, [categories, formData.brand]);

  // Filter subcategories based on selected brand and category (brand-first hierarchy)
  const filteredSubcategories = useMemo(() => {
    if (formData.brand && formData.category) {
      return subcategories.filter(
        (sub) =>
          (sub.brand === formData.brand || (sub.brand && sub.brand._id === formData.brand)) &&
          (sub.category === formData.category ||
            (sub.category && sub.category._id === formData.category))
      );
    } else if (formData.brand) {
      return subcategories.filter(
        (sub) =>
          sub.brand === formData.brand || (sub.brand && sub.brand._id === formData.brand)
      );
    }
    return []; // No subcategories if no brand selected
  }, [subcategories, formData.brand, formData.category]);

  // Filter extended subcategories based on selected brand, category, and subcategory (brand-first hierarchy)
  const filteredExtendedSubcategories = useMemo(() => {
    console.log('🔍 Filtering Extended Level 1 Subcategories:');
    console.log(`   Total Extended Subcategories: ${extendedSubcategories.length}`);
    console.log(`   Selected Brand: ${formData.brand}`);
    console.log(`   Selected Category: ${formData.category}`);
    console.log(`   Selected Subcategory: ${formData.subcategory}`);

    if (formData.brand && formData.category && formData.subcategory) {
      const filtered = extendedSubcategories.filter(
        (ext) => {
          // Add null checks to prevent errors
          const brandMatch = (ext.brand === formData.brand || (ext.brand && ext.brand._id === formData.brand));
          const categoryMatch = (ext.category === formData.category || (ext.category && ext.category._id === formData.category));
          const subcategoryMatch = (ext.subcategory === formData.subcategory || (ext.subcategory && ext.subcategory._id === formData.subcategory));
          const levelMatch = ext.level === 1;

          const matches = brandMatch && categoryMatch && subcategoryMatch && levelMatch;

          if (matches) {
            console.log(`   ✅ Match: ${ext.name} (Level ${ext.level})`);
          }

          return matches;
        }
      );

      console.log(`   📊 Filtered Results: ${filtered.length} matches`);
      return filtered;
    }
    console.log('   ⚠️  Hierarchy not complete, returning empty array');
    return []; // No extended subcategories if hierarchy not complete
  }, [extendedSubcategories, formData.brand, formData.category, formData.subcategory]);

  // Filter extended subcategories level 2 based on selected extended level 1
  const filteredExtendedSubcategories2 = useMemo(() => {
    if (formData.brand && formData.category && formData.subcategory && formData.extendedSubcategory1) {
      return extendedSubcategories.filter(
        (ext) => {
          // Add null checks to prevent errors
          const brandMatch = (ext.brand === formData.brand || (ext.brand && ext.brand._id === formData.brand));
          const categoryMatch = (ext.category === formData.category || (ext.category && ext.category._id === formData.category));
          const subcategoryMatch = (ext.subcategory === formData.subcategory || (ext.subcategory && ext.subcategory._id === formData.subcategory));
          const parentMatch = (ext.parentExtendedSubcategory === formData.extendedSubcategory1 || (ext.parentExtendedSubcategory && ext.parentExtendedSubcategory._id === formData.extendedSubcategory1));
          const levelMatch = ext.level === 2;

          return brandMatch && categoryMatch && subcategoryMatch && parentMatch && levelMatch;
        }
      );
    }
    return []; // No level 2 extended subcategories if level 1 not selected
  }, [extendedSubcategories, formData.brand, formData.category, formData.subcategory, formData.extendedSubcategory1]);

  // Filter products based on selected brand, category, and subcategory (brand-first hierarchy)
  const filteredProducts = useMemo(() => {
    let filtered = products;

    if (formData.brand) {
      filtered = filtered.filter(
        (product) =>
          product.brand === formData.brand ||
          (product.brand && product.brand._id === formData.brand)
      );
    }

    if (formData.category) {
      filtered = filtered.filter(
        (product) =>
          product.category === formData.category ||
          (product.category && product.category._id === formData.category)
      );
    }

    if (formData.subcategory) {
      filtered = filtered.filter(
        (product) =>
          product.subcategory === formData.subcategory ||
          (product.subcategory && product.subcategory._id === formData.subcategory)
      );
    }

    return filtered;
  }, [products, formData.brand, formData.category, formData.subcategory]);

  const handleSubmit = () => {
    setShowConfirmation(true);
  };

  const handleConfirmSubmit = () => {
    setShowConfirmation(false);
    onSubmit();
  };

  const handleLevelChange = (index, value) => {
    const newLevels = [...formData.levels];
    const formattedValue =
      value && !value.toLowerCase().startsWith("level")
        ? `Level ${value}`
        : value;
    newLevels[index] = { ...newLevels[index], levelName: formattedValue };
    onInputChange("levels", newLevels);
  };

  const handleDiscountPercentageChange = (index, value) => {
    const newLevels = [...formData.levels];
    newLevels[index] = {
      ...newLevels[index],
      discountPercentage: parseFloat(value) || 0,
    };
    onInputChange("levels", newLevels);
  };

  const toggleDirectDiscount = () => {
    setUseDirectDiscount(!useDirectDiscount);
    if (!useDirectDiscount) {
      onInputChange("levels", [{ levelName: "", discountPercentage: "" }]);
    }
  };

  const addLevel = () => {
    onInputChange("levels", [
      ...formData.levels,
      { levelName: "", discountPercentage: "" },
    ]);
  };

  const removeLevel = (index) => {
    const newLevels = formData.levels.filter((_, i) => i !== index);
    onInputChange(
      "levels",
      newLevels.length > 0 ? newLevels : [{ levelName: "", discountPercentage: "" }]
    );
  };

  const handleBrandChange = (brandId) => {
    onInputChange("brand", brandId);
    // Clear category, subcategory, and product when brand changes (brand-first hierarchy)
    onInputChange("category", "");
    onInputChange("subcategory", "");
    onInputChange("product", "");
    // Clear search states
    setCategorySearch("");
    setSubcategorySearch("");
    setProductSearch("");
    setShowCategoryDropdown(false);
    setShowSubcategoryDropdown(false);
    setShowProductDropdown(false);
  };

  const handleCategoryChange = (categoryId) => {
    onInputChange("category", categoryId);
    // Clear subcategory and product when category changes (keep brand)
    onInputChange("subcategory", "");
    onInputChange("product", "");
    // Clear search states
    setSubcategorySearch("");
    setProductSearch("");
    setShowSubcategoryDropdown(false);
    setShowProductDropdown(false);
  };

  const handleSubcategoryChange = (subcategoryId) => {
    onInputChange("subcategory", subcategoryId);
    // Clear product when subcategory changes (keep brand and category)
    onInputChange("product", "");
    // Clear search states
    setProductSearch("");
    setShowProductDropdown(false);
  };

  return (
    <>
      <div className="p-6 bg-white border rounded-lg shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {isEditing ? "Edit" : "Add New"}{" "}
              {formData.mappingType === "sales" ? "Sales" : "Purchase"} Discount
              Mapping
            </h2>
            {isEditing && formData.discountName && (
              <p className="text-sm text-gray-600 mt-1">
                Editing: <span className="font-medium">{formData.discountName}</span>
              </p>
            )}
          </div>
          <button
            onClick={onCancel}
            className="text-gray-500 hover:text-gray-700"
            disabled={loading}
          >
            ← Back to List
          </button>
        </div>

        <div className="space-y-6">
          {/* Current Configuration Summary - Only show when editing */}
          {isEditing && (
            <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
              <div className="flex items-center mb-3">
                <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <h3 className="text-lg font-medium text-blue-800">Current Configuration</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
                <div className="bg-white p-3 rounded border">
                  <div className="font-medium text-gray-700 mb-1">Mapping Type</div>
                  <div className="text-blue-600 capitalize">{formData.mappingType} Discount</div>
                </div>
                <div className="bg-white p-3 rounded border">
                  <div className="font-medium text-gray-700 mb-1">Target Type</div>
                  <div className="text-blue-600 capitalize">{formData.targetType}</div>
                </div>
                <div className="bg-white p-3 rounded border">
                  <div className="font-medium text-gray-700 mb-1">Discount Name</div>
                  <div className="text-blue-600">{formData.discountName || 'Not set'}</div>
                </div>
                {formData.mappingType === "purchase" && formData.directDiscountPercentage > 0 && (
                  <div className="bg-white p-3 rounded border">
                    <div className="font-medium text-gray-700 mb-1">Direct Discount</div>
                    <div className="text-green-600 font-semibold">{formData.directDiscountPercentage}%</div>
                  </div>
                )}
                {formData.mappingType === "purchase" && formData.floatingDiscountEnabled && (
                  <div className="bg-white p-3 rounded border">
                    <div className="font-medium text-gray-700 mb-1">Floating Discount</div>
                    <div className="text-purple-600 font-semibold">{formData.floatingDiscountMin}% - {formData.floatingDiscountMax}%</div>
                  </div>
                )}
                {formData.mappingType === "purchase" && formData.suppliers && formData.suppliers.length > 0 && (
                  <div className="bg-white p-3 rounded border">
                    <div className="font-medium text-gray-700 mb-1">Suppliers</div>
                    <div className="text-indigo-600 text-xs">
                      {formData.suppliers.map(supplierId =>
                        suppliers.find(s => s._id === supplierId)?.name || 'Unknown'
                      ).join(', ')}
                    </div>
                  </div>
                )}
                <div className="bg-white p-3 rounded border">
                  <div className="font-medium text-gray-700 mb-1">Validity</div>
                  <div className="text-orange-600">{formatDate(formData.validFrom)} to {formatDate(formData.validTo)}</div>
                </div>
              </div>
              <div className="mt-3 text-xs text-blue-600 bg-blue-100 p-2 rounded">
                💡 You can modify any of these settings below. Changes will be saved when you submit the form.
              </div>
            </div>
          )}

          {/* Mapping Type Selection */}
          <div>
            <label className="block mb-3 text-sm font-medium text-gray-700">
              Discount Mapping Type *
            </label>
            <div className="flex space-x-6">
              <label className="flex items-center">
                <input
                  type="radio"
                  name="mappingType"
                  value="sales"
                  checked={formData.mappingType === "sales"}
                  onChange={(e) => onInputChange("mappingType", e.target.value)}
                  className="mr-2"
                  disabled={isEditing || loading}
                />
                <span>Sales Discount Mapping</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="mappingType"
                  value="purchase"
                  checked={formData.mappingType === "purchase"}
                  onChange={(e) => onInputChange("mappingType", e.target.value)}
                  className="mr-2"
                  disabled={isEditing || loading}
                />
                <span>Purchase Discount Mapping</span>
              </label>
            </div>
          </div>

          {/* Discount Name */}
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Discount Name *
            </label>
            <input
              type="text"
              placeholder="e.g., Summer Sale 2026, Bulk Purchase Discount"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={formData.discountName}
              onChange={(e) => onInputChange("discountName", e.target.value)}
              disabled={loading}
            />
          </div>

          {/* Sales discount master cap */}
          {formData.mappingType === "sales" && (
            <div className="p-4 border border-red-200 rounded-lg bg-red-50">
              <label className="block mb-2 text-sm font-medium text-red-900">
                Master Effective Discount Cap *
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  required
                  placeholder="Required effective cap"
                  className="w-full px-3 py-2 pr-8 border border-red-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                  value={formData.masterDiscountCap}
                  onChange={(e) => onInputChange("masterDiscountCap", e.target.value)}
                  disabled={loading}
                />
                <span className="absolute text-gray-500 right-3 top-2">%</span>
              </div>
              <p className="mt-2 text-xs text-red-800">
                Maximum actual reducing-basis result including direct discount, every selected level, and dealer extra.
              </p>
            </div>
          )}

          {/* Target Type Selection - NEW */}
          <div>
            <label className="block mb-3 text-sm font-medium text-gray-700">
              Apply Discount To *{" "}
              <span className="text-xs text-gray-500">
                (Select ONE target type)
              </span>
            </label>

            {/* Show Current Selection When Editing */}
            {isEditing && (
              <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center mb-2">
                  <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h4 className="text-sm font-medium text-blue-800">Currently Selected</h4>
                </div>
                <div className="text-sm text-blue-700">
                  <div className="mb-1">
                    <span className="font-medium">Target Type:</span> <span className="capitalize">{formData.targetType}</span>
                  </div>
                  {formData.brand && (
                    <div className="mb-1">
                      <span className="font-medium">Brand:</span> {brands.find(b => b._id === formData.brand)?.name || 'Unknown'}
                    </div>
                  )}
                  {formData.category && (
                    <div className="mb-1">
                      <span className="font-medium">Category:</span> {categories.find(c => c._id === formData.category)?.name || 'Unknown'}
                    </div>
                  )}
                  {formData.subcategory && (
                    <div className="mb-1">
                      <span className="font-medium">Subcategory:</span> {subcategories.find(s => s._id === formData.subcategory)?.name || 'Unknown'}
                    </div>
                  )}
                  {formData.extendedSubcategory1 && (
                    <div className="mb-1">
                      <span className="font-medium">Extended Level 1:</span> {extendedSubcategories.find(e => e._id === formData.extendedSubcategory1)?.name || 'Unknown'}
                    </div>
                  )}
                  {formData.extendedSubcategory2 && (
                    <div className="mb-1">
                      <span className="font-medium">Extended Level 2:</span> {extendedSubcategories.find(e => e._id === formData.extendedSubcategory2)?.name || 'Unknown'}
                    </div>
                  )}
                  {formData.product && (
                    <div className="mb-1">
                      <span className="font-medium">Product:</span> {products.find(p => p._id === formData.product)?.itemName || 'Unknown'}
                    </div>
                  )}
                  {formData.mappingType === "purchase" && formData.suppliers && formData.suppliers.length > 0 && (
                    <div className="mb-1">
                      <span className="font-medium">Suppliers:</span> {formData.suppliers.map(supplierId =>
                        suppliers.find(s => s._id === supplierId)?.name || 'Unknown'
                      ).join(', ')}
                    </div>
                  )}
                  <div className="mt-2 text-xs text-blue-600">
                    💡 You can change the target type and selection below if needed
                  </div>
                </div>
              </div>
            )}


            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <label
                className={`flex items-start p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  formData.targetType === "brand"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="radio"
                  name="targetType"
                  value="brand"
                  checked={formData.targetType === "brand"}
                  onChange={(e) => {
                    onInputChange("targetType", e.target.value);
                    onInputChange("category", "");
                    onInputChange("subcategory", "");
                    onInputChange("extendedSubcategory1", "");
                    onInputChange("extendedSubcategory2", "");
                    onInputChange("product", "");
                  }}
                  className="mr-2 mt-1"
                  disabled={loading}
                />
                <div>
                  <div className="font-medium text-gray-900">Brand</div>
                  <div className="text-xs text-gray-500 mt-1">
                    All products of brand (Highest Level)
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  formData.targetType === "category"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="radio"
                  name="targetType"
                  value="category"
                  checked={formData.targetType === "category"}
                  onChange={(e) => {
                    onInputChange("targetType", e.target.value);
                    onInputChange("subcategory", "");
                    onInputChange("brand", "");
                    onInputChange("extendedSubcategory1", "");
                    onInputChange("extendedSubcategory2", "");
                    onInputChange("product", "");
                  }}
                  className="mr-2 mt-1"
                  disabled={loading}
                />
                <div>
                  <div className="font-medium text-gray-900">Category</div>
                  <div className="text-xs text-gray-500 mt-1">
                    All products in brand's category
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  formData.targetType === "subcategory"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="radio"
                  name="targetType"
                  value="subcategory"
                  checked={formData.targetType === "subcategory"}
                  onChange={(e) => {
                    onInputChange("targetType", e.target.value);
                    onInputChange("category", "");
                    onInputChange("brand", "");
                    onInputChange("extendedSubcategory1", "");
                    onInputChange("extendedSubcategory2", "");
                    onInputChange("product", "");
                  }}
                  className="mr-2 mt-1"
                  disabled={loading}
                />
                <div>
                  <div className="font-medium text-gray-900">Subcategory</div>
                  <div className="text-xs text-gray-500 mt-1">
                    All products in brand's subcategory
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  formData.targetType === "extendedSubcategory1"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="radio"
                  name="targetType"
                  value="extendedSubcategory1"
                  checked={formData.targetType === "extendedSubcategory1"}
                  onChange={(e) => {
                    onInputChange("targetType", e.target.value);
                    onInputChange("category", "");
                    onInputChange("subcategory", "");
                    onInputChange("brand", "");
                    onInputChange("extendedSubcategory2", "");
                    onInputChange("product", "");
                  }}
                  className="mr-2 mt-1"
                  disabled={loading}
                />
                <div>
                  <div className="font-medium text-gray-900">Extended Level 1</div>
                  <div className="text-xs text-gray-500 mt-1">
                    All products in extended level 1
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  formData.targetType === "extendedSubcategory2"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="radio"
                  name="targetType"
                  value="extendedSubcategory2"
                  checked={formData.targetType === "extendedSubcategory2"}
                  onChange={(e) => {
                    onInputChange("targetType", e.target.value);
                    onInputChange("category", "");
                    onInputChange("subcategory", "");
                    onInputChange("brand", "");
                    onInputChange("extendedSubcategory1", "");
                    onInputChange("product", "");
                  }}
                  className="mr-2 mt-1"
                  disabled={loading}
                />
                <div>
                  <div className="font-medium text-gray-900">Extended Level 2</div>
                  <div className="text-xs text-gray-500 mt-1">
                    All products in extended level 2
                  </div>
                </div>
              </label>

              <label
                className={`flex items-start p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  formData.targetType === "product"
                    ? "border-blue-500 bg-blue-50"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                }`}
              >
                <input
                  type="radio"
                  name="targetType"
                  value="product"
                  checked={formData.targetType === "product"}
                  onChange={(e) => {
                    onInputChange("targetType", e.target.value);
                    onInputChange("category", "");
                    onInputChange("subcategory", "");
                    onInputChange("brand", "");
                    onInputChange("extendedSubcategory1", "");
                    onInputChange("extendedSubcategory2", "");
                  }}
                  className="mr-2 mt-1"
                  disabled={loading}
                />
                <div>
                  <div className="font-medium text-gray-900">Product</div>
                  <div className="text-xs text-gray-500 mt-1">
                    Specific product only (Lowest Level)
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Conditional Dropdowns based on targetType - BRAND FIRST HIERARCHY */}
          {formData.targetType === "brand" && (
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700">
                Select Brand *{" "}
                <span className="text-xs text-gray-500">
                  (All products of this brand will get discount)
                </span>
              </label>
              <SearchableDropdown
                options={brands}
                value={formData.brand}
                onChange={handleBrandChange}
                placeholder="Search brands..."
                searchValue={brandSearch}
                onSearchChange={setBrandSearch}
                showDropdown={showBrandDropdown}
                setShowDropdown={setShowBrandDropdown}
                disabled={loading}
              />
            </div>
          )}

          {formData.targetType === "category" && (
            <>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  Select Brand *{" "}
                  <span className="text-xs text-gray-500">
                    (First select brand, then category)
                  </span>
                </label>
                <SearchableDropdown
                  options={brands}
                  value={formData.brand}
                  onChange={handleBrandChange}
                  placeholder="Search brands..."
                  searchValue={brandSearch}
                  onSearchChange={setBrandSearch}
                  showDropdown={showBrandDropdown}
                  setShowDropdown={setShowBrandDropdown}
                  disabled={loading}
                />
              </div>
              {formData.brand && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Category *{" "}
                    <span className="text-xs text-gray-500">
                      (All products in this category will get discount)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredCategories}
                    value={formData.category}
                    onChange={handleCategoryChange}
                    placeholder="Search categories..."
                    searchValue={categorySearch}
                    onSearchChange={setCategorySearch}
                    showDropdown={showCategoryDropdown}
                    setShowDropdown={setShowCategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
            </>
          )}

          {formData.targetType === "subcategory" && (
            <>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  Select Brand *{" "}
                  <span className="text-xs text-gray-500">
                    (First select brand)
                  </span>
                </label>
                <SearchableDropdown
                  options={brands}
                  value={formData.brand}
                  onChange={handleBrandChange}
                  placeholder="Search brands..."
                  searchValue={brandSearch}
                  onSearchChange={setBrandSearch}
                  showDropdown={showBrandDropdown}
                  setShowDropdown={setShowBrandDropdown}
                  disabled={loading}
                />
              </div>
              {formData.brand && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Category *{" "}
                    <span className="text-xs text-gray-500">
                      (Then select category)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredCategories}
                    value={formData.category}
                    onChange={handleCategoryChange}
                    placeholder="Search categories..."
                    searchValue={categorySearch}
                    onSearchChange={setCategorySearch}
                    showDropdown={showCategoryDropdown}
                    setShowDropdown={setShowCategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && formData.category && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Subcategory *{" "}
                    <span className="text-xs text-gray-500">
                      (All products in this subcategory will get discount)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredSubcategories}
                    value={formData.subcategory}
                    onChange={handleSubcategoryChange}
                    placeholder="Search subcategories..."
                    searchValue={subcategorySearch}
                    onSearchChange={setSubcategorySearch}
                    showDropdown={showSubcategoryDropdown}
                    setShowDropdown={setShowSubcategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
            </>
          )}

          {formData.targetType === "extendedSubcategory1" && (
            <>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  Select Brand *{" "}
                  <span className="text-xs text-gray-500">
                    (First select brand)
                  </span>
                </label>
                <SearchableDropdown
                  options={brands}
                  value={formData.brand}
                  onChange={handleBrandChange}
                  placeholder="Search brands..."
                  searchValue={brandSearch}
                  onSearchChange={setBrandSearch}
                  showDropdown={showBrandDropdown}
                  setShowDropdown={setShowBrandDropdown}
                  disabled={loading}
                />
              </div>
              {formData.brand && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Category *{" "}
                    <span className="text-xs text-gray-500">
                      (Then select category)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredCategories}
                    value={formData.category}
                    onChange={handleCategoryChange}
                    placeholder="Search categories..."
                    searchValue={categorySearch}
                    onSearchChange={setCategorySearch}
                    showDropdown={showCategoryDropdown}
                    setShowDropdown={setShowCategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && formData.category && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Subcategory *{" "}
                    <span className="text-xs text-gray-500">
                      (Then select subcategory)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredSubcategories}
                    value={formData.subcategory}
                    onChange={handleSubcategoryChange}
                    placeholder="Search subcategories..."
                    searchValue={subcategorySearch}
                    onSearchChange={setSubcategorySearch}
                    showDropdown={showSubcategoryDropdown}
                    setShowDropdown={setShowSubcategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && formData.category && formData.subcategory && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Extended Level 1 *{" "}
                    <span className="text-xs text-gray-500">
                      (All products in this extended level 1 will get discount)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories}
                    value={formData.extendedSubcategory1}
                    onChange={(value) => onInputChange("extendedSubcategory1", value)}
                    placeholder="Search extended level 1..."
                    searchValue={extendedSubcategorySearch}
                    onSearchChange={setExtendedSubcategorySearch}
                    showDropdown={showExtendedSubcategoryDropdown}
                    setShowDropdown={setShowExtendedSubcategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
            </>
          )}

          {formData.targetType === "extendedSubcategory2" && (
            <>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  Select Brand *{" "}
                  <span className="text-xs text-gray-500">
                    (First select brand)
                  </span>
                </label>
                <SearchableDropdown
                  options={brands}
                  value={formData.brand}
                  onChange={handleBrandChange}
                  placeholder="Search brands..."
                  searchValue={brandSearch}
                  onSearchChange={setBrandSearch}
                  showDropdown={showBrandDropdown}
                  setShowDropdown={setShowBrandDropdown}
                  disabled={loading}
                />
              </div>
              {formData.brand && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Category *{" "}
                    <span className="text-xs text-gray-500">
                      (Then select category)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredCategories}
                    value={formData.category}
                    onChange={handleCategoryChange}
                    placeholder="Search categories..."
                    searchValue={categorySearch}
                    onSearchChange={setCategorySearch}
                    showDropdown={showCategoryDropdown}
                    setShowDropdown={setShowCategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && formData.category && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Subcategory *{" "}
                    <span className="text-xs text-gray-500">
                      (Then select subcategory)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredSubcategories}
                    value={formData.subcategory}
                    onChange={handleSubcategoryChange}
                    placeholder="Search subcategories..."
                    searchValue={subcategorySearch}
                    onSearchChange={setSubcategorySearch}
                    showDropdown={showSubcategoryDropdown}
                    setShowDropdown={setShowSubcategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && formData.category && formData.subcategory && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Extended Level 1 *{" "}
                    <span className="text-xs text-gray-500">
                      (First select extended level 1)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories}
                    value={formData.extendedSubcategory1}
                    onChange={(value) => onInputChange("extendedSubcategory1", value)}
                    placeholder="Search extended level 1..."
                    searchValue={extendedSubcategorySearch}
                    onSearchChange={setExtendedSubcategorySearch}
                    showDropdown={showExtendedSubcategoryDropdown}
                    setShowDropdown={setShowExtendedSubcategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && formData.category && formData.subcategory && formData.extendedSubcategory1 && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Extended Level 2 *{" "}
                    <span className="text-xs text-gray-500">
                      (All products in this extended level 2 will get discount)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories2}
                    value={formData.extendedSubcategory2}
                    onChange={(value) => onInputChange("extendedSubcategory2", value)}
                    placeholder="Search extended level 2..."
                    searchValue={extendedSubcategory2Search}
                    onSearchChange={setExtendedSubcategory2Search}
                    showDropdown={showExtendedSubcategory2Dropdown}
                    setShowDropdown={setShowExtendedSubcategory2Dropdown}
                    disabled={loading}
                  />
                </div>
              )}
            </>
          )}

          {formData.targetType === "product" && (
            <>
              <div>
                <label className="block mb-2 text-sm font-medium text-gray-700">
                  Select Brand *{" "}
                  <span className="text-xs text-gray-500">
                    (First select brand to filter products)
                  </span>
                </label>
                <SearchableDropdown
                  options={brands}
                  value={formData.brand}
                  onChange={handleBrandChange}
                  placeholder="Search brands..."
                  searchValue={brandSearch}
                  onSearchChange={setBrandSearch}
                  showDropdown={showBrandDropdown}
                  setShowDropdown={setShowBrandDropdown}
                  disabled={loading}
                />
              </div>
              {formData.brand && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Category{" "}
                    <span className="text-xs text-gray-500">
                      (Optional - to further filter products)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredCategories}
                    value={formData.category}
                    onChange={handleCategoryChange}
                    placeholder="Search categories..."
                    searchValue={categorySearch}
                    onSearchChange={setCategorySearch}
                    showDropdown={showCategoryDropdown}
                    setShowDropdown={setShowCategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Subcategory{" "}
                    <span className="text-xs text-gray-500">
                      (Optional - to further filter products)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredSubcategories}
                    value={formData.subcategory}
                    onChange={handleSubcategoryChange}
                    placeholder="Search subcategories..."
                    searchValue={subcategorySearch}
                    onSearchChange={setSubcategorySearch}
                    showDropdown={showSubcategoryDropdown}
                    setShowDropdown={setShowSubcategoryDropdown}
                    disabled={loading}
                  />
                </div>
              )}
              {formData.brand && (
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Select Product *{" "}
                    <span className="text-xs text-gray-500">
                      (Only this specific product will get discount)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={filteredProducts}
                    value={formData.product}
                    onChange={(value) => onInputChange("product", value)}
                    placeholder="Search products..."
                    searchValue={productSearch}
                    onSearchChange={setProductSearch}
                    showDropdown={showProductDropdown}
                    setShowDropdown={setShowProductDropdown}
                    searchMatcher={matchesProductSearch}
                    disabled={loading}
                  />
                </div>
              )}
            </>
          )}

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700">
                Valid From *
              </label>
              <input
                type="date"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={formData.validFrom}
                onChange={(e) => onInputChange("validFrom", e.target.value)}
                disabled={loading}
              />
              {formData.validFrom && (
                <p className="mt-1 text-xs text-gray-600">
                  Selected: {formatDate(formData.validFrom)}
                </p>
              )}
            </div>
            <div>
              <label className="block mb-2 text-sm font-medium text-gray-700">
                Valid To *
              </label>
              <input
                type="date"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={formData.validTo}
                onChange={(e) => onInputChange("validTo", e.target.value)}
                disabled={loading}
              />
              {formData.validTo && (
                <p className="mt-1 text-xs text-gray-600">
                  Selected: {formatDate(formData.validTo)}
                </p>
              )}
            </div>
          </div>

          {/* Discount Configuration */}
          <div className="p-4 border border-yellow-200 rounded-lg bg-yellow-50">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center">
                <AlertTriangle size={20} className="mr-2 text-yellow-600" />
                <h3 className="font-medium text-yellow-800">
                  {formData.mappingType === "purchase" ? "Purchase Discount Configuration" : "Discount Configuration"}
                </h3>
              </div>
            </div>

            {formData.mappingType === "purchase" ? (
              // Simplified Purchase Discount Configuration
              <div className="space-y-4">
                {console.log('🎯 Rendering PURCHASE discount form, mappingType:', formData.mappingType)}
                {/* Description Field */}
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Description
                  </label>
                  <textarea
                    rows="3"
                    placeholder="Enter description for this purchase discount..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={formData.description || ""}
                    onChange={(e) => onInputChange("description", e.target.value)}
                    disabled={loading}
                  />
                </div>

                {/* Suppliers Selection */}
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Applicable Suppliers
                  </label>
                  <select
                    multiple
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={formData.suppliers || []}
                    onChange={(e) => {
                      const selectedSuppliers = Array.from(e.target.selectedOptions, option => option.value);
                      onInputChange("suppliers", selectedSuppliers);
                    }}
                    disabled={loading}
                    size="4"
                  >
                    {suppliers.map((supplier) => (
                      <option key={supplier._id} value={supplier._id}>
                        {supplier.name} {supplier.code ? `(${supplier.code})` : ''}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-sm text-gray-500">
                    Hold Ctrl/Cmd to select multiple suppliers. Leave empty to apply to all suppliers.
                  </p>
                </div>

                {/* Direct Discount */}
                <div>
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Direct Discount Percentage
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      placeholder="Enter direct discount percentage"
                      className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      value={formData.directDiscountPercentage}
                      onChange={(e) =>
                        onInputChange(
                          "directDiscountPercentage",
                          parseFloat(e.target.value) || 0
                        )
                      }
                      disabled={loading}
                    />
                    <span className="absolute text-gray-500 right-3 top-2">
                      %
                    </span>
                  </div>
                  {formData.directDiscountPercentage > 0 && (
                    <div className="p-2 mt-2 border border-green-200 rounded-md bg-green-50">
                      <p className="text-sm text-green-800">
                        <strong>Direct Discount:</strong>{" "}
                        {formData.directDiscountPercentage}% will be applied automatically in purchase orders
                      </p>
                    </div>
                  )}
                </div>

                {/* Floating Discount */}
                <div>
                  <div className="flex items-center mb-2">
                    <input
                      type="checkbox"
                      id="floatingDiscountEnabled"
                      checked={formData.floatingDiscountEnabled || false}
                      onChange={(e) => onInputChange("floatingDiscountEnabled", e.target.checked)}
                      className="mr-2"
                      disabled={loading}
                    />
                    <label htmlFor="floatingDiscountEnabled" className="text-sm font-medium text-gray-700">
                      Enable Floating Discount
                    </label>
                  </div>

                  {formData.floatingDiscountEnabled && (
                    <div className="grid grid-cols-2 gap-4 mt-3">
                      <div>
                        <label className="block mb-2 text-sm font-medium text-gray-700">
                          Minimum %
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            placeholder="Min %"
                            className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            value={formData.floatingDiscountMin || 0}
                            onChange={(e) =>
                              onInputChange(
                                "floatingDiscountMin",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            disabled={loading}
                          />
                          <span className="absolute text-gray-500 right-3 top-2">%</span>
                        </div>
                      </div>
                      <div>
                        <label className="block mb-2 text-sm font-medium text-gray-700">
                          Maximum %
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            placeholder="Max %"
                            className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            value={formData.floatingDiscountMax || 100}
                            onChange={(e) =>
                              onInputChange(
                                "floatingDiscountMax",
                                parseFloat(e.target.value) || 100
                              )
                            }
                            disabled={loading}
                          />
                          <span className="absolute text-gray-500 right-3 top-2">%</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {formData.floatingDiscountEnabled && (
                    <div className="p-2 mt-2 border border-blue-200 rounded-md bg-blue-50">
                      <p className="text-sm text-blue-800">
                        <strong>Floating Discount:</strong> Users can apply {formData.floatingDiscountMin || 0}% to {formData.floatingDiscountMax || 100}% discount during supplier invoice creation
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              // Original Sales Discount Configuration
              <>
                {console.log('🎯 Rendering SALES discount form, mappingType:', formData.mappingType)}
                {/* Discount Type Selection */}
                <div className="mb-4">
                  <label className="block mb-2 text-sm font-medium text-gray-700">
                    Discount Type *
                  </label>
                  <div className="flex flex-col space-y-3">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="discountType"
                        value="direct"
                        checked={formData.discountType === "direct"}
                        onChange={(e) => {
                          onInputChange("discountType", e.target.value);
                          onInputChange("levels", []);
                        }}
                        className="mr-2"
                        disabled={loading}
                      />
                      <div>
                        <div className="font-medium">Direct Discount Only</div>
                        <div className="text-xs text-gray-600">
                          Fixed percentage, applies automatically
                        </div>
                      </div>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="discountType"
                        value="level_based"
                        checked={formData.discountType === "level_based"}
                        onChange={(e) => {
                          onInputChange("discountType", e.target.value);
                          onInputChange("directDiscountPercentage", 0);
                        }}
                        className="mr-2"
                        disabled={loading}
                      />
                      <div>
                        <div className="font-medium">Level-Based Discount Only</div>
                        <div className="text-xs text-gray-600">
                          Multiple levels, user selects during sales order
                        </div>
                      </div>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        name="discountType"
                        value="both"
                        checked={formData.discountType === "both"}
                        onChange={(e) => {
                          onInputChange("discountType", e.target.value);
                        }}
                        className="mr-2"
                        disabled={loading}
                      />
                      <div>
                        <div className="font-medium text-blue-600">
                          Direct + Level-Based (Both)
                        </div>
                        <div className="text-xs text-gray-600">
                          Direct discount applies automatically + optional extra
                          level-based discount
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                {(formData.discountType === "level_based" || formData.discountType === "both") && (
                  <div className="mb-4 p-4 border border-amber-300 rounded-lg bg-amber-50">
                    <label className="block mb-2 text-sm font-semibold text-amber-900">
                      Combined Selected-Level Discount Cap *
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        required
                        placeholder="Enter maximum combined level discount"
                        className="w-full px-3 py-2 pr-8 border border-amber-300 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                        value={formData.combinedLevelDiscountCap}
                        onChange={(e) => onInputChange("combinedLevelDiscountCap", e.target.value)}
                        disabled={loading}
                      />
                      <span className="absolute text-gray-500 right-3 top-2">%</span>
                    </div>
                    <p className="mt-2 text-xs text-amber-800">
                      Enter the maximum total allowed when users select multiple discount levels in Sales Orders or Dealer Invoices. Direct discount and dealer extra are not counted in this cap.
                    </p>
                  </div>
                )}

                <div className="space-y-4">
                  {formData.discountType === "direct" ? (
                    <div>
                      <label className="block mb-2 text-sm font-medium text-gray-700">
                        Discount Percentage *
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          max={100}
                          step="0.01"
                          placeholder="Enter discount percentage"
                          className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          value={formData.directDiscountPercentage}
                          onChange={(e) =>
                            onInputChange(
                              "directDiscountPercentage",
                              parseFloat(e.target.value) || 0
                            )
                          }
                          disabled={loading}
                        />
                        <span className="absolute text-gray-500 right-3 top-2">
                          %
                        </span>
                      </div>
                      {formData.directDiscountPercentage > 0 && (
                        <div className="p-2 mt-2 border border-green-200 rounded-md bg-green-50">
                          <p className="text-sm text-green-800">
                            <strong>Direct Discount:</strong>{" "}
                            {formData.directDiscountPercentage}% will be applied
                            automatically
                          </p>
                        </div>
                      )}
                    </div>
                  ) : formData.discountType === "both" ? (
                    <>
                      {/* Direct Discount Section */}
                      <div>
                        <label className="block mb-2 text-sm font-medium text-gray-700">
                          Direct Discount Percentage (Auto-Applied) *
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max={100}
                            step="0.01"
                            placeholder="Enter direct discount percentage"
                            className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            value={formData.directDiscountPercentage}
                            onChange={(e) =>
                              onInputChange(
                                "directDiscountPercentage",
                                parseFloat(e.target.value) || 0
                              )
                            }
                            disabled={loading}
                          />
                          <span className="absolute text-gray-500 right-3 top-2">
                            %
                          </span>
                        </div>
                        {formData.directDiscountPercentage > 0 && (
                          <div className="p-2 mt-2 border border-green-200 rounded-md bg-green-50">
                            <p className="text-sm text-green-800">
                              <strong>Direct Discount:</strong>{" "}
                              {formData.directDiscountPercentage}% will be applied
                              automatically
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Level-Based Discount Section */}
                      <div className="p-4 border-2 border-blue-200 rounded-lg bg-blue-50">
                        <h4 className="mb-3 text-sm font-semibold text-blue-900">
                          Additional Level-Based Discounts (Optional for Good
                          Dealers)
                        </h4>
                        {formData.levels.map((level, index) => {
                          // Predefined discount types
                          const predefinedDiscountTypes = [
                            "Loyalty Discount",
                            "Bulk Discount",
                            "Load Discount",
                            "Consistency Discount",
                            "Prompt Discount",
                            "Executive Discount",
                            "MD Discount",
                            "ACD Discount",
                            "CD Discount",
                            "Others"
                          ];

                          // Get already selected discount types (excluding current level)
                          const selectedTypes = formData.levels
                            .filter((_, i) => i !== index)
                            .map(l => l.levelName)
                            .filter(name => predefinedDiscountTypes.includes(name));

                          // Filter available options
                          const availableOptions = predefinedDiscountTypes.filter(
                            type => !selectedTypes.includes(type)
                          );

                          // Check if current level is "Others" or custom
                          const isOthersSelected = level.levelName === "Others" ||
                            (!predefinedDiscountTypes.includes(level.levelName) && level.levelName);

                          return (
                            <div key={index} className="relative mb-4">
                              <div className="grid grid-cols-2 gap-4">
                                <div>
                                  <label className="block mb-2 text-sm font-medium text-gray-700">
                                    Level {index + 1} Discount Type *
                                  </label>
                                  <select
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                    value={predefinedDiscountTypes.includes(level.levelName) ? level.levelName : "Others"}
                                    onChange={(e) => {
                                      const newLevels = [...formData.levels];
                                      newLevels[index] = {
                                        ...newLevels[index],
                                        levelName: e.target.value === "Others" ? "" : e.target.value,
                                      };
                                      onInputChange("levels", newLevels);
                                    }}
                                    disabled={loading}
                                  >
                                    <option value="">Select Discount Type</option>
                                    {availableOptions.map(type => (
                                      <option key={type} value={type}>
                                        {type}
                                      </option>
                                    ))}
                                  </select>

                                  {/* Custom input for "Others" */}
                                  {isOthersSelected && (
                                    <input
                                      type="text"
                                      placeholder="Enter custom discount type"
                                      className="w-full px-3 py-2 mt-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                      value={level.levelName === "Others" ? "" : level.levelName}
                                      onChange={(e) => {
                                        const newLevels = [...formData.levels];
                                        newLevels[index] = {
                                          ...newLevels[index],
                                          levelName: e.target.value,
                                        };
                                        onInputChange("levels", newLevels);
                                      }}
                                      disabled={loading}
                                    />
                                  )}
                                </div>
                                <div>
                                  <label className="block mb-2 text-sm font-medium text-gray-700">
                                    Extra Discount % *
                                  </label>
                                  <div className="relative">
                                    <input
                                      type="number"
                                      min="0"
                                      max="100"
                                      step="0.01"
                                      placeholder="Extra discount"
                                      className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                                      value={level.discountPercentage || ""}
                                      onChange={(e) => {
                                        const newLevels = [...formData.levels];
                                        newLevels[index] = {
                                          ...newLevels[index],
                                          discountPercentage:
                                            parseFloat(e.target.value) || 0,
                                        };
                                        onInputChange("levels", newLevels);
                                      }}
                                      disabled={loading}
                                    />
                                    <span className="absolute text-gray-500 right-3 top-2">
                                      %
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const newLevels = formData.levels.filter(
                                    (_, i) => i !== index
                                  );
                                  onInputChange("levels", newLevels);
                                }}
                                className="absolute flex items-center px-2 py-1 text-xs text-red-600 bg-red-100 rounded-md -top-2 -right-2 hover:bg-red-200"
                                disabled={loading}
                              >
                                <X size={14} className="mr-1" />
                                Remove
                              </button>
                            </div>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            onInputChange("levels", [
                              ...formData.levels,
                              {
                                levelName: "",
                                discountPercentage: 0,
                                description: "",
                              },
                            ]);
                          }}
                          className="flex items-center px-3 py-2 text-sm text-blue-600 bg-blue-100 rounded-lg hover:bg-blue-200"
                          disabled={loading}
                        >
                          <Plus size={16} className="mr-1" />
                          Add Level
                        </button>

                        {/* Total Discount Validation Display */}
                        {formData.discountType === "both" && formData.levels.length > 0 && (
                          <div className={`p-3 mt-3 border rounded-lg ${
                            (() => {
                              const directDiscount = parseFloat(formData.directDiscountPercentage) || 0;
                              const levelTotal = formData.levels.reduce((sum, level) =>
                                sum + (parseFloat(level.discountPercentage) || 0), 0
                              );
                              const total = directDiscount + levelTotal;
                              return total > 100 ? 'bg-red-50 border-red-300' : 'bg-green-50 border-green-300';
                            })()
                          }`}>
                            <p className={`text-sm font-medium ${
                              (() => {
                                const directDiscount = parseFloat(formData.directDiscountPercentage) || 0;
                                const levelTotal = formData.levels.reduce((sum, level) =>
                                  sum + (parseFloat(level.discountPercentage) || 0), 0
                                );
                                const total = directDiscount + levelTotal;
                                return total > 100 ? 'text-red-800' : 'text-green-800';
                              })()
                            }`}>
                              <strong>Total Discount Calculation:</strong>
                            </p>
                            <div className="mt-2 text-sm">
                              <div className="flex justify-between">
                                <span>Direct Discount:</span>
                                <span className="font-medium">{parseFloat(formData.directDiscountPercentage) || 0}%</span>
                              </div>
                              {formData.levels.map((level, idx) => (
                                <div key={idx} className="flex justify-between">
                                  <span>{level.levelName || `Level ${idx + 1}`}:</span>
                                  <span className="font-medium">{parseFloat(level.discountPercentage) || 0}%</span>
                                </div>
                              ))}
                              <div className="flex justify-between pt-2 mt-2 border-t border-gray-300">
                                <span className="font-semibold">Total:</span>
                                <span className="font-semibold">
                                  {(() => {
                                    const directDiscount = parseFloat(formData.directDiscountPercentage) || 0;
                                    const levelTotal = formData.levels.reduce((sum, level) =>
                                      sum + (parseFloat(level.discountPercentage) || 0), 0
                                    );
                                    return (directDiscount + levelTotal).toFixed(2);
                                  })()}%
                                </span>
                              </div>
                            </div>
                            {(() => {
                              const directDiscount = parseFloat(formData.directDiscountPercentage) || 0;
                              const levelTotal = formData.levels.reduce((sum, level) =>
                                sum + (parseFloat(level.discountPercentage) || 0), 0
                              );
                              const total = directDiscount + levelTotal;
                              if (total > 100) {
                                return (
                                  <p className="mt-2 text-xs text-red-700">
                                    ⚠️ Total discount cannot exceed 100%. Please adjust the values.
                                  </p>
                                );
                              }
                              return (
                                <p className="mt-2 text-xs text-green-700">
                                  ✓ Total discount is within the allowed limit.
                                </p>
                              );
                            })()}
                            <p className="mt-2 text-xs text-gray-600">
                              Note: Max discount percentage is independent and doesn't limit direct + level discounts.
                            </p>
                          </div>
                        )}
                      </div>
                    </>
                  ) : null}
                </div>
              </>
            )}
          </div>

          {/* Remarks */}
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Remarks
            </label>
            <textarea
              rows="3"
              placeholder="Enter any additional remarks or justification for this discount..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={formData.remarks}
              onChange={(e) => onInputChange("remarks", e.target.value)}
              disabled={loading}
            />
          </div>

          {/* Approval Notice */}
          <div className="p-4 border border-blue-200 rounded-lg bg-blue-50">
            <div className="flex items-center">
              <Clock size={20} className="mr-2 text-blue-600" />
              <p className="text-blue-800">
                <strong>Note:</strong> This discount mapping will be submitted
                for Super Admin approval. It will only be active after approval.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end pt-6 space-x-4 border-t">
            <button
              type="button"
              onClick={onCancel}
              className="px-6 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={
                loading ||
                !formData.discountName ||
                !formData.validFrom ||
                !formData.validTo ||
                // For SALES discounts: enforce brand-first hierarchy
                (formData.mappingType === "sales" && formData.targetType === "brand" && !formData.brand) ||
                (formData.mappingType === "sales" && formData.targetType === "category" &&
                  (!formData.brand || !formData.category)) ||
                (formData.mappingType === "sales" && formData.targetType === "subcategory" &&
                  (!formData.brand ||
                    !formData.category ||
                    !formData.subcategory)) ||
                (formData.mappingType === "sales" && formData.targetType === "extendedSubcategory1" &&
                  (!formData.brand ||
                    !formData.category ||
                    !formData.subcategory ||
                    !formData.extendedSubcategory1)) ||
                (formData.mappingType === "sales" && formData.targetType === "extendedSubcategory2" &&
                  (!formData.brand ||
                    !formData.category ||
                    !formData.subcategory ||
                    !formData.extendedSubcategory1 ||
                    !formData.extendedSubcategory2)) ||
                (formData.mappingType === "sales" && formData.targetType === "product" &&
                  (!formData.brand || !formData.product)) ||
                // For PURCHASE discounts: only need the target field itself
                (formData.mappingType === "purchase" && formData.targetType === "brand" && !formData.brand) ||
                (formData.mappingType === "purchase" && formData.targetType === "category" && !formData.category) ||
                (formData.mappingType === "purchase" && formData.targetType === "subcategory" && !formData.subcategory) ||
                (formData.mappingType === "purchase" && formData.targetType === "product" && !formData.product) ||
                // Check discount configuration
                (formData.mappingType === "sales" && formData.discountType === "direct" &&
                  !formData.directDiscountPercentage) ||
                (formData.mappingType === "sales" && formData.discountType === "level_based" &&
                  formData.levels.length === 0) ||
                (formData.mappingType === "purchase" &&
                  !formData.directDiscountPercentage &&
                  !formData.floatingDiscountEnabled)
              }
              className="px-6 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading
                ? "Processing..."
                : isEditing
                ? "Update"
                : "Submit for Approval"}
            </button>
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={showConfirmation}
        onClose={() => setShowConfirmation(false)}
        onSubmit={handleConfirmSubmit}
        formData={formData}
        brands={brands}
        categories={categories}
        subcategories={subcategories}
      />
    </>
  );
};

// Advanced Filters Modal
const AdvancedFiltersModal = ({
  isOpen,
  onClose,
  filters,
  onFilterChange,
  onReset,
  brands,
  categories,
  subcategories,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="w-full max-w-md p-6 bg-white rounded-lg">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Advanced Filters</h3>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Brand
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={filters.brand || ""}
              onChange={(e) => onFilterChange("brand", e.target.value)}
            >
              <option value="">All Brands</option>
              {brands.map((brand) => (
                <option key={brand._id} value={brand._id}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Category
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={filters.category || ""}
              onChange={(e) => onFilterChange("category", e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Subcategory
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={filters.subcategory || ""}
              onChange={(e) => onFilterChange("subcategory", e.target.value)}
            >
              <option value="">All Subcategories</option>
              {subcategories.map((subcategory) => (
                <option key={subcategory._id} value={subcategory._id}>
                  {subcategory.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Status
            </label>
            <select
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              value={filters.status || ""}
              onChange={(e) => onFilterChange("status", e.target.value)}
            >
              <option value="">All Status</option>
              <option value="Approved">Approved</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Rejected">Rejected</option>
              <option value="Expired">Expired</option>
            </select>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Discount Range
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="0"
                max="100"
                placeholder="Min %"
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.minDiscount || ""}
                onChange={(e) => onFilterChange("minDiscount", e.target.value)}
              />
              <input
                type="number"
                min="0"
                max="100"
                placeholder="Max %"
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.maxDiscount || ""}
                onChange={(e) => onFilterChange("maxDiscount", e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block mb-2 text-sm font-medium text-gray-700">
              Created Date Range
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.startDate || ""}
                onChange={(e) => onFilterChange("startDate", e.target.value)}
              />
              <input
                type="date"
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.endDate || ""}
                onChange={(e) => onFilterChange("endDate", e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end mt-6 space-x-3">
          <button
            onClick={onReset}
            className="px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Reset
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            Apply Filters
          </button>
        </div>
      </div>
    </div>
  );
};

// Pagination Component
const Pagination = ({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  itemsPerPage,
}) => {
  const startItem = (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, totalItems);

  return (
    <div className="flex items-center justify-between px-6 py-4 bg-white border-t">
      <div className="text-sm text-gray-700">
        Showing {startItem} to {endItem} of {totalItems} results
      </div>
      <div className="flex items-center space-x-2">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-2 text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="flex items-center space-x-1">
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
                onClick={() => onPageChange(pageNum)}
                className={`px-3 py-1 text-sm rounded-lg ${
                  currentPage === pageNum
                    ? "bg-blue-600 text-white"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                {pageNum}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="p-2 text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

// Main component
const DiscountManagementSystem = () => {
  const { user: currentUser } = useAuth();

  // Check permissions
  const canEditDiscounts =
    currentUser?.role === "super_admin" ||
    currentUser?.permissions?.includes("discounts.update");

  const canDeleteDiscounts =
    currentUser?.role === "super_admin" ||
    currentUser?.permissions?.includes("discounts.delete");

  const [activeTab, setActiveTab] = useState("list");
  const [mappingType, setMappingType] = useState(() => (
    new URLSearchParams(window.location.search).get("type") === "purchase"
      ? "purchase"
      : "sales"
  ));
  const [showApprovalModal, setShowApprovalModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedMapping, setSelectedMapping] = useState(null);
  const [mappings, setMappings] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [extendedSubcategories, setExtendedSubcategories] = useState([]);
  const [products, setProducts] = useState([]); // NEW: Add products state
  const [suppliers, setSuppliers] = useState([]); // NEW: Add suppliers state for purchase discounts
  const [stats, setStats] = useState({
    total: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
    expired: 0,
  });

  // Pagination state
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
  });

  // Advanced filters state
  const [advancedFilters, setAdvancedFilters] = useState({
    brand: "",
    category: "",
    subcategory: "",
    status: "",
    minDiscount: "",
    maxDiscount: "",
    startDate: "",
    endDate: "",
  });

  // Easter egg state
  const [easterEggActive, setEasterEggActive] = useState(false);
  const [showHearts, setShowHearts] = useState(false);

  // Search states for dropdowns
  const [brandSearch, setBrandSearch] = useState("");
  const [categorySearch, setCategorySearch] = useState("");
  const [subcategorySearch, setSubcategorySearch] = useState("");
  const [extendedSubcategorySearch, setExtendedSubcategorySearch] = useState("");
  const [extendedSubcategory2Search, setExtendedSubcategory2Search] = useState("");
  const [productSearch, setProductSearch] = useState(""); // NEW: Add product search

  // Dropdown visibility states
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showSubcategoryDropdown, setShowSubcategoryDropdown] = useState(false);
  const [showExtendedSubcategoryDropdown, setShowExtendedSubcategoryDropdown] = useState(false);
  const [showExtendedSubcategory2Dropdown, setShowExtendedSubcategory2Dropdown] = useState(false);
  const [showProductDropdown, setShowProductDropdown] = useState(false); // NEW: Add product dropdown
  const [showExpireDropdown, setShowExpireDropdown] = useState(false); // NEW: Expire options dropdown

  const [formData, setFormData] = useState({
    mappingType: "sales",
    targetType: "brand", // NEW: brand, category, subcategory, extendedSubcategory1, extendedSubcategory2, or product (brand-first hierarchy)
    discountName: "", // NEW: Name for the discount
    category: "",
    subcategory: "",
    brand: "",
    extendedSubcategory1: "", // NEW: For extended level 1 discounts
    extendedSubcategory2: "", // NEW: For extended level 2 discounts
    product: "", // NEW: For product-specific discounts
    validFrom: new Date().toISOString().split("T")[0],
    validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0], // 1 year from now
    discountType: "direct", // NEW: direct or level_based
    directDiscountPercentage: 0, // NEW: for direct discounts
    floatingDiscountEnabled: false, // NEW: for purchase discounts
    floatingDiscountMin: 0, // NEW: for purchase discounts
    floatingDiscountMax: 100, // NEW: for purchase discounts
    masterDiscountCap: "", // Required all-inclusive effective sequential cap
    combinedLevelDiscountCap: "", // Arithmetic cap for selected level discounts only
    levels: [], // For level-based discounts
    remarks: "",
    applicableDealerTypes: [], // NEW: Optional dealer type restrictions
    minOrderAmount: 0, // NEW: Optional minimum order
    minOrderQuantity: 0, // NEW: Optional minimum quantity
  });

  // Konami Code Easter Egg
  const activateEasterEgg = useCallback(() => {
    setEasterEggActive(true);
    setShowHearts(true);

    // Show hearts for 5 seconds
    setTimeout(() => {
      setShowHearts(false);
    }, 5000);

    // Auto-deactivate after 30 seconds
    setTimeout(() => {
      setEasterEggActive(false);
    }, 30000);
  }, []);

  useKonamiCode(activateEasterEgg);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".searchable-dropdown")) {
        setShowBrandDropdown(false);
        setShowCategoryDropdown(false);
        setShowSubcategoryDropdown(false);
        setShowProductDropdown(false); // NEW: Close product dropdown
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Load initial data
  useEffect(() => {
    loadInitialData();
    loadMappings();
  }, []);

  // Load mappings when filters or pagination change
  useEffect(() => {
    loadMappings();
  }, [mappingType, advancedFilters, pagination.currentPage]);

  // Close expire dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showExpireDropdown && !event.target.closest('.relative')) {
        setShowExpireDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showExpireDropdown]);

  const loadInitialData = async () => {
    try {
      const [brandsRes, categoriesRes, subcategoriesRes, extendedSubcategoriesRes, productsRes, suppliersRes] =
        await Promise.all([
          apiService.getBrands({ limit: 1000 }),
          apiService.getCategories({ limit: 1000 }),
          apiService.getSubcategories({ limit: 1000 }),
          apiService.getExtendedSubcategories({ limit: 1000 }), // NEW: Load extended subcategories
          apiService.getProducts({ limit: 1000 }), // NEW: Load products
          apiService.getSuppliers({ limit: 1000 }), // NEW: Load suppliers for purchase discounts
        ]);

      setBrands(brandsRes.brands || []);
      setCategories(categoriesRes.categories || []);
      setSubcategories(subcategoriesRes.data || subcategoriesRes.subcategories || []);
      setExtendedSubcategories(extendedSubcategoriesRes.items || []); // FIX: Use 'items' instead of 'extendedSubcategories'
      setProducts(productsRes.products || []); // NEW: Set products
      setSuppliers(suppliersRes.suppliers || []); // NEW: Set suppliers

      // Debug logging
      console.log('🔍 Data loaded:');
      console.log(`   Brands: ${brandsRes.brands?.length || 0}`);
      console.log(`   Categories: ${categoriesRes.categories?.length || 0}`);
      console.log(`   Subcategories: ${subcategoriesRes.subcategories?.length || 0}`);
      console.log(`   Extended Subcategories: ${extendedSubcategoriesRes.items?.length || 0}`);
      console.log(`   Products: ${productsRes.products?.length || 0}`);
      console.log(`   Suppliers: ${suppliersRes.suppliers?.length || 0}`);

      if (extendedSubcategoriesRes.items?.length > 0) {
        console.log('📋 Sample Extended Subcategories:');
        extendedSubcategoriesRes.items.slice(0, 3).forEach((ext, index) => {
          console.log(`   ${index + 1}. ${ext.name} (Level ${ext.level}) - Brand: ${ext.brand?.name}, Category: ${ext.category?.name}, Subcategory: ${ext.subcategory?.name}`);
        });
      }
    } catch (error) {
      console.error("Error loading initial data:", error);
    }
  };

  const loadMappings = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page: pagination.currentPage,
        limit: pagination.itemsPerPage,
        mappingType,
        ...advancedFilters,
      };

      // Clean up empty filters
      Object.keys(params).forEach((key) => {
        if (params[key] === "" || params[key] === undefined) {
          delete params[key];
        }
      });

      let response;
      if (mappingType === "purchase") {
        // Use purchase discount API
        console.log('📞 Loading Purchase Discounts with params:', params);
        response = await apiService.getPurchaseDiscounts(params);
        const mappingsData = response.data || [];
        console.log('📊 Purchase Discounts loaded:', mappingsData.length, 'items');
        setMappings(mappingsData);
        setPagination(response.pagination || pagination);
      } else {
        // Use sales discount API (default)
        console.log('📞 Loading Sales Discounts with params:', params);
        response = await apiService.getDiscountMappings(params);
        const mappingsData = response.discountMappings || [];
        console.log('📊 Sales Discounts loaded:', mappingsData.length, 'items');
        setMappings(mappingsData);
        setPagination(response.pagination || pagination);
      }

      // Load stats from API
      try {
        let statsResponse;
        if (mappingType === "purchase") {
          // For purchase discounts, calculate stats from the data
          // (assuming no separate stats API for purchase discounts yet)
          const allPurchaseDiscounts = await apiService.getPurchaseDiscounts({ limit: 1000 });
          const allData = allPurchaseDiscounts.data || [];
          const calculatedStats = {
            total: allData.length,
            approved: allData.filter(m => m.status === 'Approved').length,
            pending: allData.filter(m => m.status === 'Pending Approval').length,
            rejected: allData.filter(m => m.status === 'Rejected').length,
            expired: allData.filter(m => m.status === 'Expired').length,
          };
          setStats(calculatedStats);
        } else {
          // Use sales discount stats API
          statsResponse = await apiService.getDiscountStats({ mappingType });
          if (statsResponse.data && statsResponse.data.stats) {
            const apiStats = statsResponse.data.stats;
            setStats({
              total: apiStats.totalMappings || 0,
              approved: apiStats.approvedMappings || 0,
              pending: apiStats.pendingApproval || 0,
              rejected: apiStats.rejectedMappings || 0,
              expired: apiStats.expiredMappings || 0,
            });
          } else {
            // Fallback: calculate from current page data
            const mappingsData = response.discountMappings || [];
            const calculatedStats = {
              total: mappingsData.length,
              approved: mappingsData.filter(m => m.status === 'Approved').length,
              pending: mappingsData.filter(m => m.status === 'Pending Approval').length,
              rejected: mappingsData.filter(m => m.status === 'Rejected').length,
              expired: mappingsData.filter(m => m.status === 'Expired').length,
            };
            setStats(calculatedStats);
          }
        }
      } catch (statsError) {
        console.error('Error loading stats:', statsError);
        // Fallback: calculate from current page data
        const mappingsData = (mappingType === "purchase" ? response.data : response.discountMappings) || [];
        const calculatedStats = {
          total: mappingsData.length,
          approved: mappingsData.filter(m => m.status === 'Approved').length,
          pending: mappingsData.filter(m => m.status === 'Pending Approval').length,
          rejected: mappingsData.filter(m => m.status === 'Rejected').length,
          expired: mappingsData.filter(m => m.status === 'Expired').length,
        };
        setStats(calculatedStats);
      }
    } catch (error) {
      console.error("Error loading discount mappings:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Failed to load discount mappings";
      setError(errorMessage);
      setTimeout(() => setError(null), 5000);
      setMappings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = useCallback((field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleApproval = useCallback(
    async (mappingId, action, remarks = "") => {
      setLoading(true);
      try {
        // Find the mapping to determine its type
        const mapping = mappings.find(m => m._id === mappingId);

        console.log('🔍 Debug Approval:', {
          mappingId,
          action,
          remarks,
          mapping: mapping ? {
            id: mapping._id,
            name: mapping.discountName,
            mappingType: mapping.mappingType,
            status: mapping.status
          } : null,
          totalMappings: mappings.length,
          currentMappingType: mappingType
        });

        if (mapping?.mappingType === "purchase") {
          console.log('📞 Calling Purchase Discount API (detected from mapping)');
          await apiService.approvePurchaseDiscount(mappingId, action, remarks);
        } else if (mappingType === "purchase") {
          console.log('📞 Calling Purchase Discount API (current view is purchase)');
          await apiService.approvePurchaseDiscount(mappingId, action, remarks);
        } else {
          console.log('📞 Calling Sales Discount API (default)');
          await apiService.approveDiscountMapping(mappingId, action, remarks);
        }

        await loadMappings(); // Reload data
      } catch (error) {
        console.error("Error approving discount mapping:", error);

        // If the first API call fails, try the other one
        if (!mapping && error.message?.includes('not found')) {
          console.log('🔄 Trying alternative API...');
          try {
            if (mappingType === "purchase") {
              console.log('📞 Fallback: Trying Sales Discount API');
              await apiService.approveDiscountMapping(mappingId, action, remarks);
            } else {
              console.log('📞 Fallback: Trying Purchase Discount API');
              await apiService.approvePurchaseDiscount(mappingId, action, remarks);
            }
            await loadMappings(); // Reload data
            return; // Success with fallback
          } catch (fallbackError) {
            console.error("Fallback API also failed:", fallbackError);
          }
        }

        alert("Failed to process approval. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [mappings, mappingType]
  );

  const handleFormSubmit = useCallback(async () => {
    const rawMasterDiscountCap = formData.masterDiscountCap;
    const hasMasterDiscountCap = rawMasterDiscountCap !== null
      && rawMasterDiscountCap !== undefined
      && String(rawMasterDiscountCap).trim() !== "";
    const normalizedMasterDiscountCap = hasMasterDiscountCap
      ? Number(rawMasterDiscountCap)
      : null;
    const rawCombinedLevelDiscountCap = formData.combinedLevelDiscountCap;
    const hasCombinedLevelDiscountCap = rawCombinedLevelDiscountCap !== null
      && rawCombinedLevelDiscountCap !== undefined
      && String(rawCombinedLevelDiscountCap).trim() !== "";
    const normalizedCombinedLevelDiscountCap = hasCombinedLevelDiscountCap
      ? Number(rawCombinedLevelDiscountCap)
      : null;
    const requiresCombinedLevelCap = formData.mappingType === "sales"
      && (formData.discountType === "level_based" || formData.discountType === "both");

    if (formData.mappingType === "sales"
      && (!hasMasterDiscountCap
        || !Number.isFinite(normalizedMasterDiscountCap)
        || normalizedMasterDiscountCap < 0
        || normalizedMasterDiscountCap > 100)) {
      setError("Master effective discount cap is required and must be a finite number between 0 and 100.");
      setTimeout(() => setError(null), 5000);
      return;
    }

    if (requiresCombinedLevelCap
      && (!hasCombinedLevelDiscountCap
        || !Number.isFinite(normalizedCombinedLevelDiscountCap)
        || normalizedCombinedLevelDiscountCap < 0
        || normalizedCombinedLevelDiscountCap > 100)) {
      setError("Combined selected-level discount cap is required and must be a finite number between 0 and 100.");
      setTimeout(() => setError(null), 5000);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const submitData = {
        discountName: formData.discountName,
        discountType: formData.discountType,
        mappingType: formData.mappingType,
        targetType: formData.targetType,
        validFrom: formData.validFrom,
        validTo: formData.validTo,
        remarks: formData.remarks,
        applicableDealerTypes: formData.applicableDealerTypes || [],
        minOrderAmount: formData.minOrderAmount || 0,
        minOrderQuantity: formData.minOrderQuantity || 0,
      };

      // Sales mappings use the all-inclusive effective cap plus a separate
      // arithmetic cap when level discounts are available.
      if (formData.mappingType === "sales") {
        submitData.masterDiscountCap = normalizedMasterDiscountCap;
        submitData.combinedLevelDiscountCap = requiresCombinedLevelCap
          ? normalizedCombinedLevelDiscountCap
          : null;
      }

      // Add the target field based on targetType
      if (formData.targetType === "category") {
        submitData.category = formData.category;
      } else if (formData.targetType === "subcategory") {
        submitData.subcategory = formData.subcategory;
      } else if (formData.targetType === "brand") {
        submitData.brand = formData.brand;
      } else if (formData.targetType === "product") {
        submitData.product = formData.product;
      } else if (formData.targetType === "extendedSubcategory1") {
        submitData.extendedSubcategory1 = formData.extendedSubcategory1;
      } else if (formData.targetType === "extendedSubcategory2") {
        submitData.extendedSubcategory2 = formData.extendedSubcategory2;
      }

      // Add discount values
      console.log("Form Data:", formData);
      console.log("Mapping Type:", formData.mappingType);
      console.log("Discount Type:", formData.discountType);
      console.log("Direct Discount %:", formData.directDiscountPercentage);
      console.log("Levels:", formData.levels);

      if (formData.mappingType === "purchase") {
        // Purchase discount logic (simplified)
        const directValue = parseFloat(formData.directDiscountPercentage);
        submitData.directDiscountPercentage = isNaN(directValue) ? 0 : directValue;

        // Add purchase-specific fields
        submitData.description = formData.description || "";
        submitData.suppliers = formData.suppliers || [];

        if (formData.floatingDiscountEnabled) {
          submitData.floatingDiscountEnabled = true;
          submitData.floatingDiscountMin = parseFloat(formData.floatingDiscountMin) || 0;
          submitData.floatingDiscountMax = parseFloat(formData.floatingDiscountMax) || 100;
        } else {
          submitData.floatingDiscountEnabled = false;
        }
      } else {
        // Sales discount logic (existing)
        if (formData.discountType === "direct") {
          const directValue = parseFloat(formData.directDiscountPercentage);
          submitData.directDiscountPercentage = isNaN(directValue)
            ? 0
            : directValue;
        } else if (formData.discountType === "level_based") {
          submitData.levels = formData.levels.map((level) => ({
            levelName: level.levelName,
            discountPercentage: parseFloat(level.discountPercentage) || 0,
            description: level.description || "",
          }));
        } else if (formData.discountType === "both") {
          const directValue = parseFloat(formData.directDiscountPercentage);
          submitData.directDiscountPercentage = isNaN(directValue)
            ? 0
            : directValue;
          submitData.levels = formData.levels.map((level) => ({
            levelName: level.levelName,
            discountPercentage: parseFloat(level.discountPercentage) || 0,
            description: level.description || "",
          }));
        }
      }

      console.log("Submit Data:", submitData);
      console.log(
        "Direct Discount in Submit:",
        submitData.directDiscountPercentage
      );

      if (formData.mappingType === "purchase") {
        // Use purchase discount APIs
        if (isEditing && selectedMapping) {
          await apiService.updatePurchaseDiscount(selectedMapping._id, submitData);
          setSuccessMessage("Purchase discount mapping updated successfully!");
        } else {
          await apiService.createPurchaseDiscount(submitData);
          setSuccessMessage("Purchase discount mapping created successfully!");
        }
      } else {
        // Use sales discount APIs (existing)
        if (isEditing && selectedMapping) {
          await apiService.updateDiscountMapping(selectedMapping._id, submitData);
          setSuccessMessage("Discount mapping updated successfully!");
        } else {
          await apiService.createDiscountMapping(submitData);
          setSuccessMessage("Discount mapping created successfully!");
        }
      }

      setTimeout(() => setSuccessMessage(null), 3000);

      // Reset form and reload data
      setFormData({
        mappingType: "sales",
        targetType: "brand",
        discountName: "",
        category: "",
        subcategory: "",
        brand: "",
        product: "",
        validFrom: new Date().toISOString().split("T")[0],
        validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0],
        discountType: "direct",
        directDiscountPercentage: 0,
        masterDiscountCap: "",
        combinedLevelDiscountCap: "",
        levels: [],
        remarks: "",
        applicableDealerTypes: [],
        minOrderAmount: 0,
        minOrderQuantity: 0,
        // Purchase discount specific fields
        floatingDiscountEnabled: false,
        floatingDiscountMin: 0,
        floatingDiscountMax: 100,
        suppliers: [],
        description: ""
      });

      // Clear search states
      setBrandSearch("");
      setCategorySearch("");
      setSubcategorySearch("");
      setProductSearch("");
      setShowBrandDropdown(false);
      setShowCategoryDropdown(false);
      setShowSubcategoryDropdown(false);
      setShowProductDropdown(false);

      setIsEditing(false);
      setSelectedMapping(null);
      setActiveTab("list");
      await loadMappings();
    } catch (error) {
      console.error("Error submitting discount mapping:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Failed to submit discount mapping";
      setError(errorMessage);
      setTimeout(() => setError(null), 5000);
    } finally {
      setLoading(false);
    }
  }, [formData, isEditing, selectedMapping]);

  const handleFormCancel = useCallback(() => {
    setFormData({
      mappingType: "sales",
      targetType: "brand",
      discountName: "",
      category: "",
      subcategory: "",
      brand: "",
      product: "",
      validFrom: new Date().toISOString().split("T")[0],
      validTo: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      discountType: "direct",
      directDiscountPercentage: 0,
      masterDiscountCap: "",
      combinedLevelDiscountCap: "",
      levels: [],
      remarks: "",
      applicableDealerTypes: [],
      minOrderAmount: 0,
      minOrderQuantity: 0,
      // Purchase discount specific fields
      floatingDiscountEnabled: false,
      floatingDiscountMin: 0,
      floatingDiscountMax: 100,
      suppliers: [],
      description: ""
    });
    // Clear search states
    setBrandSearch("");
    setCategorySearch("");
    setSubcategorySearch("");
    setProductSearch("");
    setShowBrandDropdown(false);
    setShowCategoryDropdown(false);
    setShowSubcategoryDropdown(false);
    setShowProductDropdown(false);
    setIsEditing(false);
    setSelectedMapping(null);
    setActiveTab("list");
  }, []);

  const handleDelete = useCallback(
    async (mappingId) => {
      // Find the mapping to check its status
      const mapping = mappings.find((m) => m._id === mappingId);

      // Check if user is super admin
      const isSuperAdmin =
        currentUser.role === "super_admin" ||
        currentUser.role === "Super Admin";

      // Only check status if not super admin
      if (mapping && mapping.status !== "draft" && !isSuperAdmin) {
        setError(
          `Cannot delete ${mapping.status} discount mapping. Only draft discount mappings can be deleted. Super Admin can delete any discount.`
        );
        setTimeout(() => setError(null), 5000);
        return;
      }

      const confirmMessage =
        isSuperAdmin && mapping && mapping.status !== "draft"
          ? `You are about to delete a ${mapping.status} discount mapping. This action cannot be undone. Are you sure?`
          : "Are you sure you want to delete this mapping?";

      if (window.confirm(confirmMessage)) {
        setLoading(true);
        setError(null);
        try {
          console.log('🔍 Debug Delete:', {
            mappingId,
            mapping: mapping ? {
              id: mapping._id,
              name: mapping.discountName,
              mappingType: mapping.mappingType,
              status: mapping.status
            } : null,
            totalMappings: mappings.length,
            currentMappingType: mappingType
          });

          // Detect discount type and call appropriate API
          if (mapping?.mappingType === "purchase") {
            console.log('📞 Calling Purchase Discount Delete API (detected from mapping)');
            await apiService.deletePurchaseDiscount(mappingId);
          } else if (mappingType === "purchase") {
            console.log('📞 Calling Purchase Discount Delete API (current view is purchase)');
            await apiService.deletePurchaseDiscount(mappingId);
          } else {
            console.log('📞 Calling Sales Discount Delete API (default)');
            await apiService.deleteDiscountMapping(mappingId);
          }

          setSuccessMessage("Discount mapping deleted successfully!");
          setTimeout(() => setSuccessMessage(null), 3000);
          await loadMappings();
        } catch (error) {
          console.error("Error deleting discount mapping:", error);

          // If the first API call fails, try the other one (fallback logic)
          if (!mapping && error.message?.includes('not found')) {
            console.log('🔄 Trying alternative Delete API...');
            try {
              if (mappingType === "purchase") {
                console.log('📞 Fallback: Trying Sales Discount Delete API');
                await apiService.deleteDiscountMapping(mappingId);
              } else {
                console.log('📞 Fallback: Trying Purchase Discount Delete API');
                await apiService.deletePurchaseDiscount(mappingId);
              }
              setSuccessMessage("Discount mapping deleted successfully!");
              setTimeout(() => setSuccessMessage(null), 3000);
              await loadMappings();
              return; // Success with fallback
            } catch (fallbackError) {
              console.error("Fallback Delete API also failed:", fallbackError);
            }
          }

          const errorMessage =
            error.response?.data?.message ||
            error.message ||
            "Failed to delete discount mapping";
          setError(errorMessage);
          setTimeout(() => setError(null), 5000);
        } finally {
          setLoading(false);
        }
      }
    },
    [mappings, currentUser, mappingType]
  );

  const handleEdit = useCallback((mapping) => {
    console.log('🔧 HandleEdit called with mapping:', {
      id: mapping._id,
      mappingType: mapping.mappingType,
      discountName: mapping.discountName
    });

    setFormData({
      mappingType: mapping.mappingType,
      targetType: mapping.targetType,
      discountName: mapping.discountName,
      category: mapping.category?._id || "",
      subcategory: mapping.subcategory?._id || "",
      brand: mapping.brand?._id || "",
      extendedSubcategory1: mapping.extendedSubcategory1?._id || "",
      extendedSubcategory2: mapping.extendedSubcategory2?._id || "",
      product: mapping.product?._id || "",
      validFrom: new Date(mapping.validFrom).toISOString().split("T")[0],
      validTo: mapping.validTo ? new Date(mapping.validTo).toISOString().split("T")[0] : "",
      // For purchase discounts, always set discountType to "direct" since they don't use the sales discount type system
      discountType: mapping.mappingType === "purchase" ? "direct" : (mapping.discountType || "direct"),
      directDiscountPercentage: mapping.directDiscountPercentage || 0,
      masterDiscountCap: mapping.masterDiscountCap ?? mapping.maxDiscountPercentage ?? "",
      combinedLevelDiscountCap: mapping.combinedLevelDiscountCap ?? mapping.maxDiscountPercentage ?? "",
      levels: mapping.levels || [],
      remarks: mapping.remarks || "",
      applicableDealerTypes: mapping.applicableDealerTypes || [],
      minOrderAmount: mapping.minOrderAmount || 0,
      minOrderQuantity: mapping.minOrderQuantity || 0,
      // Purchase discount specific fields
      floatingDiscountEnabled: mapping.floatingDiscountEnabled || false,
      floatingDiscountMin: mapping.floatingDiscountMin || 0,
      floatingDiscountMax: mapping.floatingDiscountMax || 100,
      suppliers: mapping.suppliers?.map(s => s._id) || [],
      description: mapping.description || ""
    });

    // Pre-populate search states based on the complete hierarchy (brand-first)
    // Always set brand search if brand exists
    if (mapping.brand) {
      setBrandSearch(mapping.brand?.name || "");
      setShowBrandDropdown(false); // Close dropdown initially
    }

    // Always set category search if category exists
    if (mapping.category) {
      setCategorySearch(mapping.category?.name || "");
      setShowCategoryDropdown(false); // Close dropdown initially
    }

    // Always set subcategory search if subcategory exists
    if (mapping.subcategory) {
      setSubcategorySearch(mapping.subcategory?.name || "");
      setShowSubcategoryDropdown(false); // Close dropdown initially
    }

    // Set extended subcategory searches if they exist
    if (mapping.extendedSubcategory1) {
      setExtendedSubcategorySearch(mapping.extendedSubcategory1?.name || "");
      setShowExtendedSubcategoryDropdown(false); // Close dropdown initially
    }

    if (mapping.extendedSubcategory2) {
      setExtendedSubcategory2Search(mapping.extendedSubcategory2?.name || "");
      setShowExtendedSubcategory2Dropdown(false); // Close dropdown initially
    }

    // Set product search if product exists
    if (mapping.product) {
      setProductSearch(mapping.product?.itemName || "");
      setShowProductDropdown(false); // Close dropdown initially
    }

    setSelectedMapping(mapping);
    setIsEditing(true);
    setActiveTab("form");
  }, []);

  const handleExpireDiscounts = useCallback(async () => {
    if (!window.confirm('Are you sure you want to manually expire all discounts that are past their validity date? This action cannot be undone.')) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await apiService.post('/discount-mappings/expire-discounts');

      if (response.data.success) {
        setSuccessMessage(`Successfully expired ${response.data.expiredCount} discounts`);
        setTimeout(() => setSuccessMessage(null), 3000);
        await loadMappings(); // Reload the list
      } else {
        setError(response.data.message || 'Failed to expire discounts');
        setTimeout(() => setError(null), 5000);
      }
    } catch (error) {
      console.error('Error expiring discounts:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to expire discounts';
      setError(errorMessage);
      setTimeout(() => setError(null), 5000);
    } finally {
      setLoading(false);
    }
  }, []);

  // NEW: Individual discount expiration
  const handleExpireIndividualDiscount = useCallback(async (discountId, discountName) => {
    if (!window.confirm(`Are you sure you want to expire the discount "${discountName}"? This action cannot be undone.`)) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await apiService.post(`/discount-mappings/${discountId}/expire`);

      // Handle response - check if data is nested or direct
      const responseData = response.data || response;

      if (responseData.success) {
        setSuccessMessage(`Successfully expired discount "${discountName}"`);
        setTimeout(() => setSuccessMessage(null), 3000);
        await loadMappings(); // Reload the list
      } else {
        setError(responseData.message || 'Failed to expire discount');
        setTimeout(() => setError(null), 5000);
      }
    } catch (error) {
      console.error('Error expiring individual discount:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to expire discount';
      setError(errorMessage);
      setTimeout(() => setError(null), 5000);
    } finally {
      setLoading(false);
    }
  }, []);

  // NEW: Bulk expire all approved discounts
  const handleExpireAllApprovedDiscounts = useCallback(async () => {
    if (!window.confirm('Are you sure you want to expire ALL approved discounts immediately? This will affect all active discounts regardless of their validity date. This action cannot be undone.')) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await apiService.post('/discount-mappings/expire-all-approved');

      // Handle response - check if data is nested or direct
      const responseData = response.data || response;

      if (responseData.success) {
        setSuccessMessage(`Successfully expired ${responseData.expiredCount} approved discounts`);
        setTimeout(() => setSuccessMessage(null), 3000);
        await loadMappings(); // Reload the list
      } else {
        setError(responseData.message || 'Failed to expire all approved discounts');
        setTimeout(() => setError(null), 5000);
      }
    } catch (error) {
      console.error('Error expiring all approved discounts:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to expire all approved discounts';
      setError(errorMessage);
      setTimeout(() => setError(null), 5000);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAdvancedFilterChange = useCallback((filterName, value) => {
    setAdvancedFilters((prev) => ({
      ...prev,
      [filterName]: value,
    }));
  }, []);

  const handleResetAdvancedFilters = useCallback(() => {
    setAdvancedFilters({
      brand: "",
      category: "",
      subcategory: "",
      status: "",
      minDiscount: "",
      maxDiscount: "",
      startDate: "",
      endDate: "",
    });
  }, []);

  const handlePageChange = useCallback((page) => {
    setPagination((prev) => ({ ...prev, currentPage: page }));
  }, []);

  const getStatusIcon = useCallback((status) => {
    switch (status) {
      case "Approved":
        return <CheckCircle size={16} className="text-green-600" />;
      case "Pending Approval":
        return <Clock size={16} className="text-yellow-600" />;
      case "Rejected":
        return <XCircle size={16} className="text-red-600" />;
      default:
        return null;
    }
  }, []);

  const getStatusClass = useCallback((status) => {
    switch (status) {
      case "Approved":
        return "bg-green-100 text-green-800";
      case "Pending Approval":
        return "bg-yellow-100 text-yellow-800";
      case "Rejected":
        return "bg-red-100 text-red-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  }, []);

  // Get date-based status (Scheduled/Active/Expired)
  const getDateStatus = useCallback((validFrom, validTo) => {
    const now = new Date();
    const fromDate = new Date(validFrom);
    const toDate = new Date(validTo);

    if (now < fromDate) {
      return {
        label: "Scheduled",
        class: "bg-blue-100 text-blue-800",
        icon: <Clock size={12} />,
      };
    } else if (now >= fromDate && now <= toDate) {
      return {
        label: "Active",
        class: "bg-green-100 text-green-800",
        icon: <CheckCircle size={12} />,
      };
    } else {
      return {
        label: "Expired",
        class: "bg-gray-100 text-gray-800",
        icon: <XCircle size={12} />,
      };
    }
  }, []);

  const exportToExcel = () => {
    const dataToExport = mappings.map((mapping) => ({
      "Mapping Type": mapping.mappingType === "sales" ? "Sales" : "Purchase",
      Brand: mapping.brand?.name,
      Category: mapping.category?.name,
      Subcategory: mapping.subcategory?.name,
      "Discount Type": mapping.discountType,
      "Direct Discount %": mapping.directDiscountPercentage || "N/A",
      Levels:
        mapping.levels
          ?.map((l) => `${l.levelName}: ${l.discountPercentage}%`)
          .join(", ") || "N/A",
      "Valid From": formatDate(mapping.validFrom),
      "Valid To": formatDate(mapping.validTo),
      Status: mapping.status,
      Remarks: mapping.remarks,
      "Created By": mapping.createdBy?.name,
      "Created Date": formatDate(mapping.createdAt),
      "Approved By": mapping.approvedBy?.name || "N/A",
      "Approved Date": mapping.approvedDate
        ? formatDate(mapping.approvedDate)
        : "N/A",
    }));

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Discount Mappings");
    XLSX.writeFile(workbook, "discount_mappings.xlsx");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {showHearts && <FloatingHearts />}

      {/* Error Message */}
      {error && (
        <div className="fixed top-4 right-4 z-50 max-w-md animate-slide-in">
          <div className="bg-red-50 border-l-4 border-red-500 rounded-lg shadow-lg p-4">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-red-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <div className="mt-1 text-sm text-red-700">{error}</div>
              </div>
              <button
                onClick={() => setError(null)}
                className="ml-3 flex-shrink-0 text-red-400 hover:text-red-600"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Message */}
      {successMessage && (
        <div className="fixed top-4 right-4 z-50 max-w-md animate-slide-in">
          <div className="bg-green-50 border-l-4 border-green-500 rounded-lg shadow-lg p-4">
            <div className="flex items-start">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-green-400"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-green-800">Success</h3>
                <div className="mt-1 text-sm text-green-700">
                  {successMessage}
                </div>
              </div>
              <button
                onClick={() => setSuccessMessage(null)}
                className="ml-3 flex-shrink-0 text-green-400 hover:text-green-600"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="bg-white shadow-sm">
        <div className="px-6 py-4 w-full">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold text-gray-900">
              Discount Management System
            </h1>
            <div className="flex items-center space-x-3">
              <RefreshButton onClick={() => { loadMappings(); loadInitialData(); }} refreshing={loading} />
              <button
                className="flex items-center px-4 py-2 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                onClick={exportToExcel}
                disabled={loading}
              >
                <Download size={16} className="mr-2" />
                Export to Excel
              </button>
              {(currentUser.role === "super_admin" || currentUser.role === "Super Admin") && (
                <div className="relative">
                  <button
                    className="flex items-center px-4 py-2 text-sm text-white bg-orange-600 border border-orange-600 rounded-lg hover:bg-orange-700"
                    onClick={() => setShowExpireDropdown(!showExpireDropdown)}
                    disabled={loading}
                    title="Expire discounts options"
                  >
                    <Clock size={16} className="mr-2" />
                    Expire Discounts
                    <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {showExpireDropdown && (
                    <div className="absolute right-0 z-10 mt-2 w-80 bg-white border border-gray-200 rounded-lg shadow-lg">
                      <div className="p-2">
                        <button
                          className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-100 rounded-lg flex items-start"
                          onClick={() => {
                            setShowExpireDropdown(false);
                            handleExpireDiscounts();
                          }}
                          disabled={loading}
                        >
                          <Clock size={16} className="mr-3 mt-0.5 text-orange-600" />
                          <div>
                            <div className="font-medium">Expire Past Due Discounts</div>
                            <div className="text-xs text-gray-500 mt-1">
                              Only expire discounts that are past their validity date
                            </div>
                          </div>
                        </button>

                        <button
                          className="w-full px-4 py-3 text-left text-sm text-gray-700 hover:bg-gray-100 rounded-lg flex items-start mt-1"
                          onClick={() => {
                            setShowExpireDropdown(false);
                            handleExpireAllApprovedDiscounts();
                          }}
                          disabled={loading}
                        >
                          <AlertTriangle size={16} className="mr-3 mt-0.5 text-red-600" />
                          <div>
                            <div className="font-medium text-red-700">Expire All Approved Discounts</div>
                            <div className="text-xs text-gray-500 mt-1">
                              Immediately expire ALL approved discounts (regardless of date)
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-center px-4 py-2 text-sm bg-gray-100 rounded-lg">
                <span className="mr-2 text-gray-600">Role:</span>
                <span className="font-medium capitalize">
                  {currentUser.role.replace("_", " ")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="px-6 py-8 w-full">
        <div className="flex mb-8 border-b border-gray-200">
          <button
            className={`px-4 py-2 font-medium text-sm border-b-2 ${
              activeTab === "list"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
            onClick={() => setActiveTab("list")}
          >
            Discount Mappings
          </button>
          <button
            className={`px-4 py-2 font-medium text-sm border-b-2 ${
              activeTab === "form"
                ? "border-blue-500 text-blue-600"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
            onClick={() => setActiveTab("form")}
          >
            {isEditing ? "Edit Mapping" : "Add New Mapping"}
          </button>
        </div>

        {activeTab === "list" ? (
          <div className="space-y-6">
            <div className="p-6 bg-white rounded-lg shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center space-x-4">
                  <div>
                    <label className="block mb-1 text-sm font-medium text-gray-700">
                      Mapping Type
                    </label>
                    <div className="flex space-x-2">
                      <button
                        className={`px-3 py-1.5 text-sm rounded-lg ${
                          mappingType === "sales"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                        onClick={() => setMappingType("sales")}
                      >
                        Sales Discount
                      </button>
                      <button
                        className={`px-3 py-1.5 text-sm rounded-lg ${
                          mappingType === "purchase"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                        onClick={() => setMappingType("purchase")}
                      >
                        Purchase Discount
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-3">
                  <button
                    className="flex items-center px-3 py-1.5 text-sm text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50"
                    onClick={() => setShowAdvancedFilters(true)}
                  >
                    <Filter size={16} className="mr-1.5" />
                    Advanced
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
              <div className="p-4 bg-white rounded-lg shadow-sm">
                <div className="flex items-center">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <Sparkles size={20} className="text-blue-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Total</p>
                    <p className="text-xl font-semibold">{stats.total}</p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-white rounded-lg shadow-sm">
                <div className="flex items-center">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <CheckCircle size={20} className="text-green-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">
                      Approved
                    </p>
                    <p className="text-xl font-semibold">{stats.approved}</p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-white rounded-lg shadow-sm">
                <div className="flex items-center">
                  <div className="p-2 bg-yellow-100 rounded-lg">
                    <Clock size={20} className="text-yellow-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Pending</p>
                    <p className="text-xl font-semibold">{stats.pending}</p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-white rounded-lg shadow-sm">
                <div className="flex items-center">
                  <div className="p-2 bg-red-100 rounded-lg">
                    <XCircle size={20} className="text-red-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">
                      Rejected
                    </p>
                    <p className="text-xl font-semibold">{stats.rejected}</p>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-white rounded-lg shadow-sm">
                <div className="flex items-center">
                  <div className="p-2 bg-gray-100 rounded-lg">
                    <AlertTriangle size={20} className="text-gray-600" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">
                      Expired
                    </p>
                    <p className="text-xl font-semibold">{stats.expired}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="overflow-hidden bg-white rounded-lg shadow-sm">
              {loading && (
                <div className="flex items-center justify-center p-8">
                  <div className="text-gray-500">Loading...</div>
                </div>
              )}

              {!loading && (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Target Type
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Product
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Brand
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Category
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Subcategory
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Discount Details
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Valid From
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Valid To
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Status
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">
                            Created By
                          </th>
                          <th className="px-6 py-3 text-xs font-medium tracking-wider text-right text-gray-500 uppercase">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {mappings.length === 0 ? (
                          <tr>
                            <td
                              colSpan="11"
                              className="px-6 py-8 text-center text-gray-500"
                            >
                              <div className="flex flex-col items-center justify-center">
                                <Search
                                  size={40}
                                  className="mb-2 text-gray-400"
                                />
                                <p>No discount mappings found</p>
                                <p className="text-sm text-gray-400">
                                  Try adjusting your filters or create a new
                                  mapping
                                </p>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          mappings.map((mapping) => (
                            <tr key={mapping._id} className="hover:bg-gray-50">
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-medium text-gray-900 capitalize">
                                  {mapping.targetType}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-medium text-gray-900">
                                  {mapping.product?.itemName || "-"}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-medium text-gray-900">
                                  {mapping.brand?.name || "-"}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-medium text-gray-900">
                                  {mapping.category?.name || "-"}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm font-medium text-gray-900">
                                  {mapping.subcategory?.name || "-"}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm text-gray-900">
                                  {mapping.discountType === "direct" && (
                                    <div>
                                      Direct: {mapping.directDiscountPercentage}
                                      %
                                    </div>
                                  )}
                                  {mapping.discountType === "both" && (
                                    <>
                                      <div className="font-semibold">
                                        Direct:{" "}
                                        {mapping.directDiscountPercentage}%
                                      </div>
                                      {mapping.levels?.map((level, index) => (
                                        <div key={index}>
                                          {level.levelName}:{" "}
                                          {level.discountPercentage}%
                                        </div>
                                      ))}
                                    </>
                                  )}
                                  {mapping.discountType === "level_based" &&
                                    mapping.levels?.map((level, index) => (
                                      <div key={index}>
                                        {level.levelName}:{" "}
                                        {level.discountPercentage}%
                                      </div>
                                    ))}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm text-gray-900">
                                  {formatDate(mapping.validFrom)}
                                </div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm text-gray-900 mb-1">
                                  {formatDate(mapping.validTo)}
                                </div>
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                                    getDateStatus(
                                      mapping.validFrom,
                                      mapping.validTo
                                    ).class
                                  }`}
                                >
                                  {
                                    getDateStatus(
                                      mapping.validFrom,
                                      mapping.validTo
                                    ).icon
                                  }
                                  <span className="ml-1">
                                    {
                                      getDateStatus(
                                        mapping.validFrom,
                                        mapping.validTo
                                      ).label
                                    }
                                  </span>
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span
                                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusClass(
                                    mapping.status
                                  )}`}
                                >
                                  {getStatusIcon(mapping.status)}
                                  <span className="ml-1">{mapping.status}</span>
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="text-sm text-gray-900">
                                  {mapping.createdBy?.name}
                                </div>
                                <div className="text-sm text-gray-500">
                                  {formatDate(mapping.createdAt)}
                                </div>
                              </td>
                              <td className="px-6 py-4 text-sm font-medium text-right whitespace-nowrap">
                                <div className="flex items-center justify-end space-x-2">
                                  <button
                                    className="text-blue-600 hover:text-blue-900"
                                    onClick={() => {
                                      setSelectedMapping(mapping);
                                      setShowViewModal(true);
                                    }}
                                    title="View Details"
                                  >
                                    <Eye size={16} />
                                  </button>

                                  {currentUser.role === "super_admin" &&
                                    mapping.status === "Pending Approval" && (
                                      <button
                                        className="text-green-600 hover:text-green-900"
                                        onClick={() => {
                                          setSelectedMapping(mapping);
                                          setShowApprovalModal(true);
                                        }}
                                        title="Approve/Reject"
                                      >
                                        <Star size={16} />
                                      </button>
                                    )}

                                  {canEditDiscounts && (
                                    <button
                                      className={`${
                                        mapping.status !== "Approved" ||
                                        currentUser.role === "super_admin" ||
                                        currentUser.role === "Super Admin"
                                          ? "text-indigo-600 hover:text-indigo-900"
                                          : "text-gray-400 cursor-not-allowed"
                                      }`}
                                      onClick={() => handleEdit(mapping)}
                                      title={
                                        mapping.status !== "Approved"
                                          ? "Edit discount mapping"
                                          : currentUser.role === "super_admin" ||
                                            currentUser.role === "Super Admin"
                                          ? "Super Admin: Edit approved discount (keeps approval)"
                                          : "Only Super Admin can edit approved discounts"
                                      }
                                      disabled={
                                        mapping.status === "Approved" &&
                                        currentUser.role !== "super_admin" &&
                                        currentUser.role !== "Super Admin"
                                      }
                                    >
                                      <Edit2 size={16} />
                                    </button>
                                  )}

                                  {canDeleteDiscounts && (
                                    <button
                                      className={`${
                                        mapping.status === "draft" ||
                                        currentUser.role === "super_admin" ||
                                        currentUser.role === "Super Admin"
                                          ? "text-red-600 hover:text-red-900"
                                          : "text-gray-400 cursor-not-allowed"
                                      }`}
                                      onClick={() => handleDelete(mapping._id)}
                                      title={
                                        mapping.status === "draft"
                                          ? "Delete"
                                          : currentUser.role ===
                                              "super_admin" ||
                                            currentUser.role === "Super Admin"
                                          ? "Super Admin: Delete any discount"
                                          : "Only draft discounts can be deleted"
                                      }
                                      disabled={
                                        mapping.status !== "draft" &&
                                        currentUser.role !== "super_admin" &&
                                        currentUser.role !== "Super Admin"
                                      }
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  )}

                                  {/* NEW: Individual Expire Button */}
                                  {(currentUser.role === "super_admin" || currentUser.role === "Super Admin") &&
                                   mapping.status === "Approved" && (
                                    <button
                                      className="text-orange-600 hover:text-orange-900"
                                      onClick={() => handleExpireIndividualDiscount(mapping._id, mapping.discountName)}
                                      title="Expire this discount immediately"
                                      disabled={loading}
                                    >
                                      <Clock size={16} />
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

                  {mappings.length > 0 && (
                    <Pagination
                      currentPage={pagination.currentPage}
                      totalPages={pagination.totalPages}
                      totalItems={pagination.totalItems}
                      itemsPerPage={pagination.itemsPerPage}
                      onPageChange={handlePageChange}
                    />
                  )}
                </>
              )}
            </div>

            <div className="flex justify-end">
              <button
                className="flex items-center px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                onClick={() => setActiveTab("form")}
                disabled={loading}
              >
                <Plus size={20} className="mr-2" />
                Add New Mapping
              </button>
            </div>
          </div>
        ) : (
          <DiscountMappingForm
            formData={formData}
            onInputChange={handleInputChange}
            onCancel={handleFormCancel}
            onSubmit={handleFormSubmit}
            isEditing={isEditing}
            mappingToEdit={selectedMapping}
            brands={brands}
            categories={categories}
            subcategories={subcategories}
            extendedSubcategories={extendedSubcategories}
            products={products}
            suppliers={suppliers}
            loading={loading}
            // Search states
            brandSearch={brandSearch}
            setBrandSearch={setBrandSearch}
            categorySearch={categorySearch}
            setCategorySearch={setCategorySearch}
            subcategorySearch={subcategorySearch}
            setSubcategorySearch={setSubcategorySearch}
            extendedSubcategorySearch={extendedSubcategorySearch}
            setExtendedSubcategorySearch={setExtendedSubcategorySearch}
            extendedSubcategory2Search={extendedSubcategory2Search}
            setExtendedSubcategory2Search={setExtendedSubcategory2Search}
            productSearch={productSearch}
            setProductSearch={setProductSearch}
            // Dropdown visibility states
            showBrandDropdown={showBrandDropdown}
            setShowBrandDropdown={setShowBrandDropdown}
            showCategoryDropdown={showCategoryDropdown}
            setShowCategoryDropdown={setShowCategoryDropdown}
            showSubcategoryDropdown={showSubcategoryDropdown}
            setShowSubcategoryDropdown={setShowSubcategoryDropdown}
            showExtendedSubcategoryDropdown={showExtendedSubcategoryDropdown}
            setShowExtendedSubcategoryDropdown={setShowExtendedSubcategoryDropdown}
            showExtendedSubcategory2Dropdown={showExtendedSubcategory2Dropdown}
            setShowExtendedSubcategory2Dropdown={setShowExtendedSubcategory2Dropdown}
            showProductDropdown={showProductDropdown}
            setShowProductDropdown={setShowProductDropdown}
          />
        )}
      </main>

      {showApprovalModal && selectedMapping && (
        <ApprovalModal
          mapping={selectedMapping}
          onClose={() => {
            setShowApprovalModal(false);
            setSelectedMapping(null);
          }}
          onApprove={handleApproval}
        />
      )}

      {showViewModal && selectedMapping && (
        <ViewModal
          mapping={selectedMapping}
          onClose={() => {
            setShowViewModal(false);
            setSelectedMapping(null);
          }}
        />
      )}

      <AdvancedFiltersModal
        isOpen={showAdvancedFilters}
        onClose={() => setShowAdvancedFilters(false)}
        filters={advancedFilters}
        onFilterChange={handleAdvancedFilterChange}
        onReset={handleResetAdvancedFilters}
        brands={brands}
        categories={categories}
        subcategories={subcategories}
      />

      {easterEggActive && (
        <div className="fixed p-3 bg-yellow-100 border border-yellow-300 rounded-lg shadow-lg bottom-4 right-4">
          <div className="flex items-center">
            <Sparkles size={16} className="mr-2 text-yellow-600" />
            <span className="text-sm text-yellow-800">
              Easter Egg Activated! Try typing the Konami code again.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default DiscountManagementSystem;
