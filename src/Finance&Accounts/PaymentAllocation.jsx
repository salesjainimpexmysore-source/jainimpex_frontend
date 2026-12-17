import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle, ArrowRight, CheckCircle, Download, Eye, Filter,
  History, IndianRupee, Info, Minus, Plus, Save, Search,
  TrendingUp, X, Zap, RotateCcw
} from 'lucide-react';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import apiService from '../services/api';
import { useTallyShortcuts } from '../hooks/useTallyShortcuts.js';

const OPENING_BALANCE_KEY = 'opening-balance';
const toAmount = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const roundAmount = (value) => Math.round((toAmount(value) + Number.EPSILON) * 100) / 100;
const formatAmount = (value) => toAmount(value).toLocaleString('en-IN');
const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN');
};
const getTargetType = (row) => row?.targetType || 'Invoice';
const getTargetLabel = (row) => getTargetType(row) === 'OpeningBalance'
  ? 'Opening Balance (Dr)'
  : (row?.targetLabel || row?.invoiceNumber || 'Invoice');
const getTargetKey = (row) => {
  if (getTargetType(row) === 'OpeningBalance') return OPENING_BALANCE_KEY;
  const target = row?.targetKey || row?.invoiceId || row?._id;
  return String(target?._id || target?.id || target || '');
};

const PaymentAllocation = () => {
  const [loading, setLoading] = useState(false);
  const [partyType, setPartyType] = useState('Dealer');
  const [dealers, setDealers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [selectedDealer, setSelectedDealer] = useState(null);
  const [unadjustedPayments, setUnadjustedPayments] = useState([]);
  const [outstandingInvoices, setOutstandingInvoices] = useState([]);
  const [openingBalance, setOpeningBalance] = useState(null);
  const [selectedPayments, setSelectedPayments] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [dealerSearch, setDealerSearch] = useState('');
  const [showDealerDropdown, setShowDealerDropdown] = useState(false);
  const [paymentSearchTerm, setPaymentSearchTerm] = useState('');
  const [invoiceSearchTerm, setInvoiceSearchTerm] = useState('');
  const paymentSearchInputRef = useRef(null);

  useTallyShortcuts({
    onSave: () => {
      handleSubmit();
    },
    onSearch: () => {
      paymentSearchInputRef.current?.focus();
      paymentSearchInputRef.current?.select();
    },
    onRefresh: () => {
      loadDealers();
      loadSuppliers();
    },
  });
  const [showFilters, setShowFilters] = useState(false);
  const [dateFilter, setDateFilter] = useState({ from: '', to: '' });
  const [transactionModeFilter, setTransactionModeFilter] = useState('All');
  const [recentAllocations, setRecentAllocations] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const loadSequence = useRef(0);

  const totalSelectedAmount = roundAmount(selectedPayments.reduce(
    (sum, payment) => sum + toAmount(payment.unallocatedAmount), 0
  ));
  const totalAllocated = roundAmount(allocations.reduce(
    (sum, allocation) => sum + toAmount(allocation.allocatedAmount), 0
  ));
  const openingRemaining = toAmount(openingBalance?.remainingAmount);
  const totalOutstanding = roundAmount(
    openingRemaining + outstandingInvoices.reduce((sum, invoice) => sum + toAmount(invoice.pendingAmount), 0)
  );
  const remainingAmount = roundAmount(totalSelectedAmount - totalAllocated);
  const outstandingTargetCount = outstandingInvoices.length + (openingBalance ? 1 : 0);
  const canAutoAllocate = partyType === 'Dealer'
    && unadjustedPayments.length > 0
    && outstandingTargetCount > 0;

  const resetAllocationState = () => {
    setUnadjustedPayments([]);
    setOutstandingInvoices([]);
    setOpeningBalance(null);
    setSelectedPayments([]);
    setAllocations([]);
    setRecentAllocations([]);
    setShowPreview(false);
    setShowHistory(false);
  };

  const loadDealers = async () => {
    try {
      const response = await apiService.getDealers({ limit: 1000 });
      if (response.success) setDealers(response.dealers || []);
    } catch (error) {
      console.error('Error loading dealers:', error);
    }
  };

  const loadSuppliers = async () => {
    try {
      const response = await apiService.getSuppliers({ limit: 1000 });
      if (response.success) setSuppliers(response.suppliers || response.data || []);
    } catch (error) {
      console.error('Error loading suppliers:', error);
    }
  };

  const reloadPartyData = async (partyId = selectedDealer, type = partyType) => {
    if (!partyId) return;
    const sequence = ++loadSequence.current;
    setLoading(true);
    try {
      const [paymentsResult, outstandingResult, historyResult] = await Promise.allSettled([
        apiService.getUnadjustedPayments({
          partyId,
          voucherType: type === 'Supplier' ? 'Payment' : 'Receipt'
        }),
        apiService.getOutstandingInvoices({ partyId, partyType: type }),
        apiService.getPaymentAllocations({ partyId, limit: 10 })
      ]);
      if (sequence !== loadSequence.current) return;

      const paymentsResponse = paymentsResult.status === 'fulfilled' ? paymentsResult.value : null;
      const outstandingResponse = outstandingResult.status === 'fulfilled' ? outstandingResult.value : null;
      const historyResponse = historyResult.status === 'fulfilled' ? historyResult.value : null;
      setUnadjustedPayments(paymentsResponse?.success ? (paymentsResponse.payments || []) : []);
      setOutstandingInvoices(outstandingResponse?.success ? (outstandingResponse.invoices || []) : []);
      const rawOpeningBalance = outstandingResponse?.success ? outstandingResponse.openingBalance : null;
      const eligibleOpeningBalance = type === 'Dealer'
        && rawOpeningBalance
        && rawOpeningBalance.openingBalanceType === 'Dr'
        && toAmount(rawOpeningBalance.remainingAmount) > 0;
      setOpeningBalance(eligibleOpeningBalance ? {
        ...rawOpeningBalance,
        targetType: 'OpeningBalance',
        targetKey: OPENING_BALANCE_KEY,
        originalAmount: toAmount(rawOpeningBalance.originalAmount),
        allocatedAmount: toAmount(rawOpeningBalance.allocatedAmount),
        remainingAmount: toAmount(rawOpeningBalance.remainingAmount)
      } : null);
      setRecentAllocations(historyResponse?.success ? (historyResponse.data || []) : []);

      const coreFailure = [paymentsResult, outstandingResult]
        .find((result) => result.status === 'rejected');
      if (coreFailure) toast.error(coreFailure.reason?.message || 'Failed to load payment allocation data');
      if (historyResult.status === 'rejected') {
        console.error('Error loading recent payment allocations:', historyResult.reason);
      }
    } catch (error) {
      if (sequence !== loadSequence.current) return;
      console.error('Error loading payment allocation data:', error);
      toast.error(error.message || 'Failed to load payment allocation data');
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadDealers();
    loadSuppliers();
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.dealer-dropdown-container')) setShowDealerDropdown(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (selectedDealer) reloadPartyData(selectedDealer, partyType);
  }, [selectedDealer, partyType]);

  const handlePartyTypeChange = (type) => {
    if (type === partyType) return;
    loadSequence.current += 1;
    setPartyType(type);
    setSelectedDealer(null);
    setDealerSearch('');
    resetAllocationState();
  };

  const handleDealerChange = (party) => {
    loadSequence.current += 1;
    setSelectedDealer(party._id);
    setDealerSearch(party.name);
    setShowDealerDropdown(false);
    resetAllocationState();
  };

  const filteredDealers = (partyType === 'Supplier' ? suppliers : dealers).filter((party) =>
    (party.name || '').toLowerCase().includes(dealerSearch.toLowerCase())
    || (party.code || '').toLowerCase().includes(dealerSearch.toLowerCase())
  );

  const matchesDateFilter = (value) => {
    if (!dateFilter.from && !dateFilter.to) return true;
    if (!value) return false;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return false;
    return (!dateFilter.from || date >= new Date(dateFilter.from))
      && (!dateFilter.to || date <= new Date(dateFilter.to));
  };

  const getFilteredPayments = () => unadjustedPayments.filter((payment) => {
    const searchValue = `${payment.voucherNumber || ''} ${payment.transactionMode || ''}`.toLowerCase();
    const matchesMode = transactionModeFilter === 'All'
      || (transactionModeFilter === 'Cash' && payment.transactionMode === 'Cash')
      || (transactionModeFilter === 'Bank'
        && ['Bank', 'UPI', 'NEFT', 'RTGS', 'Cheque'].includes(payment.transactionMode));
    return searchValue.includes(paymentSearchTerm.toLowerCase())
      && matchesDateFilter(payment.voucherDate)
      && matchesMode;
  });

  const getFilteredInvoices = () => outstandingInvoices.filter((invoice) =>
    (invoice.invoiceNumber || '').toLowerCase().includes(invoiceSearchTerm.toLowerCase())
    && matchesDateFilter(invoice.invoiceDate)
  );

  const openingMatchesFilters = openingBalance
    && 'opening balance dr'.includes(invoiceSearchTerm.toLowerCase())
    && matchesDateFilter(openingBalance.openingBalanceDate);

  const getAvailableAmount = () => roundAmount(totalSelectedAmount - totalAllocated);

  const handlePaymentToggle = (payment) => {
    setSelectedPayments((previous) => previous.some((item) => item._id === payment._id)
      ? previous.filter((item) => item._id !== payment._id)
      : [...previous, payment]);
    setAllocations([]);
  };

  const handleAddAllocation = (target) => {
    if (selectedPayments.length === 0) {
      toast.warning(`Please select at least one ${partyType === 'Dealer' ? 'receipt' : 'payment'} first`);
      return;
    }
    const targetType = getTargetType(target);
    const targetKey = getTargetKey(target);
    if (allocations.some((allocation) => allocation.targetKey === targetKey)) {
      toast.warning(`${getTargetLabel(target)} is already added`);
      return;
    }
    const availableAmount = getAvailableAmount();
    if (availableAmount <= 0) {
      toast.warning('No remaining selected payment amount to allocate');
      return;
    }

    const pendingAmount = targetType === 'OpeningBalance'
      ? toAmount(target.remainingAmount)
      : toAmount(target.pendingAmount);
    const allocation = {
      targetType,
      targetKey,
      targetLabel: getTargetLabel(target),
      targetDate: targetType === 'OpeningBalance' ? target.openingBalanceDate : target.invoiceDate,
      originalAmount: targetType === 'OpeningBalance'
        ? toAmount(target.originalAmount)
        : toAmount(target.totalAmount),
      alreadyAllocatedAmount: targetType === 'OpeningBalance'
        ? toAmount(target.allocatedAmount)
        : toAmount(target.paidAmount),
      pendingAmount,
      allocatedAmount: roundAmount(Math.min(pendingAmount, availableAmount))
    };
    if (targetType === 'Invoice') {
      allocation.invoiceId = target._id;
      allocation.invoiceNumber = target.invoiceNumber;
    }
    setAllocations((previous) => [...previous, allocation]);
  };

  const handleRemoveAllocation = (targetKey) => {
    setAllocations((previous) => previous.filter((allocation) => allocation.targetKey !== targetKey));
  };

  const handleAllocationAmountChange = (targetKey, value) => {
    const amount = value === '' ? 0 : roundAmount(value);
    if (amount < 0) {
      toast.warning('Allocation amount cannot be negative');
      return;
    }
    setAllocations((previous) => previous.map((allocation) => {
      if (allocation.targetKey !== targetKey) return allocation;
      if (amount > allocation.pendingAmount) {
        toast.warning('Allocation cannot exceed the target remaining amount');
        return allocation;
      }
      const otherTotal = previous
        .filter((item) => item.targetKey !== targetKey)
        .reduce((sum, item) => sum + toAmount(item.allocatedAmount), 0);
      if (roundAmount(otherTotal + amount) > totalSelectedAmount) {
        toast.warning('Total allocation cannot exceed the selected payment amount');
        return allocation;
      }
      return { ...allocation, allocatedAmount: amount };
    }));
  };

  const distributeAllocationsAcrossPayments = () => {
    const paymentAvailability = [...selectedPayments]
      .sort((a, b) => new Date(a.voucherDate) - new Date(b.voucherDate))
      .map((payment) => ({
        payment,
        available: toAmount(payment.unallocatedAmount),
        allocations: []
      }));
    const prioritizedAllocations = [...allocations].sort((a, b) =>
      (a.targetType === 'OpeningBalance' ? -1 : 0) - (b.targetType === 'OpeningBalance' ? -1 : 0)
    );

    for (const allocation of prioritizedAllocations) {
      let amountRemaining = toAmount(allocation.allocatedAmount);
      for (const paymentInfo of paymentAvailability) {
        if (amountRemaining <= 0) break;
        if (paymentInfo.available <= 0) continue;
        const allocatedAmount = roundAmount(Math.min(amountRemaining, paymentInfo.available));
        paymentInfo.allocations.push({
          targetType: allocation.targetType,
          targetKey: allocation.targetKey,
          targetLabel: allocation.targetLabel,
          ...(allocation.targetType === 'Invoice' ? { invoiceId: allocation.invoiceId } : {}),
          allocatedAmount
        });
        paymentInfo.available = roundAmount(paymentInfo.available - allocatedAmount);
        amountRemaining = roundAmount(amountRemaining - allocatedAmount);
      }
      if (amountRemaining > 0) throw new Error(`Unable to fully distribute ${allocation.targetLabel}`);
    }
    return paymentAvailability;
  };

  const handleReverseAllocation = async (allocation) => {
    if (allocation.status === 'Reversed') return;
    const reason = window.prompt(`Reason for reversing ${allocation.allocationNumber || 'this allocation'}:`);
    if (!reason?.trim()) return;
    if (!window.confirm('This will reopen the affected invoice/opening balance. Continue?')) return;
    try {
      setLoading(true);
      const response = await apiService.reversePaymentAllocation(allocation._id, reason.trim());
      toast.success(response.message || 'Allocation reversed');
      await reloadPartyData();
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Failed to reverse allocation');
    } finally {
      setLoading(false);
    }
  };

  const handleExportAllocation = () => {
    if (allocations.length === 0) {
      toast.warning('No allocations to export');
      return;
    }
    const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['Target Type', 'Reference', 'Date', 'Original Amount', 'Already Allocated', 'Remaining Before', 'Allocated Now', 'Remaining After'],
      ...allocations.map((allocation) => [
        allocation.targetType,
        allocation.targetLabel,
        formatDate(allocation.targetDate),
        allocation.originalAmount,
        allocation.alreadyAllocatedAmount,
        allocation.pendingAmount,
        allocation.allocatedAmount,
        roundAmount(allocation.pendingAmount - allocation.allocatedAmount)
      ])
    ];
    const blob = new Blob([rows.map((row) => row.map(escapeCsv).join(',')).join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payment-allocation-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
    toast.success('Allocation exported successfully');
  };

  const validateAllocations = () => {
    if (selectedPayments.length === 0) return 'Please select at least one payment';
    if (allocations.length === 0) return 'Please add at least one allocation target';
    if (allocations.some((allocation) => toAmount(allocation.allocatedAmount) <= 0)) {
      return 'Every allocation amount must be greater than zero';
    }
    if (totalAllocated > totalSelectedAmount) return 'Total allocation exceeds selected payment amount';
    return null;
  };

  const handleSubmit = async () => {
    const validationError = validateAllocations();
    if (validationError) {
      toast.error(validationError);
      return;
    }
    try {
      setLoading(true);
      const distribution = distributeAllocationsAcrossPayments();
      const voucherAllocations = distribution
        .filter((item) => item.allocations.length > 0)
        .map(({ payment, allocations: paymentAllocations }) => ({
          voucherId: payment._id,
          allocations: paymentAllocations.map((allocation) => ({
            targetType: allocation.targetType || 'Invoice',
            ...(allocation.targetType === 'OpeningBalance' ? {} : { invoiceId: allocation.invoiceId }),
            allocatedAmount: allocation.allocatedAmount
          }))
        }));
      await apiService.createPaymentAllocationBatch({ voucherAllocations });
      toast.success('Payment allocations created successfully');
      setSelectedPayments([]);
      setAllocations([]);
      setShowPreview(false);
      await reloadPartyData(selectedDealer, partyType);
    } catch (error) {
      console.error('Error creating payment allocation:', error);
      toast.error(error.message || 'Failed to create payment allocation');
    } finally {
      setLoading(false);
    }
  };

  const handleAutoAllocate = async () => {
    if (partyType === 'Supplier') {
      toast.info('Auto Allocate is available for dealers only. Please allocate supplier payments manually.');
      return;
    }
    if (!selectedDealer) {
      toast.warning('Please select a dealer first');
      return;
    }
    if (outstandingTargetCount === 0) {
      toast.warning('No opening balance or outstanding invoices to allocate against');
      return;
    }
    if (unadjustedPayments.length === 0) {
      toast.warning('No unadjusted receipts available');
      return;
    }
    try {
      setLoading(true);
      const response = await apiService.autoAllocatePayments({ partyId: selectedDealer });
      if (!response.success) throw new Error(response.message || 'Auto-allocation failed');
      toast.success(response.message || 'Auto-allocation complete');
      setSelectedPayments([]);
      setAllocations([]);
      setShowPreview(false);
      await reloadPartyData(selectedDealer, partyType);
    } catch (error) {
      console.error('Error in auto-allocate:', error);
      toast.error(error.message || 'Auto-allocation failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const handleKeyPress = (event) => {
      const key = event.key.toLowerCase();
      const editable = ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)
        || event.target.isContentEditable;
      if ((event.ctrlKey || event.metaKey) && key === 's') {
        event.preventDefault();
        if (!validateAllocations()) setShowPreview(true);
      }
      if ((event.ctrlKey || event.metaKey) && key === 'a' && !editable && canAutoAllocate) {
        event.preventDefault();
        handleAutoAllocate();
      }
      if (event.key === 'Escape') {
        setShowPreview(false);
        setShowHistory(false);
      }
    };
    document.addEventListener('keydown', handleKeyPress);
    return () => document.removeEventListener('keydown', handleKeyPress);
  }, [allocations, selectedPayments, canAutoAllocate, selectedDealer, partyType]);

  const openPreview = () => {
    const validationError = validateAllocations();
    if (validationError) toast.error(validationError);
    else setShowPreview(true);
  };

  const filteredInvoices = getFilteredInvoices();
  const noTargetMatches = filteredInvoices.length === 0 && !openingMatchesFilters;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <ToastContainer position="top-right" autoClose={3000} />

      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2">
              <IndianRupee className="w-8 h-8 text-blue-600" />
              Payment Allocation
            </h1>
            <p className="text-gray-600 mt-1">Classify unadjusted payments against opening balance and outstanding invoices</p>
          </div>
          <div className="flex items-center gap-2">
            {selectedDealer && (
              <button onClick={() => setShowHistory(!showHistory)} className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700">
                <History className="w-5 h-5" /> History
              </button>
            )}
            {allocations.length > 0 && (
              <button onClick={handleExportAllocation} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                <Download className="w-5 h-5" /> Export
              </button>
            )}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
          {partyType === 'Dealer' && <span><kbd className="px-2 py-1 bg-gray-100 border rounded">Ctrl+A</kbd> Auto Allocate</span>}
          <span><kbd className="px-2 py-1 bg-gray-100 border rounded">Ctrl+S</kbd> Save</span>
          <span><kbd className="px-2 py-1 bg-gray-100 border rounded">Esc</kbd> Close</span>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
        <div className="flex gap-2 mb-4">
          {['Dealer', 'Supplier'].map((type) => (
            <button key={type} onClick={() => handlePartyTypeChange(type)} className={`px-4 py-2 rounded-lg text-sm font-medium ${partyType === type ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
              {type === 'Dealer' ? 'Dealer (money received)' : 'Supplier (money paid)'}
            </button>
          ))}
        </div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Select {partyType} *</label>
        <div className="relative dealer-dropdown-container">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input type="text" placeholder={`Search ${partyType.toLowerCase()} by name or code...`} value={dealerSearch}
            onChange={(event) => { setDealerSearch(event.target.value); setShowDealerDropdown(true); }}
            onFocus={() => setShowDealerDropdown(true)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500" />
          {showDealerDropdown && filteredDealers.length > 0 && (
            <div className="absolute z-10 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-60 overflow-y-auto">
              {filteredDealers.map((party) => (
                <div key={party._id} onClick={() => handleDealerChange(party)} className="px-4 py-2 hover:bg-blue-50 cursor-pointer border-b last:border-b-0">
                  <div className="font-medium text-gray-900">{party.name}</div>
                  <div className="text-sm text-gray-600">{party.code}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedDealer && (
        <>
          {partyType === 'Dealer' && (
            <div className="mb-6 flex gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div><strong>The Receipt Voucher has already reduced the Dealer Ledger balance and credit exposure.</strong> Allocation only classifies that receipt against Opening Balance or invoices; it does not post another payment.</div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {[
              ['Total Payment', totalSelectedAmount, `${selectedPayments.length} payment(s) selected`, 'from-blue-500 to-blue-600', IndianRupee],
              ['Allocated', totalAllocated, totalSelectedAmount > 0 ? `${((totalAllocated / totalSelectedAmount) * 100).toFixed(1)}% allocated` : '0% allocated', 'from-green-500 to-green-600', CheckCircle],
              ['Remaining', remainingAmount, totalSelectedAmount > 0 ? `${((remainingAmount / totalSelectedAmount) * 100).toFixed(1)}% unallocated` : '0% unallocated', 'from-orange-500 to-orange-600', AlertCircle],
              ['Total Outstanding', totalOutstanding, `${outstandingTargetCount} target(s): ${outstandingInvoices.length} invoice(s)${openingBalance ? ' + opening balance' : ''}`, 'from-purple-500 to-purple-600', TrendingUp]
            ].map(([label, amount, detail, color, icon]) => (
              <div key={label} className={`bg-gradient-to-r ${color} rounded-lg p-4 text-white shadow-lg`}>
                <div className="flex items-center justify-between mb-2"><span className="text-sm opacity-90">{label}</span>{React.createElement(icon, { className: 'w-5 h-5 opacity-75' })}</div>
                <div className="text-2xl font-bold">₹{formatAmount(amount)}</div>
                <div className="text-xs opacity-75 mt-1">{detail}</div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-lg shadow-sm p-4 mb-6">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-800 flex items-center gap-2"><Filter className="w-5 h-5" /> Filters</h3>
              <button onClick={() => setShowFilters(!showFilters)} className="text-sm text-blue-600">{showFilters ? 'Hide' : 'Show'} Filters</button>
            </div>
            {showFilters && (
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4 pt-3 mt-3 border-t">
                <label className="text-xs font-medium text-gray-700">Search Payments<input ref={paymentSearchInputRef} type="text" value={paymentSearchTerm} onChange={(event) => setPaymentSearchTerm(event.target.value)} placeholder="Voucher number... (Ctrl+F)" className="mt-1 w-full px-3 py-2 text-sm border rounded-lg" /></label>
                <label className="text-xs font-medium text-gray-700">Search Targets<input type="text" value={invoiceSearchTerm} onChange={(event) => setInvoiceSearchTerm(event.target.value)} placeholder="Invoice or opening balance..." className="mt-1 w-full px-3 py-2 text-sm border rounded-lg" /></label>
                <label className="text-xs font-medium text-gray-700">Transaction Mode<select value={transactionModeFilter} onChange={(event) => setTransactionModeFilter(event.target.value)} className="mt-1 w-full px-3 py-2 text-sm border rounded-lg"><option value="All">All</option><option value="Cash">Cash Only</option><option value="Bank">Bank/Online</option></select></label>
                <label className="text-xs font-medium text-gray-700">From Date<input type="date" value={dateFilter.from} onChange={(event) => setDateFilter({ ...dateFilter, from: event.target.value })} className="mt-1 w-full px-3 py-2 text-sm border rounded-lg" /></label>
                <label className="text-xs font-medium text-gray-700">To Date<input type="date" value={dateFilter.to} onChange={(event) => setDateFilter({ ...dateFilter, to: event.target.value })} className="mt-1 w-full px-3 py-2 text-sm border rounded-lg" /></label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow-sm">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold text-gray-800">Unadjusted {partyType === 'Dealer' ? 'Receipts' : 'Payments'}</h2>
                <p className="text-sm text-gray-600 mt-1">Select one or more vouchers to allocate (FIFO by voucher date)</p>
                {selectedPayments.length > 0 && <div className="mt-2 text-sm font-medium text-blue-600">{selectedPayments.length} selected — ₹{formatAmount(totalSelectedAmount)}</div>}
              </div>
              <div className="p-4 max-h-96 overflow-y-auto">
                {loading ? <div className="text-center py-8 text-gray-500">Loading...</div> : getFilteredPayments().length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No unadjusted {partyType === 'Dealer' ? 'receipts' : 'payments'} found</div>
                ) : <div className="space-y-2">{getFilteredPayments().map((payment) => {
                  const selected = selectedPayments.some((item) => item._id === payment._id);
                  return <div key={payment._id} onClick={() => handlePaymentToggle(payment)} className={`p-4 border rounded-lg cursor-pointer ${selected ? 'border-blue-500 bg-blue-50 shadow-md' : 'border-gray-200 hover:border-blue-300'}`}>
                    <div className="flex items-center gap-3"><input type="checkbox" checked={selected} readOnly className="w-5 h-5" /><div className="flex-1">
                      <div className="flex justify-between"><span className="font-medium">{payment.voucherNumber}</span><span className="text-sm text-gray-600">{formatDate(payment.voucherDate)}</span></div>
                      <div className="flex justify-between mt-2"><span className="text-sm text-gray-600">{payment.transactionMode}</span><span className="font-semibold text-blue-600">₹{formatAmount(payment.unallocatedAmount)}</span></div>
                    </div></div>
                  </div>;
                })}</div>}
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-sm">
              <div className="p-6 border-b flex items-start justify-between gap-4">
                <div><h2 className="text-xl font-semibold text-gray-800">Outstanding Allocation Targets</h2><p className="text-sm text-gray-600 mt-1">{partyType === 'Dealer' ? 'Opening Balance is first priority, followed by invoices' : 'Select outstanding supplier invoices to classify payments'}</p></div>
                {partyType === 'Dealer' && (
                  <button onClick={handleAutoAllocate} disabled={loading || !canAutoAllocate} title="Backend allocates Opening Balance first, then invoices" className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg disabled:opacity-50 flex items-center gap-1">
                    <Zap className="w-4 h-4" /> {loading ? 'Allocating...' : 'Auto Allocate'}
                  </button>
                )}
              </div>
              <div className="p-4 max-h-96 overflow-y-auto">
                {loading ? <div className="text-center py-8 text-gray-500">Loading...</div> : noTargetMatches ? (
                  <div className="text-center py-8 text-gray-500">{outstandingTargetCount === 0 ? 'No outstanding opening balance or invoices found' : 'No allocation targets match your filters'}</div>
                ) : <div className="space-y-3">
                  {openingMatchesFilters && (() => {
                    const added = allocations.some((allocation) => allocation.targetKey === OPENING_BALANCE_KEY);
                    return <div className={`p-5 border-2 rounded-xl shadow-sm ${added ? 'border-green-500 bg-green-50' : 'border-amber-400 bg-amber-50'}`}>
                      <div className="flex items-start justify-between mb-3"><div><span className="inline-flex px-2 py-1 rounded-full text-xs font-bold bg-amber-200 text-amber-900">FIRST PRIORITY</span><h3 className="mt-2 text-lg font-bold text-gray-900">Opening Balance (Dr)</h3><div className="text-sm text-gray-600">As of {formatDate(openingBalance.openingBalanceDate)}</div></div><IndianRupee className="w-7 h-7 text-amber-600" /></div>
                      <div className="grid grid-cols-3 gap-2 text-sm mb-3"><div><div className="text-gray-500">Original</div><div className="font-semibold">₹{formatAmount(openingBalance.originalAmount)}</div></div><div><div className="text-gray-500">Already allocated</div><div className="font-semibold text-green-700">₹{formatAmount(openingBalance.allocatedAmount)}</div></div><div><div className="text-gray-500">Remaining</div><div className="font-bold text-red-600">₹{formatAmount(openingBalance.remainingAmount)}</div></div></div>
                      {!added ? <button onClick={() => handleAddAllocation(openingBalance)} disabled={selectedPayments.length === 0 || getAvailableAmount() <= 0} className="w-full px-3 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-50 flex justify-center items-center gap-1"><Plus className="w-4 h-4" /> Add full available amount</button> : <div className="text-center text-sm text-green-700 font-medium flex justify-center gap-1"><CheckCircle className="w-4 h-4" /> Added — edit amount in Allocation Details</div>}
                    </div>;
                  })()}
                  {filteredInvoices.map((invoice) => {
                    const targetKey = String(invoice._id);
                    const added = allocations.some((allocation) => allocation.targetKey === targetKey);
                    return <div key={invoice._id} className={`p-4 border rounded-lg ${added ? 'border-green-500 bg-green-50 shadow-md' : 'border-gray-200 hover:border-blue-300'}`}>
                      <div className="flex justify-between mb-2"><span className="font-medium">{invoice.invoiceNumber}</span><span className="text-sm text-gray-600">{formatDate(invoice.invoiceDate)}</span></div>
                      <div className="flex justify-between mb-2"><span className="text-sm text-gray-600">Pending Amount</span><span className="font-semibold text-red-600">₹{formatAmount(invoice.pendingAmount)}</span></div>
                      {!added ? <button onClick={() => handleAddAllocation(invoice)} disabled={selectedPayments.length === 0 || getAvailableAmount() <= 0} className="w-full mt-2 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg disabled:opacity-50 flex justify-center gap-1"><Plus className="w-4 h-4" /> Add to Allocation</button> : <div className="flex justify-center gap-1 mt-2 text-sm text-green-600 font-medium"><CheckCircle className="w-4 h-4" /> Added to allocation</div>}
                    </div>;
                  })}
                </div>}
              </div>
            </div>
          </div>

          {allocations.length > 0 && (
            <div className="bg-white rounded-lg shadow-sm mt-6">
              <div className="p-6 border-b flex items-center justify-between"><h2 className="text-xl font-semibold text-gray-800">Allocation Details</h2><button onClick={openPreview} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg"><Eye className="w-5 h-5" /> Preview & Save</button></div>
              <div className="overflow-x-auto"><table className="w-full">
                <thead className="bg-gray-50 border-b"><tr>{['Target', 'Date', 'Original Amount', 'Remaining Before', 'Allocate Amount', 'Action'].map((heading) => <th key={heading} className={`${heading.includes('Amount') || heading === 'Remaining Before' ? 'text-right' : heading === 'Action' ? 'text-center' : 'text-left'} px-6 py-3 text-xs font-medium text-gray-500 uppercase`}>{heading}</th>)}</tr></thead>
                <tbody className="divide-y">{allocations.map((allocation) => <tr key={allocation.targetKey} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium">{allocation.targetLabel}<div className="text-xs text-gray-500">{allocation.targetType}</div></td><td className="px-6 py-4 text-sm text-gray-600">{formatDate(allocation.targetDate)}</td><td className="px-6 py-4 text-right">₹{formatAmount(allocation.originalAmount)}</td><td className="px-6 py-4 text-right text-red-600 font-medium">₹{formatAmount(allocation.pendingAmount)}</td>
                  <td className="px-6 py-4 text-right"><input type="number" min="0.01" max={allocation.pendingAmount} step="0.01" value={allocation.allocatedAmount} onChange={(event) => handleAllocationAmountChange(allocation.targetKey, event.target.value)} className="w-32 px-3 py-1.5 text-right border rounded-lg focus:ring-2 focus:ring-blue-500" /></td>
                  <td className="px-6 py-4 text-center"><button onClick={() => handleRemoveAllocation(allocation.targetKey)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Minus className="w-4 h-4" /></button></td>
                </tr>)}<tr className="bg-gray-50 font-semibold"><td colSpan="4" className="px-6 py-4 text-right">Total Allocated:</td><td className="px-6 py-4 text-right text-green-600">₹{formatAmount(totalAllocated)}</td><td /></tr></tbody>
              </table></div>
            </div>
          )}
        </>
      )}

      {showHistory && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"><div className="p-6">
          <div className="flex justify-between mb-6"><h3 className="text-2xl font-bold flex items-center gap-2"><History className="w-6 h-6 text-purple-600" /> Recent Allocations</h3><button onClick={() => setShowHistory(false)}><X className="w-5 h-5" /></button></div>
          {recentAllocations.length === 0 ? <div className="text-center py-12 text-gray-500">No recent allocations found</div> : <div className="space-y-4">{recentAllocations.map((allocation) => <div key={allocation._id || allocation.allocationNumber} className="border rounded-lg p-4">
            <div className="flex justify-between gap-3 mb-3"><div><div className="font-semibold">{allocation.voucherNumber || 'N/A'}</div><div className="text-sm text-gray-600">{formatDate(allocation.createdAt || allocation.allocationDate)}</div><div className={`text-xs font-semibold mt-1 ${allocation.status === 'Reversed' ? 'text-red-600' : 'text-green-600'}`}>{allocation.status || 'Active'}</div></div><div className="text-right"><div className="text-lg font-bold text-green-600">₹{formatAmount(allocation.totalAllocated ?? allocation.totalAmount)}</div><div className="text-xs text-gray-600">{allocation.allocations?.length || 0} target(s)</div>{allocation.status !== 'Reversed' && <button onClick={() => handleReverseAllocation(allocation)} disabled={loading} className="mt-2 inline-flex items-center gap-1 rounded bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"><RotateCcw className="h-3.5 w-3.5" /> Reverse</button>}</div></div>
            {allocation.allocations?.length > 0 && <div className="border-t pt-3 space-y-1">{allocation.allocations.map((row) => <div key={row._id || getTargetKey(row)} className="flex justify-between text-sm text-gray-600"><span>{getTargetLabel(row)}</span><span className="font-medium">₹{formatAmount(row.allocatedAmount)}</span></div>)}</div>}
          </div>)}</div>}
        </div></div></div>
      )}

      {showPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"><div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto"><div className="p-6">
          <div className="flex justify-between mb-6"><h3 className="text-2xl font-bold">Allocation Preview</h3><button onClick={() => setShowPreview(false)}><X className="w-5 h-5" /></button></div>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6"><h4 className="font-semibold mb-3">Selected Payments ({selectedPayments.length})</h4><div className="space-y-2 max-h-40 overflow-y-auto">{selectedPayments.map((payment) => <div key={payment._id} className="bg-white rounded p-2 text-sm"><div className="flex justify-between"><span className="font-medium">{payment.voucherNumber}</span><span className="text-blue-600">₹{formatAmount(payment.unallocatedAmount)}</span></div><div className="text-xs text-gray-600">{formatDate(payment.voucherDate)} — {payment.transactionMode}</div></div>)}</div></div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6"><div className="grid grid-cols-3 gap-4"><div><span className="text-sm text-gray-600">Total Allocated:</span><div className="text-xl font-bold text-green-600">₹{formatAmount(totalAllocated)}</div></div><div><span className="text-sm text-gray-600">Remaining:</span><div className="text-xl font-bold text-orange-600">₹{formatAmount(remainingAmount)}</div></div><div><span className="text-sm text-gray-600">Targets:</span><div className="text-xl font-bold text-blue-600">{allocations.length}</div></div></div></div>
          {selectedPayments.length > 1 && <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mb-6"><h4 className="font-semibold mb-2 flex gap-2"><ArrowRight className="w-4 h-4" /> Payment Distribution (FIFO)</h4><div className="text-xs text-gray-600 mb-3">{partyType === 'Dealer' ? 'Oldest receipt is used first. Opening Balance rows are distributed before invoice rows.' : 'Oldest payment is used first across the selected supplier invoices.'}</div><div className="space-y-2">{distributeAllocationsAcrossPayments().map(({ payment, allocations: rows, available }) => rows.length > 0 && <div key={payment._id} className="bg-white rounded p-3 border"><div className="flex justify-between font-medium text-sm"><span>{payment.voucherNumber}</span><span className="text-purple-600">₹{formatAmount(toAmount(payment.unallocatedAmount) - available)} used</span></div>{rows.map((row, index) => <div key={`${row.targetKey}-${index}`} className="text-xs text-gray-700 mt-1">→ {row.targetLabel}: ₹{formatAmount(row.allocatedAmount)}</div>)}</div>)}</div></div>}
          <div className="border rounded-lg overflow-hidden mb-6"><table className="w-full"><thead className="bg-gray-50"><tr>{['Target', 'Remaining Before', 'Allocated', 'Remaining After', 'Status'].map((heading) => <th key={heading} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{heading}</th>)}</tr></thead><tbody className="divide-y">{allocations.map((allocation) => { const after = roundAmount(allocation.pendingAmount - allocation.allocatedAmount); return <tr key={allocation.targetKey}><td className="px-4 py-3 font-medium">{allocation.targetLabel}</td><td className="px-4 py-3">₹{formatAmount(allocation.pendingAmount)}</td><td className="px-4 py-3 text-green-600">₹{formatAmount(allocation.allocatedAmount)}</td><td className="px-4 py-3">₹{formatAmount(after)}</td><td className="px-4 py-3"><span className={`px-2.5 py-0.5 rounded-full text-xs ${after === 0 ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'}`}>{after === 0 ? 'Full' : 'Partial'}</span></td></tr>; })}</tbody></table></div>
          <div className="flex gap-3"><button onClick={handleSubmit} disabled={loading} className="flex-1 flex justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg disabled:opacity-50"><Save className="w-5 h-5" /> {loading ? 'Saving...' : 'Confirm & Save Allocation'}</button><button onClick={() => setShowPreview(false)} className="px-4 py-3 border rounded-lg">Cancel</button></div>
        </div></div></div>
      )}
    </div>
  );
};

export default PaymentAllocation;
