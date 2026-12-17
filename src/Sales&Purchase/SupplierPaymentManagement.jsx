import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTallyShortcuts } from "../hooks/useTallyShortcuts.js";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Filter,
  BarChart3,
  TrendingUp,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader,
  RefreshCw,
  CreditCard as PaymentIcon,
  DollarSign,
  Calendar,
  FileText,
  User,
  Building
} from "lucide-react";
import apiService from "../services/api";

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
  setShowDropdown
}) => {
  const filteredOptions = useMemo(() => 
    options.filter(option =>
      option.name?.toLowerCase().includes(searchValue.toLowerCase()) ||
      option.invoiceNumber?.toLowerCase().includes(searchValue.toLowerCase()) ||
      option.code?.toLowerCase().includes(searchValue.toLowerCase()) ||
      option.supplier?.name?.toLowerCase().includes(searchValue.toLowerCase())
    ), [options, searchValue]
  );

  const handleInputChange = useCallback((e) => {
    onSearchChange(e.target.value);
    setShowDropdown(true);
  }, [onSearchChange, setShowDropdown]);

  const handleFocus = useCallback(() => {
    setShowDropdown(true);
  }, [setShowDropdown]);

  const handleOptionClick = useCallback((option) => {
    onChange(option._id);
    onSearchChange(option.name || option.invoiceNumber);
    setShowDropdown(false);
  }, [onChange, onSearchChange, setShowDropdown]);

  const handleClear = useCallback(() => {
    onChange('');
    onSearchChange('');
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
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          disabled={disabled}
        />
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>
      
      {/* Show dropdown when focused or when there are options */}
      {showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {filteredOptions.length > 0 ? (
            filteredOptions.map(option => (
              <button
                key={option._id}
                type="button"
                onClick={() => handleOptionClick(option)}
                className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-gray-900">{option.name || option.invoiceNumber}</div>
                    {option.description && (
                      <div className="text-sm text-gray-500">{option.description}</div>
                    )}
                    {option.supplier?.name && (
                      <div className="text-sm text-gray-500">{option.supplier.name}</div>
                    )}
                    {(option.supplierBilledTotal || option.totalAmount) && (
                      <div className="text-sm text-gray-500">₹{(option.supplierBilledTotal || option.totalAmount).toLocaleString()}</div>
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
            <div className="px-3 py-2 text-gray-500 text-center">No options found</div>
          )}
        </div>
      )}
      
      {/* Show selected value below the input */}
      {value && (
        <div className="mt-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
            {options.find(opt => opt._id === value)?.name || options.find(opt => opt._id === value)?.invoiceNumber}
            <button
              type="button"
              onClick={handleClear}
              className="ml-2 text-blue-600 hover:text-blue-800"
            >
              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </span>
        </div>
      )}
    </div>
  );
};

const SupplierPaymentManagement = () => {
  const [payments, setPayments] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [availableInvoices, setAvailableInvoices] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [currentPayment, setCurrentPayment] = useState(null);
  const [viewPayment, setViewPayment] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  useTallyShortcuts({
    onNew: () => {
      if (!showModal && !showViewModal) {
        handleAddPayment();
      }
    },
    onSave: () => {
      if (!showModal) return false;
      handleSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      fetchPayments();
      fetchStats();
    },
    onEscape: () => {
      if (showViewModal) setShowViewModal(false);
      else if (showModal) setShowModal(false);
    },
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const searchInputRef = useRef(null);
  
  // Search states for dropdowns
  const [supplierSearch, setSupplierSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  
  // Dropdown visibility states
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [showInvoiceDropdown, setShowInvoiceDropdown] = useState(false);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [limit, setLimit] = useState(10);

  const [dashboardStats, setDashboardStats] = useState({
    totalPayments: 0,
    totalAmount: 0,
    pendingPayments: 0,
    approvedPayments: 0,
    rejectedPayments: 0,
    pendingAmount: 0,
    approvedAmount: 0
  });

  // Form state
  const [formData, setFormData] = useState({
    supplierInvoiceId: "",
    supplierId: "",
    paymentAmount: "",
    paymentMethod: "Cash",
    paymentType: "Full",
    paymentDate: new Date().toISOString().split('T')[0],
    remarks: "",
    chequeDetails: {
      chequeNo: "",
      bankName: "",
      chequeDate: "",
      remarks: ""
    },
    upiDetails: {
      upiId: "",
      transactionId: "",
      remarks: ""
    },
    bankTransferDetails: {
      bankName: "",
      accountNumber: "",
      transactionId: "",
      remarks: ""
    }
  });

  // Fetch initial data
  useEffect(() => {
    fetchPayments();
    fetchSuppliers();
    fetchStats();
  }, [currentPage, limit]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowSupplierDropdown(false);
        setShowInvoiceDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Debounced search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setCurrentPage(1); // Reset to first page when searching
      setSearchLoading(true);
      fetchPayments().finally(() => setSearchLoading(false));
    }, 300); // Reduced to 300ms for better responsiveness

    return () => clearTimeout(timeoutId);
  }, [searchTerm, statusFilter, supplierFilter, paymentMethodFilter]);


  const fetchPayments = async () => {
    try {
      // Don't set main loading state for search operations
      if (!searchLoading) {
        setLoading(true);
      }
      const params = {
        page: currentPage,
        limit: limit,
        search: searchTerm,
        status: statusFilter,
        supplier: supplierFilter,
        paymentMethod: paymentMethodFilter
      };
      
      const response = await apiService.getSupplierPayments(params);
      
      if (response.success) {
        setPayments(response.payments);
        setTotalPages(response.pagination.totalPages);
        setTotalRecords(response.pagination.totalRecords);
      }
    } catch (error) {
      console.error('Error fetching payments:', error);
      alert('Failed to fetch payments: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const response = await apiService.getSuppliers();
      if (response.success) {
        setSuppliers(response.data);
      }
    } catch (error) {
      console.error('Error fetching suppliers:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.getSupplierPaymentStats();
      if (response.success) {
        setDashboardStats(response.stats);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchAvailableInvoices = async (supplierId = "") => {
    try {
      const params = supplierId ? { supplier: supplierId } : {};
      const response = await apiService.getAvailableInvoicesForPayment(params);
      if (response.success) {
        setAvailableInvoices(response.invoices);
      }
    } catch (error) {
      console.error('Error fetching available invoices:', error);
    }
  };

  const handleSupplierSelect = (supplierId) => {
    const supplier = suppliers.find(s => s._id === supplierId);
    if (supplier) {
      setSupplierSearch(supplier.name);
    }
    setFormData({ ...formData, supplierId });
    fetchAvailableInvoices(supplierId);
  };

  const handleInvoiceSelect = (invoiceId) => {
    const invoice = availableInvoices.find(inv => inv._id === invoiceId);
    if (invoice) {
      setInvoiceSearch(invoice.invoiceNumber);
      const invoiceTotal = invoice.supplierBilledTotal || invoice.totalAmount;
      const remainingAmount = invoiceTotal - (invoice.paidAmount || 0);
      setFormData({ 
        ...formData, 
        supplierInvoiceId: invoiceId,
        paymentAmount: remainingAmount.toString()
      });
    }
  };

  const validateForm = () => {
    const errors = {};
    
    if (!formData.supplierInvoiceId) errors.supplierInvoiceId = "Invoice is required";
    if (!formData.paymentAmount) errors.paymentAmount = "Payment amount is required";
    if (!formData.paymentDate) errors.paymentDate = "Payment date is required";
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAddPayment = () => {
    setCurrentPayment(null);
    setFormData({
      supplierInvoiceId: "",
      supplierId: "",
      paymentAmount: "",
      paymentMethod: "Cash",
      paymentType: "Full",
      paymentDate: new Date().toISOString().split('T')[0],
      remarks: "",
      chequeDetails: {
        chequeNo: "",
        bankName: "",
        chequeDate: "",
        remarks: ""
      },
      upiDetails: {
        upiId: "",
        transactionId: "",
        remarks: ""
      },
      bankTransferDetails: {
        bankName: "",
        accountNumber: "",
        transactionId: "",
        remarks: ""
      }
    });
    setFormErrors({});
    // Clear search states
    setSupplierSearch('');
    setInvoiceSearch('');
    setShowSupplierDropdown(false);
    setShowInvoiceDropdown(false);
    setShowModal(true);
    fetchAvailableInvoices();
  };

  const handleViewPayment = (payment) => {
    setViewPayment(payment);
    setShowViewModal(true);
  };

  const handleStatusUpdate = async (paymentId, newStatus, rejectionReason = "") => {
    try {
      const response = await apiService.updateSupplierPaymentStatus(paymentId, { 
        status: newStatus, 
        rejectionReason 
      });
      if (response.success) {
        await fetchPayments();
        await fetchStats();
        alert(`Payment ${newStatus.toLowerCase()} successfully!`);
      }
    } catch (error) {
      console.error('Error updating payment status:', error);
      alert('Failed to update payment status: ' + error.message);
    }
  };

  const handleDeletePayment = async (paymentId) => {
    if (window.confirm("Are you sure you want to delete this payment?")) {
      try {
        setLoading(true);
        const response = await apiService.deleteSupplierPayment(paymentId);
        
        if (response.success) {
          await fetchPayments();
          await fetchStats();
        }
      } catch (error) {
        console.error('Error deleting payment:', error);
        alert('Failed to delete payment: ' + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setSubmitting(true);
      
      const paymentData = {
        ...formData,
        paymentAmount: parseFloat(formData.paymentAmount),
        paymentDate: new Date(formData.paymentDate)
      };

      const response = await apiService.createSupplierPayment(paymentData);

      if (response.success) {
        setShowModal(false);
        await fetchPayments();
        await fetchStats();
        alert("Payment created successfully!");
      }
    } catch (error) {
      console.error('Error creating payment:', error);
      
      if (error.response && error.response.data && error.response.data.message) {
        alert('Failed to create payment: ' + error.response.data.message);
      } else {
        alert('Failed to create payment: ' + error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setSupplierFilter("");
    setPaymentMethodFilter("");
    setSearchLoading(false);
  };

  const refreshData = () => {
    fetchPayments();
    fetchSuppliers();
    fetchStats();
  };

  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const handlePageSizeChange = (newLimit) => {
    setLimit(newLimit);
    setCurrentPage(1);
  };

  const getStatusColor = (status) => {
    const colors = {
      "Pending": "bg-yellow-100 text-yellow-800",
      "Approved": "bg-green-100 text-green-800",
      "Rejected": "bg-red-100 text-red-800"
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const getStatusIcon = (status) => {
    const icons = {
      "Pending": Clock,
      "Approved": CheckCircle,
      "Rejected": XCircle
    };
    const Icon = icons[status] || Clock;
    return <Icon size={16} />;
  };

  const getPaymentMethodColor = (method) => {
    const colors = {
      "Cash": "bg-green-100 text-green-800",
      "Cheque": "bg-blue-100 text-blue-800",
      "UPI": "bg-purple-100 text-purple-800",
      "Bank Transfer": "bg-orange-100 text-orange-800"
    };
    return colors[method] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <h1 className="text-3xl font-bold text-gray-900">Supplier Payment Management</h1>
              {loading && <Loader size={24} className="animate-spin text-blue-600" />}
            </div>
            <div className="flex gap-2">
              <button
                onClick={refreshData}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <RefreshCw size={20} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
              <button
                onClick={handleAddPayment}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <Plus size={20} />
                Create Payment
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Payments</p>
                <p className="text-3xl font-bold text-gray-900">{dashboardStats.totalPayments}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-full">
                <BarChart3 className="text-blue-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Amount</p>
                <p className="text-2xl font-bold text-green-600">₹{dashboardStats.totalAmount.toLocaleString()}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-full">
                <TrendingUp className="text-green-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Pending Payments</p>
                <p className="text-3xl font-bold text-yellow-600">{dashboardStats.pendingPayments}</p>
              </div>
              <div className="bg-yellow-100 p-3 rounded-full">
                <Clock className="text-yellow-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Approved Payments</p>
                <p className="text-3xl font-bold text-purple-600">{dashboardStats.approvedPayments}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-full">
                <CheckCircle className="text-purple-600" size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100">
          <div className="flex flex-col lg:flex-row gap-4 mb-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                {searchLoading && (
                  <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                    <Loader size={16} className="animate-spin text-blue-600" />
                  </div>
                )}
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by payment number, invoice, or supplier..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                  }}
                  className={`w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${searchLoading ? 'pr-10' : ''}`}
                  disabled={loading && !searchLoading}
                  autoComplete="off"
                />
              </div>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
              disabled={loading && !searchLoading}
            >
              <Filter size={20} />
              Filters
            </button>
            <button
              onClick={clearFilters}
              className="bg-red-100 hover:bg-red-200 text-red-700 px-4 py-2 rounded-lg transition-colors"
              disabled={loading && !searchLoading}
            >
              Clear All
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t border-gray-200">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading && !searchLoading}
              >
                <option value="">All Status</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>

              <select
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading && !searchLoading}
              >
                <option value="">All Suppliers</option>
                {suppliers.map(supplier => (
                  <option key={supplier._id} value={supplier._id}>{supplier.name}</option>
                ))}
              </select>

              <select
                value={paymentMethodFilter}
                onChange={(e) => setPaymentMethodFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading && !searchLoading}
              >
                <option value="">All Payment Methods</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
                <option value="UPI">UPI</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Payment #</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Supplier</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Invoice</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Amount</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Method</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Date</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Status</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading || searchLoading ? (
                  <tr>
                    <td colSpan="8" className="px-6 py-8 text-center">
                      <div className="flex justify-center items-center">
                        <Loader size={24} className="animate-spin text-blue-600 mr-2" />
                        <span>{searchLoading ? 'Searching...' : 'Loading payments...'}</span>
                      </div>
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-6 py-8 text-center text-gray-500">
                      {searchTerm || statusFilter || supplierFilter || paymentMethodFilter 
                        ? 'No payments found matching your criteria.' 
                        : 'No payments found. Create your first payment to get started.'
                      }
                    </td>
                  </tr>
                ) : (
                  payments.map((payment) => (
                    <tr key={payment._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-blue-600">
                        {payment.paymentNumber}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="font-medium">{payment.supplier?.name}</div>
                        <div className="text-gray-500 text-xs">{payment.supplier?.code}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {payment.invoiceNumber}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        ₹{payment.paymentAmount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${getPaymentMethodColor(payment.paymentMethod)}`}>
                          {payment.paymentMethod}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(payment.status)}`}>
                          {getStatusIcon(payment.status)}
                          <span className="ml-1">{payment.status}</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleViewPayment(payment)}
                            className="text-blue-600 hover:text-blue-800 p-1 rounded transition-colors"
                            title="View"
                            disabled={loading}
                          >
                            <Eye size={16} />
                          </button>
                          {payment.status === "Pending" && (
                            <>
                              <button
                                onClick={() => handleStatusUpdate(payment._id, "Approved")}
                                className="text-green-600 hover:text-green-800 p-1 rounded transition-colors"
                                title="Approve"
                                disabled={loading}
                              >
                                <CheckCircle size={16} />
                              </button>
                              <button
                                onClick={() => {
                                  const reason = prompt("Enter rejection reason:");
                                  if (reason) {
                                    handleStatusUpdate(payment._id, "Rejected", reason);
                                  }
                                }}
                                className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                                title="Reject"
                                disabled={loading}
                              >
                                <XCircle size={16} />
                              </button>
                            </>
                          )}
                          {payment.status === "Pending" && (
                            <button
                              onClick={() => handleDeletePayment(payment._id)}
                              className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                              title="Delete"
                              disabled={loading}
                            >
                              <Trash2 size={16} />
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
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white rounded-xl shadow-sm p-6 mt-6 border border-gray-100">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-700">
                  Showing {((currentPage - 1) * limit) + 1} to {Math.min(currentPage * limit, totalRecords)} of {totalRecords} results
                </span>
                <select
                  value={limit}
                  onChange={(e) => handlePageSizeChange(parseInt(e.target.value))}
                  className="border border-gray-300 rounded-lg px-3 py-1 text-sm focus:ring-2 focus:ring-blue-500"
                >
                  <option value={10}>10 per page</option>
                  <option value={25}>25 per page</option>
                  <option value={50}>50 per page</option>
                  <option value={100}>100 per page</option>
                </select>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                
                <div className="flex gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const pageNum = Math.max(1, Math.min(totalPages - 4, currentPage - 2)) + i;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`px-3 py-1 border rounded-lg text-sm ${
                          currentPage === pageNum
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                <PaymentIcon size={24} className="mr-2" />
                Create Supplier Payment
              </h2>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Supplier Selection */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Select Supplier *</label>
                  <SearchableDropdown
                    options={suppliers}
                    value={formData.supplierId}
                    onChange={(value) => handleSupplierSelect(value)}
                    placeholder="Search suppliers..."
                    searchValue={supplierSearch}
                    onSearchChange={setSupplierSearch}
                    showDropdown={showSupplierDropdown}
                    setShowDropdown={setShowSupplierDropdown}
                    disabled={submitting}
                  />
                  {formErrors.supplierId && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.supplierId}
                    </p>
                  )}
                </div>

                {/* Invoice Selection */}
                {formData.supplierId && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Select Invoice *</label>
                    <SearchableDropdown
                      options={availableInvoices}
                      value={formData.supplierInvoiceId}
                      onChange={(value) => handleInvoiceSelect(value)}
                      placeholder="Search invoices..."
                      searchValue={invoiceSearch}
                      onSearchChange={setInvoiceSearch}
                      showDropdown={showInvoiceDropdown}
                      setShowDropdown={setShowInvoiceDropdown}
                      disabled={submitting}
                    />
                    {formErrors.supplierInvoiceId && (
                      <p className="mt-1 text-sm text-red-600 flex items-center">
                        <AlertCircle size={14} className="mr-1" />
                        {formErrors.supplierInvoiceId}
                      </p>
                    )}
                  </div>
                )}

                {/* Payment Details */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Date *</label>
                  <input
                    type="date"
                    value={formData.paymentDate}
                    onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
                    className={`w-full border ${formErrors.paymentDate ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    disabled={submitting}
                  />
                  {formErrors.paymentDate && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.paymentDate}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Type *</label>
                  <select
                    value={formData.paymentType}
                    onChange={(e) => setFormData({ ...formData, paymentType: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                  >
                    <option value="Full">Full Payment</option>
                    <option value="Partial">Partial Payment</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Amount *</label>
                  <input
                    type="number"
                    value={formData.paymentAmount}
                    onChange={(e) => setFormData({ ...formData, paymentAmount: e.target.value })}
                    className={`w-full border ${formErrors.paymentAmount ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="Enter payment amount"
                    disabled={submitting}
                  />
                  {formErrors.paymentAmount && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.paymentAmount}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method *</label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                    <option value="UPI">UPI</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>

                {/* Payment Method Specific Fields */}
                {formData.paymentMethod === "Cheque" && (
                  <div className="md:col-span-2">
                    <h4 className="text-md font-medium text-gray-700 mb-3">Cheque Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder="Cheque Number"
                        value={formData.chequeDetails.chequeNo}
                        onChange={(e) => setFormData({
                          ...formData,
                          chequeDetails: { ...formData.chequeDetails, chequeNo: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                      <input
                        type="text"
                        placeholder="Bank Name"
                        value={formData.chequeDetails.bankName}
                        onChange={(e) => setFormData({
                          ...formData,
                          chequeDetails: { ...formData.chequeDetails, bankName: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                      <input
                        type="date"
                        placeholder="Cheque Date"
                        value={formData.chequeDetails.chequeDate}
                        onChange={(e) => setFormData({
                          ...formData,
                          chequeDetails: { ...formData.chequeDetails, chequeDate: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                    </div>
                  </div>
                )}

                {formData.paymentMethod === "UPI" && (
                  <div className="md:col-span-2">
                    <h4 className="text-md font-medium text-gray-700 mb-3">UPI Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder="UPI ID"
                        value={formData.upiDetails.upiId}
                        onChange={(e) => setFormData({
                          ...formData,
                          upiDetails: { ...formData.upiDetails, upiId: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                      <input
                        type="text"
                        placeholder="Transaction ID"
                        value={formData.upiDetails.transactionId}
                        onChange={(e) => setFormData({
                          ...formData,
                          upiDetails: { ...formData.upiDetails, transactionId: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                    </div>
                  </div>
                )}

                {formData.paymentMethod === "Bank Transfer" && (
                  <div className="md:col-span-2">
                    <h4 className="text-md font-medium text-gray-700 mb-3">Bank Transfer Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <input
                        type="text"
                        placeholder="Bank Name"
                        value={formData.bankTransferDetails.bankName}
                        onChange={(e) => setFormData({
                          ...formData,
                          bankTransferDetails: { ...formData.bankTransferDetails, bankName: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                      <input
                        type="text"
                        placeholder="Account Number"
                        value={formData.bankTransferDetails.accountNumber}
                        onChange={(e) => setFormData({
                          ...formData,
                          bankTransferDetails: { ...formData.bankTransferDetails, accountNumber: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                      <input
                        type="text"
                        placeholder="Transaction ID"
                        value={formData.bankTransferDetails.transactionId}
                        onChange={(e) => setFormData({
                          ...formData,
                          bankTransferDetails: { ...formData.bankTransferDetails, transactionId: e.target.value }
                        })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        disabled={submitting}
                      />
                    </div>
                  </div>
                )}

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Remarks</label>
                  <textarea
                    value={formData.remarks}
                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                    rows={3}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    placeholder="Additional payment notes or remarks"
                    disabled={submitting}
                  />
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {submitting && <Loader size={20} className="animate-spin" />}
                  Create Payment
                </button>
                <button
                  onClick={() => {
                    setShowModal(false);
                    // Clear search states
                    setSupplierSearch('');
                    setInvoiceSearch('');
                    setShowSupplierDropdown(false);
                    setShowInvoiceDropdown(false);
                  }}
                  disabled={submitting}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 rounded-lg font-medium transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Payment Modal */}
      {showViewModal && viewPayment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Payment Details - {viewPayment.paymentNumber}</h2>
              <button
                onClick={() => setShowViewModal(false)}
                className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
              >
                Close
              </button>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <Building size={18} className="mr-2" />
                    Supplier Information
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Supplier Name:</span>
                      <span className="text-sm">{viewPayment.supplier?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Supplier Code:</span>
                      <span className="text-sm font-medium text-blue-600">{viewPayment.supplier?.code}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Company:</span>
                      <span className="text-sm">{viewPayment.supplier?.companyName || 'N/A'}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <FileText size={18} className="mr-2" />
                    Payment Information
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Payment Number:</span>
                      <span className="text-sm font-medium text-blue-600">{viewPayment.paymentNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Invoice Number:</span>
                      <span className="text-sm">{viewPayment.invoiceNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Payment Date:</span>
                      <span className="text-sm">{viewPayment.paymentDate ? new Date(viewPayment.paymentDate).toLocaleDateString() : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Payment Amount:</span>
                      <span className="text-sm font-medium">₹{viewPayment.paymentAmount.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Payment Method:</span>
                      <span className={`text-sm font-medium px-2 py-1 rounded-full ${getPaymentMethodColor(viewPayment.paymentMethod)}`}>
                        {viewPayment.paymentMethod}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Payment Type:</span>
                      <span className="text-sm">{viewPayment.paymentType}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Status:</span>
                      <span className={`text-sm font-medium px-2 py-1 rounded-full ${getStatusColor(viewPayment.status)}`}>
                        {viewPayment.status}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Method Specific Details */}
              {viewPayment.paymentMethod === "Cheque" && viewPayment.chequeDetails && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900">Cheque Details</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Cheque Number:</span>
                        <p className="font-medium">{viewPayment.chequeDetails.chequeNo}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Bank Name:</span>
                        <p className="font-medium">{viewPayment.chequeDetails.bankName}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Cheque Date:</span>
                        <p className="font-medium">
                          {viewPayment.chequeDetails.chequeDate ? 
                            new Date(viewPayment.chequeDetails.chequeDate).toLocaleDateString() : 'N/A'
                          }
                        </p>
                      </div>
                      {viewPayment.chequeDetails.remarks && (
                        <div className="md:col-span-2">
                          <span className="text-gray-600">Remarks:</span>
                          <p className="font-medium">{viewPayment.chequeDetails.remarks}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {viewPayment.paymentMethod === "UPI" && viewPayment.upiDetails && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900">UPI Details</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">UPI ID:</span>
                        <p className="font-medium">{viewPayment.upiDetails.upiId}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Transaction ID:</span>
                        <p className="font-medium">{viewPayment.upiDetails.transactionId}</p>
                      </div>
                      {viewPayment.upiDetails.remarks && (
                        <div className="md:col-span-2">
                          <span className="text-gray-600">Remarks:</span>
                          <p className="font-medium">{viewPayment.upiDetails.remarks}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {viewPayment.paymentMethod === "Bank Transfer" && viewPayment.bankTransferDetails && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900">Bank Transfer Details</h3>
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Bank Name:</span>
                        <p className="font-medium">{viewPayment.bankTransferDetails.bankName}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Account Number:</span>
                        <p className="font-medium">{viewPayment.bankTransferDetails.accountNumber}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Transaction ID:</span>
                        <p className="font-medium">{viewPayment.bankTransferDetails.transactionId}</p>
                      </div>
                      {viewPayment.bankTransferDetails.remarks && (
                        <div className="md:col-span-2">
                          <span className="text-gray-600">Remarks:</span>
                          <p className="font-medium">{viewPayment.bankTransferDetails.remarks}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {viewPayment.remarks && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-2 text-gray-900">Remarks</h3>
                  <p className="text-gray-700">{viewPayment.remarks}</p>
                </div>
              )}

              {/* Audit Information */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-lg font-semibold mb-4 text-gray-900">Audit Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">Created By:</span>
                    <p className="font-medium">{viewPayment.createdBy?.name || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-gray-600">Created At:</span>
                    <p className="font-medium">
                      {viewPayment.createdAt ? new Date(viewPayment.createdAt).toLocaleString() : 'N/A'}
                    </p>
                  </div>
                  {viewPayment.approvedBy && (
                    <>
                      <div>
                        <span className="text-gray-600">Approved By:</span>
                        <p className="font-medium">{viewPayment.approvedBy.name}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Approved At:</span>
                        <p className="font-medium">
                          {viewPayment.approvedAt ? new Date(viewPayment.approvedAt).toLocaleString() : 'N/A'}
                        </p>
                      </div>
                    </>
                  )}
                  {viewPayment.rejectedBy && (
                    <>
                      <div>
                        <span className="text-gray-600">Rejected By:</span>
                        <p className="font-medium">{viewPayment.rejectedBy.name}</p>
                      </div>
                      <div>
                        <span className="text-gray-600">Rejected At:</span>
                        <p className="font-medium">
                          {viewPayment.rejectedAt ? new Date(viewPayment.rejectedAt).toLocaleString() : 'N/A'}
                        </p>
                      </div>
                      {viewPayment.rejectionReason && (
                        <div className="md:col-span-2">
                          <span className="text-gray-600">Rejection Reason:</span>
                          <p className="font-medium">{viewPayment.rejectionReason}</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SupplierPaymentManagement;







