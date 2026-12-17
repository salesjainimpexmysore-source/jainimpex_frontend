import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTallyShortcuts } from "../hooks/useTallyShortcuts.js";
import {
  Search,
  Plus,
  Edit2,
  Trash2,
  Eye,
  Filter,
  Download,
  BarChart3,
  TrendingUp,
  Users,
  DollarSign,
  Phone,
  Mail,
  MapPin,
  User,
  Building,
  CreditCard,
  Calendar,
  FileText,
  AlertCircle,
  Loader,
  RefreshCw,
  CheckCircle,
  Clock,
  XCircle,
  Printer,
  Send,
  IndianRupee
} from "lucide-react";
import apiService from "../services/api";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { logDownload } from "../utils/downloadLogger.js";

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
                    {option.totalAmount && (
                      <div className="text-sm text-gray-500">₹{option.totalAmount.toLocaleString()}</div>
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

const DebitNote = () => {
  const [debitNotes, setDebitNotes] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [availableInvoices, setAvailableInvoices] = useState([]);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onNew: () => {
      if (!showModal && !showViewModal) {
        handleAddDebitNote();
      }
    },
    onSave: () => {
      if (!showModal) return false;
      document.querySelector('form[data-debit-note-form]')?.requestSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      fetchDebitNotes(1);
      fetchStats();
    },
    onEscape: () => {
      if (showViewModal) setShowViewModal(false);
      else if (showModal) setShowModal(false);
    },
  });
  const [currentDebitNote, setCurrentDebitNote] = useState(null);
  const [viewDebitNote, setViewDebitNote] = useState(null);
  const [stats, setStats] = useState({
    totalDebitNotes: 0,
    draftDebitNotes: 0,
    pendingDebitNotes: 0,
    approvedDebitNotes: 0,
    rejectedDebitNotes: 0,
    totalAmount: 0
  });

  // Pagination state
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalRecords: 0,
    hasNextPage: false,
    hasPrevPage: false,
    limit: 10
  });

  // Form state
  const [formData, setFormData] = useState({
    supplierId: "",
    supplierInvoiceId: "",
    items: [],
    reason: "",
    description: "",
    remarks: "",
    status: "Draft"
  });

  const [formErrors, setFormErrors] = useState({});
  
  // Search states for dropdowns
  const [supplierSearch, setSupplierSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  
  // Dropdown visibility states
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [showInvoiceDropdown, setShowInvoiceDropdown] = useState(false);
  
  // Filter states
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    supplier: "",
    fromDate: "",
    toDate: ""
  });

  // Fetch initial data
  useEffect(() => {
    fetchDebitNotes();
    fetchSuppliers();
    fetchStats();
  }, []);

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

  // Fetch data when filters change
  useEffect(() => {
    fetchDebitNotes(1); // Reset to page 1 when filters change
  }, [filters]);

  const fetchDebitNotes = async (page = 1) => {
    try {
      setLoading(true);
      const params = {
        page: page,
        limit: pagination.limit,
        ...filters
      };
      const response = await apiService.getDebitNotes(params);
      if (response.success) {
        setDebitNotes(response.data);
        if (response.pagination) {
          setPagination(response.pagination);
        }
      }
    } catch (error) {
      console.error("Error fetching debit notes:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      console.log("Fetching suppliers...");
      const response = await apiService.getSuppliers();
      console.log("Suppliers response:", response);
      if (response.success) {
        setSuppliers(response.data);
        console.log("Suppliers set:", response.data);
      } else {
        console.log("Suppliers fetch failed:", response);
      }
    } catch (error) {
      console.error("Error fetching suppliers:", error);
    }
  };

  const fetchStats = async () => {
    try {
      console.log("Fetching debit note stats...");
      const response = await apiService.getDebitNoteStats();
      console.log("Stats response:", response);
      if (response.success) {
        setStats(response.stats);
        console.log("Stats set:", response.stats);
      } else {
        console.log("Stats fetch failed:", response);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const fetchAvailableInvoices = async (supplierId) => {
    try {
      console.log("Fetching available invoices for supplier:", supplierId);
      const params = supplierId ? { supplier: supplierId } : {};
      
      // If editing, exclude the current debit note from the filter
      if (currentDebitNote) {
        params.excludeDebitNoteId = currentDebitNote._id;
      }
      
      const response = await apiService.getAvailableSupplierInvoices(params);
      console.log("Available invoices response:", response);
      if (response.success) {
        setAvailableInvoices(response.invoices);
        console.log("Available invoices set:", response.invoices);
        
        // If editing and we have a supplierInvoiceId, set the selected invoice
        if (currentDebitNote && formData.supplierInvoiceId) {
          const selectedInvoice = response.invoices.find(inv => inv._id === formData.supplierInvoiceId);
          if (selectedInvoice) {
            setSelectedInvoice(selectedInvoice);
            console.log("Selected invoice set:", selectedInvoice);
          }
        }
      } else {
        console.log("Available invoices fetch failed:", response);
      }
    } catch (error) {
      console.error("Error fetching available invoices:", error);
    }
  };

  // Pagination handlers
  const handlePageChange = (newPage) => {
    fetchDebitNotes(newPage);
  };

  const handlePageSizeChange = (newLimit) => {
    setPagination(prev => ({ ...prev, limit: newLimit }));
    fetchDebitNotes(1);
  };

  const handleAddDebitNote = () => {
    setCurrentDebitNote(null);
    setSelectedInvoice(null);
    setFormData({
      supplierId: "",
      supplierInvoiceId: "",
      items: [],
      reason: "",
      description: "",
      remarks: "",
      status: "Draft"
    });
    setFormErrors({});
    // Clear search states
    setSupplierSearch('');
    setInvoiceSearch('');
    setShowSupplierDropdown(false);
    setShowInvoiceDropdown(false);
    setShowModal(true);
  };

  const handleEditDebitNote = (debitNote) => {
    console.log("Editing debit note:", debitNote);
    console.log("Supplier invoice:", debitNote.supplierInvoice);
    
    setCurrentDebitNote(debitNote);
    setFormData({
      supplierId: debitNote.supplier._id,
      supplierInvoiceId: debitNote.supplierInvoice._id,
      items: debitNote.items.map(item => ({
        productId: item.product._id,
        productCode: item.productCode,
        productName: item.productName,
        HSNCode: item.HSNCode,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        gst: item.gst,
        reason: item.reason
      })),
      reason: debitNote.reason,
      description: debitNote.description || "",
      remarks: debitNote.remarks || "",
      status: debitNote.status
    });
    setFormErrors({});
    // Pre-populate search states
    setSupplierSearch(debitNote.supplier.name);
    setInvoiceSearch(debitNote.supplierInvoice.invoiceNumber);
    setShowModal(true);
    fetchAvailableInvoices(debitNote.supplier._id);
  };

  const handleViewDebitNote = (debitNote) => {
    setViewDebitNote(debitNote);
    setShowViewModal(true);
  };

  const handleSupplierChange = (supplierId) => {
    const supplier = suppliers.find(s => s._id === supplierId);
    if (supplier) {
      setSupplierSearch(supplier.name);
    }
    setFormData({ ...formData, supplierId, supplierInvoiceId: "", items: [] });
    setSelectedInvoice(null);
    if (supplierId) {
      fetchAvailableInvoices(supplierId);
    } else {
      setAvailableInvoices([]);
    }
  };

  const handleInvoiceSelect = (invoiceId) => {
    const invoice = availableInvoices.find(inv => inv._id === invoiceId);
    if (invoice) {
      setInvoiceSearch(invoice.invoiceNumber);
    }
    setSelectedInvoice(invoice);
    setFormData({ ...formData, supplierInvoiceId: invoiceId });
  };

  const handleAddItem = () => {
    if (!selectedInvoice) return;

    const newItem = {
      productId: "",
      productCode: "",
      productName: "",
      HSNCode: "",
      quantity: 1,
      unitPrice: 0,
      gst: 0,
      reason: ""
    };

    setFormData({
      ...formData,
      items: [...formData.items, newItem]
    });
  };

  const handleItemChange = (index, field, value) => {
    const updatedItems = [...formData.items];
    updatedItems[index][field] = value;

    // If product is selected, populate other fields
    if (field === "productId" && value) {
      const invoiceItem = selectedInvoice.items.find(item => item.product._id === value);
      if (invoiceItem) {
        const remainingQty = invoiceItem.remainingReturnableQuantity ?? invoiceItem.quantity;
        updatedItems[index] = {
          ...updatedItems[index],
          productCode: invoiceItem.product.productCode,
          productName: invoiceItem.product.itemName,
          HSNCode: invoiceItem.HSNCode || "",
          unitPrice: invoiceItem.unitPrice,
          gst: invoiceItem.gst,
          maxQuantity: remainingQty
        };
      }
    }

    setFormData({ ...formData, items: updatedItems });
  };

  const handleRemoveItem = (index) => {
    const updatedItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: updatedItems });
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.supplierId) errors.supplierId = "Supplier is required";
    if (!formData.supplierInvoiceId) errors.supplierInvoiceId = "Supplier invoice is required";
    if (!formData.reason) errors.reason = "Reason is required";
    if (formData.items.length === 0) errors.items = "At least one item is required";

    formData.items.forEach((item, index) => {
      if (!item.productId) errors[`item_${index}_product`] = "Product is required";
      if (!item.quantity || item.quantity <= 0) errors[`item_${index}_quantity`] = "Valid quantity is required";
      if (item.maxQuantity !== undefined && Number(item.quantity) > Number(item.maxQuantity)) {
        errors[`item_${index}_quantity`] = `Cannot exceed returnable quantity (${item.maxQuantity})`;
      }
      if (item.unitPrice === undefined || item.unitPrice === '' || item.unitPrice < 0) errors[`item_${index}_unitPrice`] = "Valid unit price is required";
      if (!item.reason) errors[`item_${index}_reason`] = "Reason is required";
    });

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    try {
      setSubmitting(true);
      
      // unitPrice from SupplierInvoice is GST-inclusive MRP: extract embedded GST instead of adding on top
      const itemsWithTotals = formData.items.map(item => {
        const totalPrice = Number(item.quantity || 0) * Number(item.unitPrice || 0);
        const gstRate = Number(item.gst || 0);
        const gstAmount = gstRate > 0 ? totalPrice - (totalPrice / (1 + gstRate / 100)) : 0;
        
        return {
          product: item.productId, // ✅ Map productId to product
          productCode: item.productCode,
          productName: item.productName,
          HSNCode: item.HSNCode,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          gst: item.gst,
          reason: item.reason,
          gstAmount: Math.round((gstAmount + Number.EPSILON) * 100) / 100,
          totalPrice: Math.round((totalPrice + Number.EPSILON) * 100) / 100
        };
      });

      const debitNoteData = {
        supplierId: formData.supplierId,
        supplierInvoiceId: formData.supplierInvoiceId,
        items: itemsWithTotals,
        reason: formData.reason,
        description: formData.description,
        remarks: formData.remarks,
        status: formData.status
      };

      console.log("Sending debit note data:", debitNoteData);

      if (currentDebitNote) {
        console.log("Updating debit note:", currentDebitNote._id);
        await apiService.updateDebitNote(currentDebitNote._id, debitNoteData);
      } else {
        console.log("Creating new debit note");
        await apiService.createDebitNote(debitNoteData);
      }

      await fetchDebitNotes();
      await fetchStats();
      setShowModal(false);
    } catch (error) {
      console.error("Error saving debit note:", error);
      alert(error?.response?.data?.message || error.message || "Error saving debit note");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteDebitNote = async (id) => {
    if (window.confirm("Are you sure you want to delete this debit note?")) {
      try {
        await apiService.deleteDebitNote(id);
        await fetchDebitNotes();
        await fetchStats();
      } catch (error) {
        console.error("Error deleting debit note:", error);
      }
    }
  };

  const handleStatusUpdate = async (id, status, rejectionReason = "") => {
    try {
      const response = await apiService.updateDebitNoteStatus(id, { status, rejectionReason });
      if (response?.success === false) {
        alert(response.message || "Failed to update debit note status");
        return;
      }
      await fetchDebitNotes();
      await fetchStats();
    } catch (error) {
      console.error("Error updating status:", error);
      alert(error?.response?.data?.message || error.message || "Error updating status");
    }
  };

  const generatePDF = async (debitNote) => {
    try {
      // Create a temporary div for PDF generation
      const pdfContent = document.createElement('div');
      pdfContent.style.position = 'absolute';
      pdfContent.style.left = '-9999px';
      pdfContent.style.top = '0';
      pdfContent.style.width = '800px';
      pdfContent.style.backgroundColor = 'white';
      pdfContent.style.padding = '40px';
      pdfContent.style.fontFamily = 'Arial, sans-serif';
      
      pdfContent.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px;">
          <img src="/logo.jpeg" alt="JAIN IMPEX LOGO" style="height: 80px; margin-bottom: 10px;" />
          <h1 style="color: #2563eb; margin: 0; font-size: 28px; font-weight: bold;">DEBIT NOTE</h1>
          </div>
          
        <div style="display: flex; justify-content: space-between; margin-bottom: 30px;">
          <div>
            <h3 style="color: #374151; margin: 0 0 10px 0; font-size: 18px;">JAIN IMPEX PLUMBING SOLUTIONS</h3>
            <p style="margin: 2px 0; color: #6b7280;">123 Market Road, New Delhi - 110001</p>
            <p style="margin: 2px 0; color: #6b7280;">GSTIN: 07ABCDE1234F125</p>
            <p style="margin: 2px 0; color: #6b7280;">PAN: ABCDE1234F</p>
            <p style="margin: 2px 0; color: #6b7280;">Phone: +91 99999 88888</p>
            <p style="margin: 2px 0; color: #6b7280;">Email: info@jainimpex.com</p>
          </div>
          <div style="text-align: right;">
            <p style="margin: 2px 0; color: #374151;"><strong>Debit Note No:</strong> ${debitNote.debitNoteNumber}</p>
            <p style="margin: 2px 0; color: #374151;"><strong>Date:</strong> ${new Date(debitNote.debitNoteDate).toLocaleDateString()}</p>
            <p style="margin: 2px 0; color: #374151;"><strong>Invoice No:</strong> ${debitNote.supplierInvoiceNumber}</p>
            <p style="margin: 2px 0; color: #374151;"><strong>Status:</strong> ${debitNote.status}</p>
          </div>
        </div>
        
        <div style="margin-bottom: 30px;">
          <h3 style="color: #374151; margin: 0 0 10px 0; font-size: 16px;">Bill To:</h3>
          <div style="background: #f9fafb; padding: 15px; border-radius: 8px;">
            <p style="margin: 2px 0; color: #374151; font-weight: bold;">${debitNote.supplierName}</p>
            <p style="margin: 2px 0; color: #6b7280;">${debitNote.supplierAddress || 'Address not provided'}</p>
            <p style="margin: 2px 0; color: #6b7280;">Phone: ${debitNote.supplierPhone || 'N/A'}</p>
            <p style="margin: 2px 0; color: #6b7280;">Email: ${debitNote.supplierEmail || 'N/A'}</p>
            <p style="margin: 2px 0; color: #6b7280;">GST: ${debitNote.supplierGSTIN || 'N/A'}</p>
          </div>
        </div>
        
        <div style="margin-bottom: 20px;">
          <h3 style="color: #374151; margin: 0 0 10px 0; font-size: 16px;">Reason for Debit:</h3>
          <p style="color: #6b7280; background: #f9fafb; padding: 10px; border-radius: 4px;">${debitNote.reason}</p>
        </div>
        
        <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: left; color: #374151;">S.No</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: left; color: #374151;">Product</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: left; color: #374151;">HSN</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">Qty</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">Rate</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">Amount</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">GST</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">Total</th>
              <th style="border: 1px solid #d1d5db; padding: 12px; text-align: left; color: #374151;">Reason</th>
            </tr>
          </thead>
          <tbody>
            ${debitNote.items.map((item, index) => `
              <tr>
                <td style="border: 1px solid #d1d5db; padding: 12px; color: #374151;">${index + 1}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; color: #374151;">${item.productName}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; color: #374151;">${item.HSNCode || 'N/A'}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">${item.quantity}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">₹${item.unitPrice.toLocaleString()}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">₹${(item.quantity * item.unitPrice).toLocaleString()}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: center; color: #374151;">${item.gst}%</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; text-align: right; color: #374151;">₹${item.totalPrice.toLocaleString()}</td>
                <td style="border: 1px solid #d1d5db; padding: 12px; color: #374151;">${item.reason}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div style="display: flex; justify-content: flex-end; margin-bottom: 30px;">
          <div style="width: 300px;">
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #d1d5db;">
              <span style="color: #374151;">Subtotal:</span>
              <span style="color: #374151;">₹${debitNote.subtotal.toLocaleString()}</span>
          </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #d1d5db;">
              <span style="color: #374151;">GST:</span>
              <span style="color: #374151;">₹${debitNote.totalGst.toLocaleString()}</span>
          </div>
            <div style="display: flex; justify-content: space-between; padding: 12px 0; background: #f3f4f6; margin-top: 8px; border-radius: 4px;">
              <span style="color: #374151; font-weight: bold; font-size: 16px;">Total Debit:</span>
              <span style="color: #374151; font-weight: bold; font-size: 16px;">₹${debitNote.totalAmount.toLocaleString()}</span>
          </div>
          </div>
        </div>
        
        <div style="margin-top: 40px; text-align: center; color: #6b7280; font-size: 12px;">
          <p>Thank you for your business!</p>
          <p>This is a computer generated debit note.</p>
        </div>
      `;
      
      document.body.appendChild(pdfContent);
      
      // Wait for image to load
      await new Promise(resolve => {
        const img = pdfContent.querySelector('img');
        if (img.complete) {
          resolve();
        } else {
          img.onload = resolve;
        }
      });
      
      // Generate PDF
      const canvas = await html2canvas(pdfContent, {
        scale: 2,
        useCORS: true,
        allowTaint: true
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      
      let position = 0;
      
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      
      // Clean up
      document.body.removeChild(pdfContent);
      
      // Generate PDF blob to get file size
      const pdfBlob = pdf.output('blob');
      const fileName = `Debit-Note-${debitNote.debitNoteNumber}.pdf`;
      
      // Download PDF
      pdf.save(fileName);
      
      // Log the download
      await logDownload(
        'Debit Note',
        `Debit Note - ${debitNote.debitNoteNumber}`,
        'PDF',
        pdfBlob.size,
        {
          filters: {
            debitNoteNumber: debitNote.debitNoteNumber,
            supplierName: debitNote.supplierName,
            supplierInvoiceNumber: debitNote.supplierInvoiceNumber,
            totalAmount: debitNote.totalAmount,
            status: debitNote.status
          }
        }
      );
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF: ' + error.message);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      "Draft": "bg-gray-100 text-gray-800",
      "Pending": "bg-yellow-100 text-yellow-800",
      "Approved": "bg-green-100 text-green-800",
      "Rejected": "bg-red-100 text-red-800",
      "Cancelled": "bg-gray-100 text-gray-800"
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <h1 className="text-3xl font-bold text-gray-900">Debit Note Management</h1>
              {loading && <Loader size={24} className="animate-spin text-blue-600" />}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  fetchDebitNotes();
                  fetchStats();
                }}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <RefreshCw size={20} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
              <button
                onClick={handleAddDebitNote}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <Plus size={20} />
                Create Debit Note
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="bg-blue-100 p-3 rounded-full mr-4 flex-shrink-0">
                <FileText size={24} className="text-blue-600" />
            </div>
            <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-gray-800">{stats.totalDebitNotes}</h2>
              <p className="text-sm text-gray-600">Total Debit Notes</p>
            </div>
          </div>
        </div>
        
          <div className="bg-white rounded-lg shadow p-6 lg:col-span-2">
          <div className="flex items-center">
            <div className="bg-green-100 p-3 rounded-full mr-4 flex-shrink-0">
                <IndianRupee size={24} className="text-green-600" />
            </div>
            <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold text-gray-800 break-words">₹{stats.totalAmount.toLocaleString()}</h2>
              <p className="text-sm text-gray-600">Total Amount</p>
            </div>
          </div>
        </div>
        
          <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
              <div className="bg-gray-100 p-3 rounded-full mr-4 flex-shrink-0">
                <Clock size={24} className="text-gray-600" />
            </div>
            <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-gray-800">{stats.draftDebitNotes}</h2>
                <p className="text-sm text-gray-600">Draft</p>
            </div>
          </div>
        </div>
        
          <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
              <div className="bg-yellow-100 p-3 rounded-full mr-4 flex-shrink-0">
                <AlertCircle size={24} className="text-yellow-600" />
            </div>
            <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-gray-800">{stats.pendingDebitNotes}</h2>
                <p className="text-sm text-gray-600">Pending</p>
          </div>
        </div>
      </div>
      
          <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
              <div className="bg-green-100 p-3 rounded-full mr-4 flex-shrink-0">
                <CheckCircle size={24} className="text-green-600" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-gray-800">{stats.approvedDebitNotes}</h2>
                <p className="text-sm text-gray-600">Approved</p>
            </div>
              </div>
            </div>
          
          <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center">
              <div className="bg-red-100 p-3 rounded-full mr-4 flex-shrink-0">
                <XCircle size={24} className="text-red-600" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-bold text-gray-800">{stats.rejectedDebitNotes}</h2>
                <p className="text-sm text-gray-600">Rejected</p>
              </div>
            </div>
          </div>
        </div>
        
        {/* Filters */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Filters</h3>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Search</label>
              <div className="relative">
                <Search size={20} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by debit note number, supplier, invoice... (Ctrl+F)"
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  value={filters.search}
                  onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                />
        </div>
      </div>
      
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <select
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="">All Status</option>
                <option value="Draft">Draft</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Supplier</label>
              <select
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.supplier}
                onChange={(e) => setFilters({ ...filters, supplier: e.target.value })}
              >
                <option value="">All Suppliers</option>
                {suppliers.map(supplier => (
                  <option key={supplier._id} value={supplier._id}>{supplier.name}</option>
                ))}
              </select>
      </div>
      
          <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">From Date</label>
            <input
              type="date"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.fromDate}
                onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
            />
          </div>
            
          <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">To Date</label>
            <input
              type="date"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                value={filters.toDate}
                onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
            />
          </div>
        </div>
      </div>
      
      {/* Debit Notes Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Debit Note #</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Supplier</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Invoice #</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reason</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="8" className="px-6 py-8 text-center">
                      <div className="flex justify-center items-center">
                        <Loader size={24} className="animate-spin text-blue-600 mr-2" />
                        <span>Loading debit notes...</span>
                      </div>
                    </td>
                  </tr>
                ) : debitNotes.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-6 py-8 text-center text-gray-500">
                      No debit notes found
                    </td>
                  </tr>
                ) : (
                  debitNotes.map((debitNote) => (
                    <tr key={debitNote._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-600">
                        {debitNote.debitNoteNumber}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {debitNote.supplierName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {debitNote.supplierInvoiceNumber}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {debitNote.reason}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₹{debitNote.totalAmount.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(debitNote.debitNoteDate).toLocaleDateString()}
                      </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(debitNote.status)}`}>
                          {debitNote.status}
                    </span>
                  </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="flex gap-2">
                    <button 
                            onClick={() => handleViewDebitNote(debitNote)}
                            className="text-blue-600 hover:text-blue-800 p-1 rounded transition-colors"
                            title="View & Print"
                            disabled={loading}
                          >
                            <Eye size={16} />
                    </button>
                    {['Draft', 'Pending'].includes(debitNote.status) && (
                      <>
                        <button
                          onClick={() => {
                            if (window.confirm(`Approve Debit Note ${debitNote.debitNoteNumber}? This will deduct returned stock and post ledger/journal entries.`)) {
                              handleStatusUpdate(debitNote._id, "Approved");
                            }
                          }}
                          className="text-emerald-600 hover:text-emerald-800 p-1 rounded transition-colors"
                          title="Approve"
                          disabled={loading}
                        >
                          <CheckCircle size={16} />
                        </button>
                        <button
                          onClick={() => {
                            const reason = window.prompt(`Reason for rejecting ${debitNote.debitNoteNumber}:`, '');
                            if (reason !== null) {
                              handleStatusUpdate(debitNote._id, "Rejected", reason);
                            }
                          }}
                          className="text-orange-600 hover:text-orange-800 p-1 rounded transition-colors"
                          title="Reject"
                          disabled={loading}
                        >
                          <XCircle size={16} />
                        </button>
                      </>
                    )}
                    {debitNote.status === 'Approved' && (
                      <button
                        onClick={() => {
                          const reason = window.prompt(`Reason for cancelling approved Debit Note ${debitNote.debitNoteNumber}:`, '');
                          if (reason !== null) {
                            handleStatusUpdate(debitNote._id, "Cancelled", reason);
                          }
                        }}
                        className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                        title="Cancel Debit Note"
                        disabled={loading}
                      >
                        <XCircle size={16} />
                      </button>
                    )}
                    {['Draft', 'Pending'].includes(debitNote.status) && (
                      <>
                        <button 
                                onClick={() => handleEditDebitNote(debitNote)}
                                className="text-green-600 hover:text-green-800 p-1 rounded transition-colors"
                          title="Edit"
                                disabled={loading}
                        >
                                <Edit2 size={16} />
                        </button>
                        <button 
                                onClick={() => handleDeleteDebitNote(debitNote._id)}
                                className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                          title="Delete"
                                disabled={loading}
                        >
                                <Trash2 size={16} />
                        </button>
                      </>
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

        {/* Pagination Controls */}
        {pagination.totalPages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => handlePageChange(pagination.currentPage - 1)}
                disabled={!pagination.hasPrevPage}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => handlePageChange(pagination.currentPage + 1)}
                disabled={!pagination.hasNextPage}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing{' '}
                  <span className="font-medium">
                    {((pagination.currentPage - 1) * pagination.limit) + 1}
                  </span>{' '}
                  to{' '}
                  <span className="font-medium">
                    {Math.min(pagination.currentPage * pagination.limit, pagination.totalRecords)}
                  </span>{' '}
                  of{' '}
                  <span className="font-medium">{pagination.totalRecords}</span>{' '}
                  results
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-700">Rows per page:</span>
                <select
                  value={pagination.limit}
                  onChange={(e) => handlePageSizeChange(parseInt(e.target.value))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                  <button
                    onClick={() => handlePageChange(pagination.currentPage - 1)}
                    disabled={!pagination.hasPrevPage}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="sr-only">Previous</span>
                    <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>
                  
                  {/* Page numbers */}
                  {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                    const startPage = Math.max(1, pagination.currentPage - 2);
                    const pageNum = startPage + i;
                    if (pageNum > pagination.totalPages) return null;
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                          pageNum === pagination.currentPage
                            ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                            : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  
                  <button
                    onClick={() => handlePageChange(pagination.currentPage + 1)}
                    disabled={!pagination.hasNextPage}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <span className="sr-only">Next</span>
                    <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">
                {currentDebitNote ? "Edit Debit Note" : "Create Debit Note"}
              </h2>
              <button 
                onClick={() => setShowModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <XCircle size={24} />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} data-debit-note-form className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Supplier</label>
                  <SearchableDropdown
                    options={suppliers}
                    value={formData.supplierId}
                    onChange={(value) => handleSupplierChange(value)}
                    placeholder="Search suppliers..."
                    searchValue={supplierSearch}
                    onSearchChange={setSupplierSearch}
                    showDropdown={showSupplierDropdown}
                    setShowDropdown={setShowSupplierDropdown}
                    disabled={submitting}
                  />
                  {formErrors.supplierId && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.supplierId}</p>
                  )}
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Supplier Invoice</label>
                  <SearchableDropdown
                    options={availableInvoices}
                    value={formData.supplierInvoiceId}
                    onChange={(value) => handleInvoiceSelect(value)}
                    placeholder="Search invoices..."
                    searchValue={invoiceSearch}
                    onSearchChange={setInvoiceSearch}
                    showDropdown={showInvoiceDropdown}
                    setShowDropdown={setShowInvoiceDropdown}
                    disabled={submitting || !formData.supplierId}
                  />
                  {formErrors.supplierInvoiceId && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.supplierInvoiceId}</p>
                  )}
                </div>
              </div>
              
              {selectedInvoice && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Invoice Items</h3>
                  <div className="bg-gray-50 rounded-lg p-4 mb-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                        <span className="font-medium">Invoice Number:</span> {selectedInvoice.invoiceNumber}
                    </div>
                    <div>
                        <span className="font-medium">Total Amount:</span> ₹{selectedInvoice.totalAmount.toLocaleString()}
                    </div>
                    <div>
                        <span className="font-medium">Invoice Date:</span> {new Date(selectedInvoice.invoiceDate).toLocaleDateString()}
                    </div>
                    <div>
                        <span className="font-medium">Status:</span> {selectedInvoice.status}
                    </div>
                    </div>
                  </div>
                </div>
              )}
              
              <div className="mb-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Items to Debit</h3>
                <button
                  type="button"
                    onClick={handleAddItem}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                    disabled={!selectedInvoice || submitting}
                  >
                    <Plus size={16} />
                    Add Item
                </button>
              </div>

                {formData.items.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No items added yet. Click "Add Item" to start.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {formData.items.map((item, index) => (
                      <div key={index} className="bg-gray-50 rounded-lg p-4">
                        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Product</label>
                            <select
                              value={item.productId}
                              onChange={(e) => handleItemChange(index, "productId", e.target.value)}
                              className="w-full border border-gray-300 rounded px-3 py-2 focus:ring-2 focus:ring-blue-500"
                              required
                            >
                              <option value="">Select Product</option>
                              {selectedInvoice?.items.map(invoiceItem => {
                                const avail = invoiceItem.remainingReturnableQuantity ?? invoiceItem.quantity;
                                return (
                                  <option key={invoiceItem.product._id} value={invoiceItem.product._id} disabled={avail <= 0}>
                                    {invoiceItem.product.itemName} ({invoiceItem.product.productCode}) - Avail: {avail}
                                  </option>
                                );
                              })}
                            </select>
                            {formErrors[`item_${index}_product`] && (
                              <p className="text-red-500 text-sm mt-1">{formErrors[`item_${index}_product`]}</p>
                            )}
            </div>
            
                <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Quantity {item.maxQuantity !== undefined ? `(Max: ${item.maxQuantity})` : ''}
                            </label>
                  <input
                              type="number"
                              min="1"
                              max={item.maxQuantity}
                              value={item.quantity}
                              onChange={(e) => handleItemChange(index, "quantity", parseInt(e.target.value, 10) || 1)}
                              className="w-full border border-gray-300 rounded px-3 py-2 focus:ring-2 focus:ring-blue-500"
                              required
                            />
                            {formErrors[`item_${index}_quantity`] && (
                              <p className="text-red-500 text-sm mt-1">{formErrors[`item_${index}_quantity`]}</p>
                            )}
                </div>
                
                <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Unit Price</label>
                  <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unitPrice}
                              onChange={(e) => handleItemChange(index, "unitPrice", parseFloat(e.target.value))}
                              className="w-full border border-gray-300 rounded px-3 py-2 focus:ring-2 focus:ring-blue-500"
                              required
                            />
                            {formErrors[`item_${index}_unitPrice`] && (
                              <p className="text-red-500 text-sm mt-1">{formErrors[`item_${index}_unitPrice`]}</p>
                            )}
              </div>
              
                    <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">GST %</label>
                      <input
                        type="number"
                              min="0"
                              max="100"
                              value={item.gst}
                              onChange={(e) => handleItemChange(index, "gst", parseFloat(e.target.value))}
                              className="w-full border border-gray-300 rounded px-3 py-2 focus:ring-2 focus:ring-blue-500"
                            />
                    </div>
                    
                    <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                      <input
                        type="text"
                              value={item.reason}
                              onChange={(e) => handleItemChange(index, "reason", e.target.value)}
                              className="w-full border border-gray-300 rounded px-3 py-2 focus:ring-2 focus:ring-blue-500"
                              placeholder="e.g., Defective, Wrong item"
                              required
                            />
                            {formErrors[`item_${index}_reason`] && (
                              <p className="text-red-500 text-sm mt-1">{formErrors[`item_${index}_reason`]}</p>
                            )}
                    </div>
                    
                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(index)}
                              className="bg-red-600 hover:bg-red-700 text-white px-3 py-2 rounded flex items-center gap-1"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {formErrors.items && (
                  <p className="text-red-500 text-sm mt-1">{formErrors.items}</p>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Reason for Debit</label>
                      <input
                        type="text"
                        value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    placeholder="e.g., Defective goods, Wrong items delivered"
                    disabled={submitting}
                        required
                      />
                  {formErrors.reason && (
                    <p className="text-red-500 text-sm mt-1">{formErrors.reason}</p>
                  )}
                    </div>
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                      <select
                        value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                      >
                    <option value="Draft">Draft</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                </div>
                    </div>
                    
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    rows={3}
                    placeholder="Additional details about the debit note"
                    disabled={submitting}
                      />
                    </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Remarks</label>
                  <textarea
                    value={formData.remarks}
                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    rows={3}
                    placeholder="Internal remarks"
                    disabled={submitting}
                  />
                  </div>
              </div>
              
              <div className="flex justify-end gap-3 pt-6 border-t">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    // Clear search states
                    setSupplierSearch('');
                    setInvoiceSearch('');
                    setShowSupplierDropdown(false);
                    setShowInvoiceDropdown(false);
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                  disabled={submitting}
                >
                  {submitting && <Loader size={16} className="animate-spin" />}
                  {currentDebitNote ? "Update Debit Note" : "Create Debit Note"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Modal */}
      {showViewModal && viewDebitNote && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Debit Note Details - {viewDebitNote.debitNoteNumber}</h2>
              <div className="flex gap-2">
        <button 
                  onClick={() => generatePDF(viewDebitNote)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <Download size={16} />
                  Download PDF
                </button>
                <button
                  onClick={() => setShowViewModal(false)}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
                >
                  Close
        </button>
      </div>
        </div>
        
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <Building size={20} className="mr-2" />
                    Supplier Information
                  </h3>
            <div className="space-y-2">
                    <p><span className="font-medium">Name:</span> {viewDebitNote.supplierName}</p>
                    <p><span className="font-medium">Code:</span> {viewDebitNote.supplierCode}</p>
                    <p><span className="font-medium">GSTIN:</span> {viewDebitNote.supplierGSTIN}</p>
                    <p><span className="font-medium">Address:</span> {viewDebitNote.supplierAddress}</p>
                    <p><span className="font-medium">Phone:</span> {viewDebitNote.supplierPhone}</p>
                    <p><span className="font-medium">Email:</span> {viewDebitNote.supplierEmail}</p>
            </div>
          </div>
          
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <FileText size={20} className="mr-2" />
                    Debit Note Information
                  </h3>
            <div className="space-y-2">
                    <p><span className="font-medium">Debit Note #:</span> {viewDebitNote.debitNoteNumber}</p>
                    <p><span className="font-medium">Date:</span> {new Date(viewDebitNote.debitNoteDate).toLocaleDateString()}</p>
                    <p><span className="font-medium">Invoice #:</span> {viewDebitNote.supplierInvoiceNumber}</p>
                    <p><span className="font-medium">GRN #:</span> {viewDebitNote.grnNumber || 'N/A'}</p>
                    <p><span className="font-medium">Status:</span> 
                      <span className={`ml-2 px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(viewDebitNote.status)}`}>
                        {viewDebitNote.status}
                      </span>
                    </p>
                    <p><span className="font-medium">Reason:</span> {viewDebitNote.reason}</p>
            </div>
          </div>
        </div>
        
              <div className="bg-gray-50 p-4 rounded-lg mb-6">
                <h3 className="text-lg font-semibold mb-4 text-gray-900">Items</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-100">
                <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">S.No</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">HSN</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Qty</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Rate</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">GST</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                      {viewDebitNote.items.map((item, index) => (
                  <tr key={index}>
                          <td className="px-4 py-2 text-sm text-gray-500">{index + 1}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.productName}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.HSNCode || 'N/A'}</td>
                    <td className="px-4 py-2 text-sm text-gray-500">{item.quantity}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">₹{item.unitPrice.toLocaleString()}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">₹{(item.quantity * item.unitPrice).toLocaleString()}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.gst}%</td>
                          <td className="px-4 py-2 text-sm text-gray-500">₹{item.totalPrice.toLocaleString()}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.reason}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50">
                <tr>
                        <td colSpan="5" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">Subtotal:</td>
                        <td className="px-4 py-2 text-sm font-medium text-gray-900">₹{viewDebitNote.subtotal.toLocaleString()}</td>
                        <td colSpan="2"></td>
                </tr>
                <tr>
                        <td colSpan="5" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">GST:</td>
                        <td className="px-4 py-2 text-sm font-medium text-gray-900">₹{viewDebitNote.totalGst.toLocaleString()}</td>
                        <td colSpan="2"></td>
                </tr>
                <tr>
                        <td colSpan="5" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">Total Debit:</td>
                        <td className="px-4 py-2 text-sm font-medium text-gray-900">₹{viewDebitNote.totalAmount.toLocaleString()}</td>
                        <td colSpan="2"></td>
                </tr>
              </tfoot>
            </table>
        </div>
      </div>
      
              {(viewDebitNote.description || viewDebitNote.remarks) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {viewDebitNote.description && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h3 className="text-lg font-semibold mb-2 text-gray-900">Description</h3>
                      <p className="text-gray-700">{viewDebitNote.description}</p>
      </div>
                  )}
                  {viewDebitNote.remarks && (
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <h3 className="text-lg font-semibold mb-2 text-gray-900">Remarks</h3>
                      <p className="text-gray-700">{viewDebitNote.remarks}</p>
    </div>
                  )}
  </div>
)}
            </div>
            </div>
          </div>
        )}
    </div>
  );
};

export default DebitNote;
