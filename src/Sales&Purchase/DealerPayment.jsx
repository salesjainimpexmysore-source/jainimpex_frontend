import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTallyShortcuts } from "../hooks/useTallyShortcuts.js";
import {
  Search, RefreshCw, Eye, Filter, X,
  CreditCard, DollarSign, Calendar, FileText,
  CheckCircle, Clock, ChevronLeft, ChevronRight,
  Building, User, Hash, TrendingUp, BarChart3 , IndianRupee
} from "lucide-react";
import apiService from "../services/api";

const DealerPayment = () => {
  const [allocations, setAllocations] = useState([]);
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      fetchAllocations();
    },
    onEscape: () => {
      if (showViewModal) setShowViewModal(false);
    },
  });
  const [dealerFilter, setDealerFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [viewAllocation, setViewAllocation] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [limit] = useState(20);
  const [stats, setStats] = useState({
    totalAllocations: 0,
    totalAmount: 0,
    totalAllocated: 0,
    thisMonthAmount: 0
  });

  const fetchAllocations = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit,
        ...(dealerFilter && { partyId: dealerFilter }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      };
      const response = await apiService.getPaymentAllocations(params);
      if (response.success) {
        let data = response.data || [];
        // Client-side search filter on allocationNumber / partyName / voucherNumber
        if (searchTerm) {
          const q = searchTerm.toLowerCase();
          data = data.filter(a =>
            a.allocationNumber?.toLowerCase().includes(q) ||
            a.partyName?.toLowerCase().includes(q) ||
            a.voucherNumber?.toLowerCase().includes(q)
          );
        }
        setAllocations(data);
        setTotalPages(response.pagination?.totalPages || 1);
        setTotalRecords(response.pagination?.totalRecords || data.length);

        // Compute stats from current page data (full stats would need a separate endpoint)
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        setStats({
          totalAllocations: response.pagination?.totalRecords || data.length,
          totalAmount: data.reduce((s, a) => s + (a.totalAmount || 0), 0),
          totalAllocated: data.reduce((s, a) => s + (a.totalAllocated || 0), 0),
          thisMonthAmount: data
            .filter(a => new Date(a.allocationDate) >= monthStart)
            .reduce((s, a) => s + (a.totalAllocated || 0), 0)
        });
      }
    } catch (error) {
      console.error('Error fetching allocations:', error);
    } finally {
      setLoading(false);
    }
  }, [currentPage, limit, dealerFilter, startDate, endDate, searchTerm]);

  const fetchDealers = async () => {
    try {
      const response = await apiService.getDealers({ page: 1, limit: 200 });
      if (response.success) setDealers(response.dealers || []);
    } catch (e) { console.error(e); }
  };

  useEffect(() => { fetchDealers(); }, []);
  useEffect(() => { fetchAllocations(); }, [fetchAllocations]);

  const handleView = async (allocation) => {
    try {
      const response = await apiService.getPaymentAllocation(allocation._id);
      if (response.success) {
        setViewAllocation(response.data);
      } else {
        setViewAllocation(allocation);
      }
    } catch {
      setViewAllocation(allocation);
    }
    setShowViewModal(true);
  };

  const clearFilters = () => {
    setSearchTerm(""); setDealerFilter("");
    setStartDate(""); setEndDate("");
    setCurrentPage(1);
  };

  const fmt = (n) => (n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
  const fmtDateTime = (d) => d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '-';

  const methodColor = (m) => ({
    Cash: 'bg-green-100 text-green-800',
    Cheque: 'bg-blue-100 text-blue-800',
    UPI: 'bg-purple-100 text-purple-800',
    'Bank Transfer': 'bg-orange-100 text-orange-800',
  }[m] || 'bg-gray-100 text-gray-800');

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <CreditCard className="text-blue-600" size={28} />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Payment Allocations</h1>
                <p className="text-sm text-gray-500">All dealer payments made via payment allocation</p>
              </div>
              {loading && <RefreshCw size={20} className="animate-spin text-blue-600 ml-2" />}
            </div>
            <button onClick={fetchAllocations} disabled={loading}
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors">
              <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total Allocations', value: totalRecords, icon: BarChart3, color: 'blue', isCount: true },
            { label: 'Total Received', value: stats.totalAmount, icon: IndianRupee, color: 'green' },
            { label: 'Total Allocated', value: stats.totalAllocated, icon: TrendingUp, color: 'purple' },
            { label: 'This Month', value: stats.thisMonthAmount, icon: Calendar, color: 'orange' },
          ].map(({ label, value, icon: Icon, color, isCount }) => (
            <div key={label} className="bg-white rounded-xl shadow-sm p-5 border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{label}</p>
                  <p className={`text-2xl font-bold text-${color}-600 mt-1`}>
                    {isCount ? value : `₹${fmt(value)}`}
                  </p>
                </div>
                <div className={`bg-${color}-100 p-3 rounded-full`}>
                  <Icon className={`text-${color}-600`} size={22} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6 border border-gray-100">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input ref={searchInputRef} type="text" placeholder="Search by allocation no, dealer, voucher... (Ctrl+F)"
                value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
            </div>
            <button onClick={() => setShowFilters(!showFilters)}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors ${showFilters ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
              <Filter size={18} /> Filters
              {(dealerFilter || startDate || endDate) && (
                <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                  {[dealerFilter, startDate, endDate].filter(Boolean).length}
                </span>
              )}
            </button>
            {(searchTerm || dealerFilter || startDate || endDate) && (
              <button onClick={clearFilters} className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 flex items-center gap-2">
                <X size={16} /> Clear
              </button>
            )}
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 pt-4 border-t border-gray-200">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dealer</label>
                <select value={dealerFilter} onChange={e => { setDealerFilter(e.target.value); setCurrentPage(1); }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500">
                  <option value="">All Dealers</option>
                  {dealers.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
                <input type="date" value={startDate} onChange={e => { setStartDate(e.target.value); setCurrentPage(1); }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
                <input type="date" value={endDate} onChange={e => { setEndDate(e.target.value); setCurrentPage(1); }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">
              Payment Records
              <span className="ml-2 text-sm font-normal text-gray-500">({totalRecords} total)</span>
            </h2>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <RefreshCw size={32} className="animate-spin text-blue-600" />
              <span className="ml-3 text-gray-500">Loading payments...</span>
            </div>
          ) : allocations.length === 0 ? (
            <div className="text-center py-16 text-gray-500">
              <CreditCard size={48} className="mx-auto mb-3 text-gray-300" />
              <p className="font-medium">No payment allocations found</p>
              <p className="text-sm mt-1">Payments made via Payment Allocation will appear here</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    {['Allocation No', 'Date & Time', 'Dealer', 'Voucher', 'Amount Received', 'Amount Allocated', 'Invoices', 'Created By', 'Actions'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {allocations.map(allocation => (
                    <tr key={allocation._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-blue-700 text-xs bg-blue-50 px-2 py-1 rounded">
                          {allocation.allocationNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-gray-900">{fmtDate(allocation.allocationDate)}</div>
                        <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                          <Clock size={11} />
                          {new Date(allocation.allocationDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">
                          Created: {fmtDateTime(allocation.createdAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Building size={14} className="text-gray-400 flex-shrink-0" />
                          <div>
                            <div className="font-medium text-gray-900">{allocation.partyName || allocation.partyId?.name || '-'}</div>
                            <div className="text-xs text-gray-500">{allocation.partyType}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">{allocation.voucherNumber || '-'}</div>
                        {allocation.voucherType && (
                          <span className={`text-xs px-1.5 py-0.5 rounded ${methodColor(allocation.voucherType)}`}>
                            {allocation.voucherType}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-gray-900">₹{fmt(allocation.totalAmount)}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-green-700">₹{fmt(allocation.totalAllocated)}</span>
                        {allocation.totalAmount > allocation.totalAllocated && (
                          <div className="text-xs text-orange-600 mt-0.5">
                            Unallocated: ₹{fmt(allocation.totalAmount - allocation.totalAllocated)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          {(allocation.allocations || []).slice(0, 2).map((inv, i) => (
                            <div key={i} className="text-xs bg-gray-100 rounded px-2 py-1">
                              <span className="font-medium">{inv.invoiceNumber}</span>
                              <span className="text-green-700 ml-1">₹{fmt(inv.allocatedAmount)}</span>
                              <span className={`ml-1 px-1 rounded text-xs ${inv.paymentStatus === 'Full' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                {inv.paymentStatus}
                              </span>
                            </div>
                          ))}
                          {(allocation.allocations || []).length > 2 && (
                            <span className="text-xs text-blue-600">+{allocation.allocations.length - 2} more</span>
                          )}
                          {(allocation.allocations || []).length === 0 && (
                            <span className="text-xs text-gray-400">No invoices</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-xs text-gray-600">
                          <User size={12} />
                          {allocation.createdBy?.name || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => handleView(allocation)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="View Details">
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <p className="text-sm text-gray-600">
                Page {currentPage} of {totalPages} ({totalRecords} records)
              </p>
              <div className="flex gap-2">
                <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}
                  className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  <ChevronLeft size={16} />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const page = Math.max(1, Math.min(currentPage - 2, totalPages - 4)) + i;
                  return (
                    <button key={page} onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1 rounded-lg border text-sm ${currentPage === page ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 hover:bg-gray-50'}`}>
                      {page}
                    </button>
                  );
                })}
                <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
                  className="p-2 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* View Modal */}
      {showViewModal && viewAllocation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Payment Allocation Details</h2>
                <p className="text-sm text-gray-500 font-mono mt-1">{viewAllocation.allocationNumber}</p>
              </div>
              <button onClick={() => setShowViewModal(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Allocation Date', value: fmtDate(viewAllocation.allocationDate), icon: Calendar },
                  { label: 'Created At', value: fmtDateTime(viewAllocation.createdAt), icon: Clock },
                  { label: 'Dealer / Party', value: viewAllocation.partyName || '-', icon: Building },
                  { label: 'Voucher Number', value: viewAllocation.voucherNumber || '-', icon: Hash },
                  { label: 'Voucher Type', value: viewAllocation.voucherType || '-', icon: FileText },
                  { label: 'Created By', value: viewAllocation.createdBy?.name || '-', icon: User },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label} className="bg-gray-50 rounded-lg p-3">
                    <div className="flex items-center gap-2 text-xs text-gray-500 mb-1">
                      <Icon size={12} /> {label}
                    </div>
                    <div className="font-semibold text-gray-900 text-sm">{value}</div>
                  </div>
                ))}
              </div>

              {/* Amount Summary */}
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <h3 className="font-semibold text-blue-900 mb-3 flex items-center gap-2">
                  <IndianRupee size={16} /> Amount Summary
                </h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div>
                    <p className="text-xs text-gray-500">Total Received</p>
                    <p className="text-lg font-bold text-gray-900">₹{fmt(viewAllocation.totalAmount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Total Allocated</p>
                    <p className="text-lg font-bold text-green-700">₹{fmt(viewAllocation.totalAllocated)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Unallocated</p>
                    <p className="text-lg font-bold text-orange-600">
                      ₹{fmt((viewAllocation.totalAmount || 0) - (viewAllocation.totalAllocated || 0))}
                    </p>
                  </div>
                </div>
              </div>

              {/* Invoice Allocations */}
              {viewAllocation.allocations?.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <FileText size={16} /> Invoice Allocations ({viewAllocation.allocations.length})
                  </h3>
                  <div className="space-y-2">
                    {viewAllocation.allocations.map((inv, i) => (
                      <div key={i} className="border border-gray-200 rounded-lg p-3 bg-white">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-semibold text-gray-900">{inv.invoiceNumber}</span>
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${inv.paymentStatus === 'Full' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                            {inv.paymentStatus === 'Full' ? <CheckCircle size={12} className="inline mr-1" /> : null}
                            {inv.paymentStatus}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-xs text-gray-600">
                          <div>
                            <span className="text-gray-400">Invoice Date</span>
                            <p className="font-medium">{fmtDate(inv.invoiceDate)}</p>
                          </div>
                          <div>
                            <span className="text-gray-400">Invoice Amount</span>
                            <p className="font-medium">₹{fmt(inv.invoiceAmount)}</p>
                          </div>
                          <div>
                            <span className="text-gray-400">Allocated</span>
                            <p className="font-medium text-green-700">₹{fmt(inv.allocatedAmount)}</p>
                          </div>
                          <div>
                            <span className="text-gray-400">Remaining</span>
                            <p className="font-medium text-orange-600">₹{fmt(inv.remainingAmount)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              {viewAllocation.notes && (
                <div className="bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-500 mb-1">Notes</p>
                  <p className="text-sm text-gray-800">{viewAllocation.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DealerPayment;
