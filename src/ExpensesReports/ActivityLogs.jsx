import React, { useState, useEffect, useRef } from "react";
import { useTallyShortcuts } from "../hooks/useTallyShortcuts.js";
import {
  Search,
  Filter,
  Calendar,
  User,
  Monitor,
  Clock,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  AlertCircle,
  XCircle,
} from "lucide-react";
import apiService from "../services/api.js";
import { downloadExcelWithLogging, logDownload } from "../utils/downloadLogger.js";

function ActivityLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      fetchLogs();
      fetchLogStatistics();
    },
    onEscape: () => {
      if (showStatsModal) setShowStatsModal(false);
    },
  });
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState({ 
    module: "", 
    username: "", 
    action: "",
    startDate: "",
    endDate: "",
    search: "",
    status: ""
  });
  const [sortConfig, setSortConfig] = useState({
    key: "timestamp",
    direction: "desc",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const itemsPerPage = 10;
  const [availableModules, setAvailableModules] = useState([]);
  const [availableActions, setAvailableActions] = useState([]);
  const [logStats, setLogStats] = useState(null);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [cleanupDays, setCleanupDays] = useState(30);

  useEffect(() => {
    fetchActivityLogs();
    fetchLogStatistics();
  }, [currentPage, filter, sortConfig]);

  const fetchActivityLogs = async () => {
    try {
      setLoading(true);
      setError(null);

      const params = {
        page: currentPage,
        limit: itemsPerPage,
        ...filter,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
      };

      // Remove empty filter values
      Object.keys(params).forEach(key => {
        if (params[key] === "" || params[key] === null || params[key] === undefined) {
          delete params[key];
        }
      });

      const response = await apiService.getActivityLogs(params);
      
      if (response.success) {
        setLogs(response.data);
        setTotalPages(response.pagination.totalPages);
        setTotalItems(response.pagination.totalItems);
        
        // Set available filters
        if (response.filters) {
          setAvailableModules(response.filters.modules || []);
          setAvailableActions(response.filters.actions || []);
        }
      } else {
        setError("Failed to fetch activity logs");
      }
    } catch (err) {
      console.error("Error fetching activity logs:", err);
      setError(err.message || "Failed to fetch activity logs");
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilter({ ...filter, [name]: value });
    setCurrentPage(1); // Reset to first page on filter change
  };

  const handleSort = (key) => {
    let direction = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
    setCurrentPage(1); // Reset to first page on sort
  };

  const clearFilters = () => {
    setFilter({ 
      module: "", 
      username: "", 
      action: "",
      startDate: "",
      endDate: "",
      search: "",
      status: ""
    });
    setCurrentPage(1); // Reset to first page on clear filters
  };

  const refreshData = () => {
    fetchActivityLogs();
    fetchLogStatistics();
  };

  const fetchLogStatistics = async () => {
    try {
      const response = await apiService.getLogStatistics();
      if (response.success) {
        setLogStats(response.data);
      }
    } catch (error) {
      console.error("Error fetching log statistics:", error);
      // Set default stats if API fails
      setLogStats({
        total: { activityLogs: 0, downloadLogs: 0, combined: 0 },
        recent: { activityLogs: 0, downloadLogs: 0, combined: 0 },
        old: { activityLogs: 0, downloadLogs: 0, combined: 0 }
      });
    }
  };

  const handleManualCleanup = async () => {
    if (window.confirm(`Are you sure you want to clean up logs older than ${cleanupDays} day(s)? This action cannot be undone.`)) {
      try {
        setLoading(true);
        const response = await apiService.manualLogCleanup(cleanupDays);
        if (response.success) {
          alert(`Successfully cleaned up ${response.data.totalDeleted} old logs!`);
          fetchActivityLogs();
          fetchLogStatistics();
        } else {
          alert("Failed to cleanup logs");
        }
      } catch (error) {
        console.error("Error cleaning up logs:", error);
        alert("Error cleaning up logs: " + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const clearAllData = async () => {
    if (window.confirm("Are you sure you want to clear all activity logs? This action cannot be undone.")) {
      try {
        setLoading(true);
        const response = await apiService.clearAllActivityLogs();
        if (response.success) {
          alert(`Successfully cleared ${response.data?.totalDeleted || 0} activity logs!`);
          fetchActivityLogs();
          fetchLogStatistics();
        } else {
          alert("Failed to clear activity logs");
        }
      } catch (error) {
        console.error("Error clearing activity logs:", error);
        alert("Error clearing activity logs: " + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const formatDateTime = (timestamp) => {
    return new Date(timestamp).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const handleDownloadExcel = async () => {
    try {
      
      // Show loading state
      setLoading(true);
      
      // Fetch ALL data for export (not just current page)
      const exportParams = {
        limit: 10000, // Large limit to get all data
        page: 1,
        ...filter,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
      };

      // Remove empty filter values
      Object.keys(exportParams).forEach(key => {
        if (exportParams[key] === "" || exportParams[key] === null || exportParams[key] === undefined) {
          delete exportParams[key];
        }
      });

      
      const response = await apiService.getActivityLogs(exportParams);
      
      if (!response.success || !response.data || response.data.length === 0) {
        alert("No data available to download. Please adjust filters to include logs.");
        return;
      }

      
      const exportData = response.data.map((log) => ({
        Username: log.username || "",
        "Module Accessed": log.module || "",
        Activity: log.activity || "",
        Action: log.action || "",
        Status: log.status || "",
        Timestamp: formatDateTime(log.timestamp) || "",
        "IP Address": log.ipAddress || "",
        "User Agent": log.userAgent || "",
        "Session ID": log.sessionId || "",
      }));

      const today = new Date().toISOString().slice(0, 10);
      const fileName = `Activity_Logs_${today}.xlsx`;


      // Use the enhanced download function with logging
      await downloadExcelWithLogging(
        exportData,
        fileName,
        "Activity Logs",
        "Activity Logs Export",
        "EXCEL",
        {
          filters: {
            module: filter.module,
            action: filter.action,
            startDate: filter.startDate,
            endDate: filter.endDate,
            search: filter.search,
            status: filter.status,
          },
          totalRecords: response.pagination?.totalItems || exportData.length,
        }
      );

      
      // Show success message
      alert(`Successfully exported ${exportData.length} activity logs to Excel!`);
      
    } catch (error) {
      console.error("Download Excel: Error generating file", {
        message: error.message,
        stack: error.stack,
        error: error,
      });
      alert(
        "An error occurred while generating the Excel file: " +
          error.message +
          ". Please check the console for details and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadCSV = async () => {
    try {
      
      // Show loading state
      setLoading(true);
      
      // Fetch ALL data for export (not just current page)
      const exportParams = {
        limit: 10000, // Large limit to get all data
        page: 1,
        ...filter,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
      };

      // Remove empty filter values
      Object.keys(exportParams).forEach(key => {
        if (exportParams[key] === "" || exportParams[key] === null || exportParams[key] === undefined) {
          delete exportParams[key];
        }
      });

      
      const response = await apiService.getActivityLogs(exportParams);
      
      if (!response.success || !response.data || response.data.length === 0) {
        alert("No data available to download. Please adjust filters to include logs.");
        return;
      }

      
      // Prepare CSV data
      const headers = [
        'Username',
        'Module Accessed', 
        'Activity',
        'Action',
        'Status',
        'Timestamp',
        'IP Address',
        'User Agent',
        'Session ID'
      ];
      
      const csvRows = [headers.join(',')];
      
      response.data.forEach((log) => {
        const row = [
          `"${(log.username || '').replace(/"/g, '""')}"`,
          `"${(log.module || '').replace(/"/g, '""')}"`,
          `"${(log.activity || '').replace(/"/g, '""')}"`,
          `"${(log.action || '').replace(/"/g, '""')}"`,
          `"${(log.status || '').replace(/"/g, '""')}"`,
          `"${formatDateTime(log.timestamp) || ''}"`,
          `"${(log.ipAddress || '').replace(/"/g, '""')}"`,
          `"${(log.userAgent || '').replace(/"/g, '""')}"`,
          `"${(log.sessionId || '').replace(/"/g, '""')}"`
        ];
        csvRows.push(row.join(','));
      });

      const csvContent = csvRows.join('\n');
      const today = new Date().toISOString().slice(0, 10);
      const fileName = `Activity_Logs_${today}.csv`;


      // Create and download CSV file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      
      // Log the successful download
      await logDownload(
        "Activity Logs",
        "Activity Logs CSV Export",
        "CSV",
        blob.size,
        {
          filters: {
            module: filter.module,
            action: filter.action,
            startDate: filter.startDate,
            endDate: filter.endDate,
            search: filter.search,
            status: filter.status,
          },
          totalRecords: response.pagination?.totalItems || response.data.length,
        }
      );
      
      // Show success message
      alert(`Successfully exported ${response.data.length} activity logs to CSV!`);
      
    } catch (error) {
      console.error("Download CSV: Error generating file", {
        message: error.message,
        stack: error.stack,
        error: error,
      });
      alert(
        "An error occurred while generating the CSV file: " +
          error.message +
          ". Please check the console for details and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="bg-white shadow-sm rounded-xl p-6 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Monitor className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Subadmin Activity Logs
                </h1>
                <p className="text-gray-600">
                  Track subadmin daily activities and module access
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={refreshData}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                onClick={() => setShowStatsModal(true)}
                className="flex items-center gap-2 px-3 py-2 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors"
              >
                <Monitor className="h-4 w-4" />
                Statistics
              </button>
              <div className="flex items-center gap-1">
                <select
                  value={cleanupDays}
                  onChange={(e) => setCleanupDays(Number(e.target.value))}
                  className="px-2 py-2 border border-orange-300 rounded-l-lg text-sm bg-orange-50 text-orange-700 focus:ring-2 focus:ring-orange-500"
                >
                  <option value={1}>1 day</option>
                  <option value={2}>2 days</option>
                  <option value={3}>3 days</option>
                  <option value={4}>4 days</option>
                  <option value={5}>5 days</option>
                  <option value={6}>6 days</option>
                  <option value={7}>7 days</option>
                  <option value={15}>15 days</option>
                  <option value={30}>30 days</option>
                </select>
                <button
                  onClick={handleManualCleanup}
                  disabled={loading}
                  className="flex items-center gap-2 px-3 py-2 bg-orange-600 text-white hover:bg-orange-700 rounded-r-lg transition-colors disabled:opacity-50"
                >
                  <AlertCircle className="h-4 w-4" />
                  Cleanup
                </button>
              </div>
              {totalItems > 0 && (
                <button
                  onClick={clearAllData}
                  disabled={loading}
                  className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50"
                >
                  <AlertCircle className="h-4 w-4" />
                  Clear All Data
                </button>
              )}
              <div className="bg-gray-100 px-3 py-2 rounded-lg">
                <span className="text-sm font-medium text-gray-600">
                  Total Logs: {totalItems}
                </span>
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="relative">
              <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                name="username"
                placeholder="Filter by username"
                value={filter.username}
                onChange={handleFilterChange}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                ref={searchInputRef}
                type="text"
                name="search"
                placeholder="Search in logs (Ctrl+F)"
                value={filter.search}
                onChange={handleFilterChange}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="relative">
              <Monitor className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <select
                name="module"
                value={filter.module}
                onChange={handleFilterChange}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="">All Modules</option>
                {availableModules.map((module) => (
                  <option key={module} value={module}>
                    {module}
                  </option>
                ))}
              </select>
            </div>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="date"
                name="startDate"
                placeholder="Start Date"
                value={filter.startDate}
                onChange={handleFilterChange}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="date"
                name="endDate"
                placeholder="End Date"
                value={filter.endDate}
                onChange={handleFilterChange}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div className="relative">
              <select
                name="action"
                value={filter.action}
                onChange={handleFilterChange}
                className="w-full pl-4 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="">All Actions</option>
                {availableActions.map((action) => (
                  <option key={action} value={action}>
                    {action}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              onClick={clearFilters}
              className="px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Clear Filters
            </button>
            <div className="flex gap-2">
              <button
                onClick={handleDownloadExcel}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {loading ? "Exporting..." : "Download Excel"}
              </button>
              <button
                onClick={handleDownloadCSV}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Download className="h-4 w-4" />
                Download CSV
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white shadow-sm rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th
                    onClick={() => handleSort("username")}
                    className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Username
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort("module")}
                    className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Monitor className="h-4 w-4" />
                      Module Accessed
                    </div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Activity
                  </th>
                  <th
                    onClick={() => handleSort("action")}
                    className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    Action
                  </th>
                  <th
                    onClick={() => handleSort("status")}
                    className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    Status
                  </th>
                  <th
                    onClick={() => handleSort("timestamp")}
                    className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Timestamp
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center">
                      <div className="flex items-center justify-center">
                        <RefreshCw className="h-6 w-6 animate-spin text-blue-600 mr-2" />
                        <span className="text-gray-600">Loading activity logs...</span>
                      </div>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center">
                        <AlertCircle className="h-12 w-12 text-red-400 mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">
                          Error Loading Logs
                        </h3>
                        <p className="text-gray-600 mb-4">{error}</p>
                        <button
                          onClick={refreshData}
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          Try Again
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center">
                      <Monitor className="mx-auto h-12 w-12 text-gray-400" />
                      <h3 className="mt-2 text-sm font-medium text-gray-900">
                        No activity logs found
                      </h3>
                      <p className="mt-1 text-sm text-gray-500">
                        Try adjusting your filters.
                      </p>
                    </td>
                  </tr>
                ) : (
                  logs.map((log, index) => (
                    <tr
                      key={log._id}
                      className={`hover:bg-gray-50 transition-colors ${
                        index % 2 === 0 ? "bg-white" : "bg-gray-25"
                      }`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="h-8 w-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-sm font-medium text-blue-600">
                              {log.username
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .toUpperCase()}
                            </span>
                          </div>
                          <div className="ml-3">
                            <div className="text-sm font-medium text-gray-900">
                              {log.username}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {log.module}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-600">
                          {log.activity}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          log.action === 'CREATE' ? 'bg-green-100 text-green-800' :
                          log.action === 'UPDATE' ? 'bg-yellow-100 text-yellow-800' :
                          log.action === 'DELETE' ? 'bg-red-100 text-red-800' :
                          log.action === 'LOGIN' ? 'bg-blue-100 text-blue-800' :
                          log.action === 'LOGOUT' ? 'bg-gray-100 text-gray-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          log.status === 'SUCCESS' ? 'bg-green-100 text-green-800' :
                          log.status === 'FAILED' ? 'bg-red-100 text-red-800' :
                          'bg-yellow-100 text-yellow-800'
                        }`}>
                          {log.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDateTime(log.timestamp)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          {logs.length > 0 && !loading && !error && (
            <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 bg-white border-t border-gray-200">
              <div className="text-sm text-gray-600 mb-2 sm:mb-0">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to{" "}
                {Math.min(currentPage * itemsPerPage, totalItems)} of{" "}
                {totalItems} entries
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className={`p-2 rounded-lg transition-colors ${
                    currentPage === 1
                      ? "text-gray-400 cursor-not-allowed"
                      : "text-blue-600 hover:bg-blue-50"
                  }`}
                  title="Previous page"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                
                {/* Show page numbers with ellipsis for large page counts */}
                {totalPages <= 10 ? (
                  // Show all pages if 10 or fewer
                  Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                        currentPage === page
                          ? "bg-blue-600 text-white"
                          : "text-gray-600 hover:bg-blue-50"
                      }`}
                    >
                      {page}
                    </button>
                  ))
                ) : (
                  // Show smart pagination for large page counts
                  <>
                    {/* Always show first page */}
                    <button
                      onClick={() => handlePageChange(1)}
                      className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                        currentPage === 1
                          ? "bg-blue-600 text-white"
                          : "text-gray-600 hover:bg-blue-50"
                      }`}
                    >
                      1
                    </button>
                    
                    {/* Show ellipsis if current page is far from start */}
                    {currentPage > 4 && (
                      <span className="px-2 text-gray-400">...</span>
                    )}
                    
                    {/* Show pages around current page */}
                    {Array.from({ length: Math.min(5, totalPages - 2) }, (_, i) => {
                      const startPage = Math.max(2, currentPage - 2);
                      const page = startPage + i;
                      if (page >= totalPages) return null;
                      
                      return (
                        <button
                          key={page}
                          onClick={() => handlePageChange(page)}
                          className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                            currentPage === page
                              ? "bg-blue-600 text-white"
                              : "text-gray-600 hover:bg-blue-50"
                          }`}
                        >
                          {page}
                        </button>
                      );
                    })}
                    
                    {/* Show ellipsis if current page is far from end */}
                    {currentPage < totalPages - 3 && (
                      <span className="px-2 text-gray-400">...</span>
                    )}
                    
                    {/* Always show last page */}
                    {totalPages > 1 && (
                      <button
                        onClick={() => handlePageChange(totalPages)}
                        className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                          currentPage === totalPages
                            ? "bg-blue-600 text-white"
                            : "text-gray-600 hover:bg-blue-50"
                        }`}
                      >
                        {totalPages}
                      </button>
                    )}
                  </>
                )}
                
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className={`p-2 rounded-lg transition-colors ${
                    currentPage === totalPages
                      ? "text-gray-400 cursor-not-allowed"
                      : "text-blue-600 hover:bg-blue-50"
                  }`}
                  title="Next page"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Statistics Modal */}
      {showStatsModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Log Statistics & Cleanup Info</h3>
                <button
                  onClick={() => setShowStatsModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XCircle className="h-6 w-6" />
                </button>
              </div>
            </div>
            
            <div className="px-6 py-4">
              {logStats ? (
                <div className="space-y-6">
                  {/* Automatic Cleanup Info */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <h4 className="text-md font-semibold text-blue-900 mb-2 flex items-center">
                      <Clock className="h-5 w-5 mr-2" />
                      Automatic Cleanup Schedule
                    </h4>
                    <p className="text-blue-800 text-sm mb-2">
                      The system automatically cleans up activity logs and download logs older than 30 days.
                    </p>
                    <p className="text-blue-700 text-sm">
                      <strong>Schedule:</strong> Daily at 2:00 AM IST
                    </p>
                  </div>

                  {/* Current Statistics */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <h5 className="text-sm font-semibold text-green-900 mb-2">Recent Logs (Last 30 Days)</h5>
                      <div className="space-y-1 text-sm text-green-800">
                        <div>Activity Logs: {logStats.recent.activityLogs}</div>
                        <div>Download Logs: {logStats.recent.downloadLogs}</div>
                        <div className="font-semibold">Total: {logStats.recent.combined}</div>
                      </div>
                    </div>
                    
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <h5 className="text-sm font-semibold text-yellow-900 mb-2">Old Logs (&gt;30 Days)</h5>
                      <div className="space-y-1 text-sm text-yellow-800">
                        <div>Activity Logs: {logStats.old.activityLogs}</div>
                        <div>Download Logs: {logStats.old.downloadLogs}</div>
                        <div className="font-semibold">Total: {logStats.old.combined}</div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <h5 className="text-sm font-semibold text-gray-900 mb-2">Total Logs</h5>
                      <div className="space-y-1 text-sm text-gray-800">
                        <div>Activity Logs: {logStats.total.activityLogs}</div>
                        <div>Download Logs: {logStats.total.downloadLogs}</div>
                        <div className="font-semibold">Total: {logStats.total.combined}</div>
                      </div>
                    </div>
                  </div>

                  {/* Manual Cleanup */}
                  {logStats.old.combined > 0 && (
                    <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                      <h4 className="text-md font-semibold text-orange-900 mb-2 flex items-center">
                        <AlertCircle className="h-5 w-5 mr-2" />
                        Manual Cleanup Available
                      </h4>
                      <p className="text-orange-800 text-sm mb-3">
                        There are {logStats.old.combined} old logs that can be cleaned up manually.
                      </p>
                      <button
                        onClick={() => {
                          setShowStatsModal(false);
                          handleManualCleanup();
                        }}
                        className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors text-sm"
                      >
                        Clean Up Old Logs Now
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="h-6 w-6 animate-spin text-blue-600 mr-2" />
                  <span className="text-gray-600">Loading statistics...</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default ActivityLogs;
