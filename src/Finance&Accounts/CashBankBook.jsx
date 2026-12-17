import React, { useState, useEffect, useRef } from 'react';
import { useTallyShortcuts } from '../hooks/useTallyShortcuts.js';
import { 
  Wallet, Building2, Calendar, Download, Printer,
  Filter, Search, ArrowUp, ArrowDown, IndianRupee,
  FileText, TrendingUp, TrendingDown, Eye
} from 'lucide-react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { useAuth } from '../Context/AuthContext';
import apiService from '../services/api';
import * as XLSX from 'xlsx';

const CashBankBook = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('cash');
  const [loading, setLoading] = useState(false);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [selectedBankAccount, setSelectedBankAccount] = useState(null);
  const [cashAccount, setCashAccount] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [filteredTransactions, setFilteredTransactions] = useState([]);
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(50);
  
  // Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      if (activeTab === 'cash') loadCashTransactions(currentPage);
      else loadBankTransactions(currentPage);
    },
  });
  const [transactionType, setTransactionType] = useState('All');
  const [transactionModeFilter, setTransactionModeFilter] = useState('All');
  
  // Summary
  const [summary, setSummary] = useState({
    openingBalance: 0,
    totalReceipts: 0,
    totalPayments: 0,
    closingBalance: 0,
    transactionCount: 0
  });

  useEffect(() => {
    loadBankAccounts();
    loadCashAccount();
  }, []);

  useEffect(() => {
    setCurrentPage(1); // Reset to page 1 when filters change
    if (activeTab === 'cash') {
      loadCashTransactions(1);
    } else if (selectedBankAccount) {
      loadBankTransactions(1);
    }
  }, [activeTab, selectedBankAccount, fromDate, toDate, itemsPerPage]);

  useEffect(() => {
    applyFilters();
  }, [transactions, searchQuery, transactionType, transactionModeFilter]);

  const loadBankAccounts = async () => {
    try {
      const response = await apiService.getBankAccounts({ isActive: true });
      if (response.success) {
        const accounts = response.data || [];
        setBankAccounts(accounts);
        if (accounts.length > 0) {
          setSelectedBankAccount(accounts[0]._id);
        }
      }
    } catch (error) {
      console.error('Error loading bank accounts:', error);
    }
  };

  const loadCashAccount = async () => {
    try {
      const response = await apiService.getCashAccount();
      if (response.success) {
        setCashAccount(response.data);
      }
    } catch (error) {
      console.error('Error loading cash account:', error);
    }
  };

  const loadCashTransactions = async (page = 1) => {
    try {
      setLoading(true);
      // Fetch all transactions (no page limit) to get accurate summary/running balance
      const params = {
        transactionMode: 'Cash',
        page: 1,
        limit: 10000   // fetch all for correct running balance
      };
      
      if (fromDate) params.startDate = fromDate;
      if (toDate) params.endDate = toDate;
      
      const response = await apiService.getVouchers(params);
      if (response.success) {
        // Use currentBalance from cashAccount as the true balance seed
        const openingBal = cashAccount?.openingBalance || 0;
        processTransactions(response.vouchers || [], openingBal);
        // Keep pagination info for display count only
        if (response.pagination) {
          setCurrentPage(response.pagination.currentPage);
          setTotalPages(response.pagination.totalPages);
          setTotalRecords(response.pagination.totalRecords);
        }
      }
    } catch (error) {
      console.error('Error loading cash transactions:', error);
      toast.error('Failed to load cash transactions');
    } finally {
      setLoading(false);
    }
  };

  const loadBankTransactions = async (page = 1) => {
    try {
      setLoading(true);
      // Fetch all transactions to get accurate running balance and summary
      const params = {
        bankAccount: selectedBankAccount,
        page: 1,
        limit: 10000   // fetch all for correct running balance
      };
      
      if (fromDate) params.startDate = fromDate;
      if (toDate) params.endDate = toDate;
      
      const response = await apiService.getVouchers(params);
      if (response.success) {
        // Filter out Cash transactions - Bank Book should only show bank transactions
        const bankOnlyVouchers = (response.vouchers || []).filter(v => v.transactionMode !== 'Cash');
        
        const account = bankAccounts.find(a => a._id === selectedBankAccount);
        // Use openingBalance as the starting point; currentBalance should equal openingBalance + all transactions
        processTransactions(bankOnlyVouchers, account?.openingBalance || 0);
        if (response.pagination) {
          setCurrentPage(response.pagination.currentPage);
          setTotalPages(response.pagination.totalPages);
          setTotalRecords(response.pagination.totalRecords);
        }
      }
    } catch (error) {
      console.error('Error loading bank transactions:', error);
      toast.error('Failed to load bank transactions');
    } finally {
      setLoading(false);
    }
  };

  const processTransactions = (vouchers, openingBalance) => {
    // Sort by date, then by creation time for same-day entries
    const sorted = [...vouchers].sort((a, b) => {
      const dateDiff = new Date(a.voucherDate) - new Date(b.voucherDate);
      if (dateDiff !== 0) return dateDiff;
      return new Date(a.createdAt) - new Date(b.createdAt);
    });

    let runningBalance = openingBalance;
    let totalReceipts = 0;
    let totalPayments = 0;

    const processed = sorted.map(voucher => {
      // Receipt = money coming IN to this account
      // Payment = money going OUT of this account
      // Contra: depends on toAccountType — if this account is the destination, it's a receipt; if source, it's a payment
      let isReceipt;
      if (voucher.voucherType === 'Receipt') {
        isReceipt = true;
      } else if (voucher.voucherType === 'Payment') {
        isReceipt = false;
      } else if (voucher.voucherType === 'Contra') {
        // For Contra: toAccountType === 'Bank' means money is being deposited INTO bank (Receipt for bank book)
        // fromAccountType === 'Bank' means money is being withdrawn FROM bank (Payment for bank book)
        isReceipt = voucher.toAccountType === 'Bank';
      } else {
        isReceipt = false;
      }

      const amount = voucher.totalAmount || 0;
      
      if (isReceipt) {
        runningBalance += amount;
        totalReceipts += amount;
      } else {
        runningBalance -= amount;
        totalPayments += amount;
      }

      return {
        ...voucher,
        type: isReceipt ? 'Receipt' : 'Payment',
        runningBalance
      };
    });

    setTransactions(processed);
    setSummary({
      openingBalance,
      totalReceipts,
      totalPayments,
      closingBalance: runningBalance,
      transactionCount: processed.length
    });
  };

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      if (activeTab === 'cash') {
        loadCashTransactions(newPage);
      } else {
        loadBankTransactions(newPage);
      }
    }
  };

  const handleItemsPerPageChange = (newLimit) => {
    setItemsPerPage(newLimit);
    setCurrentPage(1);
    if (activeTab === 'cash') {
      loadCashTransactions(1);
    } else {
      loadBankTransactions(1);
    }
  };

  const applyFilters = () => {
    let filtered = [...transactions];

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(t => 
        t.voucherNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.partyName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.narration?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Transaction type filter
    if (transactionType !== 'All') {
      filtered = filtered.filter(t => t.type === transactionType);
    }

    // Transaction mode filter
    if (transactionModeFilter === 'Cash') {
      filtered = filtered.filter(t => t.transactionMode === 'Cash');
    } else if (transactionModeFilter === 'Bank') {
      filtered = filtered.filter(t => t.transactionMode !== 'Cash');
    }

    setFilteredTransactions(filtered);
  };

  const handleExportToExcel = () => {
    const data = filteredTransactions.map(t => ({
      'Date': new Date(t.voucherDate).toLocaleDateString('en-IN'),
      'Voucher No': t.voucherNumber,
      'Type': t.type,
      'Party': t.partyName || '-',
      'Narration': t.narration || '-',
      'Receipt': t.type === 'Receipt' ? t.totalAmount : 0,
      'Payment': t.type === 'Payment' ? t.totalAmount : 0,
      'Balance': t.runningBalance
    }));

    // Add summary rows
    data.unshift({
      'Date': '',
      'Voucher No': 'Opening Balance',
      'Type': '',
      'Party': '',
      'Narration': '',
      'Receipt': '',
      'Payment': '',
      'Balance': summary.openingBalance
    });

    data.push({
      'Date': '',
      'Voucher No': 'Total',
      'Type': '',
      'Party': '',
      'Narration': '',
      'Receipt': summary.totalReceipts,
      'Payment': summary.totalPayments,
      'Balance': ''
    });

    data.push({
      'Date': '',
      'Voucher No': 'Closing Balance',
      'Type': '',
      'Party': '',
      'Narration': '',
      'Receipt': '',
      'Payment': '',
      'Balance': summary.closingBalance
    });

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, activeTab === 'cash' ? 'Cash Book' : 'Bank Book');
    
    const fileName = `${activeTab === 'cash' ? 'Cash' : 'Bank'}_Book_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
    
    toast.success('Exported successfully');
  };

  const handlePrint = () => {
    window.print();
    toast.success('Print dialog opened');
  };

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <ToastContainer position="top-right" autoClose={3000} />
      
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2">
          <Wallet className="w-8 h-8 text-blue-600" />
          Cash & Bank Book
        </h1>
        <p className="text-gray-600 mt-1">View all cash and bank transactions with running balance</p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm mb-6">
        <div className="flex border-b border-gray-200">
          <button
            onClick={() => setActiveTab('cash')}
            className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors ${
              activeTab === 'cash'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Wallet className="w-5 h-5" />
            Cash Book
          </button>
          <button
            onClick={() => setActiveTab('bank')}
            className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors ${
              activeTab === 'bank'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Building2 className="w-5 h-5" />
            Bank Book
          </button>
        </div>
      </div>

      {/* Bank Account Selection (for Bank Book) */}
      {activeTab === 'bank' && (
        <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Select Bank Account
          </label>
          <select
            value={selectedBankAccount || ''}
            onChange={(e) => setSelectedBankAccount(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            {bankAccounts.map(account => (
              <option key={account._id} value={account._id}>
                {account.accountName} - {account.accountNumber}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg p-4 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Opening Balance</span>
            <IndianRupee className="w-5 h-5 opacity-75" />
          </div>
          <div className="text-2xl font-bold">
            ₹{summary.openingBalance.toLocaleString('en-IN')}
          </div>
        </div>

        <div className="bg-gradient-to-r from-green-500 to-green-600 rounded-lg p-4 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Total Receipts</span>
            <ArrowDown className="w-5 h-5 opacity-75" />
          </div>
          <div className="text-2xl font-bold">
            ₹{summary.totalReceipts.toLocaleString('en-IN')}
          </div>
          <div className="text-xs opacity-90 mt-1">
            {filteredTransactions.filter(t => t.type === 'Receipt').length} transactions
          </div>
        </div>

        <div className="bg-gradient-to-r from-red-500 to-red-600 rounded-lg p-4 text-white">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Total Payments</span>
            <ArrowUp className="w-5 h-5 opacity-75" />
          </div>
          <div className="text-2xl font-bold">
            ₹{summary.totalPayments.toLocaleString('en-IN')}
          </div>
          <div className="text-xs opacity-90 mt-1">
            {filteredTransactions.filter(t => t.type === 'Payment').length} transactions
          </div>
        </div>

        <div className={`bg-gradient-to-r rounded-lg p-4 text-white ${
          summary.closingBalance >= 0 
            ? 'from-purple-500 to-purple-600' 
            : 'from-orange-500 to-orange-600'
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm opacity-90">Closing Balance</span>
            {summary.closingBalance >= 0 ? (
              <TrendingUp className="w-5 h-5 opacity-75" />
            ) : (
              <TrendingDown className="w-5 h-5 opacity-75" />
            )}
          </div>
          <div className="text-2xl font-bold">
            ₹{Math.abs(summary.closingBalance).toLocaleString('en-IN')}
          </div>
          <div className="text-xs opacity-90 mt-1">
            {summary.closingBalance >= 0 ? 'Credit' : 'Debit'}
          </div>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Transaction Type
            </label>
            <select
              value={transactionType}
              onChange={(e) => setTransactionType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All</option>
              <option value="Receipt">Receipts Only</option>
              <option value="Payment">Payments Only</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Transaction Mode
            </label>
            <select
              value={transactionModeFilter}
              onChange={(e) => setTransactionModeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="All">All Transactions</option>
              <option value="Cash">Cash Only</option>
              <option value="Bank">Bank Only</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search..."
                className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-end gap-2">
            <button
              onClick={handleExportToExcel}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              title="Export to Excel"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
            <button
              onClick={handlePrint}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              title="Print"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
          </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Voucher No.
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Particulars
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Receipt
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Payment
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {/* Opening Balance Row */}
              <tr className="bg-blue-50 font-semibold">
                <td colSpan="4" className="px-6 py-3 text-gray-900">
                  Opening Balance
                </td>
                <td className="px-6 py-3 text-right text-gray-900"></td>
                <td className="px-6 py-3 text-right text-gray-900"></td>
                <td className="px-6 py-3 text-right text-blue-600">
                  ₹{summary.openingBalance.toLocaleString('en-IN')}
                </td>
              </tr>

              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-gray-500">
                    Loading transactions...
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-gray-500">
                    No transactions found
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((transaction, index) => (
                  <React.Fragment key={transaction._id}>
                    <tr className="hover:bg-gray-50">
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {new Date(transaction.voucherDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{transaction.voucherNumber}</div>
                        {transaction.isCashSplit && (
                          <span className="text-xs text-orange-600">
                            Split {transaction.splitSequence}/{transaction.totalSplits}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">{transaction.partyName || '-'}</div>
                        {transaction.narration && (
                          <div className="text-xs text-gray-500">{transaction.narration}</div>
                        )}
                        {/* Show allocation details if available */}
                        {transaction.allocationDetails && transaction.allocationDetails.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <div className="text-xs font-semibold text-blue-700">Payment Allocations:</div>
                            {transaction.allocationDetails.map((alloc, idx) => (
                              <div key={idx} className="text-xs text-blue-600 pl-2">
                                ↳ {alloc.invoiceNumber}: ₹{alloc.allocatedAmount.toLocaleString('en-IN')} 
                                <span className="text-gray-500 ml-1">
                                  ({new Date(alloc.allocationDate).toLocaleDateString('en-IN')})
                                </span>
                              </div>
                            ))}
                            {transaction.unallocatedAmount > 0 && (
                              <div className="text-xs text-orange-600 pl-2">
                                Unallocated: ₹{transaction.unallocatedAmount.toLocaleString('en-IN')}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          transaction.type === 'Receipt'
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {transaction.type === 'Receipt' ? (
                            <ArrowDown className="w-3 h-3 mr-1" />
                          ) : (
                            <ArrowUp className="w-3 h-3 mr-1" />
                          )}
                          {transaction.type}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-green-600">
                        {transaction.type === 'Receipt' 
                          ? `₹${transaction.totalAmount.toLocaleString('en-IN')}`
                          : '-'
                        }
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-red-600">
                        {transaction.type === 'Payment'
                          ? `₹${transaction.totalAmount.toLocaleString('en-IN')}`
                          : '-'
                        }
                      </td>
                      <td className="px-6 py-4 text-right font-semibold text-gray-900">
                        ₹{transaction.runningBalance.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  </React.Fragment>
                ))
              )}

              {/* Total Row */}
              {filteredTransactions.length > 0 && (
                <tr className="bg-gray-50 font-semibold border-t-2 border-gray-300">
                  <td colSpan="4" className="px-6 py-3 text-gray-900">
                    Total
                  </td>
                  <td className="px-6 py-3 text-right text-green-600">
                    ₹{summary.totalReceipts.toLocaleString('en-IN')}
                  </td>
                  <td className="px-6 py-3 text-right text-red-600">
                    ₹{summary.totalPayments.toLocaleString('en-IN')}
                  </td>
                  <td className="px-6 py-3 text-right text-gray-900"></td>
                </tr>
              )}

              {/* Closing Balance Row */}
              {filteredTransactions.length > 0 && (
                <tr className="bg-purple-50 font-semibold">
                  <td colSpan="4" className="px-6 py-3 text-gray-900">
                    Closing Balance
                  </td>
                  <td className="px-6 py-3 text-right text-gray-900"></td>
                  <td className="px-6 py-3 text-right text-gray-900"></td>
                  <td className="px-6 py-3 text-right text-purple-600">
                    ₹{summary.closingBalance.toLocaleString('en-IN')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {!loading && filteredTransactions.length > 0 && (
          <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-700">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, totalRecords)} of {totalRecords} transactions
              </span>
              <select
                value={itemsPerPage}
                onChange={(e) => handleItemsPerPageChange(Number(e.target.value))}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm"
              >
                <option value={10}>10 per page</option>
                <option value={20}>20 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => handlePageChange(1)}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                First
              </button>
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Previous
              </button>
              
              <span className="px-4 py-1 text-sm text-gray-700">
                Page {currentPage} of {totalPages}
              </span>
              
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Next
              </button>
              <button
                onClick={() => handlePageChange(totalPages)}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
              >
                Last
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Print Styles */}
      <style jsx>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>
    </div>
  );
};

export default CashBankBook;
