import React, { useState, useEffect, useRef } from 'react';
import { 
  Building2, DollarSign, Percent, Clock,
  Eye, Calendar, CreditCard, Search,
  Filter, AlertCircle, CheckCircle, TrendingDown, Download,
  User, Phone, Mail, MapPin, FileText, Briefcase, IndianRupee, X
} from 'lucide-react';
import jsPDF from 'jspdf';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useAuth } from '../Context/AuthContext';
import apiService from '../services/api';
import { logDownload } from '../utils/downloadLogger.js';
import { useTallyShortcuts } from '../hooks/useTallyShortcuts.js';

const SupplierLedger = () => {
  const { user } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [ledgerEntries, setLedgerEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [pagination, setPagination] = useState(null);
  
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [currentEntry, setCurrentEntry] = useState(null);
  
  // Search functionality states
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [filteredSuppliers, setFilteredSuppliers] = useState([]);
  const searchRef = useRef(null);
  const supplierSearchInputRef = useRef(null);

  useTallyShortcuts({
    onSearch: () => {
      supplierSearchInputRef.current?.focus();
      supplierSearchInputRef.current?.select();
    },
    onRefresh: () => {
      loadSuppliers();
      if (selectedSupplierId) loadLedgerEntries(selectedSupplierId, currentPage);
    },
    onEscape: () => {
      if (isInvoiceModalOpen) setIsInvoiceModalOpen(false);
      else if (isPaymentModalOpen) setIsPaymentModalOpen(false);
      else setIsDropdownOpen(false);
    },
  });

  // Supplier list (landing) filter states
  const [listSearch, setListSearch] = useState('');
  const [listCategory, setListCategory] = useState('All');
  const [listOutstanding, setListOutstanding] = useState('All');
  const [listPage, setListPage] = useState(1);
  const listPageSize = 15;

  // Calculate outstanding amount for a supplier
  const calculateSupplierOutstanding = async (supplierId) => {
    try {
      const response = await apiService.getSupplierLedgerBySupplier(supplierId, { limit: 1000 });
      if (response && response.success && response.data && response.data.entries) {
        const entries = response.data.entries;
        let runningBalance = 0;
        entries.forEach(entry => {
          runningBalance += (entry.debitAmount || 0);
          runningBalance -= (entry.creditAmount || 0);
        });
        return runningBalance;
      }
      return 0;
    } catch (error) {
      console.error('Error calculating outstanding for supplier:', supplierId, error);
      return 0;
    }
  };

  // Load suppliers from API with outstanding amounts
  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const response = await apiService.getSuppliers({ limit: 1000 });
      if (response && response.success) {
        const suppliers = response.data || [];
        
        // Calculate outstanding amounts for each supplier
        const suppliersWithOutstanding = await Promise.all(
          suppliers.map(async (supplier) => {
            const outstanding = await calculateSupplierOutstanding(supplier._id);
            return { ...supplier, outstanding };
          })
        );
        
        setSuppliers(suppliersWithOutstanding);
        setFilteredSuppliers(suppliersWithOutstanding);
      } else {
        console.log("Suppliers API failed:", response);
        setSuppliers([]);
        setFilteredSuppliers([]);
      }
    } catch (error) {
      console.error('Error loading suppliers:', error);
      setError('Failed to load suppliers');
      toast.error('Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  // Load ledger entries for selected supplier
  const loadLedgerEntries = async (supplierId, page = 1) => {
    if (!supplierId) return;
    
    try {
      setLoading(true);
      const params = {
        page: page,
        limit: itemsPerPage,
        sortBy: 'entryDate',
        sortOrder: 'asc'
      };
      if (fromDate) params.startDate = fromDate;
      if (toDate) params.endDate = toDate;
      
      const response = await apiService.getSupplierLedgerBySupplier(supplierId, params);
      if (response && response.success) {
        // The backend returns data nested under 'data' property
        setSelectedSupplier(response.data.supplier);
        setLedgerEntries(response.data.entries || []);
        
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
    loadSuppliers();
  }, []);

  useEffect(() => {
    if (selectedSupplierId) {
      setCurrentPage(1); // Reset to first page when supplier or dates change
      loadLedgerEntries(selectedSupplierId, 1);
    } else {
      setSelectedSupplier(null);
      setLedgerEntries([]);
      setPagination(null);
      setCurrentPage(1);
      setTotalPages(1);
      setTotalItems(0);
    }
  }, [selectedSupplierId, fromDate, toDate]); // Reload ledger when dates change

  // Pagination handlers
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      setCurrentPage(page);
      loadLedgerEntries(selectedSupplierId, page);
    }
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
    loadLedgerEntries(selectedSupplierId, 1);
  };

  // Filter suppliers based on search query
  const handleSearchChange = (query) => {
    setSearchQuery(query);
    if (query.trim() === '') {
      setFilteredSuppliers(suppliers);
    } else {
      const filtered = suppliers.filter(supplier => 
        (supplier.name?.toLowerCase().includes(query.toLowerCase())) || 
        (supplier.code?.toLowerCase().includes(query.toLowerCase()))
      );
      setFilteredSuppliers(filtered);
      
      // Auto-select if only one supplier matches exactly
      if (filtered.length === 1) {
        const exactMatch = filtered.find(supplier => 
          supplier.name?.toLowerCase() === query.toLowerCase() ||
          supplier.code?.toLowerCase() === query.toLowerCase()
        );
        if (exactMatch) {
          handleSupplierSelect(exactMatch);
          return;
        }
      }
    }
    setIsDropdownOpen(true);
  };

  // Handle supplier selection
  const handleSupplierSelect = (supplier) => {
    setSelectedSupplierId(supplier._id);
    setSearchQuery(`${supplier.code || ''} - ${supplier.name}`);
    setIsDropdownOpen(false);
  };

  // Clear supplier selection
  const handleClearSelection = () => {
    setSelectedSupplierId('');
    setSearchQuery('');
    setFilteredSuppliers(suppliers);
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

  const allLedgerEntries = ledgerEntries.sort((a, b) => new Date(a.entryDate) - new Date(b.entryDate)) || [];

  const filteredLedger = allLedgerEntries
    .filter(entry => 
      (!fromDate || new Date(entry.entryDate) >= new Date(fromDate)) && 
      (!toDate || new Date(entry.entryDate) <= new Date(toDate))
    ) || [];

  const calculateOpeningBalance = () => {
    if (!fromDate) {
      return 0;
    }
    
    const previousEntries = allLedgerEntries.filter(entry => new Date(entry.entryDate) < new Date(fromDate));
    
    if (previousEntries.length === 0) {
      return 0;
    }
    
    let runningBalance = 0;
    previousEntries.forEach(entry => {
      runningBalance += (entry.debitAmount || 0);
      runningBalance -= (entry.creditAmount || 0);
    });
    
    return runningBalance;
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
    const totalPurchase = ledgerEntries.reduce((sum, entry) => sum + (entry.debitAmount || 0), 0);
    
    // Calculate overdue amount (invoices that are past due date)
    const today = new Date();
    const overdueAmount = ledgerEntries.reduce((sum, entry) => {
      if (entry.transactionType === 'Invoice' && entry.dueDate) {
        const dueDate = new Date(entry.dueDate);
        if (dueDate < today && entry.debitAmount > 0) {
          // Check if this invoice has been fully paid
          const invoicePayments = ledgerEntries.filter(e => 
            e.transactionType === 'Payment' && e.invoice === entry.invoice
          );
          const paidAmount = invoicePayments.reduce((pSum, p) => pSum + (p.creditAmount || 0), 0);
          const remainingAmount = entry.debitAmount - paidAmount;
          if (remainingAmount > 0) {
            return sum + remainingAmount;
          }
        }
      }
      return sum;
    }, 0);
    
    return { totalDue, amountPaid, outstanding, totalPurchase, overdueAmount };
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
    if (!entry.paymentMethod) return '-';
    
    let info = entry.paymentMethod.charAt(0).toUpperCase() + entry.paymentMethod.slice(1);
    
    if (entry.paymentMethod === 'Cheque' && entry.chequeDetails) {
      const { chequeNo, bankName, status, clearDate } = entry.chequeDetails;
      info += ` #${chequeNo || ''} (${bankName || ''})`;
      if (status === 'Bounced') {
        info += ` (Bounced)`;
      } else if (status === 'Cleared' && clearDate) {
        info += ` (Cleared: ${new Date(clearDate).toLocaleDateString('en-IN')})`;
      }
    } else if (entry.paymentMethod === 'UPI' && entry.upiDetails) {
      info += ` (${entry.upiDetails.upiId || ''})`;
    } else if (entry.paymentMethod === 'Bank Transfer' && entry.bankTransferDetails) {
      info += ` (${entry.bankTransferDetails.bankName || ''})`;
    }
    
    return info;
  };

  // Get last payment method from ledger entries
  const getLastPaymentMethod = () => {
    // Find the most recent payment entry (credit amount > 0)
    const paymentEntries = ledgerEntries
      .filter(entry => entry.creditAmount > 0 && entry.paymentMethod)
      .sort((a, b) => new Date(b.entryDate) - new Date(a.entryDate));
    
    if (paymentEntries.length === 0) {
      return <span className="px-2 py-1 rounded text-sm bg-gray-100 text-gray-800">-</span>;
    }
    
    const lastPayment = paymentEntries[0];
    const paymentMethod = lastPayment.paymentMethod;
    
    let displayText = paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1);
    let statusClass = 'bg-blue-100 text-blue-800';
    let icon = <CreditCard className="w-5 h-5" />;
    
    if (paymentMethod === 'Cheque' && lastPayment.chequeDetails) {
      const { chequeNo, bankName, status } = lastPayment.chequeDetails;
      displayText = `Cheque #${chequeNo || ''} (${bankName || ''})`;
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
      displayText = `UPI (${lastPayment.upiDetails.upiId || ''})`;
      statusClass = 'bg-purple-100 text-purple-800';
    } else if (paymentMethod === 'Bank Transfer' && lastPayment.bankTransferDetails) {
      displayText = `Bank Transfer (${lastPayment.bankTransferDetails.bankName || ''})`;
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
      return '-';
    }
    
    return new Date(paymentEntries[0].entryDate).toLocaleDateString('en-IN');
  };

  const handleViewInvoice = async (entry) => {
    setCurrentEntry(entry);
    setIsInvoiceModalOpen(true);
    
    // Fetch actual invoice data if invoice ID is available
    if (entry.invoice) {
      try {
        const response = await apiService.getSupplierInvoice(entry.invoice._id || entry.invoice);
        if (response.success && response.supplierInvoice) {
          setCurrentEntry({ ...entry, invoiceData: response.supplierInvoice });
        }
      } catch (error) {
        console.error("Error fetching invoice details:", error);
      }
    }
  };

  const handleViewPayment = (entry) => {
    setCurrentEntry(entry);
    setIsPaymentModalOpen(true);
  };

  const closeInvoiceModal = () => {
    setIsInvoiceModalOpen(false);
    setCurrentEntry(null);
  };

  const closePaymentModal = () => {
    setIsPaymentModalOpen(false);
    setCurrentEntry(null);
  };

  const handleDownloadPDF = async () => {
    if (!selectedSupplier) {
      toast.error('Please select a supplier first');
      return;
    }

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      
      try {
        const imgData = '/logo.jpeg';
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
      doc.text('SUPPLIER LEDGER', pageWidth - 15, 20, { align: 'right' });
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text(`Date: ${fromDate || 'All'} to ${toDate || 'All'}`, pageWidth - 15, 28, { align: 'right' });
      doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')}`, pageWidth - 15, 35, { align: 'right' });
      
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text('Supplier Ledger Summary', 15, 65);
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text(`Supplier: ${selectedSupplier.name} (${selectedSupplier.code})`, 15, 75);
      doc.text(`Period: ${fromDate || 'All'} to ${toDate || 'All'}`, 15, 82);
      
      let y = 100;
      
      doc.setFillColor(240, 240, 240);
      doc.rect(15, y, pageWidth - 30, 12, 'F');
      doc.setFont(undefined, 'bold');
      doc.setFontSize(10);
      
      doc.text('Date', 20, y + 8);
      doc.text('Invoice No.', 55, y + 8);
      doc.text('Invoice Value', 95, y + 8);
      doc.text('Payment Made', 135, y + 8);
      doc.text('Balance', pageWidth - 25, y + 8, { align: 'right' });
      
      y += 15;
      
      doc.setFont(undefined, 'normal');
      let runningBalance = openingBalance;
      
      filteredLedger.forEach((entry, index) => {
        runningBalance += (entry.debitAmount || 0) - (entry.creditAmount || 0);
        
        doc.text(new Date(entry.entryDate).toLocaleDateString('en-IN'), 20, y);
        doc.text(entry.invoiceNumber || entry.debitNoteNumber || '-', 55, y);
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
      const fileName = `supplier_ledger_${selectedSupplier.code}_${new Date().toISOString().slice(0, 10)}.pdf`;
      
      // Save the PDF
      doc.save(fileName);
      
      // Log the download
      await logDownload(
        'Supplier Ledger',
        `Supplier Ledger - ${selectedSupplier.name}`,
        'PDF',
        pdfBlob.size,
        {
          filters: {
            supplier: selectedSupplier.name,
            supplierCode: selectedSupplier.code,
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

  const PrintableInvoice = ({ entry }) => (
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
            <p>Date: {new Date(entry.entryDate).toLocaleDateString('en-IN')}</p>
            <p>Invoice No: {entry.invoiceNumber}</p>
          </div>
        </div>
      </div>

      <div className="border-t border-b border-gray-300 py-4 my-6">
        <div className="grid grid-cols-2 gap-8">
          <div>
            <h3 className="font-semibold text-gray-800 mb-2">Bill To:</h3>
            <div className="text-sm text-gray-700">
              <p className="font-medium">{selectedSupplier?.name || ''}</p>
              <p>{selectedSupplier?.address || ''}</p>
              <p>GSTIN: {selectedSupplier?.gstin || ''}</p>
              <p>Phone: {selectedSupplier?.phone || ''}</p>
              <p>Email: {selectedSupplier?.email || ''}</p>
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-gray-800 mb-2">Ship To:</h3>
            <div className="text-sm text-gray-700">
              <p className="font-medium">{selectedSupplier?.name || ''}</p>
              <p>{selectedSupplier?.address || ''}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mb-8">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700">S. No.</th>
              <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700">Description of Goods</th>
              <th className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700">HSN/SAC</th>
              <th className="border border-gray-300 px-4 py-3 text-center text-sm font-medium text-gray-700">Qty</th>
              <th className="border border-gray-300 px-4 py-3 text-right text-sm font-medium text-gray-700">Rate (₹)</th>
              <th className="border border-gray-300 px-4 py-3 text-right text-sm font-medium text-gray-700">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {entry.invoiceDetails && entry.invoiceDetails.length > 0 ? (
              entry.invoiceDetails.map((item, index) => (
                <tr key={index}>
                  <td className="border border-gray-300 px-4 py-3 text-sm">{index + 1}</td>
                  <td className="border border-gray-300 px-4 py-3 text-sm">
                    <div className="font-medium">{item.item}</div>
                    <div className="text-gray-600 text-xs">{item.description}</div>
                  </td>
                  <td className="border border-gray-300 px-4 py-3 text-sm">{item.hsnSac || ''}</td>
                  <td className="border border-gray-300 px-4 py-3 text-sm text-center">{item.qty}</td>
                  <td className="border border-gray-300 px-4 py-3 text-sm text-right">₹{(item.price || 0).toLocaleString('en-IN')}</td>
                  <td className="border border-gray-300 px-4 py-3 text-sm text-right">₹{((item.qty || 0) * (item.price || 0)).toLocaleString('en-IN')}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td className="border border-gray-300 px-4 py-3 text-sm">1</td>
                <td className="border border-gray-300 px-4 py-3 text-sm">Services/Products</td>
                <td className="border border-gray-300 px-4 py-3 text-sm">-</td>
                <td className="border border-gray-300 px-4 py-3 text-sm text-center">1</td>
                <td className="border border-gray-300 px-4 py-3 text-sm text-right">₹{(entry.debitAmount || 0).toLocaleString('en-IN')}</td>
                <td className="border border-gray-300 px-4 py-3 text-sm text-right">₹{(entry.debitAmount || 0).toLocaleString('en-IN')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end mb-8">
        <div className="w-64">
          <div className="flex justify-between py-2 border-b border-gray-300">
            <span className="text-sm font-medium">Subtotal:</span>
            <span className="text-sm">₹{(entry.debitAmount || 0).toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-gray-300">
            <span className="text-sm font-medium">CGST @9%:</span>
            <span className="text-sm">₹{((entry.debitAmount || 0) * 0.09).toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-gray-300">
            <span className="text-sm font-medium">SGST @9%:</span>
            <span className="text-sm">₹{((entry.debitAmount || 0) * 0.09).toLocaleString('en-IN')}</span>
          </div>
          <div className="flex justify-between py-3 border-t-2 border-gray-400 font-bold">
            <span>Grand Total:</span>
            <span>₹{((entry.debitAmount || 0) * 1.18).toLocaleString('en-IN')}</span>
          </div>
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
          <ul className="text-sm text-gray-600 list-disc pl-5 space-y-1">
            <li>Goods once sold will not be taken back.</li>
            <li>Payment due within {entry.creditDays || 0} days.</li>
            <li>Subject to Delhi Jurisdiction.</li>
          </ul>
        </div>
      </div>

      <div className="text-center mt-12 pt-6 border-t border-gray-300">
        <p className="text-sm text-gray-600">Thank you for your business!</p>
      </div>
    </div>
  );

  // ── Supplier list (landing) computed values ────────────────────────────
  const listCategoryOptions = Array.from(
    new Set(suppliers.map((s) => s.category).filter(Boolean))
  ).sort();

  const listFilteredSuppliers = suppliers.filter((s) => {
    const q = listSearch.trim().toLowerCase();
    if (q) {
      const hit =
        s.name?.toLowerCase().includes(q) ||
        s.code?.toLowerCase().includes(q) ||
        s.phone?.toLowerCase().includes(q) ||
        s.contactPerson?.toLowerCase().includes(q) ||
        s.gstin?.toLowerCase().includes(q);
      if (!hit) return false;
    }
    if (listCategory !== 'All' && s.category !== listCategory) return false;
    if (listOutstanding !== 'All') {
      const out = s.outstanding || 0;
      if (listOutstanding === 'Payable' && !(out > 0.01)) return false;
      if (listOutstanding === 'Cleared' && Math.abs(out) > 0.01) return false;
      if (listOutstanding === 'Advance' && !(out < -0.01)) return false;
    }
    return true;
  });

  const listTotalPages = Math.max(1, Math.ceil(listFilteredSuppliers.length / listPageSize));
  const listPageSafe = Math.min(listPage, listTotalPages);
  const pagedSuppliers = listFilteredSuppliers.slice((listPageSafe - 1) * listPageSize, listPageSafe * listPageSize);
  const totalPayableAll = suppliers.reduce((s, x) => s + Math.max(0, x.outstanding || 0), 0);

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
                <h1 className="text-3xl font-bold text-gray-900">Supplier Ledger</h1>
                <p className="text-gray-600 mt-1">Select a supplier to view details</p>
              </div>
            </div>
          </div>
        </div>

        {selectedSupplier ? (
          <>
            {/* Back to list + quick switch search */}
            <div className="flex flex-col md:flex-row md:items-center gap-3 mb-6">
              <button
                onClick={handleClearSelection}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 shadow-sm w-fit"
              >
                ← Back to Suppliers
              </button>
              <div className="flex-1 relative" ref={searchRef}>
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  ref={supplierSearchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => setIsDropdownOpen(true)}
                  placeholder="Switch supplier — search by name or code..."
                  className="w-full pl-10 pr-10 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                />
                {selectedSupplierId && (
                  <button onClick={handleClearSelection} className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                )}
                {isDropdownOpen && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    {filteredSuppliers.length === 0 ? (
                      <div className="px-4 py-3 text-gray-500 text-sm">No suppliers found</div>
                    ) : (
                      filteredSuppliers.map(supplier => (
                        <button
                          key={supplier._id}
                          onClick={() => handleSupplierSelect(supplier)}
                          className={`w-full text-left px-4 py-3 hover:bg-indigo-50 border-b border-gray-100 last:border-b-0 transition-colors ${
                            selectedSupplierId === supplier._id ? 'bg-indigo-50 text-indigo-700' : 'text-gray-900'
                          }`}
                        >
                          <div className="font-medium">{supplier.code || ''} - {supplier.name}</div>
                          <div className="text-xs text-gray-500 mt-1">
                            {supplier.category || ''} • {supplier.phone || ''} • Outstanding: ₹{(supplier.outstanding || 0).toLocaleString('en-IN')}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Supplier Details */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-8">
              <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-indigo-600" />
                Supplier Details
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <h4 className="text-lg font-medium mb-4 text-gray-800">Basic Information</h4>
                  <dl className="space-y-3">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Name:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.name || ''}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Code:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.code || ''}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">GSTIN:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.gstin || ''}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Briefcase className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Category:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.category || ''}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <MapPin className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Address:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.address || ''}</dd>
                    </div>
                  </dl>
                </div>
                <div>
                  <h4 className="text-lg font-medium mb-4 text-gray-800">Contact Information</h4>
                  <dl className="space-y-3">
                    <div className="flex items-center gap-3">
                      <User className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Contact Person:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.contactPerson || ''}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Phone Number:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.phone || ''}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Phone className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Alternative Number:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.altPhone || ''}</dd>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="w-5 h-5 text-gray-500" />
                      <dt className="text-sm font-medium text-gray-600">Email:</dt>
                      <dd className="text-sm text-gray-900">{selectedSupplier?.email || ''}</dd>
                    </div>
                  </dl>
                </div>
                <div>
                  <h4 className="text-lg font-medium mb-4 text-gray-800">Financial Information</h4>
                  <dl className="space-y-3">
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
                    <p className="text-sm font-medium text-gray-600">Total Purchase</p>
                    <p className="text-2xl font-bold text-blue-600">₹{financialSummary.totalPurchase.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="p-3 bg-blue-100 rounded-lg">
                    <DollarSign className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600">Overdue By</p>
                    <p className="text-2xl font-bold text-orange-600">₹{financialSummary.overdueAmount.toLocaleString('en-IN')}</p>
                  </div>
                  <div className="p-3 bg-orange-100 rounded-lg">
                    <AlertCircle className="w-6 h-6 text-orange-600" />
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
                      This supplier doesn't have any invoices or payments recorded yet. 
                      Ledger entries will appear here once invoices are created or payments are made.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Date Filter */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8">
              <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                <Filter className="w-5 h-5 text-indigo-600" />
                Filter Ledger Entries
              </h3>
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">From Date</label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">To Date</label>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">&nbsp;</label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        setFromDate('');
                        setToDate('');
                      }}
                      className="flex items-center gap-2 bg-gray-500 text-white px-4 py-3 rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      <X className="w-5 h-5" /> Clear Filter
                    </button>
                    <button
                      onClick={handleDownloadPDF}
                      className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-3 rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      <Download className="w-5 h-5" /> Download PDF
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Ledger Table - Tally Style */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-xl font-semibold flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" />
                  Ledger Entries ({totalItems > 0 ? totalItems : filteredLedger.length})
                </h3>
                <button
                  onClick={handleDownloadPDF}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className="bg-indigo-50 border-b-2 border-indigo-200">
                      <th className="px-4 py-3 text-left text-xs font-bold text-indigo-800 uppercase tracking-wider w-28">Date</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-indigo-800 uppercase tracking-wider">Particulars</th>
                      <th className="px-4 py-3 text-center text-xs font-bold text-indigo-800 uppercase tracking-wider w-28">Vch Type</th>
                      <th className="px-4 py-3 text-left text-xs font-bold text-indigo-800 uppercase tracking-wider w-32">Vch No.</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-indigo-800 uppercase tracking-wider w-36">Debit (Dr)</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-indigo-800 uppercase tracking-wider w-36">Credit (Cr)</th>
                      <th className="px-4 py-3 text-right text-xs font-bold text-indigo-800 uppercase tracking-wider w-40">Balance</th>
                      <th className="px-4 py-3 text-center text-xs font-bold text-indigo-800 uppercase tracking-wider w-16">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {/* Opening Balance Row */}
                    <tr className="bg-yellow-50 font-medium">
                      <td className="px-4 py-3 text-sm text-gray-700">{fromDate ? new Date(fromDate).toLocaleDateString('en-IN') : '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 font-semibold" colSpan="3">Opening Balance</td>
                      <td className="px-4 py-3 text-sm text-right text-gray-700">
                        {openingBalance > 0 ? `₹${openingBalance.toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-gray-700">
                        {openingBalance < 0 ? `₹${Math.abs(openingBalance).toLocaleString('en-IN')}` : '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-bold text-gray-900">
                        ₹{Math.abs(openingBalance).toLocaleString('en-IN')} {openingBalance >= 0 ? 'Dr' : 'Cr'}
                      </td>
                      <td className="px-4 py-3"></td>
                    </tr>

                    {loading ? (
                      <tr>
                        <td colSpan="8" className="px-6 py-8 text-center text-sm text-gray-500">Loading ledger entries...</td>
                      </tr>
                    ) : filteredLedger.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="px-6 py-8 text-center text-sm text-gray-500">
                          {selectedSupplier ? 
                            `No ledger entries found for ${selectedSupplier.name}. Entries appear here when invoices are approved or payments are made.` :
                            'No ledger entries found for the selected date range.'
                          }
                        </td>
                      </tr>
                    ) : (
                      filteredLedger.map((entry, index) => {
                        const balance = getRunningBalanceForEntry(index);
                        const isInvoice = entry.transactionType === 'Invoice';
                        const isPayment = entry.transactionType === 'Payment';
                        const isDebitNote = entry.transactionType === 'Debit Note';
                        
                        // Particulars description
                        let particulars = entry.description || '';
                        if (isInvoice) {
                          particulars = `Purchase - ${entry.invoiceNumber || ''}`;
                        } else if (isPayment) {
                          particulars = `Payment via ${entry.paymentMethod || 'Cash'}`;
                          if (entry.chequeDetails?.chequeNo) {
                            particulars += ` (Chq #${entry.chequeDetails.chequeNo})`;
                          }
                          if (entry.upiDetails?.transactionId) {
                            particulars += ` (Txn: ${entry.upiDetails.transactionId})`;
                          }
                        } else if (isDebitNote) {
                          particulars = `Debit Note - ${entry.debitNoteNumber || ''}`;
                        }
                        
                        // Voucher type display
                        let vchType = entry.transactionType;
                        let vchTypeColor = 'bg-gray-100 text-gray-700';
                        if (isInvoice) vchTypeColor = 'bg-blue-100 text-blue-700';
                        else if (isPayment) vchTypeColor = 'bg-green-100 text-green-700';
                        else if (isDebitNote) vchTypeColor = 'bg-red-100 text-red-700';
                        
                        return (
                          <tr key={entry._id || index} className="hover:bg-gray-50 transition-colors">
                            <td className="px-4 py-3 text-sm text-gray-700">
                              {new Date(entry.entryDate).toLocaleDateString('en-IN')}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              {particulars}
                              {entry.remarks && (
                                <div className="text-xs text-gray-500 mt-0.5">{entry.remarks}</div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span className={`px-2 py-1 rounded text-xs font-medium ${vchTypeColor}`}>
                                {vchType}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-700 font-mono">
                              {entry.invoiceNumber || entry.debitNoteNumber || '-'}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-medium text-red-600">
                              {(entry.debitAmount || 0) > 0 ? `₹${entry.debitAmount.toLocaleString('en-IN')}` : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-medium text-green-600">
                              {(entry.creditAmount || 0) > 0 ? `₹${entry.creditAmount.toLocaleString('en-IN')}` : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-bold text-gray-900">
                              ₹{Math.abs(balance).toLocaleString('en-IN')} {balance >= 0 ? 'Dr' : 'Cr'}
                            </td>
                            <td className="px-4 py-3 text-center">
                              {(entry.invoiceNumber || entry.paymentMethod) && (
                                <button
                                  onClick={() => entry.invoiceNumber ? handleViewInvoice(entry) : handleViewPayment(entry)}
                                  className="text-indigo-600 hover:text-indigo-900 p-1 rounded hover:bg-indigo-50 transition-colors"
                                  title="View Details"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}

                    {/* Closing Balance Row */}
                    {filteredLedger.length > 0 && (
                      <tr className="bg-indigo-50 font-medium border-t-2 border-indigo-200">
                        <td className="px-4 py-3 text-sm text-gray-700">{toDate ? new Date(toDate).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN')}</td>
                        <td className="px-4 py-3 text-sm text-gray-900 font-semibold" colSpan="3">Closing Balance</td>
                        <td className="px-4 py-3 text-sm text-right font-bold text-red-700">
                          {closingBalance > 0 ? `₹${closingBalance.toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-bold text-green-700">
                          {closingBalance < 0 ? `₹${Math.abs(closingBalance).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="px-4 py-3 text-sm text-right font-bold text-indigo-900">
                          ₹{Math.abs(closingBalance).toLocaleString('en-IN')} {closingBalance >= 0 ? 'Dr' : 'Cr'}
                        </td>
                        <td className="px-4 py-3"></td>
                      </tr>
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
                                  ? 'bg-indigo-600 text-white border-indigo-600'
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
                  </div>
                </div>
              )}

              {filteredLedger.length > 0 && (
                <div className="px-6 py-3 bg-gray-50 border-t border-gray-200">
                  <div className="flex justify-between items-center text-sm">
                    <div className="text-gray-600">
                      <span className="font-medium">Note:</span> Dr = We owe supplier (Purchase) | Cr = Supplier owes us (Payment/Debit Note)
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
                <p className="text-xs opacity-85">Total Suppliers</p>
                <p className="text-2xl font-bold">{suppliers.length}</p>
              </div>
              <div style={{ background: "linear-gradient(135deg, #f5576c 0%, #f093fb 100%)" }} className="rounded-xl p-4 text-white">
                <p className="text-xs opacity-85">With Payable</p>
                <p className="text-2xl font-bold">{suppliers.filter(s => (s.outstanding || 0) > 0.01).length}</p>
              </div>
              <div style={{ background: "linear-gradient(135deg, #11998e 0%, #38ef7d 100%)" }} className="rounded-xl p-4 text-white">
                <p className="text-xs opacity-85">Cleared</p>
                <p className="text-2xl font-bold">{suppliers.filter(s => Math.abs(s.outstanding || 0) <= 0.01).length}</p>
              </div>
              <div style={{ background: "linear-gradient(135deg, #ee0979 0%, #ff6a00 100%)" }} className="rounded-xl p-4 text-white">
                <p className="text-xs opacity-85">Total Payable</p>
                <p className="text-2xl font-bold">₹{totalPayableAll.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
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
                    placeholder="Search suppliers by name, code, phone, GSTIN..."
                    className="w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select value={listCategory} onChange={(e) => { setListCategory(e.target.value); setListPage(1); }}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500">
                    <option value="All">All Categories</option>
                    {listCategoryOptions.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <select value={listOutstanding} onChange={(e) => { setListOutstanding(e.target.value); setListPage(1); }}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500">
                    <option value="All">All Balances</option>
                    <option value="Payable">Has Payable</option>
                    <option value="Cleared">Cleared</option>
                    <option value="Advance">Advance (they owe)</option>
                  </select>
                  {(listSearch || listCategory !== 'All' || listOutstanding !== 'All') && (
                    <button
                      onClick={() => { setListSearch(''); setListCategory('All'); setListOutstanding('All'); setListPage(1); }}
                      className="px-3 py-2.5 text-sm text-red-600 font-medium hover:bg-red-50 rounded-lg"
                    >
                      ✕ Clear
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Supplier list table */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Code</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Supplier Name</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Category</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">GSTIN</th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Phone</th>
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Payable</th>
                      <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">View</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {loading ? (
                      <tr><td colSpan="7" className="px-4 py-10 text-center text-sm text-gray-500">Loading suppliers...</td></tr>
                    ) : pagedSuppliers.length === 0 ? (
                      <tr><td colSpan="7" className="px-4 py-10 text-center text-sm text-gray-500">No suppliers match your filters.</td></tr>
                    ) : (
                      pagedSuppliers.map((supplier) => {
                        const out = supplier.outstanding || 0;
                        return (
                          <tr key={supplier._id} onClick={() => handleSupplierSelect(supplier)} className="hover:bg-indigo-50/50 cursor-pointer transition-colors">
                            <td className="px-4 py-3 text-sm font-medium text-gray-700">{supplier.code || 'N/A'}</td>
                            <td className="px-4 py-3 text-sm font-medium text-gray-900">{supplier.name}</td>
                            <td className="px-4 py-3 text-sm">
                              {supplier.category ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700">{supplier.category}</span>
                              ) : <span className="text-gray-400">-</span>}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600 font-mono text-xs">{supplier.gstin || 'N/A'}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{supplier.phone || 'N/A'}</td>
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
                              <button onClick={(e) => { e.stopPropagation(); handleSupplierSelect(supplier); }} className="text-indigo-600 hover:text-indigo-900 p-1 rounded hover:bg-indigo-100">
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
              {listFilteredSuppliers.length > listPageSize && (
                <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-sm">
                  <span className="text-gray-600">
                    Showing {(listPageSafe - 1) * listPageSize + 1}–{Math.min(listPageSafe * listPageSize, listFilteredSuppliers.length)} of {listFilteredSuppliers.length}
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
                <button
                  onClick={closeInvoiceModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                {currentEntry.invoiceData ? (
                  <div className="space-y-6">
                    {/* Invoice Header */}
                    <div className="grid grid-cols-2 gap-6">
                      <div className="bg-gray-50 p-4 rounded-lg">
                        <h4 className="font-semibold text-gray-800 mb-3">Supplier</h4>
                        <p className="font-medium">{currentEntry.invoiceData.supplierName}</p>
                        <p className="text-sm text-gray-600">{currentEntry.invoiceData.supplierCode}</p>
                        <p className="text-sm text-gray-600">{currentEntry.invoiceData.supplierAddress}</p>
                        <p className="text-sm text-gray-600">GSTIN: {currentEntry.invoiceData.supplierGSTIN || 'N/A'}</p>
                      </div>
                      <div className="bg-blue-50 p-4 rounded-lg">
                        <h4 className="font-semibold text-gray-800 mb-3">Invoice Info</h4>
                        <div className="space-y-1 text-sm">
                          <p><span className="text-gray-600">Invoice No:</span> <span className="font-medium">{currentEntry.invoiceData.invoiceNumber}</span></p>
                          <p><span className="text-gray-600">GRN:</span> {currentEntry.invoiceData.grnNumber}</p>
                          <p><span className="text-gray-600">Date:</span> {new Date(currentEntry.invoiceData.invoiceDate).toLocaleDateString('en-IN')}</p>
                          <p><span className="text-gray-600">Credit Days:</span> {currentEntry.invoiceData.creditDays}</p>
                          <p><span className="text-gray-600">Status:</span> <span className="font-medium text-green-600">{currentEntry.invoiceData.status}</span></p>
                        </div>
                      </div>
                    </div>

                    {/* Invoice Items */}
                    <div>
                      <h4 className="font-semibold text-gray-800 mb-3">Items</h4>
                      <div className="overflow-x-auto border rounded-lg">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-100">
                            <tr>
                              <th className="px-4 py-2 text-left">Product</th>
                              <th className="px-4 py-2 text-center">Qty</th>
                              <th className="px-4 py-2 text-right">MRP</th>
                              <th className="px-4 py-2 text-right">Subtotal</th>
                              <th className="px-4 py-2 text-right">Discount</th>
                              <th className="px-4 py-2 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {currentEntry.invoiceData.items?.map((item, idx) => {
                              const qty = item.quantity || 0;
                              const price = item.unitPrice || 0;
                              const subtotal = qty * price;
                              const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                              const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                              const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                              const directAmt = (subtotal * directPct) / 100;
                              const afterDir = subtotal - directAmt;
                              const extraAmt = (afterDir * extraPct) / 100;
                              const afterExt = afterDir - extraAmt;
                              const floatingAmt = (afterExt * floatingPct) / 100;
                              const totalDisc = directAmt + extraAmt + floatingAmt;
                              const total = subtotal - totalDisc;
                              
                              return (
                                <tr key={idx}>
                                  <td className="px-4 py-2">
                                    <div className="font-medium">{item.productName}</div>
                                    <div className="text-xs text-gray-500">{item.productCode}</div>
                                  </td>
                                  <td className="px-4 py-2 text-center">{qty}</td>
                                  <td className="px-4 py-2 text-right">₹{price.toLocaleString('en-IN')}</td>
                                  <td className="px-4 py-2 text-right">₹{subtotal.toLocaleString('en-IN')}</td>
                                  <td className="px-4 py-2 text-right text-green-600">
                                    {totalDisc > 0 ? `-₹${totalDisc.toLocaleString('en-IN')}` : '-'}
                                  </td>
                                  <td className="px-4 py-2 text-right font-medium">₹{total.toLocaleString('en-IN')}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Invoice Summary */}
                    <div className="flex justify-end">
                      <div className="w-72 bg-gray-50 p-4 rounded-lg space-y-2">
                        {(() => {
                          const items = currentEntry.invoiceData.items || [];
                          let subtotal = 0, totalDiscount = 0;
                          items.forEach(item => {
                            const sub = (item.quantity || 0) * (item.unitPrice || 0);
                            subtotal += sub;
                            const directPct = item.purchaseDiscount?.directDiscountPercentage || item.discountPercentage || 0;
                            const extraPct = item.purchaseDiscount?.supplierExtraDiscountPercentage || 0;
                            const floatingPct = item.purchaseDiscount?.floatingDiscountPercentage || 0;
                            const directAmt = (sub * directPct) / 100;
                            const afterDir = sub - directAmt;
                            const extraAmt = (afterDir * extraPct) / 100;
                            const afterExt = afterDir - extraAmt;
                            const floatingAmt = (afterExt * floatingPct) / 100;
                            totalDiscount += directAmt + extraAmt + floatingAmt;
                          });
                          const totalAmount = subtotal - totalDiscount;
                          const gst = totalAmount - totalAmount / 1.20; // Extract 20% GST for reference
                          
                          return (
                            <>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Subtotal:</span>
                                <span>₹{subtotal.toLocaleString('en-IN')}</span>
                              </div>
                              {totalDiscount > 0 && (
                                <div className="flex justify-between text-green-600">
                                  <span>Discount:</span>
                                  <span>-₹{totalDiscount.toLocaleString('en-IN')}</span>
                                </div>
                              )}
                              <div className="flex justify-between font-bold text-lg border-t pt-2">
                                <span>Total:</span>
                                <span>₹{totalAmount.toLocaleString('en-IN')}</span>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <div className="text-gray-500">
                      <p className="font-medium">Invoice Amount: ₹{(currentEntry.debitAmount || 0).toLocaleString('en-IN')}</p>
                      <p className="text-sm mt-2">Loading invoice details...</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Payment Modal */}
        {isPaymentModalOpen && currentEntry && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-2xl w-full">
              <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-xl font-semibold text-gray-900">Payment Details</h3>
                <button
                  onClick={closePaymentModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6">
                {currentEntry.paymentMethod ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Payment Method</label>
                        <p className="text-sm text-gray-900 capitalize">{currentEntry.paymentMethod}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Amount</label>
                        <p className="text-sm text-gray-900">₹{(currentEntry.creditAmount || 0).toLocaleString('en-IN')}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Date</label>
                        <p className="text-sm text-gray-900">{new Date(currentEntry.entryDate).toLocaleDateString('en-IN')}</p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Status</label>
                        <span className={`inline-block px-2 py-1 text-xs font-medium rounded-full ${
                          currentEntry.status === 'Settled' ? 'bg-green-100 text-green-800' :
                          currentEntry.status === 'Overdue' ? 'bg-red-100 text-red-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {currentEntry.status}
                        </span>
                      </div>
                    </div>
                    {currentEntry.paymentMethod === 'Cheque' && currentEntry.chequeDetails && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Cheque Number</label>
                          <p className="text-sm text-gray-900">{currentEntry.chequeDetails.chequeNo}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Bank</label>
                          <p className="text-sm text-gray-900">{currentEntry.chequeDetails.bankName}</p>
                        </div>
                        {currentEntry.chequeDetails.clearDate && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700">Clear Date</label>
                            <p className="text-sm text-gray-900">{new Date(currentEntry.chequeDetails.clearDate).toLocaleDateString('en-IN')}</p>
                          </div>
                        )}
                        {currentEntry.chequeDetails.status && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700">Cheque Status</label>
                            <p className="text-sm text-gray-900">{currentEntry.chequeDetails.status}</p>
                          </div>
                        )}
                      </div>
                    )}
                    {currentEntry.paymentMethod === 'UPI' && currentEntry.upiDetails && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">UPI ID</label>
                          <p className="text-sm text-gray-900">{currentEntry.upiDetails.upiId}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Transaction ID</label>
                          <p className="text-sm text-gray-900">{currentEntry.upiDetails.transactionId}</p>
                        </div>
                      </div>
                    )}
                    {currentEntry.paymentMethod === 'Bank Transfer' && currentEntry.bankTransferDetails && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Bank Name</label>
                          <p className="text-sm text-gray-900">{currentEntry.bankTransferDetails.bankName}</p>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Account Number</label>
                          <p className="text-sm text-gray-900">{currentEntry.bankTransferDetails.accountNumber}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-gray-500">No payment details available for this entry.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      <ToastContainer position="top-right" autoClose={3000} />
    </div>
  );
};

export default SupplierLedger;