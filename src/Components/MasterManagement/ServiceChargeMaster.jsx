import { useState, useEffect } from "react";
import { Plus, Edit2, Power, PowerOff, Package, Loader, Search } from "lucide-react";
import apiService from "../../services/api";
import RefreshButton from "../RefreshButton";

const ServiceChargeMaster = () => {
  const [charges, setCharges] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCharge, setEditingCharge] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterActive, setFilterActive] = useState("all"); // all, active, inactive
  
  const [formData, setFormData] = useState({
    chargeName: "",
    description: "",
    sacCode: "",
    taxApplicable: false,
    taxRate: "",
    accountId: "",
    isActive: true
  });
  
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    fetchCharges();
    fetchAccounts();
  }, []);

  const fetchCharges = async () => {
    try {
      setLoading(true);
      const response = await apiService.getAllServiceCharges();
      if (response.success) {
        setCharges(response.data || []);
      }
    } catch (error) {
      console.error("Error fetching service charges:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAccounts = async () => {
    try {
      const response = await apiService.getLedgerAccounts();
      if (response.success) {
        setAccounts(response.data || []);
      }
    } catch (error) {
      console.error("Error fetching accounts:", error);
    }
  };

  const handleAdd = () => {
    setEditingCharge(null);
    setFormData({
      chargeName: "",
      description: "",
      sacCode: "",
      taxApplicable: false,
      taxRate: "",
      accountId: "",
      isActive: true
    });
    setFormErrors({});
    setShowModal(true);
  };

  const handleEdit = (charge) => {
    setEditingCharge(charge);
    setFormData({
      chargeName: charge.chargeName || "",
      description: charge.description || "",
      sacCode: charge.sacCode || "",
      taxApplicable: charge.taxApplicable || false,
      taxRate: charge.taxRate || "",
      accountId: charge.accountId?._id || charge.accountId || "",
      isActive: charge.isActive !== false
    });
    setFormErrors({});
    setShowModal(true);
  };

  const validateForm = () => {
    const errors = {};
    
    if (!formData.chargeName || formData.chargeName.trim() === "") {
      errors.chargeName = "Charge name is required";
    }
    
    if (formData.sacCode && !/^99\d{4}$/.test(formData.sacCode)) {
      errors.sacCode = "SAC code must be 6 digits starting with 99 (e.g., 996511)";
    }
    
    if (formData.taxApplicable) {
      if (!formData.taxRate || parseFloat(formData.taxRate) <= 0) {
        errors.taxRate = "Tax rate must be greater than 0 when tax is applicable";
      }
      if (parseFloat(formData.taxRate) > 100) {
        errors.taxRate = "Tax rate cannot exceed 100%";
      }
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    try {
      const payload = {
        ...formData,
        taxRate: formData.taxApplicable ? parseFloat(formData.taxRate) : 0
      };
      
      let response;
      if (editingCharge) {
        response = await apiService.updateServiceCharge(editingCharge._id, payload);
      } else {
        response = await apiService.createServiceCharge(payload);
      }
      
      if (response.success) {
        setShowModal(false);
        fetchCharges();
      } else {
        alert(response.message || "Failed to save service charge");
      }
    } catch (error) {
      console.error("Error saving service charge:", error);
      alert(error.response?.data?.message || "Failed to save service charge");
    }
  };

  const handleToggleStatus = async (chargeId) => {
    try {
      const response = await apiService.toggleServiceChargeStatus(chargeId);
      if (response.success) {
        fetchCharges();
      }
    } catch (error) {
      console.error("Error toggling status:", error);
      alert("Failed to toggle status");
    }
  };

  const filteredCharges = charges.filter(charge => {
    // Filter by search query
    const matchesSearch = !searchQuery || 
      charge.chargeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      charge.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      charge.sacCode?.includes(searchQuery);
    
    // Filter by active status
    const matchesActiveFilter = filterActive === "all" ||
      (filterActive === "active" && charge.isActive) ||
      (filterActive === "inactive" && !charge.isActive);
    
    return matchesSearch && matchesActiveFilter;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg">
              <Package className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Service Charge Master</h1>
              <p className="text-sm text-gray-500">Manage freight, packing, and other service charges</p>
            </div>
          </div>
          <RefreshButton onClick={() => { fetchCharges(); fetchAccounts(); }} refreshing={loading} />
        </div>

        {/* Actions Bar */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by name, description, or SAC code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            
            <div className="flex gap-2">
              <select
                value={filterActive}
                onChange={(e) => setFilterActive(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
              
              <button
                onClick={handleAdd}
                className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add Service Charge
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Charge Name</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Description</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">SAC Code</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Tax</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Account</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Status</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredCharges.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-gray-400">
                        {searchQuery || filterActive !== "all" ? "No service charges match your filters" : "No service charges added yet"}
                      </td>
                    </tr>
                  ) : (
                    filteredCharges.map((charge) => (
                      <tr key={charge._id} className="hover:bg-indigo-50/40">
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">{charge.chargeName}</td>
                        <td className="px-4 py-3 text-sm text-gray-600">{charge.description || "—"}</td>
                        <td className="px-4 py-3 text-sm font-mono text-gray-700">{charge.sacCode || "—"}</td>
                        <td className="px-4 py-3 text-sm text-gray-700">
                          {charge.taxApplicable ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-green-100 text-green-700 text-xs font-medium">
                              {charge.taxRate}%
                            </span>
                          ) : (
                            <span className="text-gray-400">No Tax</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-600">
                          {charge.accountId?.accountName || charge.accountName || "—"}
                        </td>
                        <td className="px-4 py-3">
                          {charge.isActive ? (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-green-100 text-green-700 text-xs font-medium">
                              <div className="w-1.5 h-1.5 rounded-full bg-green-600"></div>
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-gray-100 text-gray-600 text-xs font-medium">
                              <div className="w-1.5 h-1.5 rounded-full bg-gray-400"></div>
                              Inactive
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => handleEdit(charge)}
                              className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg"
                              title="Edit"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => handleToggleStatus(charge._id)}
                              className={`p-1.5 rounded-lg ${
                                charge.isActive
                                  ? "text-red-600 hover:bg-red-50"
                                  : "text-green-600 hover:bg-green-50"
                              }`}
                              title={charge.isActive ? "Deactivate" : "Activate"}
                            >
                              {charge.isActive ? (
                                <PowerOff className="h-4 w-4" />
                              ) : (
                                <Power className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4">
              <h2 className="text-xl font-bold text-gray-900">
                {editingCharge ? "Edit Service Charge" : "Add New Service Charge"}
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="p-6">
              <div className="space-y-4">
                {/* Charge Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Charge Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.chargeName}
                    onChange={(e) => setFormData({ ...formData, chargeName: e.target.value })}
                    placeholder="e.g., Freight Charges, Packing Charges"
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 ${
                      formErrors.chargeName ? "border-red-500" : "border-gray-300"
                    }`}
                  />
                  {formErrors.chargeName && (
                    <p className="mt-1 text-sm text-red-600">{formErrors.chargeName}</p>
                  )}
                  <p className="mt-1 text-xs text-gray-500">Will be automatically capitalized</p>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Optional description"
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* SAC Code */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">SAC Code</label>
                  <input
                    type="text"
                    value={formData.sacCode}
                    onChange={(e) => setFormData({ ...formData, sacCode: e.target.value })}
                    placeholder="e.g., 996511"
                    maxLength={6}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 ${
                      formErrors.sacCode ? "border-red-500" : "border-gray-300"
                    }`}
                  />
                  {formErrors.sacCode && (
                    <p className="mt-1 text-sm text-red-600">{formErrors.sacCode}</p>
                  )}
                  <p className="mt-1 text-xs text-gray-500">6 digits starting with 99 (for GST reporting)</p>
                </div>

                {/* Tax Applicable */}
                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                  <input
                    type="checkbox"
                    id="taxApplicable"
                    checked={formData.taxApplicable}
                    onChange={(e) => setFormData({ ...formData, taxApplicable: e.target.checked, taxRate: e.target.checked ? formData.taxRate : "" })}
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="taxApplicable" className="text-sm font-medium text-gray-700 cursor-pointer">
                    Tax Applicable
                  </label>
                </div>

                {/* Tax Rate */}
                {formData.taxApplicable && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tax Rate (%) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      value={formData.taxRate}
                      onChange={(e) => setFormData({ ...formData, taxRate: e.target.value })}
                      placeholder="e.g., 18"
                      min="0"
                      max="100"
                      step="0.01"
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-indigo-500 ${
                        formErrors.taxRate ? "border-red-500" : "border-gray-300"
                      }`}
                    />
                    {formErrors.taxRate && (
                      <p className="mt-1 text-sm text-red-600">{formErrors.taxRate}</p>
                    )}
                  </div>
                )}

                {/* Account Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Ledger Account</label>
                  <select
                    value={formData.accountId}
                    onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Default Account --</option>
                    {accounts.map((account) => (
                      <option key={account._id} value={account._id}>
                        {account.accountName} ({account.accountGroup})
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-gray-500">Select account for ledger posting (optional)</p>
                </div>

                {/* Active Status */}
                {editingCharge && (
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                    <input
                      type="checkbox"
                      id="isActive"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                    />
                    <label htmlFor="isActive" className="text-sm font-medium text-gray-700 cursor-pointer">
                      Active
                    </label>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-3 mt-6 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
                >
                  {editingCharge ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServiceChargeMaster;
