import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import apiService from '../services/api.js';
import { useAuth } from '../Context/AuthContext.jsx';
import { downloadExcelWithLogging } from '../utils/downloadLogger.js';
import RefreshButton from '../Components/RefreshButton.jsx';

// SearchableDropdown Component with keyboard navigation (ArrowUp/Down, Enter, Esc, Tab)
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
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(50);
  const listRef = useRef(null);

  const filteredOptions = useMemo(() => {
    const q = (searchValue || '').toLowerCase();
    return options.filter(option =>
      option.name?.toLowerCase().includes(q) ||
      option.itemName?.toLowerCase().includes(q) ||
      option.productCode?.toLowerCase().includes(q) ||
      option.invoiceNumber?.toLowerCase().includes(q) ||
      option.code?.toLowerCase().includes(q) ||
      option.dealer?.name?.toLowerCase().includes(q)
    );
  }, [options, searchValue]);

  useEffect(() => {
    setHighlightedIndex(0);
    setVisibleCount(50);
  }, [searchValue, showDropdown]);

  useEffect(() => {
    if (!showDropdown || !listRef.current) return;
    const el = listRef.current.children[highlightedIndex];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex, showDropdown]);

  const handleInputChange = useCallback((e) => {
    onSearchChange(e.target.value);
    setShowDropdown(true);
  }, [onSearchChange, setShowDropdown]);

  const handleFocus = useCallback(() => {
    setShowDropdown(true);
  }, [setShowDropdown]);

  const handleOptionClick = useCallback((option) => {
    onChange(option._id, option);
    onSearchChange(option.name || option.itemName || option.invoiceNumber || '');
    setShowDropdown(false);
  }, [onChange, onSearchChange, setShowDropdown]);

  const handleKeyDown = useCallback((e) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!showDropdown) {
        setShowDropdown(true);
      } else if (filteredOptions.length > 0) {
        setHighlightedIndex((prev) => {
          const next = Math.min(filteredOptions.length - 1, prev + 1);
          if (next >= visibleCount) {
            setVisibleCount((vc) => Math.min(filteredOptions.length, vc + 50));
          }
          return next;
        });
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (showDropdown && filteredOptions.length > 0) {
        setHighlightedIndex((prev) => Math.max(0, prev - 1));
      }
    } else if (e.key === 'Enter') {
      if (showDropdown && filteredOptions.length > 0) {
        e.preventDefault();
        const picked = filteredOptions[highlightedIndex] || filteredOptions[0];
        if (picked) handleOptionClick(picked);
      }
    } else if (e.key === 'Escape') {
      if (showDropdown) {
        e.preventDefault();
        e.stopPropagation();
        setShowDropdown(false);
      }
    } else if (e.key === 'Tab') {
      setShowDropdown(false);
    }
  }, [disabled, showDropdown, setShowDropdown, filteredOptions, highlightedIndex, visibleCount, handleOptionClick]);

  const handleListScroll = useCallback((e) => {
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40 && visibleCount < filteredOptions.length) {
      setVisibleCount((prev) => Math.min(filteredOptions.length, prev + 50));
    }
  }, [visibleCount, filteredOptions.length]);

  const handleClear = useCallback(() => {
    onChange('', null);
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
          onKeyDown={handleKeyDown}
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
        <div
          ref={listRef}
          onScroll={handleListScroll}
          className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto"
        >
          {filteredOptions.length > 0 ? (
            <>
              {filteredOptions.slice(0, visibleCount).map((option, idx) => (
              <button
                key={option._id}
                type="button"
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => handleOptionClick(option)}
                className={`w-full px-3 py-2 text-left focus:outline-none border-b border-gray-100 last:border-b-0 ${
                  idx === highlightedIndex ? 'bg-blue-50' : 'hover:bg-gray-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-gray-900">
                      {option.name || option.itemName || option.invoiceNumber}
                    </div>
                    {option.description && (
                      <div className="text-sm text-gray-500">{option.description}</div>
                    )}
                    {option.dealer?.name && (
                      <div className="text-sm text-gray-500">{option.dealer.name}</div>
                    )}
                    {option.totalAmount != null && (
                      <div className="text-sm text-gray-500">₹{Number(option.totalAmount).toLocaleString()}</div>
                    )}
                    {option.mrp != null && (
                      <div className="text-xs text-gray-500">MRP: ₹{Number(option.mrp).toLocaleString('en-IN')}</div>
                    )}
                    {option.invoiceDate && (
                      <div className="text-sm text-gray-500">{new Date(option.invoiceDate).toLocaleDateString()}</div>
                    )}
                  </div>
                  {(option.code || option.productCode) && (
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800 shrink-0">
                      {option.code || option.productCode}
                    </span>
                  )}
                </div>
              </button>
              ))}
              {filteredOptions.length > visibleCount && (
                <div className="px-3 py-1.5 text-xs text-gray-500 bg-gray-50 text-center">
                  Showing {visibleCount} of {filteredOptions.length} — scroll for more or type to filter
                </div>
              )}
            </>
          ) : (
            <div className="px-3 py-2 text-gray-500 text-center">No options found</div>
          )}
        </div>
      )}
      
      {/* Show selected value below the input */}
      {value && (
        <div className="mt-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
            {options.find(opt => opt._id === value)?.name || options.find(opt => opt._id === value)?.itemName || options.find(opt => opt._id === value)?.invoiceNumber}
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

const CreditNotePage = () => {
  const { user, isAuthenticated } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin' || user?.isSuperAdmin === true;
  
  // State management
  const [creditNotes, setCreditNotes] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [returnMode, setReturnMode] = useState('invoice'); // 'invoice' | 'manual'
  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [manualItems, setManualItems] = useState([]);
  const [returnItems, setReturnItems] = useState([]);
  const [selectedDealer, setSelectedDealer] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [filteredInvoices, setFilteredInvoices] = useState([]);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState('');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [viewData, setViewData] = useState(null);
  const [editData, setEditData] = useState(null);
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    dealer: '',
    invoiceNo: '',
    warehouseId: '',
    reason: '',
    amount: '',
    status: 'Pending',
    remainingAmount: 0,
    paymentMethod: '', // Optional - only needed for refunds
    chequeDetails: {
      chequeNo: '',
      bankName: '',
      chequeDate: '',
      chequeAmount: '',
      remarks: ''
    },
    upiDetails: {
      upiId: '',
      transactionId: '',
      remarks: ''
    },
    bankTransferDetails: {
      bankName: '',
      accountNumber: '',
      transactionId: '',
      remarks: ''
    },
    remarks: '',
    internalNotes: ''
  });
  
  // Filter states
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchDealer, setSearchDealer] = useState('');
  const [searchInvoice, setSearchInvoice] = useState('');
  const [filteredCreditNotes, setFilteredCreditNotes] = useState([]);


  // Search states for dropdowns
  const [dealerSearch, setDealerSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  
  // Dropdown visibility states
  const [showDealerDropdown, setShowDealerDropdown] = useState(false);
  const [showInvoiceDropdown, setShowInvoiceDropdown] = useState(false);

  // Loading and error states
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [pagination, setPagination] = useState(null);

  // Load initial data
  useEffect(() => {
    if (isAuthenticated) {
      loadInitialDataWithFilters(1);
    }
  }, [isAuthenticated]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowDealerDropdown(false);
        setShowInvoiceDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadInitialData = async (page = 1) => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        page: page,
        limit: itemsPerPage
      };
      
      const [creditNotesRes, dealersRes, invoicesRes, warehousesRes] = await Promise.all([
        apiService.getCreditNotes(params),
        apiService.getDealers({ limit: 2000 }),
        apiService.getDealerInvoices({ limit: 1000 }),
        apiService.getWarehouses()
      ]);

      if (creditNotesRes && creditNotesRes.success) {
        console.log("Credit Notes API Response:", creditNotesRes);
        setCreditNotes(creditNotesRes.creditNotes || []);
        setFilteredCreditNotes(creditNotesRes.creditNotes || []);
        
        // Update pagination state
        if (creditNotesRes.pagination) {
          console.log("✅ Pagination data received:");
          console.log("  - Full pagination object:", creditNotesRes.pagination);
          console.log("📊 Pagination details:");
          console.log("  - Current Page:", creditNotesRes.pagination.currentPage);
          console.log("  - Total Pages:", creditNotesRes.pagination.totalPages);
          console.log("  - Total Items:", creditNotesRes.pagination.totalItems);
          console.log("  - Items Per Page:", creditNotesRes.pagination.itemsPerPage);
          setPagination(creditNotesRes.pagination);
          setCurrentPage(creditNotesRes.pagination.currentPage);
          setTotalPages(creditNotesRes.pagination.totalPages);
          setTotalItems(creditNotesRes.pagination.totalItems);
        } else {
          // Fallback pagination if API doesn't return pagination data
          console.log("No pagination data from API, using fallback");
          console.log("API Response structure:", creditNotesRes);
          
          // Try to get total count from different possible fields
          console.log("🔍 Full API Response:", creditNotesRes);
          
          const totalItems = creditNotesRes.totalCount || 
                            creditNotesRes.total || 
                            creditNotesRes.count || 
                            creditNotesRes.totalItems ||
                            creditNotesRes.creditNotes?.length || 0;
          
          const totalPages = Math.ceil(totalItems / itemsPerPage);
          
          console.log("🔧 Calculated pagination:", { 
            totalItems, 
            totalPages, 
            itemsPerPage,
            currentItemsCount: creditNotesRes.creditNotes?.length || 0
          });
          
          setPagination({
            currentPage: page,
            totalPages: totalPages,
            totalItems: totalItems,
            itemsPerPage: itemsPerPage
          });
          setCurrentPage(page);
          setTotalPages(totalPages);
          setTotalItems(totalItems);
        }
      } else {
        console.log("Credit Notes API failed or no data:", creditNotesRes);
        setCreditNotes([]);
        setFilteredCreditNotes([]);
        setPagination(null);
      }
      
      if (dealersRes && dealersRes.success) {
        setDealers(dealersRes.dealers || []);
      } else {
        console.log("Dealers API failed:", dealersRes);
        setDealers([]);
      }
      
      if (invoicesRes && invoicesRes.success) {
        setInvoices(invoicesRes.invoices || []);
      } else {
        setInvoices([]);
      }

      if (warehousesRes && warehousesRes.success) {
        const whList = warehousesRes.data || [];
        setWarehouses(whList);
        const defWh = whList.find((w) => w.isDefault) || (whList.length === 1 ? whList[0] : null);
        if (defWh) {
          setFormData((prev) => (prev.warehouseId ? prev : { ...prev, warehouseId: defWh._id }));
        }
      }
      
    } catch (error) {
      console.error("Error loading data:", error);
      setError("Error loading data: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Pagination handlers
  const handlePageChange = (page) => {
    console.log("🔄 Page change requested:");
    console.log("  - Requested Page:", page);
    console.log("  - Current Page:", currentPage);
    console.log("  - Total Pages:", totalPages);
    console.log("  - Condition 1 (page >= 1):", page >= 1);
    console.log("  - Condition 2 (page <= totalPages):", page <= totalPages);
    console.log("  - Condition 3 (page !== currentPage):", page !== currentPage);
    console.log("  - Will Execute:", page >= 1 && page <= totalPages && page !== currentPage);
    
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      console.log("✅ Executing page change to:", page);
      setCurrentPage(page);
      loadInitialDataWithFilters(page);
    } else {
      console.log("❌ Page change blocked by conditions");
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    loadInitialDataWithFilters(1);
  };

  // Apply filters and reload data
  useEffect(() => {
    if (isAuthenticated) {
      setCurrentPage(1); // Reset to first page when filters change
      loadInitialDataWithFilters(1);
    }
  }, [fromDate, toDate, searchDealer, searchInvoice]);

  // Update loadInitialData to include filter parameters
  const loadInitialDataWithFilters = async (page = 1) => {
    console.log("📡 Loading data for page:", page, "with limit:", itemsPerPage);
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        page: page,
        limit: itemsPerPage
      };
      
      console.log("📤 Sending API request with params:", params);
      
      // Add filter parameters
      if (fromDate) params.fromDate = fromDate;
      if (toDate) params.toDate = toDate;
      if (searchDealer) params.search = searchDealer;
      if (searchInvoice) params.search = searchInvoice;
      
      const [creditNotesRes, dealersRes, invoicesRes, warehousesRes] = await Promise.all([
        apiService.getCreditNotes(params),
        apiService.getDealers({ limit: 2000 }),
        apiService.getDealerInvoices({ limit: 1000 }),
        apiService.getWarehouses()
      ]);

      if (creditNotesRes && creditNotesRes.success) {
        console.log("Credit Notes API Response:", creditNotesRes);
        setCreditNotes(creditNotesRes.creditNotes || []);
        setFilteredCreditNotes(creditNotesRes.creditNotes || []);
        
        // Update pagination state
        if (creditNotesRes.pagination) {
          console.log("✅ Pagination data received:");
          console.log("  - Full pagination object:", creditNotesRes.pagination);
          console.log("📊 Pagination details:");
          console.log("  - Current Page:", creditNotesRes.pagination.currentPage);
          console.log("  - Total Pages:", creditNotesRes.pagination.totalPages);
          console.log("  - Total Items:", creditNotesRes.pagination.totalItems);
          console.log("  - Items Per Page:", creditNotesRes.pagination.itemsPerPage);
          setPagination(creditNotesRes.pagination);
          setCurrentPage(creditNotesRes.pagination.currentPage);
          setTotalPages(creditNotesRes.pagination.totalPages);
          setTotalItems(creditNotesRes.pagination.totalItems);
        } else {
          // Fallback pagination if API doesn't return pagination data
          console.log("No pagination data from API, using fallback");
          console.log("API Response structure:", creditNotesRes);
          
          // Try to get total count from different possible fields
          console.log("🔍 Full API Response:", creditNotesRes);
          
          const totalItems = creditNotesRes.totalCount || 
                            creditNotesRes.total || 
                            creditNotesRes.count || 
                            creditNotesRes.totalItems ||
                            creditNotesRes.creditNotes?.length || 0;
          
          const totalPages = Math.ceil(totalItems / itemsPerPage);
          
          console.log("🔧 Calculated pagination:", { 
            totalItems, 
            totalPages, 
            itemsPerPage,
            currentItemsCount: creditNotesRes.creditNotes?.length || 0
          });
          
          setPagination({
            currentPage: page,
            totalPages: totalPages,
            totalItems: totalItems,
            itemsPerPage: itemsPerPage
          });
          setCurrentPage(page);
          setTotalPages(totalPages);
          setTotalItems(totalItems);
        }
      } else {
        console.log("Credit Notes API failed or no data:", creditNotesRes);
        setCreditNotes([]);
        setFilteredCreditNotes([]);
        setPagination(null);
      }
      
      if (dealersRes && dealersRes.success) {
        setDealers(dealersRes.dealers || []);
      } else {
        console.log("Dealers API failed:", dealersRes);
        setDealers([]);
      }
      
      if (invoicesRes && invoicesRes.success) {
        setInvoices(invoicesRes.invoices || []);
      } else {
        setInvoices([]);
      }

      if (warehousesRes && warehousesRes.success) {
        const whList = warehousesRes.data || [];
        setWarehouses(whList);
        const defWh = whList.find((w) => w.isDefault) || (whList.length === 1 ? whList[0] : null);
        if (defWh) {
          setFormData((prev) => (prev.warehouseId ? prev : { ...prev, warehouseId: defWh._id }));
        }
      }
      
    } catch (error) {
      console.error("Error loading data:", error);
      setError("Error loading data: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const calculateSummary = () => {
    const totalNotes = totalItems > 0 ? totalItems : filteredCreditNotes.length;
    const totalAmount = filteredCreditNotes.reduce((sum, note) => sum + (note.creditAmount || 0), 0);
    const approvedNotes = filteredCreditNotes.filter(note => note.status === 'Approved').length;
    const pendingNotes = filteredCreditNotes.filter(note => note.status === 'Pending').length;
    const rejectedNotes = filteredCreditNotes.filter(note => note.status === 'Rejected').length;
    const partialNotes = filteredCreditNotes.filter(note => note.status === 'Partial').length;
    return { totalNotes, totalAmount, approvedNotes, pendingNotes, rejectedNotes, partialNotes };
  };
  const summary = calculateSummary();

  const handleDealerChange = (e) => {
    const dealerId = e.target.value;
    const dealer = dealers.find(d => d._id === dealerId);
    if (dealer) {
      setDealerSearch(dealer.name);
    }
    setSelectedDealer(dealerId);
    setSelectedInvoice(null);

    if (dealerId) {
      // Try different ways to match dealer ID
      const dealerInvoices = invoices.filter(invoice => {
        // Check if dealer is stored as ObjectId string or object
        let invoiceDealerId;
        if (typeof invoice.dealer === 'object' && invoice.dealer !== null) {
          invoiceDealerId = invoice.dealer._id;
        } else {
          invoiceDealerId = invoice.dealer;
        }
        return invoiceDealerId === dealerId;
      });
      setFilteredInvoices(dealerInvoices);
    } else {
      setFilteredInvoices([]);
    }
  };

  const handleInvoiceChange = async (e) => {
    const invoiceId = e.target.value;
    const invoice = invoices.find(inv => inv._id === invoiceId);
    if (invoice) {
      setInvoiceSearch(invoice.invoiceNumber);
    }
    setSelectedInvoice(invoice);
    
    if (invoice) {
      try {
        const creditNotesRes = await apiService.getCreditNotesByInvoice(invoiceId);
        const existingCreditNotes = creditNotesRes.success ? creditNotesRes.creditNotes : [];
        const totalCredits = existingCreditNotes.reduce((sum, note) => sum + note.creditAmount, 0);
        const remainingAmount = invoice.totalAmount - totalCredits;
        
    setFormData({
      ...formData,
          invoiceNo: invoice.invoiceNumber,
      amount: '',
      remainingAmount: remainingAmount
    });
      } catch (error) {
        console.error("Error fetching credit notes for invoice:", error);
        setFormData({
          ...formData,
          invoiceNo: invoice.invoiceNumber,
          amount: '',
          remainingAmount: invoice.totalAmount
        });
      }
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // Handle nested objects for payment method details
    if (name.startsWith('chequeDetails.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        chequeDetails: {
          ...prev.chequeDetails,
          [field]: value
        }
      }));
    } else if (name.startsWith('upiDetails.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        upiDetails: {
          ...prev.upiDetails,
          [field]: value
        }
      }));
    } else if (name.startsWith('bankTransferDetails.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        bankTransferDetails: {
          ...prev.bankTransferDetails,
          [field]: value
        }
      }));
    } else {
      setFormData({
        ...formData,
        [name]: value
      });
    }
  };

  const defaultWarehouseId = useMemo(() => {
    const def = warehouses.find((w) => w.isDefault) || (warehouses.length === 1 ? warehouses[0] : null);
    return def?._id || '';
  }, [warehouses]);

  // Global Esc key closes open modals cleanly
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (isCreateModalOpen) setIsCreateModalOpen(false);
      else if (isEditModalOpen) setIsEditModalOpen(false);
      else if (isViewModalOpen) setIsViewModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCreateModalOpen, isEditModalOpen, isViewModalOpen]);

  const dealerProductsCacheRef = useRef({});

  // Load dealer-allowed products when Manual Return mode is active & dealer is selected
  useEffect(() => {
    if (returnMode !== 'manual' || !isCreateModalOpen) return;
    if (!selectedDealer) {
      setProducts([]);
      return;
    }
    const cached = dealerProductsCacheRef.current[selectedDealer];
    if (cached) {
      setProducts(cached);
      return;
    }
    let cancelled = false;
    apiService.getDealerAllowedProductsForCreditNote(selectedDealer)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.products) ? res.products : [];
        dealerProductsCacheRef.current[selectedDealer] = list;
        setProducts(list);
      })
      .catch((err) => {
        console.error('Failed to load dealer allowed products for manual return:', err);
        if (!cancelled) setProducts([]);
      });
    return () => { cancelled = true; };
  }, [returnMode, isCreateModalOpen, selectedDealer]);

  const recalcManualTotal = (list) => {
    const total = list.reduce(
      (sum, it) => sum + Number(it.returnQty || 0) * Number(it.unitPrice || 0),
      0
    );
    setFormData((prev) => ({
      ...prev,
      amount: total > 0 ? String(Math.round(total * 100) / 100) : ''
    }));
  };

  const handleAddManualProduct = async (productId, prodObj) => {
    if (!productId || !prodObj) return;
    setProductSearch('');
    setShowProductDropdown(false);

    // If already in list, increment qty
    const existingIdx = manualItems.findIndex((m) => m.productId === productId);
    if (existingIdx >= 0) {
      const next = manualItems.map((m, i) =>
        i === existingIdx ? { ...m, returnQty: Number(m.returnQty || 0) + 1 } : m
      );
      setManualItems(next);
      recalcManualTotal(next);
      return;
    }

    const baseMrp = Number(prodObj.mrp ?? prodObj.unitPrice ?? 0);
    const newItem = {
      productId,
      productName: prodObj.itemName || prodObj.name || 'Product',
      productCode: prodObj.productCode || prodObj.code || '',
      mrp: baseMrp,
      discountPercentage: 0,
      unitPrice: baseMrp,
      gst: Number(prodObj.gst || 0),
      returnQty: 1,
      condition: 'Good',
      priceRef: null,
      loadingRef: true
    };
    const nextList = [...manualItems, newItem];
    setManualItems(nextList);
    recalcManualTotal(nextList);

    try {
      const res = await apiService.getReturnPriceReference(selectedDealer, productId);
      const refData = res?.reference || null;
      setManualItems((prev) => {
        const updated = prev.map((it) => {
          if (it.productId !== productId) return it;
          const suggestedNet =
            refData?.lastSoldToDealer?.netUnitPrice ??
            refData?.lastSoldAnyDealer?.netUnitPrice ??
            (refData?.dealerDiscountPercentage > 0 && baseMrp > 0
              ? Math.round(baseMrp * (1 - refData.dealerDiscountPercentage / 100) * 100) / 100
              : baseMrp);
          const suggestedDisc =
            refData?.lastSoldToDealer?.effectiveDiscountPercentage ??
            refData?.lastSoldAnyDealer?.effectiveDiscountPercentage ??
            refData?.dealerDiscountPercentage ??
            0;
          return {
            ...it,
            mrp: Number(refData?.product?.mrp ?? baseMrp),
            gst: Number(refData?.product?.gst ?? it.gst ?? 0),
            discountPercentage: suggestedDisc,
            unitPrice: suggestedNet,
            priceRef: refData,
            loadingRef: false
          };
        });
        recalcManualTotal(updated);
        return updated;
      });
    } catch {
      setManualItems((prev) =>
        prev.map((it) => (it.productId === productId ? { ...it, loadingRef: false } : it))
      );
    }
  };

  const updateManualItem = (idx, patch) => {
    const next = manualItems.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    setManualItems(next);
    recalcManualTotal(next);
  };

  const removeManualItem = (idx) => {
    const next = manualItems.filter((_, i) => i !== idx);
    setManualItems(next);
    recalcManualTotal(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);

      if (returnMode === 'manual') {
        if (!selectedDealer) {
          alert('Please select a dealer.');
          setLoading(false);
          return;
        }
        const activeManual = manualItems.filter((item) => Number(item.returnQty || 0) > 0);
        if (activeManual.length === 0) {
          alert('Please add at least one returned product with quantity > 0.');
          setLoading(false);
          return;
        }
        const hasGoodManual = activeManual.some((item) => item.condition !== 'Damaged');
        if (hasGoodManual && !formData.warehouseId) {
          alert('Please select the warehouse receiving the Good (resalable) returned stock.');
          setLoading(false);
          return;
        }

        const manualPayload = activeManual.map((item) => ({
          product: item.productId,
          productName: item.productName,
          productCode: item.productCode,
          quantity: Number(item.returnQty),
          mrp: Number(item.mrp || 0),
          discountPercentage: Number(item.discountPercentage || 0),
          unitPrice: Number(item.unitPrice || 0),
          gst: Number(item.gst || 0),
          condition: item.condition || 'Good',
          reason: formData.reason
        }));

        const creditNoteData = {
          returnMode: 'manual',
          dealerId: selectedDealer,
          creditAmount: parseFloat(formData.amount),
          creditReason: formData.reason,
          status: formData.status,
          items: manualPayload,
          ...(formData.warehouseId ? { warehouseId: formData.warehouseId } : {}),
          remarks: formData.remarks || '',
          internalNotes: formData.internalNotes || '',
          ...(formData.paymentMethod && { paymentMethod: formData.paymentMethod }),
          chequeDetails: formData.paymentMethod === 'Cheque' ? formData.chequeDetails : undefined,
          upiDetails: formData.paymentMethod === 'UPI' ? formData.upiDetails : undefined,
          bankTransferDetails: formData.paymentMethod === 'Bank Transfer' ? formData.bankTransferDetails : undefined
        };

        const response = await apiService.createCreditNote(creditNoteData);
        if (response.success) {
          await loadInitialDataWithFilters(currentPage);
          setManualItems([]);
          setSelectedDealer('');
          setSelectedInvoice(null);
          setReturnItems([]);
          setDealerSearch('');
          setInvoiceSearch('');
          setProductSearch('');
          setIsCreateModalOpen(false);
          alert('Manual Credit Note created successfully!');
        } else {
          alert('Error creating credit note: ' + response.message);
        }
        setLoading(false);
        return;
      }

      const activeInvoiceItems = returnItems.filter((item) => Number(item.returnQty || 0) > 0);
      const hasGoodInvoiceItems = activeInvoiceItems.some((item) => item.condition !== 'Damaged');
      if (hasGoodInvoiceItems && !formData.warehouseId) {
        alert('Please select the warehouse receiving the Good (resalable) returned stock.');
        setLoading(false);
        return;
      }

      const selectedReturnPayload = activeInvoiceItems.map((item) => ({
          product: item.productId,
          productName: item.productName,
          productCode: item.productCode,
          quantity: Number(item.returnQty),
          unitPrice: item.unitPrice,
          gst: item.gst,
          condition: item.condition || 'Good',
          reason: formData.reason
        }));

      const creditNoteData = {
        returnMode: 'invoice',
        originalInvoiceId: selectedInvoice._id,
        creditAmount: parseFloat(formData.amount),
        creditReason: formData.reason,
        status: formData.status,
        ...(selectedReturnPayload.length > 0 ? {
          items: selectedReturnPayload,
          ...(formData.warehouseId ? { warehouseId: formData.warehouseId } : {})
        } : {}),
        remarks: formData.remarks || '',
        internalNotes: formData.internalNotes || '',
        // Payment method is optional - only include if provided (for refunds)
        ...(formData.paymentMethod && { paymentMethod: formData.paymentMethod }),
        chequeDetails: formData.paymentMethod === 'Cheque' ? formData.chequeDetails : undefined,
        upiDetails: formData.paymentMethod === 'UPI' ? formData.upiDetails : undefined,
        bankTransferDetails: formData.paymentMethod === 'Bank Transfer' ? formData.bankTransferDetails : undefined
      };

      const response = await apiService.createCreditNote(creditNoteData);
      
      if (response.success) {
        await loadInitialDataWithFilters(currentPage);
      setFormData({
        date: new Date().toISOString().split('T')[0],
        dealer: '',
        invoiceNo: '',
        warehouseId: defaultWarehouseId,
        reason: '',
      amount: '',
      status: 'Pending',
      remainingAmount: 0,
      paymentMethod: '', // Optional - only needed for refunds
      chequeDetails: {
        chequeNo: '',
        bankName: '',
        chequeDate: '',
        chequeAmount: '',
        remarks: ''
      },
      upiDetails: {
        upiId: '',
        transactionId: '',
        remarks: ''
      },
      bankTransferDetails: {
        bankName: '',
        accountNumber: '',
        transactionId: '',
        remarks: ''
      },
      remarks: '',
      internalNotes: ''
    });
    setSelectedDealer('');
    setSelectedInvoice(null);
    setReturnItems([]);
    // Clear search states
    setDealerSearch('');
    setInvoiceSearch('');
    setShowDealerDropdown(false);
    setShowInvoiceDropdown(false);
    setIsCreateModalOpen(false);
        alert('Credit note created successfully!');
      } else {
        alert('Error creating credit note: ' + response.message);
      }
    } catch (error) {
      console.error("Error creating credit note:", error);
      alert('Error creating credit note: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      
      const response = await apiService.updateCreditNote(editData._id, {
        creditAmount: parseFloat(formData.amount),
        creditReason: formData.reason,
          status: formData.status,
        remarks: formData.remarks || '',
        internalNotes: formData.internalNotes || ''
      });
      
      if (response.success) {
        await loadInitialDataWithFilters(currentPage);
    setIsEditModalOpen(false);
    setEditData(null);
        alert('Credit note updated successfully!');
      } else {
        alert('Error updating credit note: ' + response.message);
      }
    } catch (error) {
      console.error("Error updating credit note:", error);
      alert('Error updating credit note: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChangeAction = async (note, nextStatus) => {
    let reason = '';
    if (nextStatus === 'Rejected' || nextStatus === 'Cancelled') {
      reason = window.prompt(
        `Enter reason to mark Credit Note ${note.creditNoteNumber} as ${nextStatus}:`,
        ''
      );
      if (reason === null) return;
      if (!reason.trim()) {
        alert('Reason is required');
        return;
      }
    } else if (!window.confirm(`Approve Credit Note ${note.creditNoteNumber} (₹${(note.creditAmount || 0).toLocaleString('en-IN')})?`)) {
      return;
    }

    try {
      setLoading(true);
      const response = await apiService.updateCreditNoteStatus(note._id || note.id, {
        status: nextStatus,
        ...(nextStatus === 'Rejected' ? { rejectionReason: reason } : {}),
        ...(nextStatus === 'Cancelled' ? { cancellationReason: reason } : {})
      });
      if (response.success) {
        await loadInitialDataWithFilters(currentPage);
        alert(`Credit note marked as ${nextStatus} successfully!`);
      } else {
        alert(response.message || 'Failed to update status');
      }
    } catch (error) {
      alert(error?.response?.data?.message || error.message || 'Error updating credit note status');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this credit note?')) {
      try {
        setLoading(true);
        const response = await apiService.deleteCreditNote(id);
        
        if (response.success) {
          await loadInitialDataWithFilters(currentPage);
          alert('Credit note deleted successfully!');
        } else {
          alert('Error deleting credit note: ' + response.message);
        }
      } catch (error) {
        console.error("Error deleting credit note:", error);
        alert('Error deleting credit note: ' + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleView = async (note) => {
    try {
      const response = await apiService.getCreditNote(note._id);
      if (response.success) {
        setViewData(response.creditNote);
    setIsViewModalOpen(true);
      } else {
        alert('Error fetching credit note details: ' + response.message);
      }
    } catch (error) {
      console.error("Error fetching credit note:", error);
      alert('Error fetching credit note: ' + error.message);
    }
  };

  const handleEdit = (note) => {
    setEditData(note);
    setFormData({
      date: note.creditNoteDate ? new Date(note.creditNoteDate).toISOString().split('T')[0] : '',
      dealer: note.dealer?._id || note.dealer || '',
      invoiceNo: note.originalInvoiceNumber || '',
      warehouseId: note.warehouse?._id || note.warehouse || '',
      reason: note.creditReason || '',
      amount: note.creditAmount || '',
      status: note.status || 'Pending',
      remainingAmount: note.remainingAmount || 0,
      paymentMethod: note.paymentMethod || '',
      chequeDetails: note.chequeDetails || {
        chequeNo: '',
        bankName: '',
        chequeDate: '',
        chequeAmount: '',
        remarks: ''
      },
      upiDetails: note.upiDetails || {
        upiId: '',
        transactionId: '',
        remarks: ''
      },
      bankTransferDetails: note.bankTransferDetails || {
        bankName: '',
        accountNumber: '',
        transactionId: '',
        remarks: ''
      },
      remarks: note.remarks || '',
      internalNotes: note.internalNotes || ''
    });
    // Pre-populate search states
    setDealerSearch(note.dealer?.name || '');
    setInvoiceSearch(note.originalInvoiceNumber || '');
    setIsEditModalOpen(true);
  };

  const handlePrint = () => {
    const printContent = document.getElementById('print-content');
    if (printContent) {
  const printWindow = window.open('', '_blank');
  printWindow.document.write(`
    <html>
    <head>
            <title>Credit Note - ${viewData?.creditNoteNumber}</title>
      <style>
              body { font-family: Arial, sans-serif; margin: 20px; }
              .header { text-align: center; margin-bottom: 30px; }
              .company-info { margin-bottom: 20px; }
              .invoice-details { margin-bottom: 20px; }
              table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
              th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
              th { background-color: #f2f2f2; }
              .totals { margin-top: 20px; }
              .totals div { display: flex; justify-content: space-between; margin-bottom: 5px; }
              .bank-details { margin-top: 30px; }
      </style>
    </head>
    <body>
        <div class="header">
              <h1>Credit Note</h1>
              <p>No: ${viewData?.creditNoteNumber}</p>
        </div>
        
            <div class="company-info">
              <h3>Company Information</h3>
              <p><strong>Name:</strong> Jain Inpex</p>
              <p><strong>Address:</strong> Your Company Address</p>
              <p><strong>Phone:</strong> +91-XXXXXXXXXX</p>
              <p><strong>Email:</strong> info@jaininpex.com</p>
          </div>
          
            <div class="invoice-details">
              <h3>Credit Note Details</h3>
              <p><strong>Date:</strong> ${viewData?.creditNoteDate ? new Date(viewData.creditNoteDate).toLocaleDateString() : ''}</p>
              <p><strong>Original Invoice:</strong> ${viewData?.originalInvoiceNumber || 'Manual (No Invoice)'}</p>
              <p><strong>Reason:</strong> ${viewData?.creditReason}</p>
              <p><strong>Amount:</strong> ₹${(viewData?.creditAmount || 0).toLocaleString('en-IN')}</p>
          </div>
            
            <div class="invoice-details">
              <h3>Dealer Information</h3>
              <p><strong>Name:</strong> ${viewData?.dealer?.name || 'N/A'}</p>
              <p><strong>Address:</strong> ${viewData?.dealer?.address || 'N/A'}</p>
              <p><strong>Phone:</strong> ${viewData?.dealer?.phone || 'N/A'}</p>
              <p><strong>Email:</strong> ${viewData?.dealer?.email || 'N/A'}</p>
        </div>
        
            <h3>Original Invoice Items</h3>
        <table>
          <thead>
            <tr>
                  <th>Product</th>
                  <th>HSN</th>
              <th>Qty</th>
              <th>Rate (₹)</th>
              <th>Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
                ${viewData?.originalInvoice?.items?.map((item, index) => `
              <tr>
                    <td>${item.productName}</td>
                    <td>${item.HSNCode}</td>
                <td>${item.quantity}</td>
                    <td>${(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                    <td>${(item.totalPrice || 0).toLocaleString('en-IN')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div class="totals">
          <div>
            <span>Subtotal:</span>
                <span>₹${(viewData?.originalInvoice?.totalAmount || 0).toLocaleString('en-IN')}</span>
          </div>
          <div>
            <span>Credit Amount:</span>
                <span>-₹${(viewData?.creditAmount || 0).toLocaleString('en-IN')}</span>
          </div>
          <div>
            <span>CGST @9%:</span>
                <span>₹${((viewData?.creditAmount || 0) * 0.09).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
          </div>
          <div>
            <span>SGST @9%:</span>
                <span>₹${((viewData?.creditAmount || 0) * 0.09).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
          </div>
          <div style="border-top: 1px solid #ddd; padding-top: 8px; font-weight: bold;">
            <span>Net Credit Amount:</span>
                <span>₹${((viewData?.creditAmount || 0) * 1.18).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
          </div>
        </div>
        
        <div class="bank-details">
          <h3>Bank Details:</h3>
              <p><strong>Bank Name:</strong> Your Bank Name</p>
              <p><strong>Account Number:</strong> XXXXXXXXXX</p>
              <p><strong>IFSC Code:</strong> XXXXX0000XX</p>
        </div>
        
            <div style="margin-top: 50px; text-align: center;">
              <p style="font-size: 12px; color: #666;">This is a computer generated document and does not require a signature.</p>
      </div>
    </body>
    </html>
  `);
  printWindow.document.close();
    printWindow.print();
    }
};

  const handleClearFilters = () => {
    setFromDate('');
    setToDate('');
    setSearchDealer('');
    setSearchInvoice('');
  };


  // --- EXCEL EXPORT HANDLER ---
  const handleExportExcel = async () => {
    if (filteredCreditNotes.length === 0) {
      toast.error('No data available to export');
      return;
    }

    try {
      const dataToExport = filteredCreditNotes.map(note => ({
        'Credit Note No': note.creditNoteNumber || '',
        'Date': note.creditNoteDate ? new Date(note.creditNoteDate).toLocaleDateString() : '',
        'Customer': note.dealerName || '',
        'Invoice No': note.originalInvoiceNumber || 'Manual Return',
        'Reason': note.creditReason || '',
        'Amount (₹)': note.creditAmount || 0,
        'Status': note.status || '',
        'Payment Method': note.paymentMethod || '',
        'Remaining Amount (₹)': note.remainingAmount || 0
      }));

      const ws = XLSX.utils.json_to_sheet(dataToExport);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Credit Notes');
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/octet-stream' });
      
      const fileName = `credit-notes-${new Date().toISOString().slice(0, 10)}.xlsx`;
      saveAs(blob, fileName);

      // Log the download
      await downloadExcelWithLogging(
        dataToExport,
        fileName,
        'Credit Note',
        'Credit Notes Export',
        'EXCEL',
        {
          filters: {
            fromDate: fromDate,
            toDate: toDate,
            searchDealer: searchDealer,
            searchInvoice: searchInvoice,
            recordsCount: filteredCreditNotes.length,
            totalAmount: filteredCreditNotes.reduce((sum, note) => sum + (note.creditAmount || 0), 0)
          }
        }
      );

      toast.success('Excel file downloaded successfully!');
    } catch (error) {
      console.error('Error exporting Excel:', error);
      toast.error('Failed to export Excel file');
    }
  };

  // Don't render if still loading or if there's an error
  if (loading && creditNotes.length === 0) {
  return (
    <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading credit notes...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      {loading && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 flex items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mr-4"></div>
            <span>Processing...</span>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800">Credit Note Management</h1>
        <div className="flex items-center gap-3">
          <RefreshButton onClick={() => loadInitialData(currentPage)} refreshing={loading} />
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg flex items-center"
          >
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path>
            </svg>
            Create Credit Note
          </button>
        </div>
      </div>
      
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-blue-100 text-blue-600 mr-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{summary.totalNotes}</h2>
              <p className="text-sm text-gray-600">Total Credit Notes</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-green-100 text-green-600 mr-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
            <div>
              <h2 className="text-1xl font-bold text-gray-800">₹{(summary.totalAmount || 0).toLocaleString('en-IN')}</h2>
              <p className="text-sm text-gray-600">Total Amount</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-yellow-100 text-yellow-600 mr-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{summary.pendingNotes}</h2>
              <p className="text-sm text-gray-600">Pending</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-blue-100 text-blue-600 mr-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{summary.partialNotes}</h2>
              <p className="text-sm text-gray-600">Partial</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-red-100 text-red-600 mr-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{summary.rejectedNotes}</h2>
              <p className="text-sm text-gray-600">Rejected</p>
            </div>
          </div>
        </div>
      </div>
      
      {/* Filters */}
      <div className="bg-white rounded-lg shadow-md p-6 mb-8">
        <h3 className="text-lg font-semibold text-gray-700 mb-4">Filter Credit Notes</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">To Date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search Dealer</label>
            <input
              type="text"
              value={searchDealer}
              onChange={(e) => setSearchDealer(e.target.value)}
              placeholder="Enter dealer name..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Search Invoice</label>
            <input
              type="text"
              value={searchInvoice}
              onChange={(e) => setSearchInvoice(e.target.value)}
              placeholder="Enter invoice number..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
        <div className="flex justify-end mt-4">
          <button
            onClick={handleClearFilters}
            className="px-4 py-2 text-gray-600 hover:text-gray-800"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Amount Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow-md p-6 md:col-span-2">
          <h3 className="text-lg font-semibold text-gray-700 mb-4">Amount Summary</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <p className="text-sm text-blue-600 font-medium">Total Credit Amount</p>
              <p className="text-xl font-bold text-blue-800">₹{(summary.totalAmount || 0).toLocaleString('en-IN')}</p>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <p className="text-sm text-green-600 font-medium">Average per Note</p>
              <p className="text-xl font-bold text-green-800">
                ₹{summary.totalNotes > 0 ? ((summary.totalAmount || 0) / summary.totalNotes).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : '0'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Export Button */}
      <div className="flex justify-end mb-4">
        <button
          onClick={handleExportExcel}
          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center"
        >
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
          </svg>
          Export to Excel
        </button>
      </div>
      
      {/* Credit Notes Table */}
      <div className="bg-white rounded-lg shadow-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Credit Note No</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Dealer</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Invoice No</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reason</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount (₹)</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Method</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredCreditNotes && filteredCreditNotes.length > 0 ? filteredCreditNotes.map(note => (
                <tr key={note._id || note.id || Math.random()} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-900">{note.creditNoteNumber || 'N/A'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{note.creditNoteDate ? new Date(note.creditNoteDate).toLocaleDateString() : 'N/A'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{note.dealerName || 'N/A'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {note.originalInvoiceNumber ? (
                      note.originalInvoiceNumber
                    ) : (
                      <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-orange-100 text-orange-800">
                        Manual Return
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    <div className="flex items-center gap-2 max-w-xs">
                      <span className="truncate">
                        {note.creditReason ? (note.creditReason.length > 30 ? `${note.creditReason.substring(0, 30)}...` : note.creditReason) : 'N/A'}
                      </span>
                      {note.creditReason && note.creditReason.length > 30 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedReason(note.creditReason);
                            setReasonModalOpen(true);
                          }}
                          className="flex-shrink-0 text-blue-600 hover:text-blue-800 transition-colors p-1 rounded hover:bg-blue-50"
                          title="View full reason"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
                          </svg>
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">₹{(note.creditAmount || 0).toLocaleString('en-IN')}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${(note.status || 'Pending') === 'Approved' ? 'bg-green-100 text-green-800' : 
                        (note.status || 'Pending') === 'Rejected' ? 'bg-red-100 text-red-800' : 
                        (note.status || 'Pending') === 'Cancelled' ? 'bg-gray-100 text-gray-800' : 
                        (note.status || 'Pending') === 'Partial' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'}`}>
                      {note.status || 'Pending'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {note.paymentMethod || 'N/A'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button 
                      onClick={() => handleView(note)}
                      className="text-blue-600 hover:text-blue-900 mr-2"
                      title="View Details"
                    >
                      <svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
                      </svg>
                    </button>
                    {['Pending', 'Partial'].includes(note.status || 'Pending') && (
                      <>
                        <button
                          onClick={() => handleStatusChangeAction(note, 'Approved')}
                          className="text-emerald-600 hover:text-emerald-900 mr-2"
                          title="Approve Credit Note"
                        >
                          ✓
                        </button>
                        <button
                          onClick={() => handleStatusChangeAction(note, 'Rejected')}
                          className="text-orange-600 hover:text-orange-900 mr-2"
                          title="Reject Credit Note"
                        >
                          ✕
                        </button>
                      </>
                    )}
                    {note.status === 'Approved' && (
                      <button
                        onClick={() => handleStatusChangeAction(note, 'Cancelled')}
                        className="text-red-600 hover:text-red-900 mr-2"
                        title="Cancel Approved Credit Note"
                      >
                        Cancel
                      </button>
                    )}
                    {(note.status || 'Pending') === 'Pending' && (
                      <>
                        <button 
                          onClick={() => handleEdit(note)}
                          className="text-indigo-600 hover:text-indigo-900 mr-2"
                          title="Edit"
                        >
                          <svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path>
                          </svg>
                        </button>
                        <button 
                          onClick={() => handleDelete(note._id || note.id)}
                          className="text-red-600 hover:text-red-900"
                          title="Delete"
                        >
                          <svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                          </svg>
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="8" className="px-6 py-8 text-center text-gray-500">
                    {loading ? 'Loading credit notes...' : 'No credit notes found'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {(pagination || totalItems > 0) && (
          <>
            {(() => {
              console.log("🎯 Rendering pagination controls:");
              console.log("  - Pagination object:", pagination);
              console.log("  - Total Items:", totalItems);
              console.log("  - Total Pages:", totalPages);
              console.log("  - Current Page:", currentPage);
              console.log("  - Should Show Page Buttons:", totalPages > 1);
              console.log("  - Items Per Page:", itemsPerPage);
              return null;
            })()}
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
              {/* Items per page selector */}
              <div className="flex items-center gap-2">
                <label className="text-sm text-gray-600">Show:</label>
                <select
                  value={itemsPerPage}
                  onChange={(e) => handleItemsPerPageChange(parseInt(e.target.value))}
                  className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span className="text-sm text-gray-600">entries</span>
              </div>

              {/* Pagination info */}
              <div className="text-sm text-gray-600">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems} entries
              </div>

              {/* Pagination buttons - show if more than 1 page OR if we have more items than current page */}
              {(totalPages > 1 || (totalItems > itemsPerPage)) && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    First
                  </button>
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  
                  {/* Page numbers */}
                  <div className="flex items-center gap-1">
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
                          onClick={() => handlePageChange(pageNum)}
                          className={`px-3 py-1 text-sm border rounded ${
                            currentPage === pageNum
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'border-gray-300 hover:bg-gray-100'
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
                    className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                  <button
                    onClick={() => handlePageChange(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Last
                  </button>
                </div>
              )}
            </div>
          </div>
          </>
        )}
      </div>

      {/* Create Credit Note Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-6xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Create Credit Note</h2>
              <button 
                onClick={() => setIsCreateModalOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Return Mode Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div>
                  <span className="text-sm font-semibold text-slate-800">Return Type</span>
                  <p className="text-xs text-slate-500">
                    Use &quot;By Invoice&quot; for CRM bills, or &quot;Manual (No Invoice)&quot; for old unbilled stock.
                  </p>
                </div>
                <div className="inline-flex rounded-lg bg-slate-200 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setReturnMode('invoice');
                      setManualItems([]);
                      setFormData((prev) => ({ ...prev, amount: '' }));
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                      returnMode === 'invoice'
                        ? 'bg-white text-blue-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    By Invoice
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnMode('manual');
                      setSelectedInvoice(null);
                      setReturnItems([]);
                      setInvoiceSearch('');
                      setFormData((prev) => ({ ...prev, invoiceNo: '', amount: '', remainingAmount: 0 }));
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition ${
                      returnMode === 'manual'
                        ? 'bg-white text-orange-700 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Manual (No Invoice)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Dealer *</label>
                  <SearchableDropdown
                    options={dealers}
                    value={selectedDealer}
                    onChange={(value) => {
                      const dealer = dealers.find(d => d._id === value);
                      if (dealer) {
                        setDealerSearch(dealer.name);
                      }
                      setSelectedDealer(value);
                      setSelectedInvoice(null);
                      setReturnItems([]);

                      if (value) {
                        // Exclude Draft, Cancelled, Rejected invoices
                        const dealerInvoices = invoices.filter(invoice => {
                          if (invoice.isDraft || ['Draft', 'Cancelled', 'Rejected'].includes(invoice.status)) {
                            return false;
                          }
                          let invoiceDealerId;
                          if (typeof invoice.dealer === 'object' && invoice.dealer !== null) {
                            invoiceDealerId = invoice.dealer._id;
                          } else {
                            invoiceDealerId = invoice.dealer;
                          }
                          return invoiceDealerId === value;
                        });
                        setFilteredInvoices(dealerInvoices);
                      } else {
                        setFilteredInvoices([]);
                      }
                    }}
                    placeholder="Search dealers..."
                    searchValue={dealerSearch}
                    onSearchChange={setDealerSearch}
                    showDropdown={showDealerDropdown}
                    setShowDropdown={setShowDealerDropdown}
                    disabled={loading}
                  />
                </div>
                
                {returnMode === 'invoice' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Invoice *</label>
                  <SearchableDropdown
                    options={filteredInvoices}
                    value={selectedInvoice?._id || ''}
                    onChange={async (value) => {
                      const invoice = invoices.find(inv => inv._id === value);
                      if (invoice) {
                        setInvoiceSearch(invoice.invoiceNumber);
                      }
                      setSelectedInvoice(invoice);
                      
                      if (invoice) {
                        try {
                          const creditNotesRes = await apiService.getCreditNotesByInvoice(value);
                          const existingCreditNotes = creditNotesRes.success ? creditNotesRes.creditNotes : [];
                          const totalCredits = creditNotesRes.activeCreditedAmount ?? existingCreditNotes
                            .filter(note => ['Pending', 'Approved', 'Partial'].includes(note.status))
                            .reduce((sum, note) => sum + Number(note.creditAmount || 0), 0);
                          const remainingAmount = Math.max(0, (invoice.totalAmount || 0) - totalCredits);
                          const returnedMap = creditNotesRes.returnedQuantities || {};
                          const mappedReturnItems = (invoice.items || []).map((item) => {
                            const pid = String(item.product?._id || item.product || '');
                            const invoicedQty = Number(item.quantity || 0);
                            const alreadyReturned = Number(returnedMap[pid] || 0);
                            const maxReturnable = Math.max(0, invoicedQty - alreadyReturned);
                            const invTotal = Number(item.totalAmount ?? item.totalPrice ?? 0);
                            const effectiveRate = invoicedQty > 0 && invTotal > 0
                              ? Math.round((invTotal / invoicedQty) * 100) / 100
                              : Number(item.unitPrice || 0);
                            return {
                              productId: pid,
                              productName: item.productName || item.product?.itemName || 'Product',
                              productCode: item.productCode || item.product?.productCode || '',
                              invoicedQty,
                              alreadyReturned,
                              maxReturnable,
                              unitPrice: effectiveRate,
                              gst: Number(item.gst || 0),
                              returnQty: 0,
                              condition: 'Good'
                            };
                          });
                          setReturnItems(mappedReturnItems);
                          
                      setFormData({
                        ...formData,
                            invoiceNo: invoice.invoiceNumber,
                        amount: '',
                        remainingAmount: remainingAmount
                      });
                        } catch (error) {
                          console.error("Error fetching credit notes for invoice:", error);
                          setReturnItems([]);
                          setFormData({
                            ...formData,
                            invoiceNo: invoice.invoiceNumber,
                            amount: '',
                            remainingAmount: invoice.totalAmount
                          });
                        }
                      } else {
                        setReturnItems([]);
                      }
                    }}
                    placeholder="Search invoices..."
                    searchValue={invoiceSearch}
                    onSearchChange={setInvoiceSearch}
                    showDropdown={showInvoiceDropdown}
                    setShowDropdown={setShowInvoiceDropdown}
                    disabled={loading || !selectedDealer}
                  />
                  {filteredInvoices.length === 0 && selectedDealer && (
                    <p className="text-xs text-red-500 mt-1">No invoices found for this dealer</p>
                  )}
                </div>
                ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Add Product to Return *{' '}
                    <span className="text-xs text-gray-400">
                      ({selectedDealer ? `${products.length} allowed` : 'select dealer'} • Use ↑ ↓ + Enter)
                    </span>
                  </label>
                  <SearchableDropdown
                    options={products}
                    value=""
                    onChange={(pid, prodObj) => handleAddManualProduct(pid, prodObj)}
                    placeholder="Search product by name or code..."
                    searchValue={productSearch}
                    onSearchChange={setProductSearch}
                    showDropdown={showProductDropdown}
                    setShowDropdown={setShowProductDropdown}
                    disabled={loading || !selectedDealer}
                  />
                  {!selectedDealer && (
                    <p className="text-xs text-amber-600 mt-1">Select a dealer first to look up their last sold price</p>
                  )}
                </div>
                )}
              
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Credit Reason *</label>
                      <input
                    type="text"
                    name="reason"
                    value={formData.reason}
                        onChange={handleInputChange}
                        required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Credit Amount (₹) *</label>
                      <input
                    type="number"
                    step="0.01"
                    name="amount"
                    value={formData.amount}
                        onChange={handleInputChange}
                        required
                    min="0"
                    max={returnMode === 'invoice' ? formData.remainingAmount : undefined}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                  {returnMode === 'invoice' ? (
                    <p className="text-xs text-gray-500 mt-1">Max: ₹{(formData.remainingAmount || 0).toLocaleString('en-IN')}</p>
                  ) : (
                    <p className="text-xs text-gray-500 mt-1">Auto-calculated from manual items below (editable)</p>
                  )}
                    </div>
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                      <select
                        name="status"
                        value={formData.status}
                        onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="Pending">Pending</option>
                        {isSuperAdmin && <option value="Approved">Approved</option>}
                        <option value="Partial">Partial</option>
                      </select>
                    </div>

                    {returnMode === 'manual' && manualItems.length > 0 && (
                      <div className="md:col-span-2 border rounded-lg p-4 bg-orange-50/40 border-orange-200">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                          <div>
                            <h4 className="text-sm font-semibold text-gray-800">
                              Manual Returned Products ({manualItems.length})
                            </h4>
                            <p className="text-xs text-gray-500">
                              Enter MRP + Discount % OR directly enter Price After Discount. Good items restore stock; Damaged items go to Quarantine.
                            </p>
                          </div>
                          {manualItems.some((it) => it.condition !== 'Damaged') && (
                            <div className="min-w-[220px]">
                              <label className="block text-xs font-medium text-gray-700 mb-1">
                                Return Receiving Warehouse *
                              </label>
                              <select
                                value={formData.warehouseId}
                                onChange={(e) => setFormData((prev) => ({ ...prev, warehouseId: e.target.value }))}
                                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
                                required
                              >
                                <option value="">Select Warehouse</option>
                                {warehouses.map((wh) => (
                                  <option key={wh._id} value={wh._id}>{wh.name}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        <div className="space-y-3">
                          {manualItems.map((item, idx) => {
                            const ref = item.priceRef;
                            const currentMrp = Number(ref?.product?.mrp ?? item.mrp ?? 0);
                            const lastDealer = ref?.lastSoldToDealer;
                            const lastAny = ref?.lastSoldAnyDealer;
                            const exceedsMrp = currentMrp > 0 && Number(item.unitPrice || 0) > currentMrp + 0.01;
                            const exceedsLastSold = lastDealer?.netUnitPrice > 0 && Number(item.unitPrice || 0) > lastDealer.netUnitPrice + 0.01;

                            return (
                              <div key={item.productId} className="bg-white border border-gray-200 rounded-lg p-3 space-y-2">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <div className="font-semibold text-sm text-gray-900">
                                      {item.productName}{' '}
                                      {item.productCode ? <span className="text-xs font-normal text-gray-500">({item.productCode})</span> : null}
                                    </div>
                                    {/* Price Reference Strip */}
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                        Current MRP: <strong>₹{currentMrp.toLocaleString('en-IN')}</strong>
                                      </span>
                                      {item.loadingRef ? (
                                        <span className="text-gray-400">Checking previous sale price...</span>
                                      ) : lastDealer ? (
                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                          Last sold to this dealer: <strong>₹{lastDealer.netUnitPrice.toLocaleString('en-IN')}</strong>
                                          <span>({lastDealer.invoiceNumber}, {lastDealer.effectiveDiscountPercentage}% disc)</span>
                                          <button
                                            type="button"
                                            onClick={() => updateManualItem(idx, {
                                              unitPrice: lastDealer.netUnitPrice,
                                              discountPercentage: lastDealer.effectiveDiscountPercentage,
                                              mrp: lastDealer.mrp
                                            })}
                                            className="ml-1 underline font-semibold text-emerald-700 hover:text-emerald-900"
                                          >
                                            Use
                                          </button>
                                        </span>
                                      ) : lastAny ? (
                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                                          No bill for this dealer • Last sold ({lastAny.dealerName}): <strong>₹{lastAny.netUnitPrice.toLocaleString('en-IN')}</strong>
                                          <button
                                            type="button"
                                            onClick={() => updateManualItem(idx, {
                                              unitPrice: lastAny.netUnitPrice,
                                              discountPercentage: lastAny.effectiveDiscountPercentage,
                                              mrp: lastAny.mrp
                                            })}
                                            className="ml-1 underline font-semibold text-blue-700 hover:text-blue-900"
                                          >
                                            Use
                                          </button>
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                                          No previous CRM invoice for this item
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeManualItem(idx)}
                                    className="text-xs text-red-600 hover:text-red-800 font-medium"
                                  >
                                    Remove
                                  </button>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Qty *</label>
                                    <input
                                      type="number"
                                      min="1"
                                      value={item.returnQty}
                                      onChange={(e) => updateManualItem(idx, { returnQty: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">MRP (₹)</label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.mrp}
                                      onChange={(e) => {
                                        const nextMrp = parseFloat(e.target.value) || 0;
                                        const disc = Number(item.discountPercentage || 0);
                                        const nextNet = disc > 0
                                          ? Math.round(nextMrp * (1 - disc / 100) * 100) / 100
                                          : item.unitPrice;
                                        updateManualItem(idx, { mrp: nextMrp, unitPrice: nextNet });
                                      }}
                                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Disc % (opt)</label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      max="100"
                                      value={item.discountPercentage}
                                      onChange={(e) => {
                                        const disc = Math.min(100, Math.max(0, parseFloat(e.target.value) || 0));
                                        const mrpVal = Number(item.mrp || 0);
                                        const nextNet = mrpVal > 0
                                          ? Math.round(mrpVal * (1 - disc / 100) * 100) / 100
                                          : item.unitPrice;
                                        updateManualItem(idx, { discountPercentage: disc, unitPrice: nextNet });
                                      }}
                                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-700 mb-0.5">Price After Disc (₹) *</label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.unitPrice}
                                      onChange={(e) => {
                                        const directNet = Math.max(0, parseFloat(e.target.value) || 0);
                                        const mrpVal = Number(item.mrp || 0);
                                        const derivedDisc = mrpVal > 0 && directNet <= mrpVal
                                          ? Math.round(((mrpVal - directNet) / mrpVal) * 10000) / 100
                                          : 0;
                                        updateManualItem(idx, { unitPrice: directNet, discountPercentage: derivedDisc });
                                      }}
                                      className="w-full px-2 py-1 text-sm font-semibold border border-blue-300 rounded bg-blue-50/40"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Condition</label>
                                    <select
                                      value={item.condition}
                                      onChange={(e) => updateManualItem(idx, { condition: e.target.value })}
                                      className={`w-full px-2 py-1 text-xs font-medium border rounded ${
                                        item.condition === 'Damaged'
                                          ? 'border-red-300 bg-red-50 text-red-700'
                                          : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      <option value="Good">Good (Restock)</option>
                                      <option value="Damaged">Damaged (Quarantine)</option>
                                    </select>
                                  </div>
                                  <div className="flex flex-col justify-end text-right">
                                    <span className="text-[11px] text-gray-500">Line Total</span>
                                    <span className="text-sm font-bold text-gray-900">
                                      ₹{(Number(item.returnQty || 0) * Number(item.unitPrice || 0)).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                    </span>
                                  </div>
                                </div>

                                {(exceedsMrp || exceedsLastSold) && (
                                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                                    Warning: Entered rate (₹{item.unitPrice}) is higher than{' '}
                                    {exceedsMrp ? `Current MRP (₹${currentMrp})` : `dealer's last net rate (₹${lastDealer.netUnitPrice})`}. Please verify before saving.
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {returnMode === 'invoice' && selectedInvoice && returnItems.length > 0 && (
                      <div className="md:col-span-2 border rounded-lg p-4 bg-gray-50">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                          <div>
                            <h4 className="text-sm font-semibold text-gray-800">
                              Returned Items (Optional — Good items restore stock; Damaged go to Quarantine)
                            </h4>
                            <p className="text-xs text-gray-500">
                              Leave quantities at 0 for a monetary-only credit note.
                            </p>
                          </div>
                          {returnItems.some((item) => Number(item.returnQty || 0) > 0 && item.condition !== 'Damaged') && (
                            <div className="min-w-[220px]">
                              <label className="block text-xs font-medium text-gray-700 mb-1">
                                Return Receiving Warehouse *
                              </label>
                              <select
                                value={formData.warehouseId}
                                onChange={(e) => setFormData((prev) => ({ ...prev, warehouseId: e.target.value }))}
                                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
                                required
                              >
                                <option value="">Select Warehouse</option>
                                {warehouses.map((wh) => (
                                  <option key={wh._id} value={wh._id}>{wh.name}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-xs bg-white border rounded">
                            <thead className="bg-gray-100">
                              <tr>
                                <th className="px-3 py-2 text-left">Product</th>
                                <th className="px-3 py-2 text-right">Invoiced</th>
                                <th className="px-3 py-2 text-right">Avail Return</th>
                                <th className="px-3 py-2 text-right">Rate (₹)</th>
                                <th className="px-3 py-2 text-left">Condition</th>
                                <th className="px-3 py-2 text-right">Return Qty</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {returnItems.map((item, idx) => (
                                <tr key={`${item.productId}-${idx}`}>
                                  <td className="px-3 py-2">
                                    <div className="font-medium text-gray-800">{item.productName}</div>
                                    <div className="text-gray-500">{item.productCode}</div>
                                  </td>
                                  <td className="px-3 py-2 text-right">{item.invoicedQty}</td>
                                  <td className="px-3 py-2 text-right">{item.maxReturnable}</td>
                                  <td className="px-3 py-2 text-right">₹{item.unitPrice.toLocaleString('en-IN')}</td>
                                  <td className="px-3 py-2">
                                    <select
                                      value={item.condition || 'Good'}
                                      onChange={(e) => {
                                        const nextItems = returnItems.map((it, i) =>
                                          i === idx ? { ...it, condition: e.target.value } : it
                                        );
                                        setReturnItems(nextItems);
                                      }}
                                      className={`px-2 py-1 text-xs font-medium border rounded ${
                                        item.condition === 'Damaged'
                                          ? 'border-red-300 bg-red-50 text-red-700'
                                          : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      <option value="Good">Good (Restock)</option>
                                      <option value="Damaged">Damaged (Quarantine)</option>
                                    </select>
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <input
                                      type="number"
                                      min="0"
                                      max={item.maxReturnable}
                                      value={item.returnQty}
                                      disabled={item.maxReturnable <= 0}
                                      onChange={(e) => {
                                        const rawVal = parseInt(e.target.value, 10) || 0;
                                        const clamped = Math.min(item.maxReturnable, Math.max(0, rawVal));
                                        const nextItems = returnItems.map((it, i) =>
                                          i === idx ? { ...it, returnQty: clamped } : it
                                        );
                                        setReturnItems(nextItems);
                                        const autoTotal = nextItems.reduce(
                                          (sum, it) => sum + Number(it.returnQty || 0) * Number(it.unitPrice || 0),
                                          0
                                        );
                                        if (autoTotal > 0) {
                                          setFormData((prev) => ({
                                            ...prev,
                                            amount: String(Math.round(autoTotal * 100) / 100)
                                          }));
                                        }
                                      }}
                                      className="w-20 px-2 py-1 text-right border border-gray-300 rounded"
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Payment Method (Optional - Only if refund is involved)
                    <span className="text-xs text-gray-500 block mt-1">
                      Note: Credit notes are for returns/adjustments. Use Dealer Payments for actual payments.
                    </span>
                  </label>
                      <select
                        name="paymentMethod"
                        value={formData.paymentMethod}
                        onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">None (Adjustment Only)</option>
                        <option value="Cash">Cash</option>
                        <option value="UPI">UPI</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select>
                    </div>
                    
                    {/* Conditional Payment Method Details */}
                    {formData.paymentMethod === 'Cheque' && (
                      <div className="md:col-span-2">
                        <h4 className="text-md font-medium text-gray-700 mb-3">Cheque Details</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Cheque Number *</label>
                            <input
                              type="text"
                              name="chequeDetails.chequeNo"
                              value={formData.chequeDetails.chequeNo}
                              onChange={handleInputChange}
                              placeholder="Enter cheque number"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Bank Name *</label>
                            <input
                              type="text"
                              name="chequeDetails.bankName"
                              value={formData.chequeDetails.bankName}
                              onChange={handleInputChange}
                              placeholder="Enter bank name"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Cheque Date</label>
                            <input
                              type="date"
                              name="chequeDetails.chequeDate"
                              value={formData.chequeDetails.chequeDate}
                              onChange={handleInputChange}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Cheque Amount</label>
                            <input
                              type="number"
                              name="chequeDetails.chequeAmount"
                              value={formData.chequeDetails.chequeAmount}
                              onChange={handleInputChange}
                              placeholder="Enter cheque amount"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Cheque Remarks</label>
                            <textarea
                              name="chequeDetails.remarks"
                              value={formData.chequeDetails.remarks}
                              onChange={handleInputChange}
                              placeholder="Additional notes about the cheque"
                              rows="2"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {formData.paymentMethod === 'UPI' && (
                      <div className="md:col-span-2">
                        <h4 className="text-md font-medium text-gray-700 mb-3">UPI Details</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">UPI ID *</label>
                            <input
                              type="text"
                              name="upiDetails.upiId"
                              value={formData.upiDetails.upiId}
                              onChange={handleInputChange}
                              placeholder="Enter UPI ID (e.g., user@paytm)"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Transaction ID</label>
                            <input
                              type="text"
                              name="upiDetails.transactionId"
                              value={formData.upiDetails.transactionId}
                              onChange={handleInputChange}
                              placeholder="Enter transaction ID"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-2">UPI Remarks</label>
                            <textarea
                              name="upiDetails.remarks"
                              value={formData.upiDetails.remarks}
                              onChange={handleInputChange}
                              placeholder="Additional notes about the UPI transaction"
                              rows="2"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {formData.paymentMethod === 'Bank Transfer' && (
                      <div className="md:col-span-2">
                        <h4 className="text-md font-medium text-gray-700 mb-3">Bank Transfer Details</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Bank Name</label>
                            <input
                              type="text"
                              name="bankTransferDetails.bankName"
                              value={formData.bankTransferDetails.bankName}
                              onChange={handleInputChange}
                              placeholder="Enter bank name"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Account Number</label>
                            <input
                              type="text"
                              name="bankTransferDetails.accountNumber"
                              value={formData.bankTransferDetails.accountNumber}
                              onChange={handleInputChange}
                              placeholder="Enter account number"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Transaction ID *</label>
                            <input
                              type="text"
                              name="bankTransferDetails.transactionId"
                              value={formData.bankTransferDetails.transactionId}
                              onChange={handleInputChange}
                              placeholder="Enter transaction ID"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Bank Transfer Remarks</label>
                            <textarea
                              name="bankTransferDetails.remarks"
                              value={formData.bankTransferDetails.remarks}
                              onChange={handleInputChange}
                              placeholder="Additional notes about the bank transfer"
                              rows="2"
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Remaining Amount (₹)</label>
                  <input
                    type="text"
                    value={((formData.remainingAmount || 0) - (formData.amount || 0)).toLocaleString('en-IN')}
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
              </div>
              
              {selectedInvoice && (
                <div className="mt-6">
                  <h3 className="text-lg font-semibold text-gray-700 mb-4">Invoice Details</h3>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">HSN</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Qty</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Rate (₹)</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Scheme</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Points</th>
                            <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amount (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                        {selectedInvoice.items?.map((item, index) => (
                            <tr key={index}>
                            <td className="px-4 py-2 text-sm text-gray-500">{item.productName}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">{item.HSNCode}</td>
                              <td className="px-4 py-2 text-sm text-gray-500">{item.quantity}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">{(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">{item.discountPercentage || 0}%</td>
                            <td className="px-4 py-2 text-sm text-gray-500">{item.pointsEarned || 0}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">{(item.totalPrice || 0).toLocaleString('en-IN')}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-gray-50">
                          <tr>
                            <td colSpan="6" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">Total Amount:</td>
                          <td className="px-4 py-2 text-sm font-medium text-gray-900">₹{(selectedInvoice.totalAmount || 0).toLocaleString('en-IN')}</td>
                          </tr>
                          <tr>
                            <td colSpan="6" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">Remaining Amount:</td>
                          <td className="px-4 py-2 text-sm font-medium text-green-600">₹{(formData.remainingAmount || 0).toLocaleString('en-IN')}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
              )}

              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    // Clear search states
                    setDealerSearch('');
                    setInvoiceSearch('');
                    setShowDealerDropdown(false);
                    setShowInvoiceDropdown(false);
                  }}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
                  Create Credit Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Credit Note Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Edit Credit Note</h2>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Credit Reason *</label>
                      <input
                    type="text"
                    name="reason"
                    value={formData.reason}
                        onChange={handleInputChange}
                        required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Credit Amount (₹) *</label>
                      <input
                    type="number"
                    name="amount"
                    value={formData.amount}
                        onChange={handleInputChange}
                        required
                    min="0"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                      <select
                        name="status"
                        value={formData.status}
                        onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="Pending">Pending</option>
                        {isSuperAdmin && <option value="Approved">Approved</option>}
                        <option value="Partial">Partial</option>
                      </select>
                    </div>

                    {returnMode === 'manual' && manualItems.length > 0 && (
                      <div className="md:col-span-2 border rounded-lg p-4 bg-orange-50/40 border-orange-200">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                          <div>
                            <h4 className="text-sm font-semibold text-gray-800">
                              Manual Returned Products ({manualItems.length})
                            </h4>
                            <p className="text-xs text-gray-500">
                              Enter MRP + Discount % OR directly enter Price After Discount. Good items restore stock; Damaged items go to Quarantine.
                            </p>
                          </div>
                          {manualItems.some((it) => it.condition !== 'Damaged') && (
                            <div className="min-w-[220px]">
                              <label className="block text-xs font-medium text-gray-700 mb-1">
                                Return Receiving Warehouse *
                              </label>
                              <select
                                value={formData.warehouseId}
                                onChange={(e) => setFormData((prev) => ({ ...prev, warehouseId: e.target.value }))}
                                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
                                required
                              >
                                <option value="">Select Warehouse</option>
                                {warehouses.map((wh) => (
                                  <option key={wh._id} value={wh._id}>{wh.name}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        <div className="space-y-3">
                          {manualItems.map((item, idx) => {
                            const ref = item.priceRef;
                            const currentMrp = Number(ref?.product?.mrp ?? item.mrp ?? 0);
                            const lastDealer = ref?.lastSoldToDealer;
                            const lastAny = ref?.lastSoldAnyDealer;
                            const exceedsMrp = currentMrp > 0 && Number(item.unitPrice || 0) > currentMrp + 0.01;
                            const exceedsLastSold = lastDealer?.netUnitPrice > 0 && Number(item.unitPrice || 0) > lastDealer.netUnitPrice + 0.01;

                            return (
                              <div key={item.productId} className="bg-white border border-gray-200 rounded-lg p-3 space-y-2">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div>
                                    <div className="font-semibold text-sm text-gray-900">
                                      {item.productName}{' '}
                                      {item.productCode ? <span className="text-xs font-normal text-gray-500">({item.productCode})</span> : null}
                                    </div>
                                    {/* Price Reference Strip */}
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                        Current MRP: <strong>₹{currentMrp.toLocaleString('en-IN')}</strong>
                                      </span>
                                      {item.loadingRef ? (
                                        <span className="text-gray-400">Checking previous sale price...</span>
                                      ) : lastDealer ? (
                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                          Last sold to this dealer: <strong>₹{lastDealer.netUnitPrice.toLocaleString('en-IN')}</strong>
                                          <span>({lastDealer.invoiceNumber}, {lastDealer.effectiveDiscountPercentage}% disc)</span>
                                          <button
                                            type="button"
                                            onClick={() => updateManualItem(idx, {
                                              unitPrice: lastDealer.netUnitPrice,
                                              discountPercentage: lastDealer.effectiveDiscountPercentage,
                                              mrp: lastDealer.mrp
                                            })}
                                            className="ml-1 underline font-semibold text-emerald-700 hover:text-emerald-900"
                                          >
                                            Use
                                          </button>
                                        </span>
                                      ) : lastAny ? (
                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                                          No bill for this dealer • Last sold ({lastAny.dealerName}): <strong>₹{lastAny.netUnitPrice.toLocaleString('en-IN')}</strong>
                                          <button
                                            type="button"
                                            onClick={() => updateManualItem(idx, {
                                              unitPrice: lastAny.netUnitPrice,
                                              discountPercentage: lastAny.effectiveDiscountPercentage,
                                              mrp: lastAny.mrp
                                            })}
                                            className="ml-1 underline font-semibold text-blue-700 hover:text-blue-900"
                                          >
                                            Use
                                          </button>
                                        </span>
                                      ) : (
                                        <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                                          No previous CRM invoice for this item
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => removeManualItem(idx)}
                                    className="text-xs text-red-600 hover:text-red-800 font-medium"
                                  >
                                    Remove
                                  </button>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Qty *</label>
                                    <input
                                      type="number"
                                      min="1"
                                      value={item.returnQty}
                                      onChange={(e) => updateManualItem(idx, { returnQty: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">MRP (₹)</label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.mrp}
                                      onChange={(e) => {
                                        const nextMrp = parseFloat(e.target.value) || 0;
                                        const disc = Number(item.discountPercentage || 0);
                                        const nextNet = disc > 0
                                          ? Math.round(nextMrp * (1 - disc / 100) * 100) / 100
                                          : item.unitPrice;
                                        updateManualItem(idx, { mrp: nextMrp, unitPrice: nextNet });
                                      }}
                                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Disc % (opt)</label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      max="100"
                                      value={item.discountPercentage}
                                      onChange={(e) => {
                                        const disc = Math.min(100, Math.max(0, parseFloat(e.target.value) || 0));
                                        const mrpVal = Number(item.mrp || 0);
                                        const nextNet = mrpVal > 0
                                          ? Math.round(mrpVal * (1 - disc / 100) * 100) / 100
                                          : item.unitPrice;
                                        updateManualItem(idx, { discountPercentage: disc, unitPrice: nextNet });
                                      }}
                                      className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-700 mb-0.5">Price After Disc (₹) *</label>
                                    <input
                                      type="number"
                                      step="0.01"
                                      min="0"
                                      value={item.unitPrice}
                                      onChange={(e) => {
                                        const directNet = Math.max(0, parseFloat(e.target.value) || 0);
                                        const mrpVal = Number(item.mrp || 0);
                                        const derivedDisc = mrpVal > 0 && directNet <= mrpVal
                                          ? Math.round(((mrpVal - directNet) / mrpVal) * 10000) / 100
                                          : 0;
                                        updateManualItem(idx, { unitPrice: directNet, discountPercentage: derivedDisc });
                                      }}
                                      className="w-full px-2 py-1 text-sm font-semibold border border-blue-300 rounded bg-blue-50/40"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-medium text-gray-600 mb-0.5">Condition</label>
                                    <select
                                      value={item.condition}
                                      onChange={(e) => updateManualItem(idx, { condition: e.target.value })}
                                      className={`w-full px-2 py-1 text-xs font-medium border rounded ${
                                        item.condition === 'Damaged'
                                          ? 'border-red-300 bg-red-50 text-red-700'
                                          : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      <option value="Good">Good (Restock)</option>
                                      <option value="Damaged">Damaged (Quarantine)</option>
                                    </select>
                                  </div>
                                  <div className="flex flex-col justify-end text-right">
                                    <span className="text-[11px] text-gray-500">Line Total</span>
                                    <span className="text-sm font-bold text-gray-900">
                                      ₹{(Number(item.returnQty || 0) * Number(item.unitPrice || 0)).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                                    </span>
                                  </div>
                                </div>

                                {(exceedsMrp || exceedsLastSold) && (
                                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                                    Warning: Entered rate (₹{item.unitPrice}) is higher than{' '}
                                    {exceedsMrp ? `Current MRP (₹${currentMrp})` : `dealer's last net rate (₹${lastDealer.netUnitPrice})`}. Please verify before saving.
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {returnMode === 'invoice' && selectedInvoice && returnItems.length > 0 && (
                      <div className="md:col-span-2 border rounded-lg p-4 bg-gray-50">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                          <div>
                            <h4 className="text-sm font-semibold text-gray-800">
                              Returned Items (Optional — Good items restore stock; Damaged go to Quarantine)
                            </h4>
                            <p className="text-xs text-gray-500">
                              Leave quantities at 0 for a monetary-only credit note.
                            </p>
                          </div>
                          {returnItems.some((item) => Number(item.returnQty || 0) > 0 && item.condition !== 'Damaged') && (
                            <div className="min-w-[220px]">
                              <label className="block text-xs font-medium text-gray-700 mb-1">
                                Return Receiving Warehouse *
                              </label>
                              <select
                                value={formData.warehouseId}
                                onChange={(e) => setFormData((prev) => ({ ...prev, warehouseId: e.target.value }))}
                                className="w-full px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
                                required
                              >
                                <option value="">Select Warehouse</option>
                                {warehouses.map((wh) => (
                                  <option key={wh._id} value={wh._id}>{wh.name}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-xs bg-white border rounded">
                            <thead className="bg-gray-100">
                              <tr>
                                <th className="px-3 py-2 text-left">Product</th>
                                <th className="px-3 py-2 text-right">Invoiced</th>
                                <th className="px-3 py-2 text-right">Avail Return</th>
                                <th className="px-3 py-2 text-right">Rate (₹)</th>
                                <th className="px-3 py-2 text-left">Condition</th>
                                <th className="px-3 py-2 text-right">Return Qty</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y">
                              {returnItems.map((item, idx) => (
                                <tr key={`${item.productId}-${idx}`}>
                                  <td className="px-3 py-2">
                                    <div className="font-medium text-gray-800">{item.productName}</div>
                                    <div className="text-gray-500">{item.productCode}</div>
                                  </td>
                                  <td className="px-3 py-2 text-right">{item.invoicedQty}</td>
                                  <td className="px-3 py-2 text-right">{item.maxReturnable}</td>
                                  <td className="px-3 py-2 text-right">₹{item.unitPrice.toLocaleString('en-IN')}</td>
                                  <td className="px-3 py-2">
                                    <select
                                      value={item.condition || 'Good'}
                                      onChange={(e) => {
                                        const nextItems = returnItems.map((it, i) =>
                                          i === idx ? { ...it, condition: e.target.value } : it
                                        );
                                        setReturnItems(nextItems);
                                      }}
                                      className={`px-2 py-1 text-xs font-medium border rounded ${
                                        item.condition === 'Damaged'
                                          ? 'border-red-300 bg-red-50 text-red-700'
                                          : 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      <option value="Good">Good (Restock)</option>
                                      <option value="Damaged">Damaged (Quarantine)</option>
                                    </select>
                                  </td>
                                  <td className="px-3 py-2 text-right">
                                    <input
                                      type="number"
                                      min="0"
                                      max={item.maxReturnable}
                                      value={item.returnQty}
                                      disabled={item.maxReturnable <= 0}
                                      onChange={(e) => {
                                        const rawVal = parseInt(e.target.value, 10) || 0;
                                        const clamped = Math.min(item.maxReturnable, Math.max(0, rawVal));
                                        const nextItems = returnItems.map((it, i) =>
                                          i === idx ? { ...it, returnQty: clamped } : it
                                        );
                                        setReturnItems(nextItems);
                                        const autoTotal = nextItems.reduce(
                                          (sum, it) => sum + Number(it.returnQty || 0) * Number(it.unitPrice || 0),
                                          0
                                        );
                                        if (autoTotal > 0) {
                                          setFormData((prev) => ({
                                            ...prev,
                                            amount: String(Math.round(autoTotal * 100) / 100)
                                          }));
                                        }
                                      }}
                                      className="w-20 px-2 py-1 text-right border border-gray-300 rounded"
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                    
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Remaining Amount (₹)</label>
                      <input
                    type="text"
                    value={formData.remainingAmount}
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                      />
                    </div>
                  </div>
              
              <div className="flex justify-end space-x-4">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
                >
                  Update Credit Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Credit Note Modal */}
      {isViewModalOpen && viewData && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-6xl mx-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Credit Note Details</h2>
              <div className="flex space-x-2">
                <button
                  onClick={handlePrint}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path>
                  </svg>
                  Print
                </button>
              <button 
                onClick={() => setIsViewModalOpen(false)}
                  className="text-gray-500 hover:text-gray-700"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </button>
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div>
                  <h4 className="text-lg font-medium text-gray-700 mb-2">Credit Note Information</h4>
                  <div className="space-y-2">
                  <p><span className="text-sm text-gray-500">Credit Note No:</span> <span className="font-medium">{viewData.creditNoteNumber}</span></p>
                  <p><span className="text-sm text-gray-500">Date:</span> <span className="font-medium">{viewData.creditNoteDate ? new Date(viewData.creditNoteDate).toLocaleDateString() : ''}</span></p>
                  <p><span className="text-sm text-gray-500">Invoice No:</span> <span className="font-medium">{viewData.originalInvoiceNumber || 'Manual (No Invoice)'}</span></p>
                  <p><span className="text-sm text-gray-500">Reason:</span> <span className="font-medium">{viewData.creditReason}</span></p>
                  <p><span className="text-sm text-gray-500">Amount:</span> <span className="font-medium">₹{(viewData.creditAmount || 0).toLocaleString('en-IN')}</span></p>
                  <p><span className="text-sm text-gray-500">Payment Method:</span> <span className="font-medium">{viewData.paymentMethod || 'N/A'}</span></p>
                  
                  {/* Payment Method Details */}
                  {viewData.paymentMethod === 'Cheque' && viewData.chequeDetails && (
                    <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                      <h5 className="text-sm font-medium text-gray-700 mb-2">Cheque Details:</h5>
                      <div className="space-y-1 text-sm text-gray-600">
                        <p><span className="font-medium">Cheque No:</span> {viewData.chequeDetails.chequeNo || 'N/A'}</p>
                        <p><span className="font-medium">Bank:</span> {viewData.chequeDetails.bankName || 'N/A'}</p>
                        <p><span className="font-medium">Date:</span> {viewData.chequeDetails.chequeDate ? new Date(viewData.chequeDetails.chequeDate).toLocaleDateString() : 'N/A'}</p>
                        <p><span className="font-medium">Amount:</span> ₹{(viewData.chequeDetails.chequeAmount || 0).toLocaleString('en-IN')}</p>
                        {viewData.chequeDetails.remarks && <p><span className="font-medium">Remarks:</span> {viewData.chequeDetails.remarks}</p>}
                      </div>
                    </div>
                  )}
                  
                  {viewData.paymentMethod === 'UPI' && viewData.upiDetails && (
                    <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                      <h5 className="text-sm font-medium text-gray-700 mb-2">UPI Details:</h5>
                      <div className="space-y-1 text-sm text-gray-600">
                        <p><span className="font-medium">UPI ID:</span> {viewData.upiDetails.upiId || 'N/A'}</p>
                        <p><span className="font-medium">Transaction ID:</span> {viewData.upiDetails.transactionId || 'N/A'}</p>
                        {viewData.upiDetails.remarks && <p><span className="font-medium">Remarks:</span> {viewData.upiDetails.remarks}</p>}
                      </div>
                    </div>
                  )}
                  
                  {viewData.paymentMethod === 'Bank Transfer' && viewData.bankTransferDetails && (
                    <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                      <h5 className="text-sm font-medium text-gray-700 mb-2">Bank Transfer Details:</h5>
                      <div className="space-y-1 text-sm text-gray-600">
                        <p><span className="font-medium">Bank:</span> {viewData.bankTransferDetails.bankName || 'N/A'}</p>
                        <p><span className="font-medium">Account No:</span> {viewData.bankTransferDetails.accountNumber || 'N/A'}</p>
                        <p><span className="font-medium">Transaction ID:</span> {viewData.bankTransferDetails.transactionId || 'N/A'}</p>
                        {viewData.bankTransferDetails.remarks && <p><span className="font-medium">Remarks:</span> {viewData.bankTransferDetails.remarks}</p>}
                      </div>
                    </div>
                  )}
                  
                    <p>
                      <span className="text-sm text-gray-500">Status:</span> 
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ml-2
                        ${viewData.status === 'Approved' ? 'bg-green-100 text-green-800' : 
                          viewData.status === 'Rejected' ? 'bg-red-100 text-red-800' : 
                          viewData.status === 'Partial' ? 'bg-blue-100 text-blue-800' :
                          'bg-yellow-100 text-yellow-800'}`}>
                        {viewData.status}
                      </span>
                    </p>
                  </div>
                </div>
                
                <div>
                  <h4 className="text-lg font-medium text-gray-700 mb-2">Dealer Information</h4>
                  <div className="space-y-2">
                  <p><span className="text-sm text-gray-500">Name:</span> <span className="font-medium">{viewData.dealer?.name || 'N/A'}</span></p>
                  <p><span className="text-sm text-gray-500">Address:</span> <span className="font-medium">{viewData.dealer?.address || 'N/A'}</span></p>
                  <p><span className="text-sm text-gray-500">Phone:</span> <span className="font-medium">{viewData.dealer?.phone || 'N/A'}</span></p>
                  <p><span className="text-sm text-gray-500">Email:</span> <span className="font-medium">{viewData.dealer?.email || 'N/A'}</span></p>
                  </div>
                </div>
              </div>
              
            {Array.isArray(viewData.items) && viewData.items.length > 0 && (
              <div className="mb-6">
                <h4 className="text-lg font-medium text-gray-700 mb-2">Returned Items</h4>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200 border rounded">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Qty</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Rate (₹)</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Condition</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Total (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {viewData.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-4 py-2 text-sm text-gray-800">
                            <div className="font-medium">{item.productName}</div>
                            {item.productCode && <div className="text-xs text-gray-500">{item.productCode}</div>}
                          </td>
                          <td className="px-4 py-2 text-sm text-right text-gray-700">{item.quantity}</td>
                          <td className="px-4 py-2 text-sm text-right text-gray-700">₹{Number(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2 text-sm">
                            <span className={`px-2 py-0.5 text-xs font-semibold rounded-full ${
                              item.condition === 'Damaged'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}>
                              {item.condition === 'Damaged' ? 'Damaged (Quarantine)' : 'Good (Restocked)'}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-sm text-right font-medium text-gray-900">
                            ₹{Number(item.totalPrice || 0).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {viewData.originalInvoice && (
              <div className="mb-6">
                <h4 className="text-lg font-medium text-gray-700 mb-2">Original Invoice Details</h4>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">HSN</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Qty</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Rate (₹)</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Discount %</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Points</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {viewData.originalInvoice.items?.map((item, index) => (
                        <tr key={index}>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.productName}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.HSNCode}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.quantity}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.discountPercentage}%</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{item.pointsEarned}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{(item.totalPrice || 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-50">
                      <tr>
                        <td colSpan="6" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">Total Amount:</td>
                        <td className="px-4 py-2 text-sm font-medium text-gray-900">₹{(viewData.originalInvoice.totalAmount || 0).toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td colSpan="6" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">Credit Amount:</td>
                        <td className="px-4 py-2 text-sm font-medium text-red-600">-₹{(viewData.creditAmount || 0).toLocaleString('en-IN')}</td>
                      </tr>
                      <tr>
                        <td colSpan="6" className="px-4 py-2 text-sm font-medium text-gray-700 text-right">Remaining Amount:</td>
                        <td className="px-4 py-2 text-sm font-medium text-green-600">₹{((viewData.originalInvoice.totalAmount || 0) - (viewData.creditAmount || 0)).toLocaleString('en-IN')}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {viewData.remarks && (
              <div className="mb-6">
                <h4 className="text-lg font-medium text-gray-700 mb-2">Remarks</h4>
                <p className="text-gray-600">{viewData.remarks}</p>
        </div>
      )}

            {viewData.internalNotes && (
            <div className="mb-6">
                <h4 className="text-lg font-medium text-gray-700 mb-2">Internal Notes</h4>
                <p className="text-gray-600">{viewData.internalNotes}</p>
            </div>
            )}

            {/* Payment Method Details */}
            {viewData.paymentMethod && viewData.paymentMethod !== 'Cash' && (
              <div className="mb-6">
                <h4 className="text-lg font-medium text-gray-700 mb-2">Payment Method Details</h4>
                <div className="bg-gray-50 p-4 rounded-lg">
                  {viewData.paymentMethod === 'Cheque' && viewData.chequeDetails && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p><span className="text-sm text-gray-500">Cheque Number:</span> <span className="font-medium">{viewData.chequeDetails.chequeNo || 'N/A'}</span></p>
                        <p><span className="text-sm text-gray-500">Bank Name:</span> <span className="font-medium">{viewData.chequeDetails.bankName || 'N/A'}</span></p>
                      </div>
                      <div>
                        <p><span className="text-sm text-gray-500">Cheque Date:</span> <span className="font-medium">{viewData.chequeDetails.chequeDate ? new Date(viewData.chequeDetails.chequeDate).toLocaleDateString() : 'N/A'}</span></p>
                        <p><span className="text-sm text-gray-500">Cheque Amount:</span> <span className="font-medium">₹{(viewData.chequeDetails.chequeAmount || 0).toLocaleString('en-IN')}</span></p>
                      </div>
                      {viewData.chequeDetails.remarks && (
                        <div className="md:col-span-2">
                          <p><span className="text-sm text-gray-500">Remarks:</span> <span className="font-medium">{viewData.chequeDetails.remarks}</span></p>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {viewData.paymentMethod === 'UPI' && viewData.upiDetails && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p><span className="text-sm text-gray-500">UPI ID:</span> <span className="font-medium">{viewData.upiDetails.upiId || 'N/A'}</span></p>
                        <p><span className="text-sm text-gray-500">Transaction ID:</span> <span className="font-medium">{viewData.upiDetails.transactionId || 'N/A'}</span></p>
                      </div>
                      {viewData.upiDetails.remarks && (
                        <div>
                          <p><span className="text-sm text-gray-500">Remarks:</span> <span className="font-medium">{viewData.upiDetails.remarks}</span></p>
                        </div>
                      )}
                    </div>
                  )}
                  
                  {viewData.paymentMethod === 'Bank Transfer' && viewData.bankTransferDetails && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <p><span className="text-sm text-gray-500">Bank Name:</span> <span className="font-medium">{viewData.bankTransferDetails.bankName || 'N/A'}</span></p>
                        <p><span className="text-sm text-gray-500">Account Number:</span> <span className="font-medium">{viewData.bankTransferDetails.accountNumber || 'N/A'}</span></p>
                      </div>
                      <div>
                        <p><span className="text-sm text-gray-500">Transaction ID:</span> <span className="font-medium">{viewData.bankTransferDetails.transactionId || 'N/A'}</span></p>
                        {viewData.bankTransferDetails.remarks && (
                          <p><span className="text-sm text-gray-500">Remarks:</span> <span className="font-medium">{viewData.bankTransferDetails.remarks}</span></p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            </div>
          </div>
        )}

      {/* Reason Modal */}
      {reasonModalOpen && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50" onClick={() => setReasonModalOpen(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">Credit Reason</h2>
              <button
                onClick={() => setReasonModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                </svg>
              </button>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-gray-700 whitespace-pre-wrap break-words">{selectedReason}</p>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setReasonModalOpen(false)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Template (Hidden) */}
    </div>
  );
};

export default CreditNotePage;

