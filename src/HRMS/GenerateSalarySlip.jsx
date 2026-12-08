import { useState, useEffect, useMemo } from "react";
import {
  Search,
  Download,
  Plus,
  Eye,
  FileText,
  Users,
  Calendar,
  X,
  RotateCcw,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader,
  PlayCircle,
  RefreshCw,
} from "lucide-react";
import apiService from "../services/api";
import { logDownload } from '../utils/downloadLogger.js';

const formatIstTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const GenerateSalarySlip = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [employees, setEmployees] = useState([]);
  const [salarySlips, setSalarySlips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [queueStatus, setQueueStatus] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateType, setGenerateType] = useState("single"); // single, bulk, monthly
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [incentiveBonus, setIncentiveBonus] = useState("");
  const [manualAdjustment, setManualAdjustment] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [stats, setStats] = useState({
    currentMonth: 0,
    totalGenerated: 0,
    byStatus: {},
    totalAmount: 0,
  });

  // Search states for dropdowns
  const [employeeSearch, setEmployeeSearch] = useState('');

  // Dropdown visibility states
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);

  // Open attendance session resolution states
  const [openSessions, setOpenSessions] = useState([]);
  const [showOpenSessionsModal, setShowOpenSessionsModal] = useState(false);
  const [openSessionsEmployeeFilter, setOpenSessionsEmployeeFilter] = useState("");
  const [punchOutDrafts, setPunchOutDrafts] = useState({});
  const [resolvingSessionId, setResolvingSessionId] = useState(null);
  const [resolverMessage, setResolverMessage] = useState("");
  const [resolverError, setResolverError] = useState("");
  const [bulkFailures, setBulkFailures] = useState([]);

  useEffect(() => {
    fetchEmployees();
    fetchSalarySlips();
    fetchStats();
    fetchQueueStatus();

    // Poll queue status every 10 seconds
    const interval = setInterval(fetchQueueStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowEmployeeDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    fetchSalarySlips();
    fetchOpenSessions();
  }, [selectedMonth, selectedYear]);

  // Searchable employee selector used by the generation modal.
  const SearchableDropdown = useMemo(() => function SearchableDropdown({
    options,
    value,
    onChange,
    placeholder,
    searchValue,
    onSearchChange,
    disabled = false,
    required = false,
    showDropdown,
    setShowDropdown,
  }) {
    const filteredOptions = options.filter(
      (option) =>
        option.name?.toLowerCase().includes(searchValue.toLowerCase()) ||
        option.empId?.toLowerCase().includes(searchValue.toLowerCase()) ||
        option.designation?.toLowerCase().includes(searchValue.toLowerCase())
    );

    const handleInputChange = (event) => {
      onSearchChange(event.target.value);
      setShowDropdown(true);
    };

    const handleOptionClick = (option) => {
      onChange(option._id);
      onSearchChange(option.name);
      setShowDropdown(false);
    };

    const handleClear = () => {
      onChange("");
      onSearchChange("");
    };

    return (
      <div className="relative searchable-dropdown">
        <div className="relative">
          <input
            type="text"
            placeholder={placeholder}
            value={searchValue}
            onChange={handleInputChange}
            onFocus={() => setShowDropdown(true)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            disabled={disabled}
            required={required}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {showDropdown && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => (
                <button
                  key={option._id}
                  type="button"
                  onClick={() => handleOptionClick(option)}
                  className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{option.name}</div>
                      {option.empId && (
                        <div className="text-sm text-gray-500">ID: {option.empId}</div>
                      )}
                      {option.designation && (
                        <div className="text-sm text-gray-500">{option.designation}</div>
                      )}
                    </div>
                    {option.empId && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {option.empId}
                      </span>
                    )}
                  </div>
                </button>
              ))
            ) : (
              <div className="px-3 py-2 text-gray-500 text-center">No employees found</div>
            )}
          </div>
        )}

        {value && (
          <div className="mt-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
              {options.find((option) => option._id === value)?.name}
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
  }, []);

  const fetchEmployees = async () => {
    try {
      const response = await apiService.getEmployees({ limit: 1000 });
      if (response.success) {
        setEmployees(response.employees || []);
      }
    } catch (error) {
      console.error("Error fetching employees:", error);
    }
  };

  const fetchSalarySlips = async () => {
    try {
      setLoading(true);
      const response = await apiService.axios.get("/salary/slips", {
        params: {
          month: selectedMonth,
          year: selectedYear,
          limit: 100,
        },
      });
      if (response.success) {
        setSalarySlips(response.data || []);
      }
    } catch (error) {
      console.error("Error fetching salary slips:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.axios.get("/salary/stats");
      if (response.success) {
        setStats(response.data);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const fetchQueueStatus = async () => {
    try {
      const response = await apiService.axios.get("/salary/queue-status");
      if (response.success) {
        setQueueStatus(response.data);
      }
    } catch (error) {
      console.error("Error fetching queue status:", error);
    }
  };

  const fetchOpenSessions = async () => {
    try {
      const response = await apiService.axios.get("/salary/open-sessions", {
        params: {
          month: selectedMonth,
          year: selectedYear,
        },
      });
      if (response.success) {
        const items = response.data || [];
        setOpenSessions(items);
        setPunchOutDrafts((prev) => {
          const next = { ...prev };
          items.forEach((item) => {
            if (!next[item.attendanceId]) {
              next[item.attendanceId] = item.shiftEnd || "18:00";
            }
          });
          return next;
        });
      }
    } catch (error) {
      console.error("Error fetching open sessions:", error);
    }
  };

  const openResolverModal = async ({ employeeId = "", message = "" } = {}) => {
    setOpenSessionsEmployeeFilter(employeeId);
    setResolverMessage(message);
    setResolverError("");
    setShowOpenSessionsModal(true);
    await fetchOpenSessions();
  };

  const handleResolveOpenSession = async (item, action) => {
    if (action === "mark-absent") {
      const ok = window.confirm(
        `Mark ${item.employeeName} (${item.dateKey}) as Absent?\n\nThis will send the day to Absent Review, which must be reviewed before generating the final salary slip.`
      );
      if (!ok) return;
    }

    try {
      setResolvingSessionId(item.attendanceId);
      setResolverError("");
      const payload = { action };
      if (action === "close") {
        payload.punchOutTime = punchOutDrafts[item.attendanceId] || item.shiftEnd || "18:00";
      }

      const response = await apiService.axios.post(
        `/salary/open-sessions/${item.attendanceId}/resolve`,
        payload
      );

      if (response.success) {
        await fetchOpenSessions();
        if (response.data?.hasOpenSession) {
          setResolverMessage(
            `Updated ${item.employeeName} (${item.dateKey}), but another open session remains on that day.`
          );
        } else {
          setResolverMessage(
            `Resolved open session for ${item.employeeName} on ${item.dateKey}.`
          );
        }
      }
    } catch (error) {
      setResolverError(
        error.response?.data?.message || error.message || "Failed to resolve open session"
      );
    } finally {
      setResolvingSessionId(null);
    }
  };

  const handleDownload = async (salarySlipId) => {
    try {
      // Find the salary slip data for logging
      const salarySlip = salarySlips.find(slip => slip._id === salarySlipId);
      
      // Download PDF using authenticated request
      const response = await apiService.axios.get(`/salary/slip/${salarySlipId}/download`, {
        responseType: 'blob'
      });
      
      // Create blob and download
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `salary-slip-${salarySlip?.employeeName || 'employee'}-${salarySlip?.month || ''}-${salarySlip?.year || ''}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      // Log the download
      await logDownload(
        'Generate Salary Slip',
        `Salary Slip - ${salarySlip?.employeeName || 'Unknown Employee'}`,
        'PDF',
        blob.size,
        {
          filters: {
            salarySlipId: salarySlipId,
            employeeName: salarySlip?.employeeName,
            employeeId: salarySlip?.employeeId,
            month: salarySlip?.month,
            year: salarySlip?.year,
            netSalary: salarySlip?.netSalary,
            status: salarySlip?.status
          }
        }
      );
      
    } catch (error) {
      console.error("Error downloading salary slip:", error);
      alert("Failed to download salary slip: " + (error.response?.data?.message || error.message));
    }
  };

  const handleViewPDF = async (salarySlipId) => {
    try {
      // Get the HTML content using authenticated request
      // Use responseType: 'text' to get raw HTML content
      const response = await apiService.axios.get(`/salary/slip/${salarySlipId}/view`, {
        responseType: 'text',
        transformResponse: [(data) => data] // Don't parse as JSON
      });
      
      // Create a new window and write the HTML content
      const newWindow = window.open('', '_blank');
      if (newWindow) {
        // The response should contain the HTML content directly
        newWindow.document.write(response.data);
        newWindow.document.close();
      } else {
        alert('Please allow popups to view the salary slip');
      }
    } catch (error) {
      console.error("Error viewing salary slip:", error);
      alert("Failed to view salary slip: " + (error.response?.data?.message || error.message));
    }
  };

  const handleClearAllSalarySlips = async () => {
    if (
      !window.confirm(
        "⚠️ Are you sure you want to delete ALL salary slips? This action cannot be undone!"
      )
    ) {
      return;
    }

    if (
      !window.confirm(
        "🚨 FINAL WARNING: This will permanently delete all salary slip data. Continue?"
      )
    ) {
      return;
    }

    try {
      setLoading(true);
      const response = await apiService.axios.delete("/salary/clear-all");

      if (response.data.success) {
        alert(
          `✅ Successfully deleted ${response.data.deletedCount} salary slips`
        );
        fetchSalarySlips(); // Refresh the list
        fetchStats(); // Refresh stats
      }
    } catch (error) {
      console.error("Error clearing salary slips:", error);
      alert(
        "❌ Failed to clear salary slips: " +
          (error.response?.data?.message || error.message)
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateSingle = async () => {
    if (!selectedEmployee) {
      alert("Please select an employee");
      return;
    }

    try {
      setLoading(true);
      const response = await apiService.axios.post("/salary/generate", {
        employeeId: selectedEmployee,
        month: selectedMonth,
        year: selectedYear,
        incentiveBonus: incentiveBonus ? parseFloat(incentiveBonus) : 0,
        manualAdjustment: manualAdjustment ? parseFloat(manualAdjustment) : 0,
        adjustmentReason: adjustmentReason || "",
      });

      if (response.success) {
        alert("Salary slip generation job queued successfully!");
        setShowGenerateModal(false);
        setSelectedEmployee("");
        setEmployeeSearch("");
        setShowEmployeeDropdown(false);
        setIncentiveBonus("");
        setManualAdjustment("");
        setAdjustmentReason("");
        fetchQueueStatus();
        setTimeout(fetchSalarySlips, 2000); // Refresh after 2 seconds
      }
    } catch (error) {
      console.error("Error generating salary slip:", error);
      const errMsg = error.response?.data?.message || error.message || "Failed to generate salary slip";
      const errCode = error.response?.data?.code;
      if (errCode === "OPEN_SESSIONS" || errMsg.toLowerCase().includes("open session")) {
        await openResolverModal({
          employeeId: selectedEmployee,
          message: errMsg,
        });
      } else {
        alert(errMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateAll = async () => {
    try {
      setLoading(true);
      setBulkFailures([]);
      const response = await apiService.axios.post("/salary/generate-all", {
        month: selectedMonth,
        year: selectedYear,
      });

      if (response.success) {
        const failed = response.data?.failed || [];
        setBulkFailures(failed);
        await fetchOpenSessions();
        alert(
          `${response.data.jobsCount} salary slip(s) generated.${failed.length ? ` ${failed.length} skipped/failed — see details below.` : ""}`
        );
        setShowGenerateModal(false);
        fetchQueueStatus();
        setTimeout(fetchSalarySlips, 2000);
      }
    } catch (error) {
      console.error("Error generating all salary slips:", error);
      alert(error.response?.data?.message || "Failed to generate salary slips");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateMonthly = async () => {
    try {
      setLoading(true);
      setBulkFailures([]);
      const response = await apiService.axios.post("/salary/generate-monthly", {
        month: selectedMonth,
        year: selectedYear,
      });

      if (response.success) {
        const failed = response.data?.results?.failed || [];
        setBulkFailures(failed);
        await fetchOpenSessions();
        alert(
          `Monthly salary generation completed: ${response.data.jobsCount} generated.${failed.length ? ` ${failed.length} skipped/failed — see details below.` : ""}`
        );
        setShowGenerateModal(false);
        fetchQueueStatus();
        setTimeout(fetchSalarySlips, 2000);
      }
    } catch (error) {
      console.error("Error generating monthly salary slips:", error);
      alert(
        error.response?.data?.message ||
          "Failed to generate monthly salary slips"
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredSalarySlips = salarySlips.filter(
    (slip) =>
      slip.employee?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      slip.employee?.empId?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (status) => {
    const baseClasses =
      "inline-flex items-center px-3 py-1 rounded-full text-sm font-medium";
    switch (status) {
      case "generated":
        return `${baseClasses} bg-blue-100 text-blue-800`;
      case "paid":
        return `${baseClasses} bg-green-100 text-green-800`;
      case "pending":
        return `${baseClasses} bg-yellow-100 text-yellow-800`;
      default:
        return `${baseClasses} bg-gray-100 text-gray-800`;
    }
  };

  const months = [
    { value: 1, label: "January" },
    { value: 2, label: "February" },
    { value: 3, label: "March" },
    { value: 4, label: "April" },
    { value: 5, label: "May" },
    { value: 6, label: "June" },
    { value: 7, label: "July" },
    { value: 8, label: "August" },
    { value: 9, label: "September" },
    { value: 10, label: "October" },
    { value: 11, label: "November" },
    { value: 12, label: "December" },
  ];

  const years = Array.from(
    { length: 5 },
    (_, i) => new Date().getFullYear() - i
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="w-full">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-3">
              <FileText className="h-8 w-8 text-indigo-600" />
              <h2 className="text-3xl font-bold text-gray-800">
                Salary Slip Management
              </h2>
            </div>
            <div className="flex items-center space-x-2 text-indigo-600 font-semibold text-lg">
              <Calendar className="h-5 w-5" />
              <span>{new Date().toLocaleDateString()}</span>
            </div>
          </div>
          <p className="text-gray-600 text-lg">
            Generate and manage employee salary slips with BullMQ queue
            processing
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">This Month</p>
                <p className="text-3xl font-bold text-gray-800">
                  {stats.currentMonth}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Calendar className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Total Generated
                </p>
                <p className="text-3xl font-bold text-gray-800">
                  {stats.totalGenerated}
                </p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <FileText className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">Paid</p>
                <p className="text-3xl font-bold text-gray-800">
                  {stats.byStatus.paid || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-emerald-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">
                  Total Amount
                </p>
                <p className="text-2xl font-bold text-gray-800">
                  ₹{stats.totalAmount.toLocaleString()}
                </p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                <Users className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Queue Status */}
        {queueStatus && (
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">
                Queue Status
              </h3>
              <button
                onClick={fetchQueueStatus}
                className="flex items-center gap-2 px-3 py-1 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-yellow-600">
                  {queueStatus.waiting}
                </div>
                <div className="text-sm text-gray-600">Waiting</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {queueStatus.active}
                </div>
                <div className="text-sm text-gray-600">Processing</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {queueStatus.completed}
                </div>
                <div className="text-sm text-gray-600">Completed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {queueStatus.failed}
                </div>
                <div className="text-sm text-gray-600">Failed</div>
              </div>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Month
                </label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  {months.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Year
                </label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowGenerateModal(true)}
                className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all transform hover:scale-105 shadow-lg"
              >
                <Plus className="h-5 w-5" />
                Generate Salary Slips
              </button>
              <button
                onClick={handleClearAllSalarySlips}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                disabled={loading}
              >
                <X className="h-4 w-4" />
                Clear All Data
              </button>
            </div>
          </div>

          <div className="mt-4">
            <div className="relative">
              <Search className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search employees or salary slips..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2 w-full border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>

        {/* Open Attendance Sessions Alert Banner */}
        {openSessions.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-900">
                  {openSessions.length} attendance day(s) in{" "}
                  {months.find((m) => m.value === selectedMonth)?.label} {selectedYear} still have an open punch session
                </p>
                <p className="text-xs text-amber-700 mt-0.5">
                  Final salary slips cannot be generated for employees with unclosed punch-ins until their punch-out is recorded or resolved.
                </p>
              </div>
            </div>
            <button
              onClick={() => openResolverModal({ employeeId: "" })}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white text-sm font-medium rounded-lg hover:bg-amber-700 transition-colors shrink-0"
            >
              <Clock className="h-4 w-4" />
              Resolve Open Sessions ({openSessions.length})
            </button>
          </div>
        )}

        {/* Bulk Generation Failures Summary */}
        {bulkFailures.length > 0 && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-900">
                <AlertCircle className="h-4 w-4 text-red-600" />
                {bulkFailures.length} employee(s) could not be generated
              </div>
              <div className="flex items-center gap-2">
                {bulkFailures.some(
                  (f) => f.code === "OPEN_SESSIONS" || (f.error || f.message || "").toLowerCase().includes("open session")
                ) && (
                  <button
                    onClick={() => openResolverModal({ employeeId: "" })}
                    className="px-3 py-1 bg-amber-600 text-white text-xs font-medium rounded-lg hover:bg-amber-700"
                  >
                    Resolve Open Sessions
                  </button>
                )}
                <button
                  onClick={() => setBulkFailures([])}
                  className="text-red-500 hover:text-red-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <ul className="space-y-1 text-xs text-red-800 max-h-40 overflow-y-auto">
              {bulkFailures.map((f, idx) => (
                <li key={idx}>
                  <strong>{f.employeeName || "Employee"}:</strong> {f.error || f.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Salary Slips Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800">
              Salary Slips -{" "}
              {months.find((m) => m.value === selectedMonth)?.label}{" "}
              {selectedYear}
            </h3>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-2 text-gray-600">
                  Loading salary slips...
                </span>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Employee
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Department
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Gross Salary
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Net Salary
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Generated
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-semibold text-gray-700">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredSalarySlips.map((slip) => (
                    <tr key={slip._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div>
                          <div className="font-medium text-gray-800">
                            {slip.employee?.name}
                          </div>
                          <div className="text-sm text-gray-600">
                            {slip.employee?.empId}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-800">
                        {slip.employee?.department}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-gray-800">
                        ₹{slip.grossSalary?.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-green-600">
                        ₹{slip.netSalary?.toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <span className={getStatusBadge(slip.status)}>
                          {slip.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {new Date(slip.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleDownload(slip._id)}
                            className="flex items-center gap-1 px-3 py-1 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors"
                          >
                            <Download className="h-4 w-4" />
                            PDF
                          </button>
                          <button
                            onClick={() => handleViewPDF(slip._id)}
                            className="flex items-center gap-1 px-3 py-1 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredSalarySlips.length === 0 && (
                    <tr>
                      <td
                        colSpan="7"
                        className="text-center py-8 text-gray-500"
                      >
                        No salary slips found for{" "}
                        {months.find((m) => m.value === selectedMonth)?.label}{" "}
                        {selectedYear}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Generate Modal */}
        {showGenerateModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl p-6 max-w-md w-full">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-gray-800">
                  Generate Salary Slips
                </h3>
                <button
                  onClick={() => setShowGenerateModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Generation Type
                  </label>
                  <select
                    value={generateType}
                    onChange={(e) => setGenerateType(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="single">Single Employee</option>
                    <option value="bulk">All Employees</option>
                    <option value="monthly">Monthly Generation</option>
                  </select>
                </div>

                {generateType === "single" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Employee
                    </label>
                    <SearchableDropdown
                      options={employees}
                      value={selectedEmployee}
                      onChange={setSelectedEmployee}
                      placeholder="Search employees..."
                      searchValue={employeeSearch}
                      onSearchChange={setEmployeeSearch}
                      showDropdown={showEmployeeDropdown}
                      setShowDropdown={setShowEmployeeDropdown}
                      disabled={loading}
                    />
                  </div>
                )}

                {generateType === "single" && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Incentive / Bonus (₹)
                      </label>
                      <input
                        type="number"
                        value={incentiveBonus}
                        onChange={(e) => setIncentiveBonus(e.target.value)}
                        disabled={loading}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Manual Deduction (₹)
                      </label>
                      <input
                        type="number"
                        value={manualAdjustment}
                        onChange={(e) => setManualAdjustment(e.target.value)}
                        disabled={loading}
                        placeholder="0"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Adjustment Reason (optional)
                      </label>
                      <input
                        type="text"
                        value={adjustmentReason}
                        onChange={(e) => setAdjustmentReason(e.target.value)}
                        disabled={loading}
                        placeholder="e.g. festival bonus, advance recovery"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-3">
                <button
                  onClick={() => {
                    setShowGenerateModal(false);
                    setSelectedEmployee("");
                    setEmployeeSearch("");
                    setShowEmployeeDropdown(false);
                    setIncentiveBonus("");
                    setManualAdjustment("");
                    setAdjustmentReason("");
                  }}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                  <button
                    onClick={() => {
                      if (generateType === "single") handleGenerateSingle();
                      else if (generateType === "bulk") handleGenerateAll();
                      else if (generateType === "monthly")
                        handleGenerateMonthly();
                    }}
                    disabled={
                      loading ||
                      (generateType === "single" && !selectedEmployee)
                    }
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <Loader className="h-4 w-4 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-4 w-4" />
                        Generate
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
        {/* Open Sessions Resolver Modal */}
        {showOpenSessionsModal && (() => {
          const filteredOpenSessions = openSessionsEmployeeFilter
            ? openSessions.filter((item) => String(item.employeeId) === String(openSessionsEmployeeFilter))
            : openSessions;
          const uniqueOpenEmployees = Array.from(
            new Map(
              openSessions.map((item) => [
                String(item.employeeId),
                { id: String(item.employeeId), name: item.employeeName, empId: item.empId },
              ])
            ).values()
          );

          return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
                <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                      <Clock className="h-5 w-5 text-amber-600" />
                      Resolve Open Attendance Sessions —{" "}
                      {months.find((m) => m.value === selectedMonth)?.label} {selectedYear}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Enter the missing punch-out time (IST) or resolve the unclosed session so final salary can be generated.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowOpenSessionsModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-gray-600">Employee:</label>
                    <select
                      value={openSessionsEmployeeFilter}
                      onChange={(e) => setOpenSessionsEmployeeFilter(e.target.value)}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white"
                    >
                      <option value="">All Employees ({openSessions.length})</option>
                      {uniqueOpenEmployees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} {emp.empId ? `(${emp.empId})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    onClick={fetchOpenSessions}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-gray-300 rounded-lg hover:bg-gray-100 text-gray-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                  </button>
                </div>

                <div className="p-6 overflow-y-auto flex-1 space-y-3">
                  {resolverMessage && (
                    <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
                      {resolverMessage}
                    </div>
                  )}
                  {resolverError && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                      {resolverError}
                    </div>
                  )}

                  {filteredOpenSessions.length === 0 ? (
                    <div className="text-center py-8">
                      <CheckCircle className="h-10 w-10 text-green-500 mx-auto mb-2" />
                      <p className="text-sm font-medium text-gray-800">
                        All open attendance sessions for this selection are resolved!
                      </p>
                      {openSessionsEmployeeFilter && showGenerateModal && selectedEmployee && (
                        <button
                          onClick={() => {
                            setShowOpenSessionsModal(false);
                            handleGenerateSingle();
                          }}
                          disabled={loading}
                          className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
                        >
                          <PlayCircle className="h-4 w-4" />
                          Generate Salary Slip Now
                        </button>
                      )}
                    </div>
                  ) : (
                    filteredOpenSessions.map((item) => {
                      const isBusy = resolvingSessionId === item.attendanceId;
                      return (
                        <div
                          key={item.attendanceId}
                          className="border border-gray-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-gray-900 text-sm">
                                {item.employeeName}
                              </span>
                              {item.empId && (
                                <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                                  {item.empId}
                                </span>
                              )}
                              <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                                {item.dateKey}
                              </span>
                              <span className="text-xs px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                                {item.status}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5 text-xs text-gray-600">
                              {item.sessions.length > 0 ? (
                                item.sessions.map((s) => (
                                  <span
                                    key={s.index}
                                    className={`px-2 py-0.5 rounded border ${
                                      s.isOpen
                                        ? "bg-amber-50 border-amber-300 text-amber-900 font-medium"
                                        : "bg-gray-50 border-gray-200 text-gray-600"
                                    }`}
                                  >
                                    {formatIstTime(s.inTime)} → {s.outTime ? formatIstTime(s.outTime) : "Open"}
                                  </span>
                                ))
                              ) : (
                                <span className="px-2 py-0.5 rounded border bg-amber-50 border-amber-300 text-amber-900 font-medium">
                                  {formatIstTime(item.legacyPunchIn)} → Open
                                </span>
                              )}
                              <span className="text-gray-400 self-center">
                                (Shift: {item.shiftStart}–{item.shiftEnd})
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <input
                              type="time"
                              value={punchOutDrafts[item.attendanceId] || item.shiftEnd || "18:00"}
                              onChange={(e) =>
                                setPunchOutDrafts((prev) => ({
                                  ...prev,
                                  [item.attendanceId]: e.target.value,
                                }))
                              }
                              disabled={isBusy}
                              className="px-2.5 py-1.5 text-sm border border-gray-300 rounded-lg"
                              title="Punch-out time (IST)"
                            />
                            <button
                              onClick={() => handleResolveOpenSession(item, "close")}
                              disabled={isBusy}
                              className="px-3 py-1.5 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                            >
                              {isBusy ? "Saving..." : "Save Punch-Out"}
                            </button>
                            {item.completedSessionCount > 0 && (
                              <button
                                onClick={() => handleResolveOpenSession(item, "drop-open")}
                                disabled={isBusy}
                                title="Keep earlier completed session(s) and remove the trailing unclosed punch"
                                className="px-3 py-1.5 text-xs font-medium bg-gray-100 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-200 disabled:opacity-50"
                              >
                                Drop Open Punch
                              </button>
                            )}
                            <button
                              onClick={() => handleResolveOpenSession(item, "mark-absent")}
                              disabled={isBusy}
                              title="Mark this day Absent (will require Absent Review before final salary)"
                              className="px-3 py-1.5 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50"
                            >
                              Mark Absent
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="px-6 py-3 border-t border-gray-200 flex justify-end gap-2 bg-gray-50">
                  <button
                    onClick={() => setShowOpenSessionsModal(false)}
                    className="px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-100"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

export default GenerateSalarySlip;
