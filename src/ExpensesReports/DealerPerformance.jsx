import React, { useState, useEffect } from "react";
import {
  Search,
  Filter,
  TrendingUp,
  Award,
  DollarSign,
  Users,
  Calendar,
  BarChart3,
  Star,
  Download,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import * as XLSX from "xlsx";
import apiService from "../services/api.js";
import { downloadExcelWithLogging } from "../utils/downloadLogger.js";
import { toast } from "react-toastify";

function DealerPerformance() {
  const [performanceData, setPerformanceData] = useState([]);
  const [allDealers, setAllDealers] = useState([]);
  const [allDealerObjects, setAllDealerObjects] = useState([]);
  const [dealerTypes, setDealerTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dealerDropdownOpen, setDealerDropdownOpen] = useState(false);
  const [summary, setSummary] = useState({
    totalSales: 0,
    totalQuantity: 0,
    totalSchemes: 0,
    avgPerformance: 0,
    totalProfit: 0
  });
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 5
  });
  const [filter, setFilter] = useState({
    dealerSearch: "",
    dealerSelect: "",
    dealerType: "",
    fromDate: "",
    toDate: "",
    period: "Monthly"
  });
  const [selectedDealer, setSelectedDealer] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showDealerDropdown, setShowDealerDropdown] = useState(false);
  const [sortConfig, setSortConfig] = useState({
    key: "performance",
    direction: "desc",
  });

  // Helper function to parse formatted numbers
  const parseFormattedNumber = (value) => {
    if (typeof value === "number") return value;
    if (typeof value === "string") {
      return parseFloat(value.replace(/,/g, ""));
    }
    return 0;
  };

  // Growth calculation logic:
  // Growth % = ((Current Period Sales - Previous Period Sales) / Previous Period Sales) * 100
  // Target Achievement % = (Current Period Sales / Target Sales) * 100
  // The backend should calculate these based on the selected period (Daily/Weekly/Monthly/Quarterly/Yearly)

  // Load performance data from API
  // Backend should calculate growth based on period:
  // - Daily: Compare with previous day
  // - Weekly: Compare with previous week  
  // - Monthly: Compare with previous month
  // - Quarterly: Compare with previous quarter
  // - Yearly: Compare with previous year
  const loadPerformanceData = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        page: pagination.currentPage,
        limit: pagination.itemsPerPage,
        dealerSearch: filter.dealerSearch,
        dealerSelect: filter.dealerSelect,
        dealerType: filter.dealerType,
        fromDate: filter.fromDate,
        toDate: filter.toDate,
        period: filter.period,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction
      };

      const response = await apiService.getDealerPerformance(params);
      
      if (response && response.success) {
        setPerformanceData(response.data || []);
        setSummary(response.summary || {
          totalSales: 0,
          totalQuantity: 0,
          totalSchemes: 0,
          avgPerformance: 0,
          totalProfit: 0
        });
        setPagination(response.pagination || {
          currentPage: 1,
          totalPages: 1,
          totalItems: 0,
          itemsPerPage: 5
        });
      } else {
        setError("Failed to load performance data");
        toast.error("Failed to load performance data");
      }
    } catch (error) {
      console.error("Error loading performance data:", error);
      setError("Error loading performance data");
      toast.error("Error loading performance data");
    } finally {
      setLoading(false);
    }
  };

  // Load dealers, categories, and dealer types for dropdowns
  const loadDropdownData = async () => {
    try {
      // Load dealers
      const dealersResponse = await apiService.getDealers({ limit: 2000 });
      if (dealersResponse && dealersResponse.success) {
        const dealers = dealersResponse.dealers || [];
        setAllDealers(dealers.map(dealer => dealer.name));
        
        // Extract unique dealer types
        const uniqueDealerTypes = [...new Set(dealers.map(dealer => dealer.dealerType).filter(Boolean))];
        
        setDealerTypes(uniqueDealerTypes);
      }
    } catch (error) {
      console.error("Error loading dropdown data:", error);
    }
  };

  // Generate performance data from invoices
  // This should calculate growth percentages based on the selected period
  // and compare current period sales with previous period sales
  const generatePerformanceData = async () => {
    try {
      setLoading(true);
      const response = await apiService.generateDealerPerformance({
        fromDate: filter.fromDate,
        toDate: filter.toDate,
        period: filter.period
      });
      
      if (response && response.success) {
        toast.success(`Generated ${response.data?.length || 0} performance records`);
        await loadPerformanceData(); // Reload data
      } else {
        toast.error("Failed to generate performance data");
      }
    } catch (error) {
      console.error("Error generating performance data:", error);
      toast.error("Error generating performance data");
    } finally {
      setLoading(false);
    }
  };

  // Auto-refresh data every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      loadPerformanceData();
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    loadPerformanceData();
  }, [pagination.currentPage, pagination.itemsPerPage, sortConfig]);

  useEffect(() => {
    loadDropdownData();
  }, []);

  // Close dealer dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('[data-dealer-dropdown]')) {
        setShowDealerDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilter({ ...filter, [name]: value });
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const handleSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const clearFilters = () => {
    setFilter({
      dealerSearch: "",
      dealerSelect: "",
      dealerType: "",
      fromDate: "",
      toDate: "",
      period: "Monthly"
    });
    setPagination(prev => ({ ...prev, currentPage: 1 }));
  };

  const openModal = (dealer) => {
    setSelectedDealer(dealer);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedDealer(null);
  };

  // Apply filters and reload data
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      loadPerformanceData();
    }, 500); // Debounce filter changes

    return () => clearTimeout(timeoutId);
  }, [filter]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getPerformanceBadge = (performance) => {
    if (performance >= 95)
      return "bg-green-100 text-green-800 border border-green-200";
    if (performance >= 85)
      return "bg-yellow-100 text-yellow-800 border border-yellow-200";
    return "bg-red-100 text-red-800 border border-red-200";
  };

  const getRankBadge = (rank) => {
    if (rank === 1)
      return "bg-yellow-100 text-yellow-800 border border-yellow-200";
    if (rank <= 3) return "bg-blue-100 text-blue-800 border border-blue-200";
    return "bg-gray-100 text-gray-800 border border-gray-200";
  };

  function s2ab(s) {
    const buf = new ArrayBuffer(s.length);
    const view = new Uint8Array(buf);
    for (let i = 0; i < s.length; i++) view[i] = s.charCodeAt(i) & 0xff;
    return buf;
  }

  const handleDownloadExcel = async () => {
    if (performanceData.length === 0) {
      alert(
        "No data available to download. Please adjust filters to include records."
      );
      return;
    }

    try {
      const exportData = performanceData.map((item) => ({
        Rank: item.rank,
        Dealer: item.dealerName,
        "Dealer Type": item.dealerType,
        Quantity: item.quantity,
        "Total Sales": formatCurrency(item.sales),
        Paid: formatCurrency(item.paid || 0),
        Outstanding: formatCurrency(item.outstanding || 0),
        "Growth %": `${(item.growthPercentage || 0).toFixed(1)}%`,
        "Target Achieved": `${(item.targetAchieved || 0).toFixed(1)}%`,
        "Returns %": `${(item.returnsPercentage || 0).toFixed(1)}%`,
        Points: (item.totalPoints || 0).toLocaleString(),
        "Average Discount Availed": `${(item.averageDiscountAvailed || 0).toFixed(1)}%`,
        "Total Profit": formatCurrency(item.totalProfit || 0),
        Date: new Date(item.performanceDate).toLocaleDateString("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
      }));

      const today = new Date().toISOString().slice(0, 10);
      const fileName = `Dealer_Performance_${today}.xlsx`;

      // Use the enhanced download function with logging
      await downloadExcelWithLogging(
        exportData,
        fileName,
        "Dealer Performance",
        "Dealer Performance Report",
        "EXCEL",
        {
          filters: {
            dealerType: filter.dealerType,
            startDate: filter.startDate,
            endDate: filter.endDate,
            search: filter.search,
          },
        }
      );

      console.log("Download Excel: File generated and logged successfully");
    } catch (error) {
      console.error("Download Excel: Error generating file", error);
      alert(
        "An error occurred while generating the Excel file: " +
          error.message +
          ". Please check the console for details and try again."
      );
    }
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= pagination.totalPages) {
      setPagination(prev => ({ ...prev, currentPage: page }));
    }
  };

  const handleItemsPerPageChange = (itemsPerPage) => {
    setPagination(prev => ({ 
      ...prev, 
      itemsPerPage: parseInt(itemsPerPage),
      currentPage: 1 
    }));
  };

  // Calculate total profit for the selected dealer
  const calculateTotalProfit = (dealer) => {
    if (!dealer || !dealer.products) return 0;
    return dealer.products.reduce(
      (total, product) => total + parseFormattedNumber(product.profit),
      0
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="bg-white shadow-sm rounded-xl p-6 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <TrendingUp className="h-6 w-6 text-purple-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Dealer Performance Dashboard
                </h1>
                <p className="text-gray-600">
                  Monitor wholesale and retail dealer performance metrics
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button
                onClick={generatePerformanceData}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Generate Data
              </button>
              <div className="grid grid-cols-4 gap-3">
                <div className="bg-green-50 px-3 py-2 rounded-lg text-center">
                  <div className="text-lg font-bold text-green-600">
                    {formatCurrency(summary.totalSales || 0)}
                  </div>
                  <div className="text-xs text-green-600">Total Sales</div>
                </div>
                <div className="bg-blue-50 px-3 py-2 rounded-lg text-center">
                  <div className="text-lg font-bold text-blue-600">
                    {summary.totalQuantity || 0}
                  </div>
                  <div className="text-xs text-blue-600">Total Quantity</div>
                </div>
                <div className="bg-orange-50 px-3 py-2 rounded-lg text-center">
                  <div className="text-lg font-bold text-orange-600">
                    {formatCurrency(summary.totalSchemes || 0)}
                  </div>
                  <div className="text-xs text-orange-600">Schemes Earned</div>
                </div>
                <div className="bg-purple-50 px-3 py-2 rounded-lg text-center">
                  <div className="text-lg font-bold text-purple-600">
                    {(summary.avgPerformance || 0).toFixed(1)}%
                  </div>
                  <div className="text-xs text-purple-600">Avg Performance</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white shadow-sm rounded-xl p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="h-5 w-5 text-gray-500" />
            <h3 className="text-lg font-semibold text-gray-900">Filters</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="relative" data-dealer-dropdown>
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 z-10" />
              <input
                type="text"
                name="dealerSearch"
                placeholder="Search dealer by name..."
                value={filter.dealerSearch}
                onChange={(e) => {
                  setFilter(prev => ({ ...prev, dealerSearch: e.target.value, dealerSelect: '' }));
                  setPagination(prev => ({ ...prev, currentPage: 1 }));
                }}
                onFocus={() => setShowDealerDropdown(true)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
              />
              {showDealerDropdown && (
                <div className="absolute z-20 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  {allDealers
                    .filter(d => d.toLowerCase().includes(filter.dealerSearch.toLowerCase()))
                    .map((dealer) => (
                      <button
                        key={dealer}
                        onClick={() => {
                          setFilter(prev => ({ ...prev, dealerSearch: dealer, dealerSelect: dealer }));
                          setShowDealerDropdown(false);
                          setPagination(prev => ({ ...prev, currentPage: 1 }));
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-purple-50 border-b border-gray-100 last:border-b-0 transition-colors"
                      >
                        <div className="font-medium text-gray-900">{dealer}</div>
                      </button>
                    ))}
                  {allDealers.filter(d => d.toLowerCase().includes(filter.dealerSearch.toLowerCase())).length === 0 && (
                    <div className="px-4 py-3 text-gray-500 text-sm">No dealers found</div>
                  )}
                </div>
              )}
            </div>
            <select
              name="dealerType"
              value={filter.dealerType}
              onChange={handleFilterChange}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
            >
              <option value="">All Dealer Types</option>
              {dealerTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
            <select
              name="period"
              value={filter.period}
              onChange={handleFilterChange}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
            >
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
              <option value="Quarterly">Quarterly</option>
              <option value="Yearly">Yearly</option>
            </select>
            <div className="flex gap-2">
              <input
                type="date"
                name="fromDate"
                value={filter.fromDate}
                onChange={handleFilterChange}
                className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
              />
              <input
                type="date"
                name="toDate"
                value={filter.toDate}
                onChange={handleFilterChange}
                className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
              />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              onClick={clearFilters}
              className="px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Clear Filters
            </button>
            <button
              onClick={handleDownloadExcel}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all shadow-sm"
            >
              <Download className="h-4 w-4" />
              Download Excel
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white shadow-sm rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Rank
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Dealer
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Dealer Type
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Sales
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Paid
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Outstanding
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Growth %
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Target Achieved
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Returns %
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Points
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Avg Discount
                  </th>
                  <th className="px-3 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="13" className="px-6 py-12 text-center">
                      <div className="flex items-center justify-center">
                        <RefreshCw className="h-6 w-6 animate-spin text-purple-600 mr-2" />
                        <span className="text-gray-600">Loading performance data...</span>
                      </div>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan="13" className="px-6 py-12 text-center">
                      <div className="flex items-center justify-center">
                        <AlertCircle className="h-6 w-6 text-red-600 mr-2" />
                        <span className="text-red-600">{error}</span>
                      </div>
                    </td>
                  </tr>
                ) : performanceData.length === 0 ? (
                  <tr>
                    <td colSpan="13" className="px-6 py-12 text-center">
                      <TrendingUp className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900">
                        No performance records found
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        Try adjusting your filters or generate data from invoices.
                      </p>
                    </td>
                  </tr>
                ) : (
                  performanceData.map((item, index) => (
                    <tr
                      key={item._id || item.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getRankBadge(
                            item.rank
                          )}`}
                        >
                          #{item.rank}
                        </span>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {item.dealerName}
                        </div>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                          {item.dealerType}
                        </span>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {item.quantity}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {formatCurrency(item.sales)}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm text-green-600">
                        {formatCurrency(item.paid || 0)}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm text-red-600">
                        {formatCurrency(item.outstanding || 0)}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm">
                        <span className={`font-medium ${(item.growthPercentage || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {(item.growthPercentage || 0) >= 0 ? '+' : ''}{(item.growthPercentage || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm">
                        <span className={`font-medium ${(item.targetAchieved || 0) >= 80 ? 'text-green-600' : (item.targetAchieved || 0) >= 60 ? 'text-yellow-600' : 'text-red-600'}`}>
                          {(item.targetAchieved || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm text-red-600">
                        {(item.returnsPercentage || 0).toFixed(1)}%
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm text-blue-600">
                        {(item.totalPoints || 0).toLocaleString()}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm text-purple-600">
                        {(item.averageDiscountAvailed || 0).toFixed(1)}%
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap text-sm font-medium">
                        <button
                          onClick={() => openModal(item)}
                          className="flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {performanceData.length > 0 && pagination.totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 bg-white border-t border-gray-200">
              <div className="text-sm text-gray-600 mb-2 sm:mb-0">
                Showing {((pagination.currentPage - 1) * pagination.itemsPerPage) + 1} to{" "}
                {Math.min(pagination.currentPage * pagination.itemsPerPage, pagination.totalItems)} of{" "}
                {pagination.totalItems} entries
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(pagination.currentPage - 1)}
                  disabled={pagination.currentPage === 1}
                  className={`p-2 rounded-lg ${
                    pagination.currentPage === 1
                      ? "text-gray-400 cursor-not-allowed"
                      : "text-purple-600 hover:bg-purple-50"
                  }`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                {Array.from({ length: pagination.totalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-1 rounded-lg text-sm font-medium ${
                        pagination.currentPage === page
                          ? "bg-purple-600 text-white"
                          : "text-gray-600 hover:bg-purple-50"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}
                <button
                  onClick={() => handlePageChange(pagination.currentPage + 1)}
                  disabled={pagination.currentPage === pagination.totalPages}
                  className={`p-2 rounded-lg ${
                    pagination.currentPage === pagination.totalPages
                      ? "text-gray-400 cursor-not-allowed"
                      : "text-purple-600 hover:bg-purple-50"
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Product Details Modal */}
        {isModalOpen && selectedDealer && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-gray-900">
                  Product Details - {selectedDealer.dealerName}
                </h3>
                <button
                  onClick={closeModal}
                  className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="bg-blue-50 p-3 rounded-lg">
                  <div className="text-sm text-blue-600">Total Quantity</div>
                  <div className="text-lg font-bold text-blue-800">
                    {selectedDealer.quantity}
                  </div>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <div className="text-sm text-green-600">Total Sales</div>
                  <div className="text-lg font-bold text-green-800">
                    {formatCurrency(selectedDealer.sales)}
                  </div>
                </div>
                <div className="bg-orange-50 p-3 rounded-lg">
                  <div className="text-sm text-orange-600">Total Points</div>
                  <div className="text-lg font-bold text-orange-800">
                    {(selectedDealer.totalPoints || 0).toLocaleString()}
                  </div>
                </div>
                <div className="bg-purple-50 p-3 rounded-lg">
                  <div className="text-sm text-purple-600">Growth %</div>
                  <div className={`text-lg font-bold ${(selectedDealer.growthPercentage || 0) >= 0 ? 'text-green-800' : 'text-red-800'}`}>
                    {(selectedDealer.growthPercentage || 0) >= 0 ? '+' : ''}{(selectedDealer.growthPercentage || 0).toFixed(1)}%
                  </div>
                </div>
                <div className="bg-yellow-50 p-3 rounded-lg">
                  <div className="text-sm text-yellow-600">Target Achieved</div>
                  <div className={`text-lg font-bold ${(selectedDealer.targetAchieved || 0) >= 80 ? 'text-green-800' : (selectedDealer.targetAchieved || 0) >= 60 ? 'text-yellow-800' : 'text-red-800'}`}>
                    {(selectedDealer.targetAchieved || 0).toFixed(1)}%
                  </div>
                </div>
                <div className="bg-teal-50 p-3 rounded-lg">
                  <div className="text-sm text-teal-600">Total Profit</div>
                  <div className="text-lg font-bold text-teal-800">
                    {formatCurrency(selectedDealer.totalProfit || calculateTotalProfit(selectedDealer))}
                  </div>
                </div>
                <div className="bg-green-100 p-3 rounded-lg">
                  <div className="text-sm text-green-700">Paid Amount</div>
                  <div className="text-lg font-bold text-green-800">
                    {formatCurrency(selectedDealer.paid || 0)}
                  </div>
                </div>
                <div className="bg-red-100 p-3 rounded-lg">
                  <div className="text-sm text-red-700">Outstanding</div>
                  <div className="text-lg font-bold text-red-800">
                    {formatCurrency(selectedDealer.outstanding || 0)}
                  </div>
                </div>
                <div className="bg-indigo-50 p-3 rounded-lg">
                  <div className="text-sm text-indigo-600">Avg Discount</div>
                  <div className="text-lg font-bold text-indigo-800">
                    {(selectedDealer.averageDiscountAvailed || 0).toFixed(1)}%
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <h4 className="text-lg font-medium text-gray-900 mb-3">
                  Products Purchased by {selectedDealer.dealerName}
                </h4>
                
                {selectedDealer.products && selectedDealer.products.length > 0 ? (
                  <div className="space-y-4">
                    {/* Group products by category */}
                    {Object.entries(
                      selectedDealer.products.reduce((acc, product) => {
                        const category = product.category || "Other";
                        if (!acc[category]) acc[category] = [];
                        acc[category].push(product);
                        return acc;
                      }, {})
                    ).map(([category, products]) => (
                      <div key={category} className="bg-gray-50 p-4 rounded-lg">
                        <h5 className="font-medium text-gray-700 mb-3 flex items-center gap-2">
                          <div className={`w-3 h-3 rounded-full ${
                            category === "Sanitary" ? "bg-blue-500" :
                            category === "Plumbing" ? "bg-green-500" :
                            category === "Kitchen" ? "bg-orange-500" :
                            category === "Bathroom" ? "bg-purple-500" :
                            "bg-gray-500"
                          }`}></div>
                          {category} Products ({products.length} items)
                        </h5>
                        <div className="grid gap-3">
                          {products.map((product, index) => (
                            <div
                              key={index}
                              className="bg-white p-3 rounded-lg border border-gray-200"
                            >
                              <div className="flex justify-between items-start mb-2">
                                <div>
                                  <span className="text-sm font-medium text-gray-900">
                                    {product.name}
                                  </span>
                                  <div className="text-xs text-gray-500 mt-1">
                                    Category: {product.category}
                                  </div>
                                </div>
                                <span className="text-sm font-medium text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                  {product.quantity} units
                                </span>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                                <div className="text-gray-500">
                                  <div className="font-medium text-gray-700">Sales Amount</div>
                                  <div className="text-sm font-semibold text-green-600">
                                    {formatCurrency(parseFormattedNumber(product.amount))}
                                  </div>
                                </div>
                                <div className="text-gray-500">
                                  <div className="font-medium text-gray-700">Cost Price</div>
                                  <div className="text-sm font-semibold text-gray-600">
                                    {formatCurrency(parseFormattedNumber(product.costPrice))}
                                  </div>
                                </div>
                                <div className="text-gray-500">
                                  <div className="font-medium text-gray-700">Profit</div>
                                  <div className="text-sm font-semibold text-green-600">
                                    {formatCurrency(parseFormattedNumber(product.profit))}
                                  </div>
                                </div>
                                <div className="text-gray-500">
                                  <div className="font-medium text-gray-700">Points Earned</div>
                                  <div className="text-sm font-semibold text-blue-600">
                                    {product.points || 0}
                                  </div>
                                </div>
                              </div>
                              <div className="mt-2 flex justify-between text-xs text-gray-500">
                                <span>
                                  Profit per unit: {formatCurrency(
                                    parseFormattedNumber(product.profit) / parseFormattedNumber(product.quantity)
                                  )}
                                </span>
                                <span>
                                  Margin: {product.profitMargin?.toFixed(1) || 0}%
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <TrendingUp className="mx-auto h-12 w-12 text-gray-300 mb-2" />
                    <p>No product details available for this dealer.</p>
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default DealerPerformance;

