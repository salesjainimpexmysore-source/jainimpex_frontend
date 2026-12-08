import React, { useState, useMemo, useEffect } from 'react';
import { 
  Calendar, 
  Download, 
  Filter, 
  TrendingUp, 
  TrendingDown, 
  IndianRupee,
  Users, 
  Package,
  BarChart3,
  Search,
  RefreshCw,
  TrendingUpIcon,
  Loader
} from 'lucide-react';
import apiService from '../services/api';
import { downloadExcelWithLogging } from '../utils/downloadLogger.js';

const BillWiseProfit = () => {
  const [analysisType, setAnalysisType] = useState('dealer'); // dealer or supplier
  const [dateFrom, setDateFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Dynamic data state
  const [billData, setBillData] = useState([]);
  const [groupedData, setGroupedData] = useState([]);
  const [summaryStats, setSummaryStats] = useState({
    totalSalePrice: 0,
    totalDiscount: 0,
    totalRevenue: 0,
    totalCost: 0,
    totalProfit: 0,
    avgProfitMargin: 0
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10,
    hasNextPage: false,
    hasPrevPage: false
  });

  // Fetch bill-wise profit analysis
  const fetchBillWiseProfit = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        analysisType,
        startDate: dateFrom,
        endDate: dateTo,
        search: searchTerm,
        page: currentPage,
        limit: itemsPerPage
      };

      const response = await apiService.getBillWiseProfitAnalysis(params);
      
      if (response.success) {
        setBillData(response.data);
        setSummaryStats(response.summary);
        setPagination(response.pagination);
      } else {
        setError('Failed to fetch bill data');
      }
    } catch (error) {
      console.error('Error fetching bill-wise profit:', error);
      setError('Error fetching bill data');
    } finally {
      setLoading(false);
    }
  };

  // Fetch grouped profit analysis
  const fetchGroupedProfit = async () => {
    try {
      const params = {
        analysisType,
        startDate: dateFrom,
        endDate: dateTo,
        search: searchTerm
      };

      const response = await apiService.getGroupedProfitAnalysis(params);
      
      if (response.success) {
        setGroupedData(response.data);
      }
    } catch (error) {
      console.error('Error fetching grouped profit:', error);
    }
  };

  // Fetch data when filters change
  useEffect(() => {
    fetchBillWiseProfit();
    if (searchTerm) {
      fetchGroupedProfit();
    }
  }, [analysisType, dateFrom, dateTo, searchTerm, currentPage, itemsPerPage]);

  // Pagination handlers
  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage);
    setCurrentPage(1);
  };

  const exportToExcel = async () => {
    if (billData.length === 0) {
      alert('No data available to export');
      return;
    }

    try {
      const exportData = billData.map(bill => ({
        'Bill No': bill.billNo,
        'Date': bill.date,
        'Dealer': bill.dealerName,
        'Supplier': bill.supplierName,
        'Gross Sale': bill.totalSalePrice,
        'Discount': bill.totalDiscount,
        'Net Revenue': bill.totalRevenue,
        'Total Cost': bill.totalCost,
        'Total Profit': bill.totalProfit,
        'Profit Margin %': bill.profitMargin.toFixed(2)
      }));

      const fileName = `profit-analysis-${analysisType}-${dateFrom}-to-${dateTo}.xlsx`;

      // Use the enhanced download function with logging
      await downloadExcelWithLogging(
        exportData,
        fileName,
        'Bill Wise Profit',
        'Bill Wise Profit Analysis',
        'EXCEL',
        {
          filters: {
            analysisType: analysisType,
            dateFrom: dateFrom,
            dateTo: dateTo,
            searchTerm: searchTerm,
            recordsCount: billData.length,
            totalProfit: billData.reduce((sum, bill) => sum + (bill.totalProfit || 0), 0),
            totalRevenue: billData.reduce((sum, bill) => sum + (bill.totalRevenue || 0), 0)
          }
        }
      );

    } catch (error) {
      console.error('Error exporting Excel:', error);
      alert('Failed to export Excel file: ' + error.message);
    }
  };

  const resetDateFilter = () => {
    setDateFrom(`${new Date().getFullYear()}-01-01`);
    setDateTo(new Date().toISOString().split('T')[0]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-orange-50 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center space-x-3 mb-2">
            <div className="p-3 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl shadow-lg">
              <TrendingUpIcon className="h-8 w-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-transparent">
                Profit Analysis Dashboard
              </h1>
              <p className="text-gray-600 mt-1">Analyze your business profitability across bills, dealers, and suppliers</p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-wrap gap-4 items-center">
            {/* Analysis Type Toggle */}
            <div className="flex bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => setAnalysisType('dealer')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  analysisType === 'dealer' 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Users className="w-4 h-4 inline mr-2" />
                Dealer Wise
              </button>
              <button
                onClick={() => setAnalysisType('supplier')}
                className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                  analysisType === 'supplier' 
                    ? 'bg-blue-600 text-white' 
                    : 'text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Package className="w-4 h-4 inline mr-2" />
                Supplier Wise
              </button>
            </div>

            {/* Date Filters */}
            <div className="flex gap-2 items-center">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-4 py-2 border rounded-md"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-4 py-2 border rounded-md"
              />
              <button
                onClick={resetDateFilter}
                className="px-1 py-1 bg-gray-500 text-white rounded-md text-sm font-medium hover:bg-gray-600 transition-colors"
              >
                <RefreshCw className="w-4 h-4 inline mr-2" />
                Reset
              </button>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search bills, dealers, suppliers..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Export Button */}
            <button
              onClick={exportToExcel}
              className="px-4 py-2 bg-green-600 text-white rounded-md text-sm font-medium hover:bg-green-700 transition-colors"
            >
              <Download className="w-4 h-4 inline mr-2" />
              Export to Excel
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Sale Price</p>
                <p className="text-2xl font-bold text-gray-900">
                  {loading ? <Loader className="w-6 h-6 animate-spin" /> : `₹${summaryStats.totalSalePrice.toLocaleString()}`}
                </p>
              </div>
              <div className="p-3 bg-blue-100 rounded-full">
                <IndianRupee className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Cost</p>
                <p className="text-2xl font-bold text-gray-900">
                  {loading ? <Loader className="w-6 h-6 animate-spin" /> : `₹${summaryStats.totalCost.toLocaleString()}`}
                </p>
              </div>
              <div className="p-3 bg-red-100 rounded-full">
                <TrendingDown className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Discount</p>
                <p className="text-2xl font-bold text-gray-900">
                  {loading ? <Loader className="w-6 h-6 animate-spin" /> : `₹${summaryStats.totalDiscount.toLocaleString()}`}
                </p>
              </div>
              <div className="p-3 bg-orange-100 rounded-full">
                <TrendingDown className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Profit</p>
                <p className="text-2xl font-bold text-green-600">
                  {loading ? <Loader className="w-6 h-6 animate-spin" /> : `₹${summaryStats.totalProfit.toLocaleString()}`}
                </p>
              </div>
              <div className="p-3 bg-green-100 rounded-full">
                <TrendingUp className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Profit Margin</p>
                <p className="text-2xl font-bold text-purple-600">
                  {loading ? <Loader className="w-6 h-6 animate-spin" /> : `${summaryStats.avgProfitMargin.toFixed(1)}%`}
                </p>
              </div>
              <div className="p-3 bg-purple-100 rounded-full">
                <BarChart3 className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid - Dealer/Supplier Wise Profit (only shown when searchTerm is not empty) */}
        {searchTerm && (
          <div className="grid grid-cols-1 gap-6 mb-6">
            <div className="bg-white rounded-lg shadow-sm">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900">
                  {analysisType === 'dealer' ? 'Dealer' : 'Supplier'} Wise Profit Analysis
                </h2>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {groupedData.map((item, index) => (
                    <div key={index} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-medium text-gray-900">{item.name}</h3>
                        <span className="px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full">
                          {item.billCount} bills
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Sale Price</p>
                          <p className="font-medium">₹{item.totalSalePrice.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Discount</p>
                          <p className="font-medium">₹{item.totalDiscount.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Net Revenue</p>
                          <p className="font-medium">₹{item.totalRevenue.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Cost</p>
                          <p className="font-medium">₹{item.totalCost.toLocaleString()}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Profit</p>
                          <p className="font-medium text-green-600">₹{item.totalProfit.toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="mt-3">
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-green-600 h-2 rounded-full" 
                            style={{ width: `${(item.totalProfit / item.totalRevenue) * 100}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Profit Margin: {((item.totalProfit / item.totalRevenue) * 100).toFixed(1)}%
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bill Details Table */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="p-6 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Bill Details</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Bill No</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {analysisType === 'dealer' ? 'Dealer' : 'Supplier'}
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Gross Revenue</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Discount</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Net Revenue</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Cost</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Profit</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Margin %</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center">
                      <Loader className="w-6 h-6 animate-spin mx-auto" />
                      <p className="mt-2 text-gray-600">Loading bill data...</p>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center text-red-600">
                      {error}
                    </td>
                  </tr>
                ) : billData.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center text-gray-600">
                      No bills found for the selected criteria
                    </td>
                  </tr>
                ) : (
                  billData.map((bill) => (
                  <tr key={bill.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-blue-600">
                      {bill.billNo}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {new Date(bill.date).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {analysisType === 'dealer' ? bill.dealerName : bill.supplierName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      ₹{bill.totalSalePrice.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      ₹{bill.totalDiscount.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      ₹{bill.totalRevenue.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      ₹{bill.totalCost.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 text-right font-medium">
                      ₹{bill.totalProfit.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right">
                      {bill.profitMargin.toFixed(1)}%
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
          
          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="bg-white px-6 py-4 border-t border-gray-200">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                {/* Items per page selector */}
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600">Items per page:</span>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => handleItemsPerPageChange(parseInt(e.target.value))}
                    className="border border-gray-300 rounded-md px-2 py-1 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                {/* Page info */}
                <div className="text-sm text-gray-600">
                  Showing page {pagination.currentPage} of {pagination.totalPages} 
                  ({pagination.totalItems} total items)
                </div>

                {/* Pagination buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePageChange(pagination.currentPage - 1)}
                    disabled={!pagination.hasPrevPage}
                    className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    Previous
                  </button>
                  
                  {/* Page numbers */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, pagination.totalPages) }, (_, i) => {
                      const startPage = Math.max(1, pagination.currentPage - 2);
                      const pageNum = startPage + i;
                      if (pageNum > pagination.totalPages) return null;
                      
                      return (
                        <button
                          key={pageNum}
                          onClick={() => handlePageChange(pageNum)}
                          className={`px-3 py-1 text-sm border rounded-md ${
                            pageNum === pagination.currentPage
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
                    onClick={() => handlePageChange(pagination.currentPage + 1)}
                    disabled={!pagination.hasNextPage}
                    className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BillWiseProfit;