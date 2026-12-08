import React, { useState, useEffect } from "react";
import {
  Search,
  Filter,
  Download,
  Plus,
  Edit,
  Trash2,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  Shield,
  XCircle,
  Eye,
  EyeOff,
  Lock,
  Key,
  MapPin,
  Loader,
  AlertCircle,
  Calendar,
  RotateCcw,
  Percent,
} from "lucide-react";
import { useAuth } from "../Context/AuthContext";
import apiService from "../services/api";
import { logDownload, logFailedDownload } from "../utils/downloadLogger";

const STANDARD_DISCOUNT_LEVELS = [
  'Loyalty Discount',
  'Bulk Discount',
  'Load Discount',
  'Consistency Discount',
  'Prompt Discount',
  'Executive Discount',
  'MD Discount',
  'ACD Discount',
  'CD Discount',
  'Others'
];

const UserManagement = () => {
  const { user: currentUser } = useAuth();
  const canManageSuperAdmins = currentUser?.role === "super_admin";
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Available permissions with categories (will be fetched from backend)
  const [AVAILABLE_PERMISSIONS, setAvailablePermissions] = useState({});
  const [AVAILABLE_REGIONS, setAvailableRegions] = useState([]);
  const [ROLE_PERMISSIONS, setRolePermissions] = useState({});
  const [availableDiscountLevels, setAvailableDiscountLevels] = useState(STANDARD_DISCOUNT_LEVELS);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [roleFilter, setRoleFilter] = useState("All");
  const [showDealerUsers, setShowDealerUsers] = useState(false); // Hide dealer-role users by default
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  const isProtectedSuperAdmin = (targetUser) =>
    targetUser?.role === "super_admin" && !canManageSuperAdmins;

  // Fetch users and config
  useEffect(() => {
    fetchUsers();
    fetchPermissionsConfig();
  }, [currentPage, itemsPerPage, searchTerm, statusFilter, roleFilter, showDealerUsers, startDate, endDate]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const params = {
        page: currentPage,
        limit: itemsPerPage,
        search: searchTerm,
        ...(statusFilter !== "All" && { status: statusFilter }),
        ...(roleFilter !== "All" && { role: roleFilter }),
        ...(!showDealerUsers && roleFilter === "All" && { excludeRole: 'dealer' }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      };

      const response = await apiService.getUsers(params);
      
      if (response.success) {
        // Backend now returns both _id and id fields for consistency
        setUsers(response.users);
        setTotalPages(response.totalPages);
        setTotalUsers(response.total);
      }
    } catch (error) {
      console.error("Failed to fetch users:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchPermissionsConfig = async () => {
    try {
      const response = await apiService.getPermissionsConfig();
      if (response.success) {
        setAvailablePermissions(response.permissions);
        setRolePermissions(response.rolePermissions);
        setAvailableDiscountLevels([
          ...new Set([
            ...STANDARD_DISCOUNT_LEVELS,
            ...(response.discountLevelNames || [])
              .filter((levelName) => typeof levelName === 'string')
              .map((levelName) => levelName.trim())
              .filter(Boolean)
          ])
        ]);
      }
      
      // Fetch regions from RegionManagement
      try {
        const regionsResponse = await apiService.getRegions({ status: 'active' });
        if (regionsResponse.success && regionsResponse.regions) {
          // Store full region objects with id and name
          setAvailableRegions(regionsResponse.regions);
        } else if (response.regions) {
          // Fallback to regions from permissions config if available
          setAvailableRegions(response.regions);
        }
      } catch (regionError) {
        console.error("Failed to fetch regions:", regionError);
        // Fallback to regions from permissions config if region fetch fails
        if (response.regions) {
          setAvailableRegions(response.regions);
        }
      }
    } catch (error) {
      console.error("Failed to fetch permissions config:", error);
    }
  };

  const handleEditUser = (user) => {
    if (isProtectedSuperAdmin(user)) {
      setError("Only a Super Admin can manage Super Admin accounts.");
      return;
    }
    setSelectedUser(user);
    setShowUserModal(true);
  };

  const handleDeleteUser = (user) => {
    if (isProtectedSuperAdmin(user)) {
      setError("Only a Super Admin can manage Super Admin accounts.");
      return;
    }
    setSelectedUser(user);
    setShowDeleteModal(true);
  };

  const handleManagePermissions = (user) => {
    if (isProtectedSuperAdmin(user)) {
      setError("Only a Super Admin can manage Super Admin accounts.");
      return;
    }
    setSelectedUser(user);
    setShowPermissionModal(true);
  };

  const confirmDelete = async () => {
    try {
      setLoading(true);
      const userId = selectedUser?._id;
      
      if (!userId) {
        setError("User ID not found. Cannot delete user.");
        return;
      }
      
      const response = await apiService.deleteUser(userId);
      
      if (response.success) {
        setShowDeleteModal(false);
        setSelectedUser(null);
        fetchUsers(); // Refresh the list
      }
    } catch (error) {
      console.error("Failed to delete user:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleAddUser = () => {
    setSelectedUser(null);
    setShowUserModal(true);
  };

 const saveUser = async (userData) => {
  try {
    setLoading(true);
    setError("");

    let response;
    if (selectedUser && selectedUser._id) {
      // Update existing user
      response = await apiService.updateUser(selectedUser._id, userData);
    } else {
      // Add new user
      response = await apiService.createUser(userData);
    }

    if (response.success) {
      setShowUserModal(false);
      setSelectedUser(null);
      fetchUsers(); // Refresh the list
    } else {
      // Set error that will be displayed in the modal
      setError(response.message || 'Failed to save user');
      throw new Error(response.message || 'Failed to save user');
    }
  } catch (error) {
    console.error("Failed to save user:", error);
    
    // Handle specific error types
    let errorMessage = 'An error occurred while saving the user';
    
    if (error.response?.data?.message) {
      errorMessage = error.response.data.message;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    // Handle specific error cases
    if (errorMessage.includes('already exists')) {
      errorMessage = 'A user with this email or username already exists.';
    } else if (errorMessage.includes('Password must be')) {
      errorMessage = 'Password must be at least 6 characters long.';
    } else if (errorMessage.includes('validation')) {
      errorMessage = 'Please check all required fields and try again.';
    } else if (errorMessage.includes('Network')) {
      errorMessage = 'Network error. Please check your connection and try again.';
    }
    
    // Set error message for display
    setError(errorMessage);
    // Re-throw to be caught by modal
    throw new Error(errorMessage);
  } finally {
    setLoading(false);
  }
};

  const savePermissions = async (permissions, assignedRegions = []) => {
    try {
      setLoading(true);
      const userId = selectedUser?._id;
      
      if (!userId) {
        setError("User ID not found. Cannot update permissions.");
        return;
      }
      
      const response = await apiService.updateUserPermissions(
        userId, 
        permissions, 
        assignedRegions
      );
      
      if (response.success) {
        setShowPermissionModal(false);
        fetchUsers(); // Refresh the list
      }
    } catch (error) {
      console.error("Failed to update permissions:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const getRoleBadgeColor = (role) => {
    const colors = {
      super_admin: "bg-purple-100 text-purple-800",
      admin: "bg-[#EF7F1B]/10 text-blue-800",
      sub_admin: "bg-orange-100 text-orange-800",
      sales_manager: "bg-green-100 text-green-800",
      purchase_manager: "bg-indigo-100 text-indigo-800",
      finance_manager: "bg-yellow-100 text-yellow-800",
      hr_manager: "bg-pink-100 text-pink-800",
      sales_executive: "bg-gray-100 text-gray-800",
      delivery_executive: "bg-blue-100 text-blue-800",
      warehouse_manager: "bg-teal-100 text-teal-800",
      inventory_manager: "bg-cyan-100 text-cyan-800",
    };
    return colors[role] || "bg-gray-100 text-gray-800";
  };

  const formatDate = (dateString) => {
    if (!dateString) return "Never";
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  // Reset Filters function
  const handleResetFilters = () => {
    setSearchTerm("");
    setStatusFilter("All");
    setRoleFilter("All");
    setStartDate("");
    setEndDate("");
    setCurrentPage(1);
  };

  // PDF Export function
  const handleExportToPDF = async () => {
    try {
      setExportLoading(true);
      setError("");

      // Check if user is authenticated
      if (!currentUser) {
        throw new Error('User not authenticated. Please login again.');
      }

      // Check if user has super admin privileges
      if (currentUser.role !== 'super_admin') {
        throw new Error(`Access denied: Super admin privileges required for PDF export. Current role: ${currentUser.role}`);
      }

      // Check if token exists
      const token = sessionStorage.getItem('token');
      if (!token) {
        throw new Error('Authentication token not found. Please login again.');
      }

      console.log('Authentication check passed:', {
        user: currentUser.name,
        role: currentUser.role,
        tokenExists: !!token
      });

      const params = {
        search: searchTerm,
        ...(statusFilter !== "All" && { status: statusFilter }),
        ...(roleFilter !== "All" && { role: roleFilter }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      };

      console.log('Exporting PDF with params:', params);
      console.log('Current user:', currentUser);

      const response = await apiService.exportUsersToPDF(params);
      
      console.log('PDF response:', response);
      console.log('Response data type:', typeof response.data);
      console.log('Response data size:', response.data?.size || response.data?.length);
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);

      if (!response.data) {
        throw new Error('No PDF data received from server');
      }
      
      if (response.data.size === 0) {
        throw new Error('PDF file is empty - this might indicate no users found or server error');
      }
      
      // Create blob and download
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `users-report-${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      // Log the download
      await logDownload(
        'User Management',
        'User Management Report',
        'PDF',
        blob.size,
        {
          filters: params,
          reportType: 'PDF'
        }
      );

    } catch (error) {
      console.error('PDF export error:', error);
      console.error('Error details:', error.response?.data);
      setError('Failed to export PDF: ' + (error.response?.data?.message || error.message));
      
      const params = {
        search: searchTerm,
        ...(statusFilter !== "All" && { status: statusFilter }),
        ...(roleFilter !== "All" && { role: roleFilter }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      };
      
      // Log failed download
      await logFailedDownload(
        'User Management',
        'User Management Report',
        error,
        {
          filters: params,
          reportType: 'PDF'
        }
      );
    } finally {
      setExportLoading(false);
    }
  };

  // Calculate pagination indices
  const indexOfFirstItem = (currentPage - 1) * itemsPerPage + 1;
  const indexOfLastItem = Math.min(currentPage * itemsPerPage, totalUsers);

  return (
    <div className="p-6">
      {/* Error Alert */}
      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center">
          <AlertCircle size={16} className="mr-2" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-800">User Management</h2>
        <button
          onClick={handleAddUser}
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center disabled:opacity-50"
        >
          {loading ? <Loader size={18} className="animate-spin mr-2" /> : <Plus size={18} className="mr-2" />}
          Add New User
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-md p-6">
        {/* Search and Filters */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div className="relative w-full md:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option key="status-all" value="All">All Status</option>
              <option key="status-active" value="Active">Active</option>
              <option key="status-inactive" value="Inactive">Inactive</option>
            </select>

            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option key="role-all" value="All">All Roles</option>
              <option key="role-super-admin" value="super_admin">Super Admin</option>
              <option key="role-admin" value="admin">Admin</option>
              <option key="role-sub-admin" value="sub_admin">Sub Admin</option>
              <option key="role-sales-manager" value="sales_manager">Sales Manager</option>
              <option key="role-purchase-manager" value="purchase_manager">Purchase Manager</option>
              <option key="role-finance-manager" value="finance_manager">Finance Manager</option>
              <option key="role-hr-manager" value="hr_manager">HR Manager</option>
              <option key="role-sales-executive" value="sales_executive">Sales Executive</option>
              <option key="role-delivery-executive" value="delivery_executive">Delivery Executive</option>
              <option key="role-warehouse-manager" value="warehouse_manager">Warehouse Manager</option>
            </select>

            {/* Show/Hide Dealer Users toggle */}
            <button
              onClick={() => { setShowDealerUsers(!showDealerUsers); setCurrentPage(1); }}
              className={`px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${
                showDealerUsers
                  ? 'bg-blue-100 text-blue-700 border-blue-300'
                  : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
              }`}
              title={showDealerUsers ? 'Dealer app users are visible' : 'Show dealer app users'}
            >
              {showDealerUsers ? '👤 Dealers Shown' : '👤 Show Dealers'}
            </button>

            {/* Date Filters */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="From Date"
                />
              </div>
              <div className="relative">
                <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="To Date"
                />
              </div>
            </div>

            <div className="flex space-x-2">
              <button 
                onClick={handleResetFilters}
                className="flex items-center px-3 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100"
              >
                <RotateCcw size={16} className="mr-2" /> Reset Filters
              </button>
              <button 
                onClick={handleExportToPDF}
                disabled={exportLoading || loading}
                className="flex items-center px-3 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {exportLoading ? (
                  <Loader size={16} className="animate-spin mr-2" />
                ) : (
                  <Download size={16} className="mr-2" />
                )}
                {exportLoading ? 'Exporting...' : 'Export PDF'}
              </button>
            </div>
          </div>
        </div>

        {/* Users Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Contact
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Role & Permissions
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last Login
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center">
                    <div className="flex justify-center items-center">
                      <Loader size={24} className="animate-spin text-blue-600" />
                      <span className="ml-2 text-gray-600">Loading users...</span>
                    </div>
                  </td>
                </tr>
              ) : users.length > 0 ? (
                users.map((user) => (
                  <tr key={`user-${user._id}`} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className="h-10 w-10 rounded-full bg-[#EF7F1B]/10 flex items-center justify-center text-blue-600 font-medium">
                            {user.name.charAt(0)}
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {user.name}
                          </div>
                          <div className="text-sm text-gray-500">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{user.phone}</div>
                      <div className="text-sm text-gray-500 flex items-center">
                        <MapPin size={14} className="mr-1" /> {user.location}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-col space-y-1">
                        <span
                          className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getRoleBadgeColor(
                            user.role
                          )}`}
                        >
                          {user.role
                            .replace("_", " ")
                            .replace(/\b\w/g, (l) => l.toUpperCase())}
                        </span>
                        <div className="text-xs text-gray-500">
                          {user.role === "super_admin"
                            ? "All Permissions"
                            : `${user.permissions?.length || 0} permissions`}
                        </div>
                        {user.assignedRegions?.length > 0 && (
                          <div className="text-xs text-blue-600">
                            {user.assignedRegions.length} regions assigned
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          user.status === "Active"
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(user.lastLogin)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleEditUser(user)}
                          disabled={loading || isProtectedSuperAdmin(user)}
                          className="text-blue-600 hover:text-blue-900 p-1 rounded-full hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          title={isProtectedSuperAdmin(user) ? "Only a Super Admin can edit this account" : "Edit User"}
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleManagePermissions(user)}
                          disabled={loading || isProtectedSuperAdmin(user)}
                          className="text-green-600 hover:text-green-900 p-1 rounded-full hover:bg-green-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          title={isProtectedSuperAdmin(user) ? "Only a Super Admin can manage these permissions" : "Manage Permissions"}
                        >
                          <Shield size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user)}
                          disabled={loading || user._id === currentUser?._id || isProtectedSuperAdmin(user)}
                          className="text-red-600 hover:text-red-900 p-1 rounded-full hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          title={
                            user._id === currentUser?._id
                              ? "You cannot delete your own account"
                              : isProtectedSuperAdmin(user)
                                ? "Only a Super Admin can delete this account"
                                : "Delete User"
                          }
                        >
                          <Trash2 size={16} />
                        </button>
                        {/* <button className="text-gray-600 hover:text-gray-900 p-1 rounded-full hover:bg-gray-100">
                          <MoreVertical size={16} />
                        </button> */}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="6"
                    className="px-6 py-4 text-center text-sm text-gray-500"
                  >
                    No users found matching your criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between mt-6 gap-4">
          <div className="text-sm text-gray-700">
            Showing <span className="font-medium">{indexOfFirstItem}</span>{" "}
            to{" "}
            <span className="font-medium">{indexOfLastItem}</span>{" "}
            of <span className="font-medium">{totalUsers}</span>{" "}
            results
          </div>

          <div className="flex items-center gap-2">
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2 py-1 border border-gray-300 rounded-md text-sm"
            >
              <option key="per-page-5" value="5">5 per page</option>
              <option key="per-page-10" value="10">10 per page</option>
              <option key="per-page-20" value="20">20 per page</option>
            </select>

            <div className="flex space-x-1">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1 || loading}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={16} />
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                (page) => (
                  <button
                    key={`page-${page}`}
                    onClick={() => setCurrentPage(page)}
                    disabled={loading}
                    className={`px-3 py-1 border rounded-md text-sm ${
                      currentPage === page
                        ? "border-blue-500 bg-blue-50 text-blue-600"
                        : "border-gray-300 text-gray-700 hover:bg-gray-100"
                    } disabled:opacity-50`}
                  >
                    {page}
                  </button>
                )
              )}

              <button
                onClick={() =>
                  setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                }
                disabled={currentPage === totalPages || loading}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showUserModal && (
        <UserModal
          user={selectedUser}
          onClose={() => setShowUserModal(false)}
          onSave={saveUser}
          availableRegions={AVAILABLE_REGIONS}
          availablePermissions={AVAILABLE_PERMISSIONS}
          rolePermissions={ROLE_PERMISSIONS}
          availableDiscountLevels={availableDiscountLevels}
          canManageSuperAdmins={canManageSuperAdmins}
          loading={loading}
        />
      )}

      {showPermissionModal && (
        <PermissionModal
          user={selectedUser}
          onClose={() => setShowPermissionModal(false)}
          onSave={savePermissions}
          availablePermissions={AVAILABLE_PERMISSIONS}
          availableRegions={AVAILABLE_REGIONS}
          loading={loading}
        />
      )}

      {showDeleteModal && (
        <DeleteModal
          user={selectedUser}
          onClose={() => setShowDeleteModal(false)}
          onConfirm={confirmDelete}
          loading={loading}
        />
      )}
    </div>
  );
};

// Enhanced User Modal Component
// Enhanced UserModal Component
const UserModal = ({
  user,
  onClose,
  onSave,
  availableRegions,
  availablePermissions,
  rolePermissions,
  availableDiscountLevels,
  canManageSuperAdmins,
  loading,
}) => {
  const [formData, setFormData] = useState({
    name: user?.name || "",
    username: user?.username || "",
    email: user?.email || "",
    phone: user?.phone || "",
    role: user?.role || "sales_executive",
    status: user?.status || "Active",
    password: "",
    confirmPassword: "",
    assignedRegions: user?.assignedRegions || [],
    permissions: user?.permissions || [],
    allowedDiscountLevels: user?.allowedDiscountLevels || [],
    location: user?.location || "Default Location"
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [error, setError] = useState("");
  const [expandedCategories, setExpandedCategories] = useState({});

  // Set default permissions when role changes for new users
  useEffect(() => {
    if (!user && rolePermissions && formData.role) {
      const defaultPermissions = rolePermissions[formData.role] || [];
      setFormData(prev => ({
        ...prev,
        permissions: defaultPermissions
      }));
    }
  }, [formData.role, user, rolePermissions]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear errors when user types
    if (name === 'password' || name === 'confirmPassword') {
      setPasswordError("");
    }
    setError("");
  };

  const handleRegionChange = (regionId, checked) => {
    setFormData(prev => ({
      ...prev,
      assignedRegions: checked
        ? [...prev.assignedRegions, regionId]
        : prev.assignedRegions.filter(r => r !== regionId)
    }));
  };

  const handleDiscountLevelChange = (level, checked) => {
    setFormData(prev => ({
      ...prev,
      allowedDiscountLevels: checked
        ? [...prev.allowedDiscountLevels, level]
        : prev.allowedDiscountLevels.filter(l => l !== level)
    }));
  };

  const handlePermissionChange = (permissionId, checked) => {
    setFormData(prev => ({
      ...prev,
      permissions: checked
        ? [...prev.permissions, permissionId]
        : prev.permissions.filter(p => p !== permissionId)
    }));
      if (checked) {
    const modulePermission = `${permissionId.split('.')[0]}.management`;
    if (!formData.permissions.includes(modulePermission)) {
      setFormData(prev => ({
        ...prev,
        permissions: [...prev.permissions, modulePermission]
      }));
    }
  }
  };

  const handleCategoryToggle = (category, checked) => {
    const categoryPermissions = availablePermissions[category]?.map(p => p.id) || [];
    if (checked) {
          setFormData(prev => ({
      ...prev,
      permissions: [...new Set([...prev.permissions, ...categoryPermissions])]
    }));
    } else {
      setFormData(prev => ({
        ...prev,
        permissions: prev.permissions.filter(p => !categoryPermissions.includes(p))
      }));
    }
  
  };

  const isCategoryChecked = (category) => {
    const categoryPermissions = availablePermissions[category]?.map(p => p.id) || [];
    return categoryPermissions.every(p => formData.permissions.includes(p));
  };

  const isCategoryIndeterminate = (category) => {
    const categoryPermissions = availablePermissions[category]?.map(p => p.id) || [];
    const checkedCount = categoryPermissions.filter(p => formData.permissions.includes(p)).length;
    return checkedCount > 0 && checkedCount < categoryPermissions.length;
  };

  const toggleCategory = (category) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const validateForm = () => {
    // Required fields validation
    if (!formData.name.trim()) {
      setError("Full name is required");
      return false;
    }
    if (!formData.username.trim()) {
      setError("Username is required");
      return false;
    }
    if (formData.username.includes("@")) {
      setError('Username cannot be an email address (no "@" allowed). Use a plain username like "nilesh".');
      return false;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(formData.username.trim())) {
      setError("Username can only contain letters, numbers, dot, underscore and hyphen");
      return false;
    }
    if (formData.username.trim().length < 3) {
      setError("Username must be at least 3 characters long");
      return false;
    }
    if (!formData.email.trim()) {
      setError("Email is required");
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setError("Please enter a valid email address");
      return false;
    }
    if (!formData.phone.trim()) {
      setError("Phone number is required");
      return false;
    }

    // Password validation for new users
    if (!user) {
      if (!formData.password) {
        setPasswordError("Password is required for new users");
        return false;
      }
      if (formData.password.length < 6) {
        setPasswordError("Password must be at least 6 characters long");
        return false;
      }
      if (formData.password !== formData.confirmPassword) {
        setPasswordError("Passwords do not match");
        return false;
      }
    } else {
      // For existing users, validate password only if provided
      if (formData.password && formData.password.length < 6) {
        setPasswordError("Password must be at least 6 characters long");
        return false;
      }
      if (formData.password && formData.password !== formData.confirmPassword) {
        setPasswordError("Passwords do not match");
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setPasswordError("");

    if (!validateForm()) {
      return;
    }

    // Prepare data for API
    const userData = {
      name: formData.name.trim(),
      username: formData.username.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim(),
      role: formData.role,
      status: formData.status,
      permissions: formData.permissions,
      assignedRegions: formData.assignedRegions,
      allowedDiscountLevels: formData.allowedDiscountLevels,
      location: formData.location
    };

    // Only include password if provided (for new users or password change)
    if (formData.password) {
      userData.password = formData.password;
    }

    try {
      await onSave(userData);
    } catch (err) {
      // Error will be displayed in the error state
      setError(err.message || 'Failed to save user');
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-5xl max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">
            {user ? "Edit User" : "Add New User"}
          </h3>
        </div>

        <form onSubmit={handleSubmit} className="flex-grow overflow-y-auto">
          {(error || passwordError) && (
            <div className="mx-6 mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center">
              <AlertCircle size={16} className="mr-2" />
              <span className="text-sm">{error || passwordError}</span>
            </div>
          )}

          <div className="px-6 py-4 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            {/* Left Column - User Details */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Username *
                </label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Role *
                  </label>
                  <select
                    name="role"
                    value={formData.role}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {canManageSuperAdmins && (
                      <option value="super_admin">Super Admin</option>
                    )}
                    <option value="admin">Admin</option>
                    <option value="sub_admin">Sub Admin</option>
                    <option value="sales_manager">Sales Manager</option>
                    <option value="purchase_manager">Purchase Manager</option>
                    <option value="finance_manager">Finance Manager</option>
                    <option value="hr_manager">HR Manager</option>
                    <option value="sales_executive">Sales Executive</option>
                    <option value="delivery_executive">Delivery Executive</option>
                    <option value="warehouse_manager">Warehouse Manager</option>
                    <option value="inventory_manager">Inventory Manager</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status *
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location
                </label>
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Enter user location"
                />
              </div>

              {/* Region Assignment for Sub Admin and Sales Executive */}
              {(formData.role === "sub_admin" || formData.role === "sales_executive") && (
                <div className="pt-4 border-t">
                  <h4 className="text-sm font-medium text-gray-800 mb-2 flex items-center">
                    <MapPin size={16} className="mr-2" /> Assigned Regions
                    <span className="ml-2 text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                      {formData.assignedRegions.length} selected
                    </span>
                  </h4>
                  <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto border rounded-lg p-3">
                    {availableRegions.map((region) => {
                      // Standardize region ID - prefer _id, fallback to id, then string
                      const regionId = region._id || region.id || region;
                      const regionName = region.name || region;
                      return (
                        <label key={`region-${regionId}`} className="flex items-center space-x-2 text-sm">
                          <input
                            type="checkbox"
                            checked={formData.assignedRegions.includes(regionId)}
                            onChange={(e) => handleRegionChange(regionId, e.target.checked)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-gray-700">{regionName}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Allowed Discount Levels */}
              <div className="pt-4 border-t">
                <h4 className="text-sm font-medium text-gray-800 mb-2 flex items-center">
                  <Percent size={16} className="mr-2" /> Allowed Discount Levels
                  <span className="ml-2 text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                    {formData.allowedDiscountLevels.length} selected
                  </span>
                </h4>
                <p className="text-xs text-gray-500 mb-2">
                  Controls invoice discount levels and the Sales Order reference shown to this user. Applies to every role, including Super Admin.
                </p>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto border rounded-lg p-3">
                  {[...new Set([
                    ...(availableDiscountLevels || STANDARD_DISCOUNT_LEVELS),
                    ...(formData.allowedDiscountLevels || [])
                  ])].map((level) => (
                    <label key={`discount-${level}`} className="flex items-center space-x-2 text-sm">
                      <input
                        type="checkbox"
                        checked={formData.allowedDiscountLevels.includes(level)}
                        onChange={(e) => handleDiscountLevelChange(level, e.target.checked)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-gray-700">{level}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="pt-4 border-t">
                <h4 className="text-sm font-medium text-gray-800 mb-3 flex items-center">
                  <Lock size={16} className="mr-2" />
                  {user ? "Change Password" : "Set Password"}
                </h4>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {user ? "New Password" : "Password *"}
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder={user ? "Leave blank to keep current" : "Enter password"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                      >
                        {showPassword ? (
                          <EyeOff size={16} className="text-gray-400" />
                        ) : (
                          <Eye size={16} className="text-gray-400" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Confirm Password {!user && "*"}
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        name="confirmPassword"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Confirm password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center"
                      >
                        {showConfirmPassword ? (
                          <EyeOff size={16} className="text-gray-400" />
                        ) : (
                          <Eye size={16} className="text-gray-400" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column - Permissions & Regions */}
            <div className="space-y-4">
              {formData.role === "super_admin" ? (
                <div className="h-full flex items-center justify-center bg-purple-50 rounded-lg p-6">
                  <div className="text-center">
                    <Shield size={40} className="text-purple-500 mx-auto mb-3" />
                    <h4 className="text-md font-semibold text-gray-800">Super Admin</h4>
                    <p className="text-sm text-gray-600 mt-1">
                      Has full system access. Permissions cannot be modified.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col">
                  <h4 className="text-sm font-medium text-gray-800 mb-2 flex items-center">
                    <Key size={16} className="mr-2" /> Permissions
                    <span className="ml-2 text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                      {formData.permissions.length} selected
                    </span>
                  </h4>
                  <div className="flex-grow space-y-2 overflow-y-auto border rounded-lg p-3" style={{ maxHeight: '65vh' }}>
                    {Object.entries(availablePermissions).map(([category, permissions]) => (
                      <div key={category} className="border border-gray-200 rounded-lg">
                        <div
                          className="flex items-center justify-between p-2 bg-gray-50 cursor-pointer hover:bg-gray-100"
                          onClick={() => toggleCategory(category)}
                        >
                          <div className="flex items-center space-x-3">
                            <input
                              type="checkbox"
                              checked={isCategoryChecked(category)}
                              ref={(input) => {
                                if (input) input.indeterminate = isCategoryIndeterminate(category);
                              }}
                              onChange={(e) => handleCategoryToggle(category, e.target.checked)}
                              onClick={(e) => e.stopPropagation()}
                              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span className="font-medium text-gray-800 text-sm">
                              {category}
                            </span>
                          </div>
                          <ChevronRight
                            size={16}
                            className={`text-gray-400 transition-transform ${
                              expandedCategories[category] ? "rotate-90" : ""
                            }`}
                          />
                        </div>
                        {expandedCategories[category] && (
                          <div className="p-3 border-t">
                            <div className="space-y-2">
                              {permissions.map((permission) => (
                                <label
                                  key={permission.id}
                                  className="flex items-start space-x-3 text-sm"
                                >
                                  <input
                                    type="checkbox"
                                    checked={formData.permissions.includes(permission.id)}
                                    onChange={(e) => handlePermissionChange(permission.id, e.target.checked)}
                                    className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                  />
                                  <div>
                                    <span className="text-gray-800 font-medium">
                                      {permission.name}
                                    </span>
                                    <p className="text-gray-500 text-xs mt-0.5">
                                      {permission.description}
                                    </p>
                                  </div>
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end space-x-3 mt-4 px-6 py-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader size={16} className="animate-spin mr-2" />
                  {user ? "Updating..." : "Creating..."}
                </>
              ) : (
                user ? "Update User" : "Create User"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Permission Management Modal
const PermissionModal = ({
  user,
  onClose,
  onSave,
  availablePermissions,
  availableRegions,
  loading,
}) => {
  const [selectedPermissions, setSelectedPermissions] = useState(
    user?.permissions || []
  );
  const [assignedRegions, setAssignedRegions] = useState(
    user?.assignedRegions || []
  );
  const [expandedCategories, setExpandedCategories] = useState({});

  const toggleCategory = (category) => {
    setExpandedCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const handlePermissionChange = (permissionId, checked) => {
    if (checked) {
      setSelectedPermissions((prev) => [...prev, permissionId]);
    } else {
      setSelectedPermissions((prev) => prev.filter((p) => p !== permissionId));
    }
  };

  const handleCategoryToggle = (category, checked) => {
    const categoryPermissions = availablePermissions[category]?.map((p) => p.id) || [];
    if (checked) {
      setSelectedPermissions((prev) => [
        ...new Set([...prev, ...categoryPermissions]),
      ]);
    } else {
      setSelectedPermissions((prev) =>
        prev.filter((p) => !categoryPermissions.includes(p))
      );
    }
  };

  const handleRegionChange = (regionId, checked) => {
    if (checked) {
      setAssignedRegions((prev) => [...prev, regionId]);
    } else {
      setAssignedRegions((prev) => prev.filter((r) => r !== regionId));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(selectedPermissions, assignedRegions);
  };

  const isCategoryChecked = (category) => {
    const categoryPermissions = availablePermissions[category]?.map((p) => p.id) || [];
    return categoryPermissions.every((p) => selectedPermissions.includes(p));
  };

  const isCategoryIndeterminate = (category) => {
    const categoryPermissions = availablePermissions[category]?.map((p) => p.id) || [];
    const checkedCount = categoryPermissions.filter((p) =>
      selectedPermissions.includes(p)
    ).length;
    return checkedCount > 0 && checkedCount < categoryPermissions.length;
  };

  if (user?.role === "super_admin") {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800">
              Super Admin Permissions
            </h3>
          </div>
          <div className="px-6 py-4">
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <Shield size={48} className="text-purple-600 mx-auto mb-4" />
                <p className="text-lg font-medium text-gray-900">
                  Super Administrator
                </p>
                <p className="text-sm text-gray-600 mt-2">
                  This user has access to all system functions and cannot be
                  restricted.
                </p>
              </div>
            </div>
          </div>
          <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-600 text-white rounded-md text-sm font-medium hover:bg-gray-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">
            Manage Permissions - {user?.name}
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Role:{" "}
            {user?.role
              ?.replace("_", " ")
              .replace(/\b\w/g, (l) => l.toUpperCase())}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Permissions Section */}
            <div className="lg:col-span-2">
              <h4 className="text-sm font-medium text-gray-800 mb-4 flex items-center">
                <Key size={16} className="mr-2" />
                System Permissions
              </h4>

              <div className="space-y-4 max-h-96 overflow-y-auto">
                {Object.entries(availablePermissions).map(
                  ([category, permissions]) => (
                    <div
                      key={`perm-category-${category}`}
                      className="border border-gray-200 rounded-lg"
                    >
                      <div
                        className="flex items-center justify-between p-3 bg-gray-50 cursor-pointer hover:bg-gray-100"
                        onClick={() => toggleCategory(category)}
                      >
                        <div className="flex items-center space-x-3">
                          <input
                            type="checkbox"
                            checked={isCategoryChecked(category)}
                            ref={(input) => {
                              if (input)
                                input.indeterminate =
                                  isCategoryIndeterminate(category);
                            }}
                            onChange={(e) =>
                              handleCategoryToggle(category, e.target.checked)
                            }
                            onClick={(e) => e.stopPropagation()}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="font-medium text-gray-900">
                            {category}
                          </span>
                        </div>
                        <ChevronRight
                          size={16}
                          className={`text-gray-400 transition-transform ${
                            expandedCategories[category] ? "rotate-90" : ""
                          }`}
                        />
                      </div>

                      {expandedCategories[category] && (
                        <div className="p-3 border-t border-gray-200">
                          <div className="space-y-2">
                            {permissions.map((permission) => (
                              <label
                                key={`perm-permission-${permission.id}`}
                                className="flex items-start space-x-3 text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedPermissions.includes(
                                    permission.id
                                  )}
                                  onChange={(e) =>
                                    handlePermissionChange(
                                      permission.id,
                                      e.target.checked
                                    )
                                  }
                                  className="mt-1 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                                <div>
                                  <span className="text-gray-900 font-medium">
                                    {permission.name}
                                  </span>
                                  <p className="text-gray-500 text-xs mt-1">
                                    {permission.description}
                                  </p>
                                </div>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Region Assignment Section */}
            <div>
              {(user?.role === "sub_admin" || user?.role === "sales_executive") && (
                <div>
                  <h4 className="text-sm font-medium text-gray-800 mb-4 flex items-center">
                    <MapPin size={16} className="mr-2" />
                    Assigned Regions
                  </h4>
                  <div className="space-y-2 max-h-96 overflow-y-auto border border-gray-200 rounded-lg p-3">
                    {availableRegions.map((region) => {
                      // Standardize region ID - prefer _id, fallback to id, then string
                      const regionId = region._id || region.id || region;
                      const regionName = region.name || region;
                      return (
                        <label
                          key={`perm-region-${regionId}`}
                          className="flex items-center space-x-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={assignedRegions.includes(regionId)}
                            onChange={(e) =>
                              handleRegionChange(regionId, e.target.checked)
                            }
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-gray-700">{regionName}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Permission Summary */}
              <div className="mt-6">
                <h4 className="text-sm font-medium text-gray-800 mb-3">
                  Permission Summary
                </h4>
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-sm text-blue-800">
                    <strong>{selectedPermissions.length}</strong> permissions
                    selected
                  </p>
                  {(user?.role === "sub_admin" || user?.role === "sales_executive") && (
                    <p className="text-sm text-blue-800 mt-1">
                      <strong>{assignedRegions.length}</strong> regions assigned
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end space-x-3 mt-6 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader size={16} className="animate-spin mr-2" />
                  Saving...
                </>
              ) : (
                "Save Permissions"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Delete Confirmation Modal
const DeleteModal = ({ user, onClose, onConfirm, loading }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-800">
            Confirm Deletion
          </h3>
        </div>

        <div className="px-6 py-4">
          <p className="text-gray-600 mb-4">
            Are you sure you want to delete the user{" "}
            <span className="font-semibold">{user?.name}</span>? This action
            cannot be undone.
          </p>

          <div className="bg-red-50 p-4 rounded-md mb-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <XCircle className="h-5 w-5 text-red-400" />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Warning</h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>
                    Deleting this user will remove all their data and access
                    permissions from the system.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex justify-end space-x-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader size={16} className="animate-spin mr-2" />
                Deleting...
              </>
            ) : (
              "Delete User"
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserManagement;