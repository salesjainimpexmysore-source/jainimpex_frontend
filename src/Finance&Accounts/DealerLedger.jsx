import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, DollarSign, Percent, Clock,
  Eye, Calendar, CreditCard, Search,
  Filter, AlertCircle, CheckCircle, TrendingDown, Download,
  User, Phone, Mail, MapPin, FileText, Briefcase, IndianRupee, Send, X
} from 'lucide-react';
import jsPDF from 'jspdf';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useAuth } from '../Context/AuthContext';
import apiService from '../services/api';
import { logDownload } from '../utils/downloadLogger.js';
import { useTallyShortcuts } from '../hooks/useTallyShortcuts.js';

const DealerLedger = () => {
  const { user } = useAuth();
  const [dealers, setDealers] = useState([]);
  const [selectedDealer, setSelectedDealer] = useState(null);
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const dealerSearchInputRef = useRef(null);

  useTallyShortcuts({
    onSearch: () => {
      dealerSearchInputRef.current?.focus();
      dealerSearchInputRef.current?.select();
    },
    onRefresh: () => {
      loadDealers();
      if (selectedDealer?._id) loadLedgerEntries(selectedDealer._id);
    },
    onEscape: () => {
      setIsDropdownOpen(false);
    },
  });
  const [error, setError] = useState(null);
  // Map of invoiceId → allocated amount (from PaymentAllocation records)
  const [invoiceAllocations, setInvoiceAllocations] = useState({});
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [pagination, setPagination] = useState(null);
  
  const [selectedDealerId, setSelectedDealerId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [backendOpeningBalance, setBackendOpeningBalance] = useState(0); // Opening balance from backend
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isAgingModalOpen, setIsAgingModalOpen] = useState(false);
  const [currentEntry, setCurrentEntry] = useState(null);
  const [currentInvoice, setCurrentInvoice] = useState(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [reminderOptions, setReminderOptions] = useState({ sms: false, whatsapp: false, email: false });
  
  // Filter states
  const [filterTransactionType, setFilterTransactionType] = useState('All');
  const [filterSalesType, setFilterSalesType] = useState('All');
  const [filterPaymentMethod, setFilterPaymentMethod] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [filterMinAmount, setFilterMinAmount] = useState('');
  const [filterMaxAmount, setFilterMaxAmount] = useState('');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  
  // Email functionality states
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailFormData, setEmailFormData] = useState({
    emailTo: '',
    subject: '',
    message: ''
  });
  const [sendingEmail, setSendingEmail] = useState(false);
  
  // Search functionality states
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [filteredDealers, setFilteredDealers] = useState([]);
  const searchRef = useRef(null);

  // Dealer list (landing) filter states
  const [listSearch, setListSearch] = useState('');
  const [listRegion, setListRegion] = useState('All');
  const [listType, setListType] = useState('All');
  const [listOutstanding, setListOutstanding] = useState('All');
  const [listRoute, setListRoute] = useState('All');
  const [listSalesExec, setListSalesExec] = useState('All');
  const [listPage, setListPage] = useState(1);
  const listPageSize = 15;

  // Calculate outstanding amount for a dealer
  const calculateDealerOutstanding = async (dealerId) => {
    try {
      const response = await apiService.getDealerLedgerByDealer(dealerId, { limit: 1000 });
      if (response && response.success && response.data) {
        // Use the backend's closing balance which now includes dealer master opening balance
        if (response.data.summary && response.data.summary.currentBalance !== undefined) {
          return response.data.summary.currentBalance;
        }
        // Fallback: opening balance + entries
        const opening = response.data.openingBalance || 0;
        const entries = response.data.entries || [];
        let runningBalance = opening;
        entries.forEach(entry => {
          runningBalance += (entry.debitAmount || 0);
          runningBalance -= (entry.creditAmount || 0);
        });
        return runningBalance;
      }
      return 0;
    } catch (error) {
      console.error('Error calculating outstanding for dealer:', dealerId, error);
      return 0;
    }
  };

  // Load dealers from API with outstanding amounts
  const loadDealers = async () => {
    try {
      setLoading(true);
      const response = await apiService.getDealers({ limit: 2000 });
      if (response && response.success) {
        const dealers = response.dealers || [];
        
        // Use dealer's openingBalance as the baseline outstanding for the directory.
        // Full outstanding (with invoices/payments) is computed when you open the detail.
        const dealersWithOutstanding = dealers.map((dealer) => {
          const ob = dealer.openingBalance || 0;
          const obType = dealer.openingBalanceType || 'Dr';
          const outstanding = obType === 'Dr' ? ob : -ob;
          return { ...dealer, outstanding };
        });
        
        setDealers(dealersWithOutstanding);
        setFilteredDealers(dealersWithOutstanding);
      } else {
        console.log("Dealers API failed:", response);
        setDealers([]);
        setFilteredDealers([]);
      }
    } catch (error) {
      console.error('Error loading dealers:', error);
      setError('Failed to load dealers');
      toast.error('Failed to load dealers');
    } finally {
      setLoading(false);
    }
  };

  // Load ledger entries for selected dealer
  const loadLedgerEntries = async (dealerId, page = 1, limit = null) => {
    if (!dealerId) return;
    
    try {
      setLoading(true);
      const params = {
        page: page,
        limit: limit || itemsPerPage,  // Use provided limit or state value
        sortBy: 'entryDate',
        sortOrder: 'asc'
      };
      if (fromDate) params.startDate = fromDate;
      if (toDate) params.endDate = toDate;
      
      const response = await apiService.getDealerLedgerByDealer(dealerId, params);
      if (response && response.success) {
        // The backend returns data nested under 'data' property
        setSelectedDealer(response.data.dealer);
        const entries = response.data.entries || [];
        console.log('Ledger Entries Received:', entries); // Debug log
        console.log('Sample Entry:', entries[0]); // Debug first entry
        setLedgerEntries(entries);

        // ── Fetch payment allocations for this dealer ──────────────────────
        // Used to accurately determine which invoices are actually paid
        // (not just based on running balance which can be misleading with advance payments)
        try {
          const allocResp = await apiService.axios.get('/payment-allocations', {
            params: { partyId: dealerId, limit: 500 }
          });
          const allocs = allocResp?.data || [];
          // Build map: invoiceId → total allocated amount
          const allocMap = {};
          allocs.forEach(alloc => {
            (alloc.allocations || []).forEach(ia => {
              const invId = (ia.invoiceId?._id || ia.invoiceId)?.toString();
              if (invId) {
                allocMap[invId] = (allocMap[invId] || 0) + (ia.allocatedAmount || 0);
              }
            });
          });
          setInvoiceAllocations(allocMap);
        } catch (allocErr) {
          // Non-fatal — fall back to running balance method
          console.warn('Could not fetch payment allocations:', allocErr.message);
          setInvoiceAllocations({});
        }
        
        // Set opening balance from backend (for pagination continuity)
        if (response.data.openingBalance !== undefined) {
          setBackendOpeningBalance(response.data.openingBalance);
        } else {
          setBackendOpeningBalance(0);
        }
        
        // Update pagination state
        if (response.pagination) {
          setPagination(response.pagination);
          setCurrentPage(response.pagination.currentPage);
          setTotalPages(response.pagination.totalPages);
          setTotalItems(response.pagination.totalItems);
        }
      } else {
        console.log("Ledger entries API failed:", response);
        setLedgerEntries([]);
        setPagination(null);
      }
    } catch (error) {
      console.error('Error loading ledger entries:', error);
      setError('Failed to load ledger entries');
      toast.error('Failed to load ledger entries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDealers();
  }, []);

  useEffect(() => {
    if (selectedDealerId) {
      setCurrentPage(1); // Reset to first page when dealer or dates change
      loadLedgerEntries(selectedDealerId, 1);
    } else {
      setSelectedDealer(null);
      setLedgerEntries([]);
      setPagination(null);
      setCurrentPage(1);
      setTotalPages(1);
      setTotalItems(0);
    }
  }, [selectedDealerId, fromDate, toDate]); // Reload ledger when dates change

  // Pagination handlers
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      setCurrentPage(page);
      loadLedgerEntries(selectedDealerId, page);
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    loadLedgerEntries(selectedDealerId, 1, newItemsPerPage);  // Pass new limit directly
  };

  // Filter dealers based on search query
  const handleSearchChange = (query) => {
    setSearchQuery(query);
    if (query.trim() === '') {
      setFilteredDealers(dealers);
    } else {
      const filtered = dealers.filter(dealer => 
        (dealer.name?.toLowerCase().includes(query.toLowerCase())) || 
        (dealer.code?.toLowerCase().includes(query.toLowerCase()))
      );
      setFilteredDealers(filtered);
      
      // Auto-select if only one dealer matches exactly
      if (filtered.length === 1) {
        const exactMatch = filtered.find(dealer => 
          dealer.name?.toLowerCase() === query.toLowerCase() ||
          dealer.code?.toLowerCase() === query.toLowerCase()
        );
        if (exactMatch) {
          handleDealerSelect(exactMatch);
          return;
        }
      }
    }
    setIsDropdownOpen(true);
  };

  // Handle dealer selection
  const handleDealerSelect = (dealer) => {
    setSelectedDealerId(dealer._id);
    setSearchQuery(`${dealer.code || 'N/A'} - ${dealer.name}`);
    setIsDropdownOpen(false);
  };

  // Clear dealer selection
  const handleClearSelection = () => {
    setSelectedDealerId('');
    setSearchQuery('');
    setFilteredDealers(dealers);
    setIsDropdownOpen(false);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const allLedgerEntries = ledgerEntries.sort((a, b) => {
    // First sort by date
    const dateCompare = new Date(a.entryDate) - new Date(b.entryDate);
    if (dateCompare !== 0) return dateCompare;
    
    // If same date, invoices (debit) come before payments (credit)
    // Debit (invoice) = 0, Credit (payment) = 1
    const aType = (a.debitAmount > 0) ? 0 : 1;
    const bType = (b.debitAmount > 0) ? 0 : 1;
    return aType - bType;
  }) || [];

  const filteredLedger = allLedgerEntries
    .filter(entry => {
      // Date filters
      const dateMatch = (!fromDate || new Date(entry.entryDate) >= new Date(fromDate)) && 
                       (!toDate || new Date(entry.entryDate) <= new Date(toDate));
      
      // Exclude credit notes
      if (entry.creditNoteNumber) return false;
      
      // Transaction type filter
      const transactionTypeMatch = filterTransactionType === 'All' || 
                                   entry.transactionType === filterTransactionType;
      
      // Sales type filter (only for invoices)
      const salesTypeMatch = filterSalesType === 'All' || 
                            entry.salesType === filterSalesType ||
                            (filterSalesType === 'Regular Sale' && !entry.salesType) ||
                            entry.transactionType !== 'Invoice';
      
      // Payment method filter (only apply to regular Payment transactions, not Advance Payment/Adjustment)
      const paymentMethodMatch = filterPaymentMethod === 'All' || 
                                entry.paymentMethod === filterPaymentMethod ||
                                (entry.transactionType !== 'Payment' && 
                                 entry.transactionType !== 'Advance Payment' && 
                                 entry.transactionType !== 'Advance Adjustment');
      
      // Status filter
      const statusMatch = filterStatus === 'All' || entry.status === filterStatus;
      
      // Amount range filter
      const entryAmount = entry.debitAmount || entry.creditAmount || 0;
      const minAmountMatch = !filterMinAmount || entryAmount >= parseFloat(filterMinAmount);
      const maxAmountMatch = !filterMaxAmount || entryAmount <= parseFloat(filterMaxAmount);
      
      return dateMatch && transactionTypeMatch && salesTypeMatch && 
             paymentMethodMatch && statusMatch && minAmountMatch && maxAmountMatch;
    }) || [];

  // Clear all filters function
  const handleClearAllFilters = () => {
    setFromDate('');
    setToDate('');
    setFilterTransactionType('All');
    setFilterSalesType('All');
    setFilterPaymentMethod('All');
    setFilterStatus('All');
    setFilterMinAmount('');
    setFilterMaxAmount('');
  };

  const calculateOpeningBalance = () => {
    // Use opening balance from backend (which accounts for pagination and date filters)
    return backendOpeningBalance;
  };

  const calculateClosingBalance = () => {
    const opening = calculateOpeningBalance();
    
    if (filteredLedger.length === 0) {
      return opening;
    }
    
    let runningBalance = opening;
    filteredLedger.forEach(entry => {
      runningBalance += (entry.debitAmount || 0);
      runningBalance -= (entry.creditAmount || 0);
    });
    
    return runningBalance;
  };

  const openingBalance = calculateOpeningBalance();
  const closingBalance = calculateClosingBalance();

  // Calculate financial summary from ledger entries
  const calculateFinancialSummary = () => {
    const totalDue = ledgerEntries.reduce((sum, entry) => sum + (entry.debitAmount || 0), 0);
    const amountPaid = ledgerEntries.reduce((sum, entry) => sum + (entry.creditAmount || 0), 0);
    // Use the closing balance as outstanding amount
    const outstanding = closingBalance;
    const pointsDue = ledgerEntries.reduce((sum, entry) => sum + (entry.pointsEarned || 0), 0);
    
    return { totalDue, amountPaid, outstanding, pointsDue };
  };

  const financialSummary = calculateFinancialSummary();

  const getRunningBalanceForEntry = (entryIndex) => {
    let runningBalance = openingBalance;
    
    for (let i = 0; i <= entryIndex; i++) {
      const entry = filteredLedger[i];
      runningBalance += (entry.debitAmount || 0);
      runningBalance -= (entry.creditAmount || 0);
    }
    
    return runningBalance;
  };

  const getPaymentInfo = (entry) => {
    // Don't show payment info for allocations - they just link payments to invoices
    if (entry.transactionType === 'Payment Allocation') return '-';

    // For invoice rows — show allocation status
    if (entry.transactionType === 'Invoice' && entry.debitAmount > 0) {
      const invoiceId = (entry.invoice?._id || entry.invoice)?.toString();
      if (invoiceId && Object.keys(invoiceAllocations).length > 0) {
        const allocatedAmt = invoiceAllocations[invoiceId] || 0;
        const invoiceAmt   = entry.debitAmount || 0;
        if (allocatedAmt >= invoiceAmt - 0.01) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
              Paid
            </span>
          );
        }
        if (allocatedAmt > 0) {
          return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800">
              Partial
            </span>
          );
        }
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            Unpaid
          </span>
        );
      }
      return '-';
    }

    // For payment rows — show payment method
    if (!entry.paymentMethod) return '-';

    let info = entry.paymentMethod.charAt(0).toUpperCase() + entry.paymentMethod.slice(1);

    if (entry.paymentMethod === 'Cheque' && entry.chequeDetails) {
      const { chequeNo, bankName, status, clearDate } = entry.chequeDetails;
      info += ` #${chequeNo || 'N/A'} (${bankName || 'N/A'})`;
      if (status === 'Bounced') {
        info += ` (Bounced)`;
      } else if (status === 'Cleared' && clearDate) {
        info += ` (Cleared: ${new Date(clearDate).toLocaleDateString('en-IN')})`;
      }
    } else if (entry.paymentMethod === 'UPI' && entry.upiDetails) {
      info += ` (${entry.upiDetails.upiId || 'N/A'})`;
    } else if (entry.paymentMethod === 'Bank Transfer' && entry.bankTransferDetails) {
      info += ` (${entry.bankTransferDetails.bankName || 'N/A'})`;
    }

    return info;
  };

  const getPaymentMethodDisplay = (paymentMethod) => {
    if (!paymentMethod) return <span className="px-2 py-1 rounded text-sm bg-gray-100 text-gray-800">N/A</span>;
    const { type, details } = paymentMethod;
    let displayText = type;
    let statusClass = 'bg-blue-100 text-blue-800';
    let icon = <CreditCard className="w-5 h-5" />;

    if (type === 'Cheque') {
      displayText = `Cheque #${details?.chequeNo || 'N/A'} (${details?.bank || 'N/A'})`;
      if (details?.status === 'bounce') {
        statusClass = 'bg-red-100 text-red-800';
        icon = <AlertCircle className="w-5 h-5" />;
        displayText += ` (Bounced: ${details?.bounceReason || 'N/A'})`;
      } else if (details?.status === 'clear') {
        statusClass = 'bg-green-100 text-green-800';
        icon = <CheckCircle className="w-5 h-5" />;
      }
    } else if (type === 'UPI') {
      displayText = `UPI (${details?.upiId || 'N/A'})`;
      statusClass = 'bg-purple-100 text-purple-800';
    } else if (type === 'Bank') {
      displayText = `Bank (${details?.bankName || 'N/A'})`;
      statusClass = 'bg-indigo-100 text-indigo-800';
    } else if (type === 'Cash') {
      statusClass = 'bg-green-100 text-green-800';
    }

    return (
      <div className="flex items-center gap-2">
        <span className={`px-2 py-1 rounded text-sm ${statusClass}`}>
          {icon}
        </span>
        <span>{displayText}</span>
      </div>
    );
  };

  // Get last payment method from ledger entries
  const getLastPaymentMethod = () => {
    // Find the most recent payment entry (credit amount > 0)
    const paymentEntries = ledgerEntries
      .filter(entry => entry.creditAmount > 0 && entry.paymentMethod)
      .sort((a, b) => new Date(b.entryDate) - new Date(a.entryDate));
    
    if (paymentEntries.length === 0) {
      return <span className="px-2 py-1 rounded text-sm bg-gray-100 text-gray-800">N/A</span>;
    }
    
    const lastPayment = paymentEntries[0];
    const paymentMethod = lastPayment.paymentMethod;
    
    let displayText = paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1);
    let statusClass = 'bg-blue-100 text-blue-800';
    let icon = <CreditCard className="w-5 h-5" />;
    
    if (paymentMethod === 'Cheque' && lastPayment.chequeDetails) {
      const { chequeNo, bankName, status } = lastPayment.chequeDetails;
      displayText = `Cheque #${chequeNo || 'N/A'} (${bankName || 'N/A'})`;
      if (status === 'Bounced') {
        statusClass = 'bg-red-100 text-red-800';
        icon = <AlertCircle className="w-5 h-5" />;
        displayText += ' (Bounced)';
      } else if (status === 'Cleared') {
        statusClass = 'bg-green-100 text-green-800';
        icon = <CheckCircle className="w-5 h-5" />;
        displayText += ' (Cleared)';
      }
    } else if (paymentMethod === 'UPI' && lastPayment.upiDetails) {
      displayText = `UPI (${lastPayment.upiDetails.upiId || 'N/A'})`;
      statusClass = 'bg-purple-100 text-purple-800';
    } else if (paymentMethod === 'Bank Transfer' && lastPayment.bankTransferDetails) {
      displayText = `Bank Transfer (${lastPayment.bankTransferDetails.bankName || 'N/A'})`;
      statusClass = 'bg-indigo-100 text-indigo-800';
    } else if (paymentMethod === 'Cash') {
      statusClass = 'bg-green-100 text-green-800';
    }
    
    return (
      <div className="flex items-center gap-2">
        <span className={`px-2 py-1 rounded text-sm ${statusClass}`}>
          {icon}
        </span>
        <span>{displayText}</span>
      </div>
    );
  };

  // Get last payment date from ledger entries
  const getLastPaymentDate = () => {
    const paymentEntries = ledgerEntries
      .filter(entry => entry.creditAmount > 0)
      .sort((a, b) => new Date(b.entryDate) - new Date(a.entryDate));
    
    if (paymentEntries.length === 0) {
      return 'N/A';
    }
    
    return new Date(paymentEntries[0].entryDate).toLocaleDateString('en-IN');
  };

  const calculateDueBy = (entry, index) => {
    // Only calculate for invoice entries (debit entries)
    if (!entry.invoiceNumber || entry.debitAmount <= 0) return '-';
    if (entry.transactionType !== 'Invoice') return '-';

    // ── CORRECT LOGIC: Check actual PaymentAllocation records ────────────────
    // An invoice is "Paid" ONLY when it has been explicitly allocated via Payment Allocation.
    // Do NOT use running balance — advance payments make the balance negative even for
    // unallocated invoices, causing false "Paid" status.
    const invoiceId = (entry.invoice?._id || entry.invoice)?.toString();
    if (invoiceId && Object.keys(invoiceAllocations).length > 0) {
      const allocatedAmt = invoiceAllocations[invoiceId] || 0;
      const invoiceAmt   = entry.debitAmount || 0;
      if (allocatedAmt >= invoiceAmt - 0.01) {
        // Fully allocated → Paid
        return 'Paid';
      }
      if (allocatedAmt > 0) {
        // Partially allocated → show remaining
        const remaining = invoiceAmt - allocatedAmt;
        return `Partial (₹${remaining.toLocaleString('en-IN', { maximumFractionDigits: 0 })} pending)`;
      }
      // No allocation → fall through to overdue calculation
    } else if (!invoiceId) {
      // Old ledger entry without invoice ref — fall back to running balance
      const currentBalance = getRunningBalanceForEntry(index);
      if (currentBalance <= 0) return 'Paid';
    }
    // If invoiceAllocations not loaded yet (still fetching), show nothing definitive
    // to avoid false "Paid" — just show overdue status

    // ── Calculate overdue ─────────────────────────────────────────────────────
    const creditDaysToUse = entry.creditDaysApplied !== undefined && entry.creditDaysApplied !== null
      ? entry.creditDaysApplied
      : entry.creditDays;

    if (!creditDaysToUse || creditDaysToUse === 0) return '-';

    const invoiceDate = new Date(entry.entryDate);
    const dueDate = new Date(invoiceDate);
    dueDate.setDate(dueDate.getDate() + parseInt(creditDaysToUse));
    const currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);

    const overdueDays = Math.floor((currentDate - dueDate) / (1000 * 60 * 60 * 24));

    if (overdueDays < 0)  return `Due in ${Math.abs(overdueDays)} days`;
    if (overdueDays === 0) return 'Due today';
    return `Overdue by ${overdueDays} days`;
  };

  const handleViewInvoice = async (entry) => {
    setCurrentEntry(entry);
    setIsInvoiceModalOpen(true);
    setLoadingInvoice(true);
    
    try {
      // Fetch the actual invoice details using the invoice ID from the ledger entry
      if (entry.invoice) {
        // Extract the invoice ID - it might be an object or a string
        const invoiceId = typeof entry.invoice === 'object' ? entry.invoice._id : entry.invoice;
        
        console.log('Fetching invoice with ID:', invoiceId);
        
        if (!invoiceId) {
          toast.error('Invalid invoice reference');
          setLoadingInvoice(false);
          return;
        }
        
        const response = await apiService.getDealerInvoice(invoiceId);
        if (response && response.success) {
          setCurrentInvoice(response.invoice);
        } else {
          toast.error('Failed to load invoice details');
        }
      } else {
        toast.error('Invoice reference not found');
      }
    } catch (error) {
      console.error('Error loading invoice:', error);
      toast.error('Failed to load invoice details');
    } finally {
      setLoadingInvoice(false);
    }
  };

  const handleViewPayment = (entry) => {
    setCurrentEntry(entry);
    setIsPaymentModalOpen(true);
  };

  const handleViewAging = (entry) => {
    setCurrentEntry(entry);
    setReminderOptions({ sms: false, whatsapp: false, email: false });
    setIsAgingModalOpen(true);
  };

  const closeInvoiceModal = () => {
    setIsInvoiceModalOpen(false);
    setCurrentEntry(null);
    setCurrentInvoice(null);
  };

  const closePaymentModal = () => {
    setIsPaymentModalOpen(false);
    setCurrentEntry(null);
  };

  const closeAgingModal = () => {
    setIsAgingModalOpen(false);
    setCurrentEntry(null);
    setReminderOptions({ sms: false, whatsapp: false, email: false });
  };

  const handleReminderOptionChange = (option) => {
    setReminderOptions(prev => ({ ...prev, [option]: !prev[option] }));
  };

  const handleSendReminder = () => {
    const selected = Object.values(reminderOptions).filter(Boolean).length;
    if (selected === 0) {
      toast.error('Please select at least one reminder option');
      return;
    }
    toast.success('Reminder has been sent to dealer');
    closeAgingModal();
  };

  const handleDownloadPDF = async () => {
    if (!selectedDealer) {
      toast.error('Please select a dealer first');
      return;
    }

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      
      try {
        const imgData = '/logo.jpeg'; // Ensure this path is correct
        doc.addImage(imgData, 'JPEG', 15, 15, 25, 20);
      } catch (e) {
        console.log('Logo not found, proceeding without it');
      }
      
      doc.setFontSize(18);
      doc.setFont(undefined, 'bold');
      doc.text('JAIN IMPEX', 45, 20);
      doc.setFontSize(12);
      doc.setFont(undefined, 'normal');
      doc.text('Plumbing Solutions', 45, 28);
      doc.text('123 Market Road, New Delhi - 110001', 45, 35);
      doc.text('GSTIN: 07ABCDE1234F1Z5 | PAN: ABCDE1234F', 45, 42);
      doc.text('Contact: +91 99999 88888 | Email: info@jainimpex.com', 45, 49);
      
      doc.setFontSize(18);
      doc.setFont(undefined, 'bold');
      doc.text('DEALER LEDGER', pageWidth - 15, 20, { align: 'right' });
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text(`Date: ${fromDate || 'All'} to ${toDate || 'All'}`, pageWidth - 15, 28, { align: 'right' });
      doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')}`, pageWidth - 15, 35, { align: 'right' });
      
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text('Dealer Ledger Summary', 15, 65);
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text(`Dealer: ${selectedDealer.name} (${selectedDealer.code})`, 15, 75);
      doc.text(`Period: ${fromDate || 'All'} to ${toDate || 'All'}`, 15, 82);
      
      let y = 100;
      
      doc.setFillColor(240, 240, 240);
      doc.rect(15, y, pageWidth - 30, 12, 'F');
      doc.setFont(undefined, 'bold');
      doc.setFontSize(10);
      
      doc.text('Date', 20, y + 8);
      doc.text('Invoice No.', 55, y + 8);
      doc.text('Invoice Value', 95, y + 8);
      doc.text('Payment Received', 135, y + 8);
      doc.text('Balance', pageWidth - 25, y + 8, { align: 'right' });
      
      y += 15;
      
      doc.setFont(undefined, 'normal');
      let runningBalance = openingBalance;
      
      filteredLedger.forEach((entry, index) => {
        runningBalance += (entry.debitAmount || 0) - (entry.creditAmount || 0);
        
        doc.text(new Date(entry.entryDate).toLocaleDateString('en-IN'), 20, y);
        doc.text(entry.invoiceNumber || entry.creditNoteNumber || '-', 55, y);
        doc.text(`₹${(entry.debitAmount || 0).toLocaleString('en-IN')}`, 95, y);
        doc.text(`₹${(entry.creditAmount || 0).toLocaleString('en-IN')}`, 135, y);
        doc.text(`₹${runningBalance.toLocaleString('en-IN')}`, pageWidth - 25, y, { align: 'right' });
        
        y += 10;
        
        if (y > pageHeight - 50) {
          doc.addPage();
          y = 30;
        }
      });
      
      y += 15;
      doc.setFont(undefined, 'bold');
      doc.text(`Opening Balance: ₹${openingBalance.toLocaleString('en-IN')}`, 15, y);
      y += 10;
      doc.text(`Closing Balance: ₹${closingBalance.toLocaleString('en-IN')}`, 15, y);
      
      doc.setFontSize(8);
      doc.setFont(undefined, 'normal');
      doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')}`, 15, pageHeight - 10);
      doc.text('Page 1', pageWidth - 15, pageHeight - 10, { align: 'right' });
      
      // Generate PDF blob to get file size
      const pdfBlob = doc.output('blob');
      const fileName = `dealer_ledger_${selectedDealer.code}_${new Date().toISOString().slice(0, 10)}.pdf`;
      
      // Save the PDF
      doc.save(fileName);
      
      // Log the download
      await logDownload(
        'Dealer Ledger',
        `Dealer Ledger - ${selectedDealer.name}`,
        'PDF',
        pdfBlob.size,
        {
          filters: {
            dealer: selectedDealer.name,
            dealerCode: selectedDealer.code,
            fromDate: fromDate,
            toDate: toDate,
            entriesCount: filteredLedger.length
          }
        }
      );
      
      toast.success('PDF downloaded successfully!');
    } catch (error) {
      console.error('Error downloading PDF:', error);
      toast.error('Failed to download PDF');
    }
  };

  const handleOpenEmailModal = () => {
    if (!selectedDealer) {
      toast.error('Please select a dealer first');
      return;
    }

    // Pre-fill email with dealer's email
    setEmailFormData({
      emailTo: selectedDealer.email || '',
      subject: `Dealer Ledger Statement - ${selectedDealer.name}`,
      message: `Dear ${selectedDealer.name},\n\nPlease find attached your ledger statement for the period ${fromDate ? new Date(fromDate).toLocaleDateString('en-IN') : 'beginning'} to ${toDate ? new Date(toDate).toLocaleDateString('en-IN') : 'current date'}.\n\nIf you have any questions or concerns, please don't hesitate to contact us.\n\nBest regards,\nJAIN IMPEX Team`
    });
    setShowEmailModal(true);
  };

  const handleSendEmail = async () => {
    if (!selectedDealer) {
      toast.error('Please select a dealer first');
      return;
    }

    if (!emailFormData.emailTo) {
      toast.error('Please enter an email address');
      return;
    }

    try {
      setSendingEmail(true);
      
      const payload = {
        startDate: fromDate || null,
        endDate: toDate || null,
        emailTo: emailFormData.emailTo,
        subject: emailFormData.subject || `Dealer Ledger Statement - ${selectedDealer.name}`,
        message: emailFormData.message || 'Please find attached your ledger statement for the selected period.'
      };

      const response = await apiService.sendDealerLedgerEmail(selectedDealerId, payload);
      
      if (response.success) {
        toast.success(response.message || 'Ledger statement sent successfully!');
        setShowEmailModal(false);
        setEmailFormData({
          emailTo: '',
          subject: '',
          message: ''
        });
      } else {
        toast.error(response.message || 'Failed to send ledger statement');
      }
    } catch (error) {
      console.error('Error sending ledger email:', error);
      toast.error('Failed to send ledger statement. Please try again.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleDownloadInvoicePDF = (invoice) => {
    if (!selectedDealer || !invoice) {
      toast.error('Invoice data not available');
      return;
    }

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    
    try {
      const imgData = '/logo.jpeg';
      doc.addImage(imgData, 'JPEG', pageWidth/2 - 15, 10, 30, 20);
    } catch (e) {
      console.log('Logo not found, proceeding without it');
    }
    
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('JAIN IMPEX - Plumbing Solutions', pageWidth/2, 40, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text('Address: 123 Market Road, New Delhi - 110001', pageWidth/2, 48, { align: 'center' });
    doc.text('GSTIN: 07ABCDE1234F1Z5 | PAN: ABCDE1234F', pageWidth/2, 54, { align: 'center' });
    doc.text('Contact: +91 99999 88888 | Email: info@jainimpex.com', pageWidth/2, 60, { align: 'center' });
    
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.text('INVOICE', pageWidth/2, 75, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text(`Bill To: ${selectedDealer.name}`, 15, 90);
    doc.text(`Address: ${selectedDealer.address || 'N/A'}`, 15, 96);
    doc.text(`GSTIN: ${selectedDealer.gstin || 'N/A'}`, 15, 102);
    doc.text(`Phone: ${selectedDealer.phone || 'N/A'}`, 15, 108);
    
    doc.text(`Date: ${new Date(invoice.entryDate).toLocaleDateString('en-IN')}`, pageWidth - 15, 90, { align: 'right' });
    doc.text(`Invoice No: ${invoice.invoiceNumber}`, pageWidth - 15, 96, { align: 'right' });
    doc.text(`Credit Days: ${invoice.creditDays || 'N/A'}`, pageWidth - 15, 102, { align: 'right' });
    
    const startY = 120;
    doc.setFillColor(255, 165, 0); // Orange color
    doc.rect(15, startY, pageWidth - 30, 8, 'F');
    
    doc.setTextColor(255, 255, 255);
    doc.setFont(undefined, 'bold');
    doc.setFontSize(9);
    doc.text('S. No.', 20, startY + 5);
    doc.text('Description', 50, startY + 5);
    doc.text('HSN/SAC', 110, startY + 5);
    doc.text('Qty', 135, startY + 5);
    doc.text('Rate (₹)', 155, startY + 5);
    doc.text('Amount (₹)', pageWidth - 20, startY + 5, { align: 'right' });
    
    let y = startY + 15;
    
    doc.setTextColor(0, 0, 0);
    doc.setFont(undefined, 'normal');
    
    if (invoice.invoiceDetails && invoice.invoiceDetails.length > 0) {
      invoice.invoiceDetails.forEach((item, index) => {
        doc.text((index + 1).toString(), 20, y);
        doc.text(item.item, 50, y);
        doc.text(item.hsnSac || 'N/A', 110, y); // Assuming hsnSac exists
        doc.text((item.qty || 0).toString(), 135, y);
        doc.text(`₹${(item.price || 0).toLocaleString('en-IN')}`, 155, y);
        doc.text(`₹${((item.qty || 0) * (item.price || 0)).toLocaleString('en-IN')}`, pageWidth - 20, y, { align: 'right' });
        y += 8;
      });
    } else {
      doc.text('1', 20, y);
      doc.text('Services/Products', 50, y);
      doc.text('N/A', 110, y);
      doc.text('1', 135, y);
      doc.text(`₹${(invoice.debitAmount || 0).toLocaleString('en-IN')}`, 155, y);
      doc.text(`₹${(invoice.debitAmount || 0).toLocaleString('en-IN')}`, pageWidth - 20, y, { align: 'right' });
      y += 8;
    }
    
    y += 10;
    const subtotal = invoice.debitAmount || 0;
    const cgst = subtotal * 0.09;
    const sgst = subtotal * 0.09;
    const grandTotal = subtotal + cgst + sgst;
    
    doc.text('Subtotal:', pageWidth - 60, y);
    doc.text(`₹${subtotal.toFixed(2)}`, pageWidth - 20, y, { align: 'right' });
    y += 8;
    
    doc.text('CGST @9%:', pageWidth - 60, y);
    doc.text(`₹${cgst.toFixed(2)}`, pageWidth - 20, y, { align: 'right' });
    y += 8;
    
    doc.text('SGST @9%:', pageWidth - 60, y);
    doc.text(`₹${sgst.toFixed(2)}`, pageWidth - 20, y, { align: 'right' });
    y += 8;
    
    doc.setFont(undefined, 'bold');
    doc.text('Grand Total:', pageWidth - 60, y);
    doc.text(`₹${grandTotal.toFixed(2)}`, pageWidth - 20, y, { align: 'right' });
    
    y += 20;
    doc.setFont(undefined, 'bold');
    doc.text('Bank Details:', 15, y);
    doc.setFont(undefined, 'normal');
    doc.text('Bank: HDFC Bank, Connaught Place', 15, y + 8);
    doc.text('A/c No: 1234567890', 15, y + 16);
    doc.text('IFSC: HDFC0001234', 15, y + 24);
    
    doc.setFont(undefined, 'bold');
    doc.text('Terms & Conditions:', 110, y);
    doc.setFont(undefined, 'normal');
    doc.text('1. Goods once sold will not be taken back.', 110, y + 8);
    doc.text(`2. Payment due within ${invoice.creditDays || 'N/A'} days.`, 110, y + 16);
    doc.text('3. Subject to Delhi Jurisdiction.', 110, y + 24);
    
    doc.setFontSize(8);
    doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')}`, 15, pageHeight - 10);
    doc.text('Thank you for your business!', pageWidth/2, pageHeight - 10, { align: 'center' });
    
    doc.save(`Invoice_${invoice.invoiceNumber}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const PrintableInvoice = ({ invoice, entry }) => {
      if (!invoice) return null;

      return (
      <div className="max-w-4xl mx-auto bg-white p-8">
        <div className="flex justify-between items-start mb-8">
          <div>
            <div className="flex items-center mb-2">
              <img 
                src="/logo.jpeg" 
                alt="Company Logo" 
                className="h-12 w-12 mr-3 object-contain"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">JAIN IMPEX</h1>
                <p className="text-sm text-gray-600">Plumbing Solutions</p>
              </div>
            </div>
            <div className="text-sm text-gray-600">
              <p>123 Market Road, New Delhi - 110001</p>
              <p>GSTIN: 07ABCDE1234F125 | PAN: ABCDE1234F</p>
              <p>Contact: +91 99999 88888 | Email: info@jainimpex.com</p>
            </div>
          </div>
          <div className="text-right">
            <h2 className="text-2xl font-bold text-indigo-700 mb-2">INVOICE</h2>
            <div className="text-sm text-gray-600">
              <p>Date: {new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</p>
              <p>Invoice No: {invoice.invoiceNumber}</p>
              {entry?.salesType && (
                <p className="mt-1">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    entry.salesType === 'CD Sales' 
                      ? 'bg-purple-100 text-purple-800' 
                      : 'bg-blue-100 text-blue-800'
                  }`}>
                    {entry.salesType}
                  </span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-b border-gray-300 py-4 my-6">
          <div className="grid grid-cols-2 gap-8">
            <div>
              <h3 className="font-semibold text-gray-800 mb-2">Bill To:</h3>
              <div className="text-sm text-gray-700">
                <p className="font-medium">{invoice.customerName || invoice.dealerName || 'N/A'}</p>
                <p>{invoice.customerAddress || selectedDealer?.address || 'N/A'}</p>
                <p>GSTIN: {invoice.customerGST || selectedDealer?.gstin || 'N/A'}</p>
                <p>Phone: {invoice.customerPhone || selectedDealer?.phone || 'N/A'}</p>
                <p>Email: {invoice.customerEmail || selectedDealer?.email || 'N/A'}</p>
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-gray-800 mb-2">Invoice Details:</h3>
              <div className="text-sm text-gray-700">
                <p>Credit Days: {invoice.creditDays || 0} days</p>
                <p>Due Date: {invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString('en-IN') : 'N/A'}</p>
                <p>Status: <span className={`px-2 py-1 rounded text-xs ${
                  invoice.status === 'Approved' ? 'bg-green-100 text-green-800' :
                  invoice.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-gray-100 text-gray-800'
                }`}>{invoice.status}</span></p>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-8">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700">S. No.</th>
                <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700">Description</th>
                <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700">HSN</th>
                <th className="border border-gray-300 px-4 py-3 text-center text-sm font-medium text-gray-700">Qty</th>
                <th className="border border-gray-300 px-4 py-3 text-right text-sm font-medium text-gray-700">Rate</th>
                <th className="border border-gray-300 px-4 py-3 text-right text-sm font-medium text-gray-700">Disc%</th>
                <th className="border border-gray-300 px-4 py-3 text-right text-sm font-medium text-gray-700">GST%</th>
                <th className="border border-gray-300 px-4 py-3 text-right text-sm font-medium text-gray-700">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items && invoice.items.length > 0 ? (
                invoice.items.map((item, index) => (
                  <tr key={index}>
                    <td className="border border-gray-300 px-4 py-3 text-sm">{index + 1}</td>
                    <td className="border border-gray-300 px-4 py-3 text-sm">
                      <div className="font-medium">{item.productName}</div>
                      {item.description && <div className="text-gray-600 text-xs">{item.description}</div>}
                      {item.salesType && <div className="text-xs text-purple-600 mt-1">{item.salesType}</div>}
                    </td>
                    <td className="border border-gray-300 px-4 py-3 text-sm">{item.HSNCode || 'N/A'}</td>
                    <td className="border border-gray-300 px-4 py-3 text-sm text-center">{item.quantity} {item.unit || ''}</td>
                    <td className="border border-gray-300 px-4 py-3 text-sm text-right">₹{(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                    <td className="border border-gray-300 px-4 py-3 text-sm text-right">
                      {item.discountPercentage ? `${item.discountPercentage}%` : '-'}
                    </td>
                    <td className="border border-gray-300 px-4 py-3 text-sm text-right">
                      {item.gst ? `${item.gst}%` : '-'}
                    </td>
                    <td className="border border-gray-300 px-4 py-3 text-sm text-right font-medium">₹{(item.totalPrice || 0).toLocaleString('en-IN')}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="border border-gray-300 px-4 py-3 text-sm text-center text-gray-500">
                    No items found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end mb-8">
          <div className="w-64">
            <div className="flex justify-between py-2 border-b border-gray-300">
              <span className="text-sm font-medium">Subtotal:</span>
              <span className="text-sm">₹{(invoice.subtotal || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-300">
              <span className="text-sm font-medium">Total Discount:</span>
              <span className="text-sm text-red-600">-₹{(invoice.totalDiscount || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-gray-300">
              <span className="text-sm font-medium">Total GST:</span>
              <span className="text-sm">₹{(invoice.totalGst || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between py-3 border-t-2 border-gray-400 font-bold">
              <span>Grand Total:</span>
              <span>₹{(invoice.totalAmount || 0).toLocaleString('en-IN')}</span>
            </div>
            {invoice.totalPoints > 0 && (
              <div className="flex justify-between py-2 text-sm text-indigo-600">
                <span>Points Earned:</span>
                <span>{invoice.totalPoints}</span>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 mt-12">
          <div>
            <h4 className="font-semibold text-gray-800 mb-2">Bank Details:</h4>
            <div className="text-sm text-gray-600">
              <p>Bank: HDFC Bank, Connaught Place</p>
              <p>A/c No: 1234567890</p>
              <p>IFSC: HDFC0001234</p>
            </div>
          </div>
          <div>
            <h4 className="font-semibold text-gray-800 mb-2">Terms & Conditions:</h4>
            <div className="text-sm text-gray-600">
              <p>1. Goods once sold will not be taken back.</p>
              <p>2. Payment due within {invoice.creditDays || 0} days.</p>
              <p>3. Subject to Delhi Jurisdiction.</p>
            </div>
          </div>
        </div>

        {invoice.remarks && (
          <div className="mt-8 p-4 bg-gray-50 rounded">
            <h4 className="font-semibold text-gray-800 mb-2">Remarks:</h4>
            <p className="text-sm text-gray-600">{invoice.remarks}</p>
          </div>
        )}
      </div>
    )}

  // ── Dealer list (landing) computed values ──────────────────────────────
  const listRegionOptions = Array.from(
    new Map(
      dealers
        .filter((d) => d.regionId)
        .map((d) => {
          const r = d.regionId;
          const id = (typeof r === 'object' ? r._id : r) || '';
          const name = typeof r === 'object' ? r.name : r;
          return [id, { id, name }];
        })
    ).values()
  ).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const listTypeOptions = Array.from(
    new Set(dealers.map((d) => d.dealerType).filter(Boolean))
  ).sort();

  const listRouteOptions = Array.from(
    new Map(
      dealers
        .filter((d) => d.routeId)
        .map((d) => {
          const r = d.routeId;
          const id = (typeof r === 'object' ? r._id : r) || '';
          const name = typeof r === 'object' ? r.name : r;
          return [id, { id, name }];
        })
    ).values()
  ).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const listSalesExecOptions = Array.from(
    new Map(
      dealers
        .filter((d) => d.salesExecutiveId)
        .map((d) => {
          const s = d.salesExecutiveId;
          const id = (typeof s === 'object' ? s._id : s) || '';
          const name = typeof s === 'object' ? s.name : s;
          return [id, { id, name }];
        })
    ).values()
  ).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const listFilteredDealers = dealers.filter((d) => {
    const q = listSearch.trim().toLowerCase();
    if (q) {
      const hit =
        d.name?.toLowerCase().includes(q) ||
        d.code?.toLowerCase().includes(q) ||
        d.phone?.toLowerCase().includes(q) ||
        d.contactPerson?.toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (listRegion !== 'All') {
      const rid = (typeof d.regionId === 'object' ? d.regionId?._id : d.regionId) || '';
      if (String(rid) !== String(listRegion)) return false;
    }
    if (listType !== 'All' && d.dealerType !== listType) return false;
    if (listRoute !== 'All') {
      const rid = (typeof d.routeId === 'object' ? d.routeId?._id : d.routeId) || '';
      if (String(rid) !== String(listRoute)) return false;
    }
    if (listSalesExec !== 'All') {
      const sid = (typeof d.salesExecutiveId === 'object' ? d.salesExecutiveId?._id : d.salesExecutiveId) || '';
      if (String(sid) !== String(listSalesExec)) return false;
    }
    if (listOutstanding !== 'All') {
      const out = d.outstanding || 0;
      if (listOutstanding === 'Outstanding' && !(out > 0.01)) return false;
      if (listOutstanding === 'Cleared' && Math.abs(out) > 0.01) return false;
      if (listOutstanding === 'Advance' && !(out < -0.01)) return false;
    }
    return true;
  });

  const listTotalPages = Math.max(1, Math.ceil(listFilteredDealers.length / listPageSize));
  const listPageSafe = Math.min(listPage, listTotalPages);
  const pagedDealers = listFilteredDealers.slice((listPageSafe - 1) * listPageSize, listPageSafe * listPageSize);
  const totalOutstandingAll = dealers.reduce((s, d) => s + Math.max(0, d.outstanding || 0), 0);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-indigo-600 rounded-xl shadow-lg">
                <Building2 className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Dealer Ledger</h1>
                <p className="text-gray-600 mt-1">Select a dealer to view details</p>
              </div>
            </div>
          </div>
        </div>

        {selectedDealer ? (
          <>
            {/* Back to list + quick search */}
            <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
              <button
                onClick={handleClearSelection}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm w-fit"
              >
                ← Back to Dealers
              </button>
              <div className="flex-1 relative" ref={searchRef}>
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  ref={dealerSearchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => setIsDropdownOpen(true)}
                  placeholder="Switch dealer — search by name or code..."
                  className="w-full pl-10 pr-10 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                />
                {selectedDealerId && (
                  <button onClick={handleClearSelection} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                )}
                {isDropdownOpen && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredDealers.length === 0 ? (
                      <div className="px-4 py-3 text-gray-500 text-sm">No dealers found</div>
                    ) : (
                      filteredDealers.map(dealer => (
                        <button
                          key={dealer._id}
                          onClick={() => handleDealerSelect(dealer)}
                          className={`w-full text-left px-4 py-3 hover:bg-indigo-50 border-b border-gray-100 last:border-b-0 transition-colors ${
                            selectedDealerId === dealer._id ? 'bg-indigo-50 text-indigo-700' : 'text-gray-900'
                          }`}
                        >
                          <div className="font-medium">{dealer.code || 'N/A'} - {dealer.name}</div>
                          <div className="text-xs text-gray-500 mt-1">
                            {dealer.dealerType || 'N/A'} • {dealer.phone || 'N/A'} • Outstanding: ₹{(dealer.outstanding || 0).toLocaleString('en-IN')}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Dealer Details */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-8">
              <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-600" />
                Dealer Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h4 className="text-lg font-medium mb-4 text-gray-800">Basic Information</h4>
                  <dl className="space-y-3">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Name:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.name || 'N/A'}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Code:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.code || 'N/A'}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">GSTIN:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.gstin || 'N/A'}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Dealer Type:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.dealerType || 'N/A'}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <MapPin className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Address:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.address || 'N/A'}</dd>
                    </div>
                  </dl>
                </div>
                <div>
                  <h4 className="text-lg font-medium mb-4 text-gray-800">Contact Information</h4>
                  <dl className="space-y-3">
                    <div className="flex items-center gap-3">
                      <User className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Contact Person:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.contactPerson || 'N/A'}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Phone Number:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.phone || 'N/A'}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Alternative Number:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.altPhone || 'N/A'}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Email:</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.email || 'N/A'}</dd>
                    </div>
                  </dl>
                </div>
                <div>
                  <h4 className="text-lg font-medium mb-4 text-gray-800">Financial Information</h4>
                  <dl className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Credit Days (Regular):</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.creditDaysRegular || selectedDealer?.creditDays || 0} days</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-purple-500" />
                      <dt className="text-sm font-medium text-gray-600">Credit Days (CD Sales):</dt>
                      <dd className="text-sm text-gray-900">{selectedDealer?.creditDaysCD || 0} days</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Last Payment Method:</dt>
                      <dd className="text-sm text-gray-900">{getLastPaymentMethod()}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <IndianRupee className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Total Due:</dt>
                      <dd className="text-sm text-gray-900">₹{financialSummary.totalDue.toLocaleString('en-IN')}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <IndianRupee className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Amount Paid:</dt>
                      <dd className="text-sm text-gray-900">₹{financialSummary.amountPaid.toLocaleString('en-IN')}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Calendar className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Last Payment Date:</dt>
                      <dd className="text-sm text-gray-900">{getLastPaymentDate()}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>

            {/* Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Outstanding</p>
                    <p className="text-2xl font-bold text-red-600">₹{financialSummary.outstanding.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="p-3 bg-red-100 rounded-lg">
                    <TrendingDown className="w-6 h-6 text-red-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Amount Paid</p>
                    <p className="text-2xl font-bold text-green-600">₹{financialSummary.amountPaid.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="p-3 bg-green-100 rounded-lg">
                    <CheckCircle className="w-6 h-6 text-green-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Points Due</p>
                    <p className="text-2xl font-bold text-blue-600">{financialSummary.pointsDue}</p>
                  </div>
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <Percent className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
              </div>
            </div>

            {/* Info Message for Empty Ledger */}
            {ledgerEntries.length === 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-8">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-100 rounded-lg">
                    <FileText className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-blue-900">No Ledger Entries Found</h4>
                    <p className="text-blue-700 mt-1">
                      This dealer doesn't have any invoices or payments recorded yet. 
                      Ledger entries will appear here once invoices are created or payments are received.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Enhanced Filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold flex items-center gap-2">
                  <Filter className="w-5 h-5 text-indigo-600" />
                  Filter Ledger Entries
                </h3>
                <button
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  className="text-sm text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-1"
                >
                  {showAdvancedFilters ? 'Hide' : 'Show'} Advanced Filters
                  <Filter className="w-4 h-4" />
                </button>
              </div>

              {/* Basic Filters - Always Visible */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">From Date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">To Date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Transaction Type</label>
                  <select
                    value={filterTransactionType}
                    onChange={(e) => setFilterTransactionType(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                  >
                    <option value="All">All Types</option>
                    <option value="Invoice">Invoice</option>
                    <option value="Payment">Payment</option>
                    <option value="Credit Note">Credit Note</option>
                    <option value="Adjustment">Adjustment</option>
                    <option value="Advance Payment">Advance Payment</option>
                    <option value="Advance Adjustment">Advance Adjustment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                  >
                    <option value="All">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Settled">Settled</option>
                    <option value="Overdue">Overdue</option>
                  </select>
                </div>
              </div>

              {/* Advanced Filters - Collapsible */}
              {showAdvancedFilters && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4 pt-4 border-t border-gray-200">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Sales Type</label>
                    <select
                      value={filterSalesType}
                      onChange={(e) => setFilterSalesType(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                    >
                      <option value="All">All Sales Types</option>
                      <option value="Regular Sale">Regular Sale</option>
                      <option value="CD Sales">CD Sales</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Payment Method</label>
                    <select
                      value={filterPaymentMethod}
                      onChange={(e) => setFilterPaymentMethod(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                    >
                      <option value="All">All Methods</option>
                      <option value="Cash">Cash</option>
                      <option value="Cheque">Cheque</option>
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Credit Note">Credit Note</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Min Amount (₹)</label>
                    <input
                      type="number"
                      value={filterMinAmount}
                      onChange={(e) => setFilterMinAmount(e.target.value)}
                      placeholder="0"
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Max Amount (₹)</label>
                    <input
                      type="number"
                      value={filterMaxAmount}
                      onChange={(e) => setFilterMaxAmount(e.target.value)}
                      placeholder="No limit"
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-200">
                <button
                  onClick={handleClearAllFilters}
                  className="flex items-center gap-2 bg-gray-500 text-white px-4 py-2.5 rounded-lg hover:bg-gray-600 transition-colors text-sm font-medium"
                >
                  <X className="w-4 h-4" /> Clear All Filters
                </button>
                <button
                  onClick={handleDownloadPDF}
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
                >
                  <Download className="w-4 h-4" /> Download PDF
                </button>
                <button
                  onClick={handleOpenEmailModal}
                  className="flex items-center gap-2 bg-green-600 text-white px-4 py-2.5 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
                >
                  <Send className="w-4 h-4" /> Send Email
                </button>
                <div className="ml-auto flex items-center gap-2 text-sm text-gray-600">
                  <span className="font-medium">Showing:</span>
                  <span className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-full font-semibold">
                    {filteredLedger.length} {filteredLedger.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
              </div>
            </div>

            {/* Ledger Table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-xl font-semibold flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" />
                  Ledger Entries ({totalItems > 0 ? totalItems : filteredLedger.length})
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Invoice No.</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sales Type</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Credit Days</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Invoice Value</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Received</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Balance</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Payment Info</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Overdue By</th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {loading ? (
                      <tr>
                        <td colSpan="10" className="px-6 py-4 text-center text-sm text-gray-500">Loading ledger entries...</td>
                      </tr>
                    ) : filteredLedger.length === 0 ? (
                      <>
                        {openingBalance !== 0 && (
                          <tr className="bg-amber-50 font-semibold">
                            <td className="px-6 py-3 text-sm text-gray-800" colSpan="4">Opening Balance</td>
                            <td className="px-6 py-3 text-sm text-gray-800">{openingBalance > 0 ? `₹${openingBalance.toLocaleString('en-IN')}` : '-'}</td>
                            <td className="px-6 py-3 text-sm text-gray-800">{openingBalance < 0 ? `₹${Math.abs(openingBalance).toLocaleString('en-IN')}` : '-'}</td>
                            <td className="px-6 py-3 text-sm font-bold text-gray-900">₹{Math.abs(openingBalance).toLocaleString('en-IN')} {openingBalance >= 0 ? 'Dr' : 'Cr'}</td>
                            <td colSpan="3"></td>
                          </tr>
                        )}
                        <tr>
                          <td colSpan="10" className="px-6 py-4 text-center text-sm text-gray-500">
                            {selectedDealer ? 
                              `No invoices or payments recorded yet for ${selectedDealer.name}. Outstanding is from opening balance.` :
                              'No ledger entries found for the selected date range.'
                            }
                          </td>
                        </tr>
                      </>
                    ) : (
                      <>
                        {openingBalance !== 0 && (
                          <tr className="bg-amber-50 font-semibold">
                            <td className="px-6 py-3 text-sm text-gray-800" colSpan="4">Opening Balance</td>
                            <td className="px-6 py-3 text-sm text-gray-800">{openingBalance > 0 ? `₹${openingBalance.toLocaleString('en-IN')}` : '-'}</td>
                            <td className="px-6 py-3 text-sm text-gray-800">{openingBalance < 0 ? `₹${Math.abs(openingBalance).toLocaleString('en-IN')}` : '-'}</td>
                            <td className="px-6 py-3 text-sm font-bold text-gray-900">₹{Math.abs(openingBalance).toLocaleString('en-IN')} {openingBalance >= 0 ? 'Dr' : 'Cr'}</td>
                            <td colSpan="3"></td>
                          </tr>
                        )}
                        {filteredLedger.map((entry, index) => (
                        <tr key={entry._id || index} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {new Date(entry.entryDate).toLocaleDateString('en-IN')}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {entry.transactionType === 'Advance Payment' || entry.transactionType === 'Advance Adjustment' ? (
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                entry.transactionType === 'Advance Payment' 
                                  ? 'bg-purple-100 text-purple-800' 
                                  : 'bg-cyan-100 text-cyan-800'
                              }`}>
                                {entry.transactionType}
                              </span>
                            ) : entry.transactionType === 'Receipt' || entry.transactionType === 'Payment' || entry.transactionType === 'Contra' ? (
                              <div>
                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  entry.transactionType === 'Receipt' 
                                    ? 'bg-green-100 text-green-800' 
                                    : entry.transactionType === 'Payment'
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-blue-100 text-blue-800'
                                }`}>
                                  {entry.transactionType} Voucher
                                </span>
                                {entry.voucherNumber && (
                                  <div className="text-xs text-gray-600 mt-1">{entry.voucherNumber}</div>
                                )}
                              </div>
                            ) : entry.transactionType === 'Payment Allocation' ? (
                              <div>
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                                  Allocation
                                </span>
                                {entry.remarks && (
                                  <div className="text-xs text-gray-600 mt-1">{entry.remarks}</div>
                                )}
                                {entry.allocatedAmount && (
                                  <div className="text-xs font-semibold text-indigo-600 mt-1">
                                    ₹{entry.allocatedAmount.toLocaleString('en-IN')} allocated
                                  </div>
                                )}
                              </div>
                            ) : (
                              entry.invoiceNumber || entry.creditNoteNumber || '-'
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            {entry.salesType ? (
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                entry.salesType === 'CD Sales' 
                                  ? 'bg-purple-100 text-purple-800' 
                                  : entry.salesType === 'Regular Sale'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-gray-100 text-gray-800'
                              }`}>
                                {entry.salesType}
                              </span>
                            ) : (
                              <span className="text-gray-400">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {(() => {
                              // First check creditDaysApplied (this is what was actually used for this transaction)
                              if (entry.creditDaysApplied !== undefined && entry.creditDaysApplied !== null) {
                                return `${entry.creditDaysApplied} days`;
                              }
                              // Fall back to creditDays if creditDaysApplied is not set
                              if (entry.creditDays !== undefined && entry.creditDays !== null) {
                                return `${entry.creditDays} days`;
                              }
                              // If neither is set, show dash
                              return '-';
                            })()}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {entry.debitAmount > 0 ? `₹${entry.debitAmount.toLocaleString('en-IN')}` : '₹0'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 font-medium">
                            {entry.creditAmount > 0 ? `₹${entry.creditAmount.toLocaleString('en-IN')}` : '₹0'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-gray-900">
                            ₹{getRunningBalanceForEntry(index).toLocaleString('en-IN')}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {getPaymentInfo(entry)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600">
                            {calculateDueBy(entry, index)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex items-center gap-2">
                              {entry.invoiceNumber && entry.transactionType !== 'Payment Allocation' && (
                                <button
                                  onClick={() => handleViewInvoice(entry)}
                                  className="text-indigo-600 hover:text-indigo-900 p-1 rounded hover:bg-indigo-50 transition-colors"
                                  title="View Invoice"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              )}
                              {entry.paymentMethod && entry.transactionType !== 'Payment Allocation' && entry.transactionType !== 'Invoice' && (
                                <button
                                  onClick={() => handleViewPayment(entry)}
                                  className="text-green-600 hover:text-green-900 p-1 rounded hover:bg-green-50 transition-colors"
                                  title="View Payment Details"
                                >
                                  <CreditCard className="w-4 h-4" />
                                </button>
                              )}
                              {entry.invoiceNumber && getRunningBalanceForEntry(index) > 0 && entry.transactionType !== 'Payment Allocation' && (
                                <button
                                  onClick={() => handleViewAging(entry)}
                                  className="text-orange-600 hover:text-orange-900 p-1 rounded hover:bg-orange-50 transition-colors"
                                  title="Send Reminder"
                                >
                                  <Send className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                      </>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {pagination && pagination.totalPages > 1 && (
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
                  <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                    {/* Items per page selector */}
                    <div className="flex items-center gap-2">
                      <label className="text-sm text-gray-600">Show:</label>
                      <select
                        value={itemsPerPage}
                        onChange={(e) => handleItemsPerPageChange(parseInt(e.target.value))}
                        className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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

                    {/* Pagination buttons */}
                    <div className="flex items-center gap-1">
                      <button onClick={() => handlePageChange(1)} disabled={currentPage === 1}
                        className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="First page">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
                      </button>
                      <button onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1}
                        className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="Previous page">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                      </button>
                      
                      {/* Page numbers */}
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
                            <button key={pageNum} onClick={() => handlePageChange(pageNum)}
                              className={`px-3 py-1 border rounded-md ${currentPage === pageNum ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 hover:bg-gray-50'}`}>
                              {pageNum}
                            </button>
                          );
                        })}
                      </div>

                      <button onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === totalPages}
                        className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="Next page">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                      </button>
                      <button onClick={() => handlePageChange(totalPages)} disabled={currentPage === totalPages}
                        className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="Last page">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {filteredLedger.length > 0 && (
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-200">
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-gray-600">
                      Opening Balance: <span className="font-semibold">₹{openingBalance.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="text-sm text-gray-600">
                      Closing Balance: <span className="font-semibold">₹{closingBalance.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            {/* Summary strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <div style={{ background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)" }} className="rounded-xl p-4 text-white">
                <p className="text-xs opacity-85">Total Dealers</p>
                <p className="text-2xl font-bold">{dealers.length}</p>
              </div>
              <div style={{ background: "linear-gradient(135deg, #f5576c 0%, #f093fb 100%)" }} className="rounded-xl p-4 text-white">
                <p className="text-xs opacity-85">With Outstanding</p>
                <p className="text-2xl font-bold">{dealers.filter(d => (d.outstanding || 0) > 0.01).length}</p>
              </div>
              <div style={{ background: "linear-gradient(135deg, #11998e 0%, #38ef7d 100%)" }} className="rounded-xl p-4 text-white">
                <p className="text-xs opacity-85">Cleared</p>
                <p className="text-2xl font-bold">{dealers.filter(d => Math.abs(d.outstanding || 0) <= 0.01).length}</p>
              </div>
              <div style={{ background: "linear-gradient(135deg, #ee0979 0%, #ff6a00 100%)" }} className="rounded-xl p-4 text-white">
                <p className="text-xs opacity-85">Total Receivable</p>
                <p className="text-2xl font-bold">₹{totalOutstandingAll.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
              </div>
            </div>

            {/* Search + filters */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
              <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    value={listSearch}
                    onChange={(e) => { setListSearch(e.target.value); setListPage(1); }}
                    placeholder="Search dealers by name, code, phone..."
                    className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select value={listRegion} onChange={(e) => { setListRegion(e.target.value); setListPage(1); }}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500">
                    <option value="All">All Regions</option>
                    {listRegionOptions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <select value={listType} onChange={(e) => { setListType(e.target.value); setListPage(1); }}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500">
                    <option value="All">All Types</option>
                    {listTypeOptions.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <select value={listRoute} onChange={(e) => { setListRoute(e.target.value); setListPage(1); }}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500">
                    <option value="All">All Routes</option>
                    {listRouteOptions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <select value={listSalesExec} onChange={(e) => { setListSalesExec(e.target.value); setListPage(1); }}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500">
                    <option value="All">All Sales Execs</option>
                    {listSalesExecOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                  <select value={listOutstanding} onChange={(e) => { setListOutstanding(e.target.value); setListPage(1); }}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500">
                    <option value="All">All Balances</option>
                    <option value="Outstanding">Has Outstanding</option>
                    <option value="Cleared">Cleared</option>
                    <option value="Advance">Advance (we owe)</option>
                  </select>
                  {(listSearch || listRegion !== 'All' || listType !== 'All' || listRoute !== 'All' || listSalesExec !== 'All' || listOutstanding !== 'All') && (
                    <button
                      onClick={() => { setListSearch(''); setListRegion('All'); setListType('All'); setListRoute('All'); setListSalesExec('All'); setListOutstanding('All'); setListPage(1); }}
                      className="px-3 py-2.5 text-sm text-red-600 font-medium hover:bg-red-50 rounded-lg"
                    >
                      ✕ Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Dealer list table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Code</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Dealer Name</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Type</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Region</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Route</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Sales Exec</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Phone</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Outstanding</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {loading ? (
                      <tr><td colSpan="9" className="px-4 py-10 text-center text-sm text-gray-500">Loading dealers...</td></tr>
                    ) : pagedDealers.length === 0 ? (
                      <tr><td colSpan="9" className="px-4 py-10 text-center text-sm text-gray-500">No dealers match your filters.</td></tr>
                    ) : (
                      pagedDealers.map((dealer) => {
                        const out = dealer.outstanding || 0;
                        const regionName = typeof dealer.regionId === 'object' ? dealer.regionId?.name : dealer.regionId;
                        const routeName = typeof dealer.routeId === 'object' ? dealer.routeId?.name : dealer.routeId;
                        const salesExecName = typeof dealer.salesExecutiveId === 'object' ? dealer.salesExecutiveId?.name : dealer.salesExecutiveId;
                        return (
                          <tr key={dealer._id} onClick={() => handleDealerSelect(dealer)} className="hover:bg-indigo-50/50 cursor-pointer transition-colors">
                            <td className="px-4 py-3 text-sm font-medium text-gray-700">{dealer.code || 'N/A'}</td>
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{dealer.name}</td>
                            <td className="px-4 py-3 text-sm">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">{dealer.dealerType || 'N/A'}</span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">{regionName || 'N/A'}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{routeName || 'N/A'}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{salesExecName || 'N/A'}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{dealer.phone || 'N/A'}</td>
                            <td className="px-4 py-3 text-sm text-right font-semibold">
                              {Math.abs(out) <= 0.01 ? (
                                <span className="text-green-600">₹0</span>
                              ) : out > 0 ? (
                                <span className="text-red-600">₹{out.toLocaleString('en-IN')}</span>
                              ) : (
                                <span className="text-amber-600">₹{Math.abs(out).toLocaleString('en-IN')} adv</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <button onClick={(e) => { e.stopPropagation(); handleDealerSelect(dealer); }} className="text-indigo-600 hover:text-indigo-900 p-1 rounded hover:bg-indigo-100">
                                <Eye className="w-4 h-4 inline" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* List pagination */}
              {listFilteredDealers.length > listPageSize && (
                <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-sm">
                  <span className="text-gray-600">
                    Showing {(listPageSafe - 1) * listPageSize + 1}–{Math.min(listPageSafe * listPageSize, listFilteredDealers.length)} of {listFilteredDealers.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => setListPage((p) => Math.max(1, p - 1))} disabled={listPageSafe <= 1}
                      className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-40">Prev</button>
                    <span className="px-2 font-medium">{listPageSafe} / {listTotalPages}</span>
                    <button onClick={() => setListPage((p) => Math.min(listTotalPages, p + 1))} disabled={listPageSafe >= listTotalPages}
                      className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-100 disabled:opacity-40">Next</button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Invoice Modal */}
        {isInvoiceModalOpen && currentEntry && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-xl font-semibold text-gray-900">Invoice Details - {currentEntry.invoiceNumber}</h3>
                <div className="flex items-center gap-3">
                  {currentInvoice && (
                    <button
                      onClick={() => handleDownloadInvoicePDF(currentInvoice)}
                      className="flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Download PDF
                    </button>
                  )}
                  <button
                    onClick={closeInvoiceModal}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>
              <div className="p-6">
                {loadingInvoice ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
                      <p className="text-gray-600">Loading invoice details...</p>
                    </div>
                  </div>
                ) : currentInvoice ? (
                  <PrintableInvoice invoice={currentInvoice} entry={currentEntry} />
                ) : (
                  <div className="text-center py-12">
                    <p className="text-gray-600">Invoice details not available</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Payment Modal */}
        {isPaymentModalOpen && currentEntry && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200 flex justify-between items-center sticky top-0 bg-white z-10">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-100 rounded-lg">
                    <CreditCard className="w-6 h-6 text-green-600" />
                  </div>
                  <h3 className="text-xl font-semibold text-gray-900">Payment Details</h3>
                </div>
                <button
                  onClick={closePaymentModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                {currentEntry.paymentMethod ? (
                  <div className="space-y-6">
                    {/* Payment Summary Card */}
                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-6 border border-green-200">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-lg font-semibold text-gray-900">Payment Summary</h4>
                        <span className={`px-3 py-1 text-sm font-medium rounded-full ${
                          currentEntry.status === 'Settled' ? 'bg-green-100 text-green-800' :
                          currentEntry.status === 'Overdue' ? 'bg-red-100 text-red-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {currentEntry.status}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Payment Amount</p>
                          <p className="text-2xl font-bold text-gray-900">₹{(currentEntry.creditAmount || 0).toLocaleString('en-IN')}</p>
                        </div>
                        <div>
                          <p className="text-sm text-gray-600 mb-1">Payment Date</p>
                          <p className="text-lg font-semibold text-gray-900">{new Date(currentEntry.entryDate).toLocaleDateString('en-IN')}</p>
                        </div>
                      </div>
                    </div>

                    {/* Payment Method Details */}
                    <div className="bg-white rounded-lg border border-gray-200 p-6">
                      <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                        <CreditCard className="w-5 h-5 text-indigo-600" />
                        Payment Method Information
                      </h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
                          <div className="flex items-center gap-2">
                            <span className={`px-3 py-2 rounded-lg text-sm font-medium ${
                              currentEntry.paymentMethod === 'Cash' ? 'bg-green-100 text-green-800' :
                              currentEntry.paymentMethod === 'Cheque' ? 'bg-blue-100 text-blue-800' :
                              currentEntry.paymentMethod === 'UPI' ? 'bg-purple-100 text-purple-800' :
                              currentEntry.paymentMethod === 'Bank Transfer' ? 'bg-indigo-100 text-indigo-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {currentEntry.paymentMethod}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Cheque Details */}
                      {currentEntry.paymentMethod === 'Cheque' && currentEntry.chequeDetails && (
                        <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                          <h5 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-blue-600" />
                            Cheque Information
                          </h5>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">Cheque Number</label>
                              <p className="text-sm text-gray-900 font-mono bg-white px-3 py-2 rounded border border-gray-200">
                                {currentEntry.chequeDetails.chequeNo || 'N/A'}
                              </p>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name</label>
                              <p className="text-sm text-gray-900 bg-white px-3 py-2 rounded border border-gray-200">
                                {currentEntry.chequeDetails.bankName || 'N/A'}
                              </p>
                            </div>
                            {currentEntry.chequeDetails.chequeDate && (
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Cheque Date</label>
                                <p className="text-sm text-gray-900 bg-white px-3 py-2 rounded border border-gray-200">
                                  {new Date(currentEntry.chequeDetails.chequeDate).toLocaleDateString('en-IN')}
                                </p>
                              </div>
                            )}
                            {currentEntry.chequeDetails.clearDate && (
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Clear Date</label>
                                <p className="text-sm text-gray-900 bg-white px-3 py-2 rounded border border-gray-200">
                                  {new Date(currentEntry.chequeDetails.clearDate).toLocaleDateString('en-IN')}
                                </p>
                              </div>
                            )}
                            <div className="col-span-2">
                              <label className="block text-sm font-medium text-gray-700 mb-1">Cheque Status</label>
                              <span className={`inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium ${
                                currentEntry.chequeDetails.status === 'Cleared' ? 'bg-green-100 text-green-800' :
                                currentEntry.chequeDetails.status === 'Bounced' ? 'bg-red-100 text-red-800' :
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {currentEntry.chequeDetails.status === 'Cleared' && <CheckCircle className="w-4 h-4 mr-1" />}
                                {currentEntry.chequeDetails.status === 'Bounced' && <AlertCircle className="w-4 h-4 mr-1" />}
                                {currentEntry.chequeDetails.status === 'Pending' && <Clock className="w-4 h-4 mr-1" />}
                                {currentEntry.chequeDetails.status || 'Pending'}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* UPI Details */}
                      {currentEntry.paymentMethod === 'UPI' && currentEntry.upiDetails && (
                        <div className="mt-6 p-4 bg-purple-50 rounded-lg border border-purple-200">
                          <h5 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-purple-600" />
                            UPI Transaction Details
                          </h5>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">UPI ID</label>
                              <p className="text-sm text-gray-900 font-mono bg-white px-3 py-2 rounded border border-gray-200">
                                {currentEntry.upiDetails.upiId || 'N/A'}
                              </p>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">Transaction ID</label>
                              <p className="text-sm text-gray-900 font-mono bg-white px-3 py-2 rounded border border-gray-200">
                                {currentEntry.upiDetails.transactionId || 'N/A'}
                              </p>
                            </div>
                            {currentEntry.upiDetails.referenceNo && (
                              <div className="col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">Reference Number</label>
                                <p className="text-sm text-gray-900 font-mono bg-white px-3 py-2 rounded border border-gray-200">
                                  {currentEntry.upiDetails.referenceNo}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Bank Transfer Details */}
                      {currentEntry.paymentMethod === 'Bank Transfer' && currentEntry.bankTransferDetails && (
                        <div className="mt-6 p-4 bg-indigo-50 rounded-lg border border-indigo-200">
                          <h5 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                            <Briefcase className="w-4 h-4 text-indigo-600" />
                            Bank Transfer Details
                          </h5>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name</label>
                              <p className="text-sm text-gray-900 bg-white px-3 py-2 rounded border border-gray-200">
                                {currentEntry.bankTransferDetails.bankName || 'N/A'}
                              </p>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
                              <p className="text-sm text-gray-900 font-mono bg-white px-3 py-2 rounded border border-gray-200">
                                {currentEntry.bankTransferDetails.accountNumber || 'N/A'}
                              </p>
                            </div>
                            {currentEntry.bankTransferDetails.transactionId && (
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Transaction ID</label>
                                <p className="text-sm text-gray-900 font-mono bg-white px-3 py-2 rounded border border-gray-200">
                                  {currentEntry.bankTransferDetails.transactionId}
                                </p>
                              </div>
                            )}
                            {currentEntry.bankTransferDetails.referenceNo && (
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Reference Number</label>
                                <p className="text-sm text-gray-900 font-mono bg-white px-3 py-2 rounded border border-gray-200">
                                  {currentEntry.bankTransferDetails.referenceNo}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Cash Payment */}
                      {currentEntry.paymentMethod === 'Cash' && (
                        <div className="mt-6 p-4 bg-green-50 rounded-lg border border-green-200">
                          <h5 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                            <IndianRupee className="w-4 h-4 text-green-600" />
                            Cash Payment
                          </h5>
                          <p className="text-sm text-gray-600">Payment received in cash</p>
                        </div>
                      )}
                    </div>

                    {/* Additional Information */}
                    {(currentEntry.description || currentEntry.remarks) && (
                      <div className="bg-gray-50 rounded-lg border border-gray-200 p-6">
                        <h4 className="text-lg font-semibold text-gray-900 mb-4">Additional Information</h4>
                        {currentEntry.description && (
                          <div className="mb-3">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                            <p className="text-sm text-gray-900">{currentEntry.description}</p>
                          </div>
                        )}
                        {currentEntry.remarks && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                            <p className="text-sm text-gray-900">{currentEntry.remarks}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Transaction Details */}
                    <div className="bg-white rounded-lg border border-gray-200 p-6">
                      <h4 className="text-lg font-semibold text-gray-900 mb-4">Transaction Details</h4>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Transaction Type</label>
                          <p className="text-sm text-gray-900">{currentEntry.transactionType || 'Payment'}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Entry Date</label>
                          <p className="text-sm text-gray-900">{new Date(currentEntry.entryDate).toLocaleDateString('en-IN')}</p>
                        </div>
                        {currentEntry.invoiceNumber && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Related Invoice</label>
                            <p className="text-sm text-gray-900 font-mono">{currentEntry.invoiceNumber}</p>
                          </div>
                        )}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Running Balance</label>
                          <p className="text-sm text-gray-900 font-semibold">₹{(currentEntry.runningBalance || 0).toLocaleString('en-IN')}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500 text-lg">No payment details available for this entry.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Aging Modal */}
        {isAgingModalOpen && currentEntry && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-md w-full">
              <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-xl font-semibold text-gray-900">Send Reminder</h3>
                <button
                  onClick={closeAgingModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                <div className="mb-6">
                  <h4 className="text-lg font-medium text-gray-900 mb-2">Invoice: {currentEntry.invoiceNumber}</h4>
                  <p className="text-sm text-gray-600">Outstanding Amount: ₹{(getRunningBalanceForEntry(filteredLedger.indexOf(currentEntry)) || 0).toLocaleString('en-IN')}</p>
                  <p className="text-sm text-gray-600">Overdue by: {calculateDueBy(currentEntry)}</p>
                </div>
                
                <div className="space-y-3 mb-6">
                  <h5 className="text-sm font-medium text-gray-700">Select reminder method:</h5>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={reminderOptions.sms}
                      onChange={() => handleReminderOptionChange('sms')}
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">SMS</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={reminderOptions.whatsapp}
                      onChange={() => handleReminderOptionChange('whatsapp')}
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">WhatsApp</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={reminderOptions.email}
                      onChange={() => handleReminderOptionChange('email')}
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="ml-2 text-sm text-gray-700">Email</span>
                  </label>
                </div>
                
                <div className="flex gap-3">
                  <button
                    onClick={closeAgingModal}
                    className="flex-1 px-4 py-2 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSendReminder}
                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    Send Reminder
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Email Modal */}
        {showEmailModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h3 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                  <Send className="w-6 h-6 text-indigo-600" />
                  Send Ledger Statement via Email
                </h3>
                <button
                  onClick={() => setShowEmailModal(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6">
                {/* Dealer Info */}
                <div className="bg-indigo-50 rounded-lg p-4 mb-6">
                  <h4 className="font-semibold text-indigo-900 mb-2">Dealer Information</h4>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-indigo-700 font-medium">Name:</span>
                      <span className="ml-2 text-indigo-900">{selectedDealer?.name}</span>
                    </div>
                    <div>
                      <span className="text-indigo-700 font-medium">Code:</span>
                      <span className="ml-2 text-indigo-900">{selectedDealer?.code}</span>
                    </div>
                    <div>
                      <span className="text-indigo-700 font-medium">Period:</span>
                      <span className="ml-2 text-indigo-900">
                        {fromDate ? new Date(fromDate).toLocaleDateString('en-IN') : 'Beginning'} to {toDate ? new Date(toDate).toLocaleDateString('en-IN') : 'Current'}
                      </span>
                    </div>
                    <div>
                      <span className="text-indigo-700 font-medium">Outstanding:</span>
                      <span className="ml-2 text-indigo-900 font-semibold">₹{financialSummary.outstanding.toLocaleString('en-IN')}</span>
                    </div>
                  </div>
                </div>

                {/* Email Form */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email To <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={emailFormData.emailTo}
                      onChange={(e) => setEmailFormData({ ...emailFormData, emailTo: e.target.value })}
                      placeholder="dealer@example.com"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Subject
                    </label>
                    <input
                      type="text"
                      value={emailFormData.subject}
                      onChange={(e) => setEmailFormData({ ...emailFormData, subject: e.target.value })}
                      placeholder="Dealer Ledger Statement"
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Message
                    </label>
                    <textarea
                      value={emailFormData.message}
                      onChange={(e) => setEmailFormData({ ...emailFormData, message: e.target.value })}
                      placeholder="Enter your message here..."
                      rows={6}
                      className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                    />
                  </div>

                  {/* Info Box */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <FileText className="w-5 h-5 text-blue-600 mt-0.5" />
                      <div className="text-sm text-blue-800">
                        <p className="font-medium mb-1">What will be sent:</p>
                        <ul className="list-disc list-inside space-y-1 text-blue-700">
                          <li>Complete ledger statement as PDF attachment</li>
                          <li>Opening and closing balance for the period</li>
                          <li>All invoices and payments with details</li>
                          <li>Professional company branding</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="sticky bottom-0 bg-gray-50 px-6 py-4 flex items-center justify-end gap-3 border-t border-gray-200">
                <button
                  onClick={() => setShowEmailModal(false)}
                  className="px-6 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
                  disabled={sendingEmail}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSendEmail}
                  disabled={sendingEmail || !emailFormData.emailTo}
                  className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {sendingEmail ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Send Ledger
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};

export default DealerLedger;