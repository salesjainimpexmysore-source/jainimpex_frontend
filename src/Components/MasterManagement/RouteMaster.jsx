import { useState, useEffect } from "react";
import RefreshButton from "../RefreshButton";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader,
  AlertCircle,
  Save,
  X,
  MapPin,
  Users,
  Calendar,
  Clock,
  Eye,
} from "lucide-react";
import { useAuth } from "../../Context/AuthContext";
import apiService from "../../services/api";

const RouteMaster = () => {
  const { user: currentUser } = useAuth();

  // Data states
  const [routes, setRoutes] = useState([]);
  const [salesExecutives, setSalesExecutives] = useState([]);

  // Pagination states
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
  });

  // UI states
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    areas: [],
    pinCodes: [],
    salesExecutive: "",
    visitDays: [],
    estimatedDuration: "",
    priority: "Medium",
  });
  const [notification, setNotification] = useState({ message: "", type: "" });
  const [searchQuery, setSearchQuery] = useState("");
  const [editingItem, setEditingItem] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({
    show: false,
    id: null,
    name: "",
  });
  const [viewDialog, setViewDialog] = useState({
    show: false,
    route: null,
  });

  // Form input states
  const [areaInput, setAreaInput] = useState("");
  const [pinCodeInput, setPinCodeInput] = useState("");

  const weekDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const priorities = ["High", "Medium", "Low"];

  // Load initial data
  useEffect(() => {
    fetchRoutes();
    fetchSalesExecutives();
  }, [searchQuery]); // Remove pagination.currentPage from dependencies

  // API calls
  const fetchRoutes = async (page = 1) => {
    try {
      setLoading(true);
      const response = await apiService.getRoutes({
        page,
        limit: 10,
        search: searchQuery,
      });

      if (response.success) {
        setRoutes(response.routes || []);
        if (response.pagination) {
          setPagination(response.pagination);
        }
      }
    } catch (error) {
      console.error("Failed to fetch routes:", error);
      showNotification(error.message || "Failed to fetch routes", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchSalesExecutives = async () => {
    try {
      const response = await apiService.getUsers({ role: "sales_executive", limit: 1000 });
      if (response.success) {
        setSalesExecutives(response.users || []);
      }
    } catch (error) {
      console.error("Failed to fetch sales executives:", error);
    }
  };

  const showNotification = (message, type) => {
    setNotification({ message, type });
    setTimeout(() => setNotification({ message: "", type: "" }), 3000);
  };

  // Form handlers
  const handleAddRoute = () => {
    setEditingItem(null);
    setFormData({
      name: "",
      description: "",
      areas: [],
      pinCodes: [],
      salesExecutive: "",
      visitDays: [],
      estimatedDuration: "",
      priority: "Medium",
    });
    setShowAddForm(true);
  };

  const handleEdit = (route) => {
    setEditingItem(route);
    setFormData({
      name: route.name,
      description: route.description || "",
      areas: route.areas || [],
      pinCodes: route.pinCodes || [],
      salesExecutive: route.salesExecutive?._id || "",
      visitDays: route.visitDays || [],
      estimatedDuration: route.estimatedDuration || "",
      priority: route.priority || "Medium",
    });
    setShowAddForm(true);
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      showNotification("Route name is required", "error");
      return;
    }

    try {
      setLoading(true);
      let response;

      if (editingItem) {
        response = await apiService.updateRoute(editingItem._id, formData);
      } else {
        response = await apiService.createRoute(formData);
      }

      if (response.success) {
        showNotification(
          `Route ${editingItem ? "updated" : "created"} successfully`,
          "success"
        );
        setShowAddForm(false);
        fetchRoutes();
      }
    } catch (error) {
      console.error("Error saving route:", error);
      showNotification(error.message || "Failed to save route", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = (route) => {
    setDeleteDialog({
      show: true,
      id: route._id,
      name: route.name,
    });
  };

  const handleView = (route) => {
    setViewDialog({
      show: true,
      route: route,
    });
  };

  const confirmDelete = async () => {
    try {
      setLoading(true);
      const response = await apiService.deleteRoute(deleteDialog.id);

      if (response.success) {
        showNotification("Route deleted successfully", "success");
        setDeleteDialog({ show: false, id: null, name: "" });
        fetchRoutes();
      }
    } catch (error) {
      console.error("Delete error:", error);
      showNotification(error.message || "Failed to delete route", "error");
    } finally {
      setLoading(false);
    }
  };

  // Array handlers
  const handleAddArea = () => {
    if (areaInput.trim()) {
      setFormData({
        ...formData,
        areas: [...formData.areas, areaInput.trim()],
      });
      setAreaInput("");
    }
  };

  const handleRemoveArea = (index) => {
    setFormData({
      ...formData,
      areas: formData.areas.filter((_, i) => i !== index),
    });
  };

  const handleAddPinCode = () => {
    if (pinCodeInput.trim()) {
      setFormData({
        ...formData,
        pinCodes: [...formData.pinCodes, pinCodeInput.trim()],
      });
      setPinCodeInput("");
    }
  };

  const handleRemovePinCode = (index) => {
    setFormData({
      ...formData,
      pinCodes: formData.pinCodes.filter((_, i) => i !== index),
    });
  };

  const handleToggleVisitDay = (day) => {
    if (formData.visitDays.includes(day)) {
      setFormData({
        ...formData,
        visitDays: formData.visitDays.filter((d) => d !== day),
      });
    } else {
      setFormData({
        ...formData,
        visitDays: [...formData.visitDays, day],
      });
    }
  };

  // Pagination handlers
  const handlePageChange = (newPage) => {
    fetchRoutes(newPage);
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">Route Master</h1>
          <p className="text-gray-600 mt-1">Manage delivery and sales routes</p>
        </div>
        <RefreshButton onClick={() => fetchRoutes(currentPage)} refreshing={loading} />
      </div>

      {/* Notification */}
      {notification.message && (
        <div
          className={`mb-4 p-4 rounded-lg flex items-center gap-2 ${
            notification.type === "success"
              ? "bg-green-50 text-green-800 border border-green-200"
              : "bg-red-50 text-red-800 border border-red-200"
          }`}
        >
          <AlertCircle className="w-5 h-5" />
          <span>{notification.message}</span>
        </div>
      )}

      {/* Search and Add */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="flex gap-4 items-center">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search routes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <button
            onClick={handleAddRoute}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Route
          </button>
        </div>
      </div>

      {/* Routes Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : routes.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <MapPin className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p>No routes found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Code
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Sales Executive
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Dealers
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Priority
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
                  {routes.map((route) => (
                    <tr key={route._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {route.code}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {route.name}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {route.salesExecutive?.name || "Unassigned"}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Users className="w-4 h-4" />
                          {route.totalDealers || 0}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            route.priority === "High"
                              ? "bg-red-100 text-red-800"
                              : route.priority === "Medium"
                              ? "bg-yellow-100 text-yellow-800"
                              : "bg-green-100 text-green-800"
                          }`}
                        >
                          {route.priority}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            route.isActive
                              ? "bg-green-100 text-green-800"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {route.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleView(route)}
                            className="p-1 text-green-600 hover:bg-green-50 rounded"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEdit(route)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(route)}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-600">
                  Showing {(pagination.currentPage - 1) * pagination.itemsPerPage + 1} to{" "}
                  {Math.min(pagination.currentPage * pagination.itemsPerPage, pagination.totalItems)} of{" "}
                  {pagination.totalItems} routes
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handlePageChange(1)}
                    disabled={pagination.currentPage === 1}
                    className="p-2 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronsLeft className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handlePageChange(pagination.currentPage - 1)}
                    disabled={pagination.currentPage === 1}
                    className="p-2 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <span className="px-4 py-2 text-sm">
                    Page {pagination.currentPage} of {pagination.totalPages}
                  </span>
                  <button
                    onClick={() => handlePageChange(pagination.currentPage + 1)}
                    disabled={pagination.currentPage === pagination.totalPages}
                    className="p-2 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => handlePageChange(pagination.totalPages)}
                    disabled={pagination.currentPage === pagination.totalPages}
                    className="p-2 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronsRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Add/Edit Form Modal */}
      {showAddForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-800">
                  {editingItem ? "Edit Route" : "Add New Route"}
                </h2>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="p-2 hover:bg-gray-100 rounded-full"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Route Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter route name"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    rows="3"
                    placeholder="Enter route description"
                  />
                </div>

                {/* Sales Executive */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Sales Executive
                  </label>
                  <select
                    value={formData.salesExecutive}
                    onChange={(e) => setFormData({ ...formData, salesExecutive: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select Sales Executive</option>
                    {salesExecutives.map((se) => (
                      <option key={se._id} value={se._id}>
                        {se.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Areas */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Areas
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={areaInput}
                      onChange={(e) => setAreaInput(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && handleAddArea()}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter area name"
                    />
                    <button
                      onClick={handleAddArea}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.areas.map((area, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm flex items-center gap-2"
                      >
                        {area}
                        <button
                          onClick={() => handleRemoveArea(index)}
                          className="hover:text-blue-900"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Pin Codes */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Pin Codes
                  </label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={pinCodeInput}
                      onChange={(e) => setPinCodeInput(e.target.value)}
                      onKeyPress={(e) => e.key === "Enter" && handleAddPinCode()}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Enter pin code"
                    />
                    <button
                      onClick={handleAddPinCode}
                      className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.pinCodes.map((pinCode, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm flex items-center gap-2"
                      >
                        {pinCode}
                        <button
                          onClick={() => handleRemovePinCode(index)}
                          className="hover:text-green-900"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Visit Days */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Visit Days
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {weekDays.map((day) => (
                      <button
                        key={day}
                        onClick={() => handleToggleVisitDay(day)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                          formData.visitDays.includes(day)
                            ? "bg-blue-600 text-white"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        {day.substring(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Estimated Duration */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Estimated Duration (hours)
                  </label>
                  <input
                    type="number"
                    value={formData.estimatedDuration}
                    onChange={(e) => setFormData({ ...formData, estimatedDuration: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter duration in hours"
                    min="0"
                    step="0.5"
                  />
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Priority
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {priorities.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader className="w-5 h-5 animate-spin" />
                  ) : (
                    <Save className="w-5 h-5" />
                  )}
                  {editingItem ? "Update Route" : "Create Route"}
                </button>
                <button
                  onClick={() => setShowAddForm(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteDialog.show && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Route</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete route "{deleteDialog.name}"? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={confirmDelete}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {loading ? "Deleting..." : "Delete"}
              </button>
              <button
                onClick={() => setDeleteDialog({ show: false, id: null, name: "" })}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Route Dialog */}
      {viewDialog.show && viewDialog.route && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">Route Details</h3>
              <button
                onClick={() => setViewDialog({ show: false, route: null })}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Basic Information */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Basic Information</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500">Route Code</label>
                    <p className="text-sm font-medium text-gray-900">{viewDialog.route.code}</p>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Route Name</label>
                    <p className="text-sm font-medium text-gray-900">{viewDialog.route.name}</p>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Priority</label>
                    <p>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          viewDialog.route.priority === "High"
                            ? "bg-red-100 text-red-800"
                            : viewDialog.route.priority === "Medium"
                            ? "bg-yellow-100 text-yellow-800"
                            : "bg-green-100 text-green-800"
                        }`}
                      >
                        {viewDialog.route.priority}
                      </span>
                    </p>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Status</label>
                    <p>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${
                          viewDialog.route.isActive
                            ? "bg-green-100 text-green-800"
                            : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {viewDialog.route.isActive ? "Active" : "Inactive"}
                      </span>
                    </p>
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs text-gray-500">Description</label>
                    <p className="text-sm text-gray-900">{viewDialog.route.description || "No description"}</p>
                  </div>
                </div>
              </div>

              {/* Sales Executive */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Sales Executive</h4>
                <div className="flex items-center gap-2 text-sm text-gray-900">
                  <Users className="w-4 h-4 text-gray-500" />
                  {viewDialog.route.salesExecutive?.name || "Unassigned"}
                </div>
              </div>

              {/* Areas */}
              {viewDialog.route.areas && viewDialog.route.areas.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Areas Covered</h4>
                  <div className="flex flex-wrap gap-2">
                    {viewDialog.route.areas.map((area, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Pin Codes */}
              {viewDialog.route.pinCodes && viewDialog.route.pinCodes.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Pin Codes</h4>
                  <div className="flex flex-wrap gap-2">
                    {viewDialog.route.pinCodes.map((pinCode, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-purple-50 text-purple-700 rounded-full text-sm"
                      >
                        {pinCode}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Visit Days */}
              {viewDialog.route.visitDays && viewDialog.route.visitDays.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-3">Visit Days</h4>
                  <div className="flex flex-wrap gap-2">
                    {viewDialog.route.visitDays.map((day, index) => (
                      <span
                        key={index}
                        className="px-3 py-1 bg-green-50 text-green-700 rounded-full text-sm flex items-center gap-1"
                      >
                        <Calendar className="w-3 h-3" />
                        {day}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Additional Info */}
              <div>
                <h4 className="text-sm font-semibold text-gray-700 mb-3">Additional Information</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500">Estimated Duration</label>
                    <p className="text-sm text-gray-900 flex items-center gap-1">
                      <Clock className="w-4 h-4 text-gray-500" />
                      {viewDialog.route.estimatedDuration || 0} hours
                    </p>
                  </div>
                  <div>
                    <label className="text-xs text-gray-500">Total Dealers</label>
                    <p className="text-sm text-gray-900 flex items-center gap-1">
                      <Users className="w-4 h-4 text-gray-500" />
                      {viewDialog.route.totalDealers || 0}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 px-6 py-4">
              <button
                onClick={() => setViewDialog({ show: false, route: null })}
                className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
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

export default RouteMaster;
