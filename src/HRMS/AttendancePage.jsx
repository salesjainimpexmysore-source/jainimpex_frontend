import { useState, useEffect, useMemo } from "react";
import {
  Clock,
  Users,
  AlertTriangle,
  Plus,
  Trash2,
  MapPin,
  Calendar,
  X,
  Filter,
  ChevronDown,
  ChevronUp,
  Search,
  Download,
  Eye,
  Edit,
  Loader,
  UserCheck,
  Camera,
  Grid,
  List,
} from "lucide-react";
import { useAuth } from "../Context/AuthContext";
import apiService from "../services/api";
import FaceRecognition from "../Components/FaceRecognition";

function Modal({ isOpen, onClose, children }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-6 shadow-lg max-w-md w-full relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-200 transition-colors"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

const attendanceEmployeeId = (record) => String(record?.employee?._id || record?.employee || "");

const nextPunchAction = (record) => {
  const sessions = Array.isArray(record?.sessions) ? record.sessions : [];
  const hasOpenSession = sessions.some(
    (session) => session?.in?.time && !session?.out?.time
  );
  return hasOpenSession ? "punch-out" : "punch-in";
};

export default function AttendancePage() {
  const { user: currentUser } = useAuth();
  const [attendance, setAttendance] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    totalEmployees: 0,
    presentToday: 0,
    lateToday: 0,
    absentToday: 0,
  });

  const [formData, setFormData] = useState({
    employee: "",
    date: new Date().toISOString().split("T")[0],
    timeIn: "09:00",
    timeOut: "18:00",
    location: "Office - Floor 1",
    status: "Present",
    leaveType: "",
    reason: "",
    actionType: "punch-in",
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveApprovalOpen, setLeaveApprovalOpen] = useState(false);
  const [leaves, setLeaves] = useState([]);
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [leaveStatusFilter, setLeaveStatusFilter] = useState("Pending");
  const [pendingLeaveCount, setPendingLeaveCount] = useState(0);

  const isAdmin =
    currentUser?.role === "super_admin" || currentUser?.role === "admin";
  const [showFaceRecognition, setShowFaceRecognition] = useState(false);
  const [selectedEmployeeForAttendance, setSelectedEmployeeForAttendance] =
    useState(null);
  const [, setFaceVerified] = useState(false);
  const [attendanceAction, setAttendanceAction] = useState(""); // 'punch-in' or 'punch-out'

  // Filter states
  const [showFilters, setShowFilters] = useState(false);
  const [employeeFilter, setEmployeeFilter] = useState("All");
  const [periodFilter, setPeriodFilter] = useState("today"); // Default to today
  const [showEmployeeDetails, setShowEmployeeDetails] = useState(false);
  const [selectedEmployeeDetails, setSelectedEmployeeDetails] = useState(null);
  const [employeeDetailsLoading, setEmployeeDetailsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");

  // Pagination states
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  // Calendar view state
  const [viewMode, setViewMode] = useState("table"); // 'table' or 'calendar'
  const [calendarTooltip, setCalendarTooltip] = useState(null);

  const todayAttendanceByEmployee = useMemo(() => {
    const map = new Map();
    todayAttendance.forEach((record) => {
      const employeeId = attendanceEmployeeId(record);
      if (employeeId) map.set(employeeId, record);
    });
    return map;
  }, [todayAttendance]);

  // Leave balances state (for approval modal)
  const [leaveBalances, setLeaveBalances] = useState([]);

  // Load data on component mount
  useEffect(() => {
    fetchEmployees();
    fetchAttendance();
    fetchTodayAttendance();
    fetchStats();
    if (isAdmin) {
      fetchLeaves("Pending");
    }
  }, []);

  // Fetch attendance when filters change
  useEffect(() => {
    fetchAttendance();
  }, [
    currentPage,
    itemsPerPage,
    employeeFilter,
    statusFilter,
    searchQuery,
    periodFilter,
    customStartDate,
    customEndDate,
  ]);

  const fetchEmployees = async () => {
    try {
      const response = await apiService.getEmployees({ limit: 1000 });
      if (response.success) {
        setEmployees(response.employees || []);
      } else {
        console.error("Failed to fetch employees:", response);
      }
    } catch (error) {
      console.error("Error fetching employees:", error);
    }
  };

  const fetchAttendance = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        includeAbsent: "true", // Always include absent employees
      };

      // Handle period-based filtering
      const today = new Date();
      const todayStr = today.toISOString().split("T")[0];

      switch (periodFilter) {
        case "today":
          params.startDate = todayStr;
          params.endDate = todayStr;
          break;
        case "week": {
          const weekStart = new Date(today);
          weekStart.setDate(today.getDate() - today.getDay());
          params.startDate = weekStart.toISOString().split("T")[0];
          params.endDate = todayStr;
          break;
        }
        case "month": {
          const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
          params.startDate = monthStart.toISOString().split("T")[0];
          params.endDate = todayStr;
          break;
        }
        case "year": {
          const yearStart = new Date(today.getFullYear(), 0, 1);
          params.startDate = yearStart.toISOString().split("T")[0];
          params.endDate = todayStr;
          break;
        }
        case "custom":
          if (customStartDate) {
            params.startDate = customStartDate;
          }
          if (customEndDate) {
            params.endDate = customEndDate;
          }
          // If only start date is provided, use it as both start and end
          if (customStartDate && !customEndDate) {
            params.endDate = customStartDate;
          }
          break;
      }

      // Add other filters
      if (employeeFilter !== "All") {
        params.employeeId = employeeFilter;
      }
      if (statusFilter !== "All") {
        params.status = statusFilter;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const response = await apiService.getAttendance(params);

      if (response.success) {
        setAttendance(response.attendance || []);
        setTotalPages(response.totalPages || 1);
        setTotalRecords(response.total || 0);

        // Update stats with response data
        setStats((prev) => ({
          ...prev,
          totalEmployees: response.totalEmployees || prev.totalEmployees,
          presentToday: response.presentToday || prev.presentToday,
          absentToday: response.absentToday || prev.absentToday,
        }));
      }
    } catch (error) {
      console.error("Error fetching attendance:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTodayAttendance = async () => {
    try {
      const response = await apiService.getTodayAttendance();
      if (!response.success) return null;
      const records = response.attendance || [];
      setTodayAttendance(records);
      return records;
    } catch (error) {
      console.error("Error fetching today's attendance:", error);
      return null;
    }
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.getAttendanceStats();
      if (response.success) {
        setStats(response.stats);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    }
  };

  const handleFacePunch = async (employeeId) => {
    const employee = employees.find((emp) => emp._id === employeeId);
    if (!employee) return;

    setLoading(true);
    try {
      // Re-read today's sessions immediately before opening the camera so a
      // biometric or another web punch cannot leave the UI on a stale action.
      const latestAttendance = await fetchTodayAttendance();
      if (!latestAttendance) {
        alert("Unable to check the employee's current punch state. Please try again.");
        return;
      }
      const todayRecord = latestAttendance.find(
        (record) => attendanceEmployeeId(record) === String(employeeId)
      );
      setSelectedEmployeeForAttendance(employee);
      setAttendanceAction(nextPunchAction(todayRecord));
      setShowFaceRecognition(true);
    } finally {
      setLoading(false);
    }
  };

  const handleFaceMatched = async (matched, confidence) => {
    setShowFaceRecognition(false);

    if (matched) {
      setFaceVerified(true);

      try {
        setLoading(true);

        // Face matching takes a moment. Confirm the expected transition again
        // in case a biometric/web punch arrived while the camera was open.
        const latestAttendance = await fetchTodayAttendance();
        if (!latestAttendance) {
          alert("Unable to verify the latest punch state. No attendance was recorded.");
          return;
        }
        const latestRecord = latestAttendance.find(
          (record) => attendanceEmployeeId(record) === String(selectedEmployeeForAttendance._id)
        );
        const expectedAction = nextPunchAction(latestRecord);
        if (expectedAction !== attendanceAction) {
          alert(`Attendance changed while face verification was open. The next action is ${expectedAction === "punch-in" ? "Punch In" : "Punch Out"}. Please verify again.`);
          return;
        }

        const response = attendanceAction === "punch-in"
          ? await apiService.punchIn(selectedEmployeeForAttendance._id, "Office", true)
          : await apiService.punchOut(selectedEmployeeForAttendance._id, "Office", true);

        if (response.success) {
          alert(`${attendanceAction === "punch-in" ? "Punch In" : "Punch Out"} successful!`);
          await Promise.all([fetchAttendance(), fetchTodayAttendance(), fetchStats()]);
        } else {
          alert(response.message || "Failed to record attendance");
        }
      } catch (error) {
        console.error("Attendance error:", error);
        alert(error.message || "Failed to record attendance");
      } finally {
        setLoading(false);
        setSelectedEmployeeForAttendance(null);
        setAttendanceAction("");
        setFaceVerified(false);
      }
    } else {
      alert(`Face verification failed. Confidence: ${confidence.toFixed(1)}%`);
      setSelectedEmployeeForAttendance(null);
      setAttendanceAction("");
    }
  };

  // Fetch employee attendance details
  const fetchEmployeeDetails = async (employeeId, period = "month") => {
    try {
      setEmployeeDetailsLoading(true);
      const response = await apiService.getEmployeeAttendanceDetails(
        employeeId,
        period
      );
      if (response.success) {
        setSelectedEmployeeDetails(response);
        setShowEmployeeDetails(true);
      }
    } catch (error) {
      console.error("Error fetching employee details:", error);
      alert("Failed to fetch employee details");
    } finally {
      setEmployeeDetailsLoading(false);
    }
  };

  // Manual punch in
  const handleManualPunchIn = async (employeeId) => {
    try {
      setLoading(true);
      const response = await apiService.punchIn(employeeId, "Office", false);

      if (response.success) {
        alert("Manual punch in successful!");
        await Promise.all([fetchAttendance(), fetchTodayAttendance(), fetchStats()]);
      } else {
        alert(response.message || "Failed to punch in");
      }
    } catch (error) {
      console.error("Manual punch in error:", error);
      alert(error.message || "Failed to punch in");
    } finally {
      setLoading(false);
    }
  };

  // Manual punch out
  const handleManualPunchOut = async (employeeId) => {
    try {
      setLoading(true);
      const response = await apiService.punchOut(employeeId, "Office", false);

      if (response.success) {
        alert("Manual punch out successful!");
        await Promise.all([fetchAttendance(), fetchTodayAttendance(), fetchStats()]);
      } else {
        alert(response.message || "Failed to punch out");
      }
    } catch (error) {
      console.error("Manual punch out error:", error);
      alert(error.message || "Failed to punch out");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.employee) {
      alert("Please select an employee");
      return;
    }

    try {
      setLoading(true);
      let response;

      // Handle both punch in and punch out
      if (formData.actionType === "punch-out") {
        response = await apiService.punchOut(
          formData.employee,
          formData.location,
          false // Manual entry, no face verification
        );
      } else {
        response = await apiService.punchIn(
          formData.employee,
          formData.location,
          false // Manual entry, no face verification
        );
      }

      if (response.success) {
        const actionText =
          formData.actionType === "punch-out" ? "Punch out" : "Punch in";
        alert(`${actionText} recorded successfully!`);
        setModalOpen(false);
        await Promise.all([fetchAttendance(), fetchTodayAttendance(), fetchStats()]);
        setFormData({
          employee: "",
          date: new Date().toISOString().split("T")[0],
          timeIn: "09:00",
          timeOut: "18:00",
          location: "Office - Floor 1",
          status: "Present",
          leaveType: "",
          reason: "",
          actionType: "punch-in",
        });
      } else {
        alert(
          response.message ||
            `Failed to ${
              formData.actionType === "punch-out" ? "punch out" : "punch in"
            }`
        );
      }
    } catch (error) {
      console.error("Error recording attendance:", error);
      alert(error.message || "Failed to record attendance");
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveApplication = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const response = await apiService.applyLeave({
        employeeId: formData.employee,
        startDate: formData.date,
        endDate: formData.endDate || formData.date,
        leaveType: formData.leaveType,
        reason: formData.reason,
      });

      if (response.success) {
        alert(
          response.message ||
            "Leave application submitted successfully! Pending approval."
        );
        setLeaveModalOpen(false);
        setFormData((prev) => ({
          ...prev,
          endDate: "",
          leaveType: "",
          reason: "",
        }));
        fetchAttendance();
        fetchLeaves();
      }
    } catch (error) {
      console.error("Error applying leave:", error);
      alert(error.message || "Failed to apply leave");
    } finally {
      setLoading(false);
    }
  };

  // Fetch leave applications (for approval workflow)
  const fetchLeaves = async (statusFilterArg) => {
    try {
      setLeavesLoading(true);
      const status =
        statusFilterArg !== undefined ? statusFilterArg : leaveStatusFilter;
      const params = {};
      if (status && status !== "All") params.status = status;
      const response = await apiService.getLeaves(params);
      if (response.success) {
        setLeaves(response.leaves || []);
        if (typeof response.pendingCount === "number") {
          setPendingLeaveCount(response.pendingCount);
        }
      }
    } catch (error) {
      console.error("Error fetching leaves:", error);
    } finally {
      setLeavesLoading(false);
    }
  };

  const handleApproveLeave = async (leaveId) => {
    if (!window.confirm("Approve this leave application?")) return;
    try {
      setLeavesLoading(true);
      const response = await apiService.approveLeave(leaveId);
      if (response.success) {
        alert("Leave approved");
        fetchLeaves();
        fetchAttendance();
      } else {
        alert(response.message || "Failed to approve leave");
      }
    } catch (error) {
      console.error("Approve leave error:", error);
      alert(error.message || "Failed to approve leave");
    } finally {
      setLeavesLoading(false);
    }
  };

  const handleRejectLeave = async (leaveId) => {
    if (!window.confirm("Reject this leave application?")) return;
    try {
      setLeavesLoading(true);
      const response = await apiService.rejectLeave(leaveId);
      if (response.success) {
        alert("Leave rejected");
        fetchLeaves();
      } else {
        alert(response.message || "Failed to reject leave");
      }
    } catch (error) {
      console.error("Reject leave error:", error);
      alert(error.message || "Failed to reject leave");
    } finally {
      setLeavesLoading(false);
    }
  };

  const openLeaveApprovals = () => {
    setLeaveApprovalOpen(true);
    fetchLeaves();
    fetchLeaveBalances();
  };


  const resetFilters = () => {
    setEmployeeFilter("All");
    setStatusFilter("All");
    setSearchQuery("");
    setPeriodFilter("today");
    setCustomStartDate("");
    setCustomEndDate("");
    setCurrentPage(1);
  };

  // ─── Punch Source Helpers ───
  const punchSourceConfig = {
    biometric: { label: "Biometric", color: "bg-purple-50 text-purple-700 border border-purple-200" },
    web: { label: "Web", color: "bg-blue-50 text-blue-700 border border-blue-200" },
    manual: { label: "Manual", color: "bg-gray-50 text-gray-600 border border-gray-200" },
    face: { label: "Face", color: "bg-green-50 text-green-700 border border-green-200" },
    sales_executive_app: { label: "Sales Executive App", color: "bg-teal-50 text-teal-700 border border-teal-200" },
  };

  const normalizePunchSource = (source) => {
    const normalized = String(source || "").trim().toLowerCase();
    return normalized === "app" ? "sales_executive_app" : normalized;
  };

  const formatPunchSource = (source) =>
    source
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (character) => character.toUpperCase());

  const getPunchSourceInfo = (record) => {
    const sessionSources = (record.sessions || []).flatMap((session) => [
      session.in?.source,
      session.out?.source,
    ]);
    const rawSources = [
      ...sessionSources,
      record.punchIn?.source,
      record.punchOut?.source,
    ];
    const sources = [...new Set(rawSources.filter(Boolean).map(normalizePunchSource))];

    if (!sources.length) return null;

    const configs = sources.map((source) =>
      punchSourceConfig[source] || {
        label: formatPunchSource(source) || "Unknown",
        color: "bg-amber-50 text-amber-700 border border-amber-200",
      }
    );

    if (configs.length === 1) return configs[0];

    return {
      label: configs.map(({ label }) => label).join(" + "),
      color: "bg-slate-50 text-slate-700 border border-slate-200",
    };
  };

  // ─── CSV Export ───
  const handleExportCSV = () => {
    if (!attendance.length) return;
    const headers = ["Employee Name", "Employee ID", "Date", "Status", "Punch In", "Punch Out", "Working Hours", "Late (min)", "Punch Source", "Working Time Source", "Working Time Quality"];
    const rows = attendance.map((record) => {
      const punchInTime = record.punchIn?.time ? new Date(record.punchIn.time) : null;
      const punchOutTime = record.punchOut?.time ? new Date(record.punchOut.time) : null;
      const workingHours = Number.isFinite(Number(record.workingHours))
        ? Number(record.workingHours).toFixed(2)
        : "-";
      const source = getPunchSourceInfo(record)?.label || "Unknown";
      const lateMin = record.lateMinutes || record.late || "";
      return [
        record.employee?.name || "Unknown",
        record.employee?.empId || "",
        record.date ? formatDate(record.date) : "",
        record.status || "",
        punchInTime ? punchInTime.toLocaleTimeString() : "",
        punchOutTime ? punchOutTime.toLocaleTimeString() : "",
        workingHours,
        lateMin,
        source,
        record.workingTimeSource || "",
        record.workingTimeDataQuality || "",
      ];
    });
    const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateLabel = periodFilter === "custom" ? `${customStartDate}_${customEndDate}` : periodFilter;
    link.href = url;
    link.download = `attendance_${dateLabel}_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ─── Punch Source Badge Helper ───
  const getPunchSourceBadge = (record) => {
    const sourceInfo = getPunchSourceInfo(record);
    if (!sourceInfo) return null;

    return (
      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ml-1.5 ${sourceInfo.color}`}>
        {sourceInfo.label}
      </span>
    );
  };

  // ─── Leave Balance Fetch (for approval modal) ───
  const fetchLeaveBalances = async () => {
    try {
      const response = await apiService.getLeaveBalances();
      if (response.success) {
        setLeaveBalances(response.balances || []);
      }
    } catch (error) {
      console.error("Error fetching leave balances:", error);
    }
  };

  const leaveTypeKeyMap = {
    "Sick Leave": "sick",
    "Casual Leave": "casual",
    "Paid Leave": "earned",
    "Unpaid Leave": "unpaid",
  };

  const getLeaveBalance = (employeeId, leaveType) => {
    const empBalance = leaveBalances.find((b) => b.employee?._id === employeeId);
    if (!empBalance) return null;
    const key = leaveTypeKeyMap[leaveType] || leaveType?.toLowerCase();
    const typeBalance = empBalance.types?.find((t) => t.key === key);
    return typeBalance ? typeBalance.remaining : null;
  };

  // ─── Calendar View Helpers ───
  const calendarData = useMemo(() => {
    if (viewMode !== "calendar" || periodFilter !== "month" || employeeFilter === "All") return null;
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startDow = (firstDay.getDay() + 6) % 7; // Mon=0

    // Build day map from attendance
    const dayMap = {};
    attendance.forEach((record) => {
      if (!record.date) return;
      const d = new Date(record.date).getDate();
      dayMap[d] = record;
    });

    return { year, month, daysInMonth, startDow, dayMap, today };
  }, [viewMode, periodFilter, employeeFilter, attendance]);

  const getCalendarDayColor = (record, dayDate, today) => {
    if (dayDate > today) return "bg-white border-gray-200";
    if (!record) return "bg-white border-gray-200";
    switch (record.status) {
      case "Present": return "bg-green-200 border-green-400";
      case "Late": return "bg-orange-200 border-orange-400";
      case "Absent": return "bg-red-200 border-red-400";
      case "Leave": return "bg-blue-200 border-blue-400";
      case "Weekly Off": return "bg-gray-200 border-gray-400";
      default: return "bg-white border-gray-200";
    }
  };


  const formatHours = (h) => {
    if (!h && h !== 0) return "-";
    const hrs = Math.floor(h);
    const mins = Math.round((h - hrs) * 60);
    if (hrs === 0) return `${mins}m`;
    if (mins === 0) return `${hrs}h`;
    return `${hrs}h ${mins}m`;
  };

  const formatTime = (timeString) => {
    if (!timeString) return "-";
    return new Date(timeString).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDate = (dateString) => {
    if (!dateString) return "-";
    const d = new Date(dateString);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "Present":
        return "bg-green-100 text-green-800";
      case "Late":
        return "bg-yellow-100 text-yellow-800";
      case "Absent":
        return "bg-red-100 text-red-800";
      case "Leave":
        return "bg-purple-100 text-purple-800";
      case "Weekly Off":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // Compute late minutes from punch time vs employee shift start.
  // Used as a fallback when lateMinutes is not stored in the DB record yet
  // (e.g. biometric record before the 5-min sync cron has run).
  const computeLateMinutes = (record) => {
    if (record.lateMinutes > 0) return record.lateMinutes;
    const punchTime = record.sessions?.[0]?.in?.time || record.punchIn?.time;
    if (!punchTime) return 0;
    const shiftStart = record.employee?.shiftStart || "10:00";
    const [h, m] = shiftStart.split(":").map(Number);
    if (isNaN(h) || isNaN(m)) return 0;
    const punch = new Date(punchTime);
    const threshold = new Date(punch);
    threshold.setHours(h, m, 0, 0);
    const diff = Math.round((punch - threshold) / 60000);
    return diff > 0 ? diff : 0;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-600 rounded-lg">
              <UserCheck className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">
              Smart Attendance System
            </h1>
          </div>
          <p className="text-gray-600">
            Face recognition-based attendance tracking
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">
                  Total Employees
                </p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.totalEmployees}
                </p>
              </div>
              <div className="p-3 bg-blue-100 rounded-xl">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">
                  Present Today
                </p>
                <p className="text-2xl font-bold text-green-600">
                  {stats.presentToday}
                </p>
              </div>
              <div className="p-3 bg-green-100 rounded-xl">
                <UserCheck className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Late Today</p>
                <p className="text-2xl font-bold text-yellow-600">
                  {stats.lateToday}
                </p>
              </div>
              <div className="p-3 bg-yellow-100 rounded-xl">
                <Clock className="h-6 w-6 text-yellow-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">
                  Absent Today
                </p>
                <p className="text-2xl font-bold text-red-600">
                  {stats.absentToday}
                </p>
              </div>
              <div className="p-3 bg-red-100 rounded-xl">
                <AlertTriangle className="h-6 w-6 text-red-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8">
          <div className="mb-4">
            <h3 className="text-lg font-semibold text-gray-900">
              Face Attendance (Multi-Punch)
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              The next valid action is selected automatically. After Face Out, Face In becomes available again for the next session.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {employees.slice(0, 6).map((employee) => {
              const todayRecord = todayAttendanceByEmployee.get(String(employee._id));
              const action = nextPunchAction(todayRecord);
              const sessionCount = Array.isArray(todayRecord?.sessions)
                ? todayRecord.sessions.length
                : 0;
              const isPunchOut = action === "punch-out";

              return (
                <div
                  key={employee._id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white font-medium text-sm">
                      {employee.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">{employee.name}</p>
                      <p className="text-sm text-gray-600">{employee.designation}</p>
                      <p className={`text-xs font-medium ${isPunchOut ? "text-amber-600" : "text-slate-500"}`}>
                        {isPunchOut
                          ? `Session ${sessionCount} open — punch out next`
                          : sessionCount > 0
                            ? `${sessionCount} session(s) completed — punch in again`
                            : "Not punched in today"}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleFacePunch(employee._id)}
                    disabled={loading}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-white text-sm rounded-lg transition-colors disabled:opacity-50 ${isPunchOut ? "bg-red-500 hover:bg-red-600" : "bg-green-500 hover:bg-green-600"}`}
                  >
                    <Camera className="h-4 w-4" />
                    Face {isPunchOut ? "Out" : "In"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex gap-3">
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-transform transform hover:scale-105 shadow-lg"
            >
              <Plus className="h-5 w-5" />
              Manual Entry
            </button>
            <button
              onClick={() => setLeaveModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-semibold hover:from-purple-700 hover:to-pink-700 transition-transform transform hover:scale-105 shadow-lg"
            >
              <Calendar className="h-5 w-5" />
              Apply Leave
            </button>
            {isAdmin && (
              <button
                onClick={openLeaveApprovals}
                className="relative inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-semibold hover:from-emerald-700 hover:to-teal-700 transition-transform transform hover:scale-105 shadow-lg"
              >
                <UserCheck className="h-5 w-5" />
                Leave Approvals
                {pendingLeaveCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold rounded-full h-6 w-6 flex items-center justify-center">
                    {pendingLeaveCount}
                  </span>
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Period
              </label>
              <select
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
              >
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            {/* Calendar/Table Toggle */}
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                View
              </label>
              <button
                onClick={() => setViewMode(viewMode === "table" ? "calendar" : "table")}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 transition-colors"
                title={viewMode === "table" ? "Switch to Calendar View" : "Switch to Table View"}
              >
                {viewMode === "table" ? <Grid className="h-4 w-4" /> : <List className="h-4 w-4" />}
                {viewMode === "table" ? "Calendar" : "Table"}
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="relative">
              <Search className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search employees..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <button
              onClick={handleExportCSV}
              disabled={!attendance.length}
              className="flex items-center gap-2 px-4 py-2 bg-[#EF7F1B] text-white rounded-lg hover:bg-orange-600 transition-colors disabled:opacity-50"
              title="Export CSV"
            >
              <Download className="h-5 w-5" />
              Export
            </button>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Filter className="h-5 w-5" />
              Filters
              {showFilters ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="bg-white p-4 rounded-xl shadow-lg mb-6 border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filter Options
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block mb-1 text-sm font-medium text-gray-700">
                  Employee
                </label>
                <select
                  value={employeeFilter}
                  onChange={(e) => setEmployeeFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="All">All Employees</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1 text-sm font-medium text-gray-700">
                  Status
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="All">All Status</option>
                  <option value="Present">Present</option>
                  <option value="Late">Late</option>
                  <option value="Absent">Absent</option>
                  <option value="Leave">Leave</option>
                </select>
              </div>

              {periodFilter === "custom" && (
                <>
                  <div>
                    <label className="block mb-1 text-sm font-medium text-gray-700">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block mb-1 text-sm font-medium text-gray-700">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </>
              )}

              <div className="flex items-end">
                <button
                  onClick={resetFilters}
                  className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Reset Filters
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Attendance Table / Calendar View */}
        {viewMode === "calendar" && periodFilter === "month" && employeeFilter !== "All" && calendarData ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-6">
            <div className="p-6 border-b border-gray-100">
              <h3 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-blue-600" />
                Monthly Calendar View
              </h3>
              <p className="text-gray-600 mt-1">
                {employees.find((e) => e._id === employeeFilter)?.name} — {new Date(calendarData.year, calendarData.month).toLocaleString("default", { month: "long", year: "numeric" })}
              </p>
              {/* Legend */}
              <div className="flex flex-wrap gap-3 mt-3 text-xs">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-200 border border-green-400"></span> Present</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-200 border border-red-400"></span> Absent</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-orange-200 border border-orange-400"></span> Late</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-200 border border-blue-400"></span> Leave</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-gray-200 border border-gray-400"></span> Weekly Off</span>
              </div>
            </div>
            <div className="p-6">
              {/* Day headers */}
              <div className="grid grid-cols-7 gap-1 mb-1">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                  <div key={d} className="text-center text-xs font-semibold text-gray-500 py-1">{d}</div>
                ))}
              </div>
              {/* Calendar grid */}
              <div className="grid grid-cols-7 gap-1 relative">
                {/* Empty cells before first day */}
                {Array.from({ length: calendarData.startDow }).map((_, i) => (
                  <div key={`empty-${i}`} className="h-12 rounded-lg"></div>
                ))}
                {/* Day cells */}
                {Array.from({ length: calendarData.daysInMonth }).map((_, i) => {
                  const dayNum = i + 1;
                  const dayDate = new Date(calendarData.year, calendarData.month, dayNum);
                  const record = calendarData.dayMap[dayNum];
                  const colorClass = getCalendarDayColor(record, dayDate, calendarData.today);
                  return (
                    <div
                      key={dayNum}
                      className={`h-12 rounded-lg border flex flex-col items-center justify-center cursor-pointer hover:ring-2 hover:ring-blue-400 transition-all relative ${colorClass}`}
                      onClick={() => setCalendarTooltip(calendarTooltip === dayNum ? null : dayNum)}
                    >
                      <span className="text-sm font-medium text-gray-800">{dayNum}</span>
                      {record?.status && <span className="text-[9px] text-gray-600">{record.status}</span>}
                      {/* Tooltip */}
                      {calendarTooltip === dayNum && record && (
                        <div className="absolute z-20 bottom-full mb-1 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs rounded-lg px-3 py-2 whitespace-nowrap shadow-lg">
                          <p className="font-medium">{record.status}</p>
                          {record.punchIn?.time && <p>In: {new Date(record.punchIn.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>}
                          {record.punchOut?.time && <p>Out: {new Date(record.punchOut.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>}
                          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : viewMode === "calendar" && (periodFilter !== "month" || employeeFilter === "All") ? (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 mb-6 text-center">
            <Grid className="h-10 w-10 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">Calendar view requires a single employee selected and "This Month" period.</p>
            <p className="text-sm text-gray-400 mt-1">Please select one employee from Filters and set period to "This Month".</p>
          </div>
        ) : null}

        {/* Attendance Table (shown in table mode or always as fallback) */}
        {(viewMode === "table" || (viewMode === "calendar" && (periodFilter !== "month" || employeeFilter === "All"))) && (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100">
            <h3 className="text-xl font-semibold text-gray-900">
              Attendance Records
            </h3>
            <p className="text-gray-600 mt-1">
              Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
              {Math.min(currentPage * itemsPerPage, totalRecords)} of{" "}
              {totalRecords} entries
            </p>
            <p className="text-sm text-blue-600 mt-1">
              Employees: {employees.length} | Period: {periodFilter} | Loading:{" "}
              {loading ? "Yes" : "No"}
            </p>
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader className="h-8 w-8 animate-spin text-blue-600" />
                <span className="ml-2 text-gray-600">
                  Loading attendance records...
                </span>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Employee
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Punch In
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Punch Out
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Hours
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Break
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Face Verified
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {attendance.map((record) => (
                    <tr
                      key={record._id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white font-medium text-sm">
                            {record.employee?.name
                              ?.split(" ")
                              .map((n) => n[0])
                              .join("") || "N/A"}
                          </div>
                          <div className="ml-3">
                            <p className="text-sm font-medium text-gray-900">
                              {record.employee?.name || "Unknown"}
                            </p>
                            <p className="text-sm text-gray-500">
                              {record.employee?.designation || ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        {formatDate(record.date)}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 font-mono">
                        {record.sessions?.length > 0 ? (
                          <div className="flex flex-col gap-0.5">
                            {record.sessions.map((s, i) => (
                              <span key={i} className="inline-flex items-center gap-1">
                                <span className="text-green-600">{formatTime(s.in?.time)}</span>
                                {i === 0 && getPunchSourceBadge(record)}
                              </span>
                            ))}
                            {computeLateMinutes(record) > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-orange-100 text-orange-700 border border-orange-200 w-fit">
                                +{computeLateMinutes(record)}m late
                              </span>
                            )}
                          </div>
                        ) : (
                          <>
                            {formatTime(record.punchIn?.time)}
                            {getPunchSourceBadge(record)}
                            {computeLateMinutes(record) > 0 && (
                              <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-orange-100 text-orange-700 border border-orange-200">
                                +{computeLateMinutes(record)}m late
                              </span>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 font-mono">
                        {record.sessions?.length > 0 ? (
                          <div className="flex flex-col gap-0.5">
                            {record.sessions.map((s, i) => (
                              <span key={i} className={s.out?.time ? "text-red-600" : "text-gray-400 italic"}>
                                {s.out?.time ? formatTime(s.out.time) : "open"}
                              </span>
                            ))}
                          </div>
                        ) : (
                          formatTime(record.punchOut?.time)
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 font-mono">
                        {(() => {
                          const workedMinutes = Math.max(0, Math.round(
                            Number(record.workedMinutes ?? (Number(record.workingHours || 0) * 60))
                          ));
                          const hours = Math.floor(workedMinutes / 60);
                          const minutes = workedMinutes % 60;
                          return (
                            <div className="flex flex-col items-start gap-1">
                              <span>{hours === 0 ? `${minutes}m` : minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`}</span>
                              {record.workingTimeDataQuality === "stored-hours-only" && (
                                <span
                                  title="No completed punch pair; credited from historical stored working hours"
                                  className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700"
                                >
                                  Stored hours
                                </span>
                              )}
                              {record.hasOpenSession && (
                                <span
                                  title="Working time and break deduction will be calculated after a punch-out completes the session"
                                  className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700"
                                >
                                  Punch-out pending
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono">
                        {(() => {
                          const hasBreakData = record.configuredLunchMinutes != null
                            || record.actualBreakMinutes != null
                            || record.deductedBreakMinutes != null;
                          if (!hasBreakData) {
                            return <span className="text-xs text-gray-400">Not applicable</span>;
                          }
                          const actual = Number(record.actualBreakMinutes ?? record.breakMinutes ?? 0);
                          const configured = Number(record.configuredLunchMinutes);
                          const deducted = Number(record.deductedBreakMinutes ?? Math.max(actual, configured));
                          const isOver = actual > configured;
                          return (
                            <span
                              title={`Actual break ${actual}m; working time deducts ${deducted}m (configured minimum ${configured}m)`}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${isOver ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'}`}
                            >
                              {actual}m actual / {configured}m configured / {deducted}m deducted
                              {isOver && <span>↑</span>}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {(() => {
                          const lateMin = computeLateMinutes(record);
                          const displayStatus = lateMin > 0 && record.status !== "Absent" && record.status !== "Leave"
                            ? "Late"
                            : record.status || (record.punchIn?.time || record.sessions?.length > 0 ? "Present" : "Absent");
                          // Check if this day is the employee's weekly off
                          const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
                          const recordDate = record.date ? new Date(record.date) : null;
                          const recordDow = recordDate ? DAY_NAMES[new Date(recordDate.getTime() + 5.5*60*60*1000).getUTCDay()] : null;
                          const empWeeklyOff = record.employee?.weeklyOff || [];
                          const isWorkedOnOff = recordDow && empWeeklyOff.includes(recordDow) && (displayStatus === "Present" || displayStatus === "Late");
                          // Leave type sub-badge (Paid Leave / Unpaid Leave etc.)
                          const isPaidLeaveType = record.leaveType && record.leaveType !== "Unpaid Leave";
                          return (
                            <div className="flex flex-col gap-1">
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(displayStatus)}`}>
                                <div className="w-2 h-2 bg-current rounded-full mr-2"></div>
                                {displayStatus}
                              </span>
                              {displayStatus === "Leave" && record.leaveType && (
                                <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold w-fit border ${isPaidLeaveType ? "bg-emerald-100 text-emerald-700 border-emerald-200" : "bg-rose-100 text-rose-700 border-rose-200"}`}>
                                  {record.leaveType}
                                </span>
                              )}
                              {displayStatus === "Absent" && record.leaveType === "Unpaid Leave" && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-700 border border-rose-200 w-fit">
                                  Unpaid{record.absentDeductionMultiplier ? ` (${record.absentDeductionMultiplier}×)` : ""}
                                </span>
                              )}
                              {isWorkedOnOff && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-100 text-indigo-700 border border-indigo-200 w-fit">
                                  Worked on Off
                                </span>
                              )}
                              {lateMin > 0 && displayStatus !== "Absent" && displayStatus !== "Leave" && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-orange-100 text-orange-700 border border-orange-200 w-fit">
                                  {lateMin}m late
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {record.punchIn?.faceVerified ||
                        record.punchOut?.faceVerified ? (
                          <span className="inline-flex items-center text-green-600">
                            <Camera className="h-4 w-4 mr-1" />
                            Verified
                          </span>
                        ) : (
                          <span className="text-gray-400">Manual</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex space-x-2">
                          <button
                            onClick={() =>
                              fetchEmployeeDetails(record.employee?._id)
                            }
                            disabled={
                              employeeDetailsLoading || !record.employee?._id
                            }
                            className="inline-flex items-center px-3 py-1 bg-blue-500 text-white text-xs rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50"
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            View Details
                          </button>
                          {!record.isAbsent && (
                            <div className="flex space-x-1">
                              <button
                                onClick={() =>
                                  handleManualPunchIn(record.employee?._id)
                                }
                                disabled={loading || record.punchIn}
                                className="inline-flex items-center px-2 py-1 bg-green-500 text-white text-xs rounded hover:bg-green-600 transition-colors disabled:opacity-50"
                                title="Manual Punch In"
                              >
                                In
                              </button>
                              <button
                                onClick={() =>
                                  handleManualPunchOut(record.employee?._id)
                                }
                                disabled={
                                  loading || !record.punchIn || record.punchOut
                                }
                                className="inline-flex items-center px-2 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600 transition-colors disabled:opacity-50"
                                title="Manual Punch Out"
                              >
                                Out
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {attendance.length === 0 && (
                    <tr>
                      <td
                        colSpan="7"
                        className="text-center py-8 text-gray-500"
                      >
                        No attendance records found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="itemsPerPage"
                  className="text-sm font-medium text-gray-700"
                >
                  Items per page:
                </label>
                <select
                  id="itemsPerPage"
                  value={itemsPerPage}
                  onChange={(e) => setItemsPerPage(Number(e.target.value))}
                  className="border border-gray-300 rounded-lg px-3 py-1"
                >
                  {[5, 10, 20, 50].map((count) => (
                    <option key={count} value={count}>
                      {count}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                  disabled={currentPage === 1}
                  className={`px-4 py-2 rounded-lg ${
                    currentPage === 1
                      ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                      : "bg-blue-500 text-white hover:bg-blue-600"
                  }`}
                >
                  Previous
                </button>
                <span className="text-sm text-gray-700 font-medium">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(p + 1, totalPages))
                  }
                  disabled={currentPage === totalPages}
                  className={`px-4 py-2 rounded-lg ${
                    currentPage === totalPages
                      ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                      : "bg-blue-500 text-white hover:bg-blue-600"
                  }`}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
        )}

        {/* Manual Attendance Modal */}
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
          <h3 className="text-xl font-semibold text-gray-900 mb-6">
            Manual Attendance Entry
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Employee
              </label>
              <select
                required
                value={formData.employee}
                onChange={(e) =>
                  setFormData({ ...formData, employee: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="" disabled>
                  Select employee
                </option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} - {emp.designation}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Action Type
              </label>
              <select
                required
                value={formData.actionType}
                onChange={(e) =>
                  setFormData({ ...formData, actionType: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="punch-in">Punch In</option>
                <option value="punch-out">Punch Out</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Location
              </label>
              <select
                value={formData.location}
                onChange={(e) =>
                  setFormData({ ...formData, location: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="Office - Floor 1">Office - Floor 1</option>
                <option value="Office - Floor 2">Office - Floor 2</option>
                <option value="Office - Floor 3">Office - Floor 3</option>
                <option value="Remote">Remote</option>
              </select>
            </div>

            <div className="flex space-x-3">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-3 px-4 rounded-xl font-medium hover:from-blue-700 hover:to-indigo-700 transition-all transform hover:scale-105 shadow-lg disabled:opacity-50"
              >
                {loading
                  ? "Processing..."
                  : formData.actionType === "punch-out"
                  ? "Punch Out"
                  : "Punch In"}
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex-1 bg-gray-300 hover:bg-gray-400 text-gray-700 py-3 px-4 rounded-xl font-medium transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </Modal>

        {/* Leave Application Modal */}
        <Modal isOpen={leaveModalOpen} onClose={() => setLeaveModalOpen(false)}>
          <h3 className="text-xl font-semibold text-gray-900 mb-6">
            Apply for Leave
          </h3>
          <form onSubmit={handleLeaveApplication} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Employee
              </label>
              <select
                required
                value={formData.employee}
                onChange={(e) =>
                  setFormData({ ...formData, employee: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="" disabled>
                  Select employee
                </option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name} - {emp.designation}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                From Date
              </label>
              <input
                type="date"
                required
                value={formData.date}
                min={new Date().toISOString().split("T")[0]}
                onChange={(e) =>
                  setFormData({ ...formData, date: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                To Date{" "}
                <span className="text-gray-400 text-xs">
                  (leave blank for single day)
                </span>
              </label>
              <input
                type="date"
                value={formData.endDate || ""}
                min={formData.date || new Date().toISOString().split("T")[0]}
                onChange={(e) =>
                  setFormData({ ...formData, endDate: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Leave Type
              </label>
              <select
                required
                value={formData.leaveType}
                onChange={(e) =>
                  setFormData({ ...formData, leaveType: e.target.value })
                }
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="" disabled>
                  Select leave type
                </option>
                <option value="Paid Leave">Paid Leave</option>
                <option value="Unpaid Leave">Unpaid Leave</option>
                <option value="Sick Leave">Sick Leave</option>
                <option value="Casual Leave">Casual Leave</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason
              </label>
              <textarea
                required
                value={formData.reason}
                onChange={(e) =>
                  setFormData({ ...formData, reason: e.target.value })
                }
                rows={3}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                placeholder="Enter reason for leave..."
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white py-3 px-4 rounded-xl font-medium hover:from-purple-700 hover:to-pink-700 transition-all transform hover:scale-105 shadow-lg disabled:opacity-50"
            >
              {loading ? "Submitting..." : "Submit Leave Application"}
            </button>
          </form>
        </Modal>

        {/* Employee Details Modal */}
        {showEmployeeDetails && selectedEmployeeDetails && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 max-w-4xl w-full mx-auto max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-gray-800">
                  Employee Attendance Details
                </h3>
                <button
                  onClick={() => setShowEmployeeDetails(false)}
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Employee Info */}
              <div className="bg-blue-50 rounded-lg p-4 mb-6">
                <div className="flex items-center space-x-4">
                  <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white font-bold text-xl">
                    {selectedEmployeeDetails.employee?.name
                      ?.split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </div>
                  <div>
                    <h4 className="text-xl font-semibold text-gray-800">
                      {selectedEmployeeDetails.employee?.name}
                    </h4>
                    <p className="text-gray-600">
                      {selectedEmployeeDetails.employee?.designation}
                    </p>
                    <p className="text-sm text-gray-500">
                      ID: {selectedEmployeeDetails.employee?.empId}
                    </p>
                  </div>
                </div>
              </div>

              {/* Period Filter */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  View Period
                </label>
                <select
                  value={selectedEmployeeDetails.period}
                  onChange={(e) =>
                    fetchEmployeeDetails(
                      selectedEmployeeDetails.employee._id,
                      e.target.value
                    )
                  }
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="year">This Year</option>
                </select>
              </div>

              {/* Statistics Cards */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                <div className="bg-green-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {selectedEmployeeDetails.statistics?.presentDays || 0}
                  </div>
                  <div className="text-sm text-green-700">Present Days</div>
                </div>
                <div className="bg-red-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-red-600">
                    {selectedEmployeeDetails.statistics?.absentDays || 0}
                  </div>
                  <div className="text-sm text-red-700">Absent Days</div>
                </div>
                <div className="bg-yellow-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {selectedEmployeeDetails.statistics?.lateDays || 0}
                  </div>
                  <div className="text-sm text-yellow-700">Late Days</div>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {selectedEmployeeDetails.statistics?.leaveDays || 0}
                  </div>
                  <div className="text-sm text-purple-700">Leave Days</div>
                </div>
                <div className="bg-blue-50 p-4 rounded-lg text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {selectedEmployeeDetails.statistics?.attendancePercentage ||
                      0}
                    %
                  </div>
                  <div className="text-sm text-blue-700">Attendance %</div>
                </div>
              </div>

              {/* Attendance Records */}
              <div className="mb-6">
                <h5 className="text-lg font-semibold text-gray-800 mb-3">
                  Recent Attendance Records
                </h5>
                <div className="overflow-x-auto">
                  <table className="w-full border border-gray-200 rounded-lg">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Date
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Punch In
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Punch Out
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Hours
                        </th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {(() => {
                        const records = selectedEmployeeDetails.attendanceRecords || [];
                        const perPage = 15;
                        const currentPage = selectedEmployeeDetails._attPage || 1;
                        const start = (currentPage - 1) * perPage;
                        const pageRecords = records.slice(start, start + perPage);
                        return pageRecords.map((record, index) => (
                          <tr key={index} className="hover:bg-gray-50 align-top">
                            <td className="px-4 py-2 text-sm text-gray-900">
                              {formatDate(record.date)}
                            </td>
                            <td className="px-4 py-2 text-sm text-gray-900 font-mono">
                              {record.sessions?.length > 0 ? (
                                <div className="flex flex-col gap-0.5">
                                  {record.sessions.map((s, i) => (
                                    <span key={i} className="text-green-600">{formatTime(s.in?.time)}</span>
                                  ))}
                                </div>
                              ) : (
                                record.punchIn?.time ? formatTime(record.punchIn.time) : "-"
                              )}
                            </td>
                            <td className="px-4 py-2 text-sm text-gray-900 font-mono">
                              {record.sessions?.length > 0 ? (
                                <div className="flex flex-col gap-0.5">
                                  {record.sessions.map((s, i) => (
                                    <span key={i} className={s.out?.time ? "text-red-600" : "text-gray-400 italic"}>
                                      {s.out?.time ? formatTime(s.out.time) : "open"}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                record.punchOut?.time ? formatTime(record.punchOut.time) : "-"
                              )}
                            </td>
                            <td className="px-4 py-2 text-sm text-gray-700 font-mono">
                              {formatHours(record.workingHours)}
                            </td>
                            <td className="px-4 py-2">
                              <span
                                className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                                  record.status
                                )}`}
                              >
                                {record.status}
                              </span>
                            </td>
                          </tr>
                        ));
                      })()}
                    </tbody>
                  </table>
                  {/* Pagination */}
                  {(() => {
                    const records = selectedEmployeeDetails.attendanceRecords || [];
                    const perPage = 15;
                    const totalPages = Math.ceil(records.length / perPage);
                    const currentPage = selectedEmployeeDetails._attPage || 1;
                    if (totalPages <= 1) return null;
                    return (
                      <div className="flex items-center justify-between mt-3 px-2">
                        <span className="text-xs text-gray-500">
                          Page {currentPage} of {totalPages} ({records.length} records)
                        </span>
                        <div className="flex gap-1">
                          <button
                            disabled={currentPage <= 1}
                            onClick={() => setSelectedEmployeeDetails(prev => ({ ...prev, _attPage: currentPage - 1 }))}
                            className="px-3 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-100"
                          >← Prev</button>
                          <button
                            disabled={currentPage >= totalPages}
                            onClick={() => setSelectedEmployeeDetails(prev => ({ ...prev, _attPage: currentPage + 1 }))}
                            className="px-3 py-1 text-xs border rounded disabled:opacity-40 hover:bg-gray-100"
                          >Next →</button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Leave Records */}
              {selectedEmployeeDetails.leaveRecords?.length > 0 && (
                <div>
                  <h5 className="text-lg font-semibold text-gray-800 mb-3">
                    Leave Records
                  </h5>
                  <div className="space-y-2">
                    {selectedEmployeeDetails.leaveRecords.map(
                      (leave, index) => (
                        <div
                          key={index}
                          className="bg-purple-50 p-3 rounded-lg border border-purple-200"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-purple-800">
                                {leave.leaveType}
                              </p>
                              <p className="text-sm text-purple-600">
                                {leave.reason}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm text-purple-700">
                                {formatDate(leave.startDate)}{" "}
                                - {formatDate(leave.endDate)}
                              </p>
                              <span
                                className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                  leave.status === "Approved"
                                    ? "bg-green-100 text-green-800"
                                    : leave.status === "Rejected"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-yellow-100 text-yellow-800"
                                }`}
                              >
                                {leave.status || "Pending"}
                              </span>
                            </div>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Leave Approval Modal (Admin / Super Admin) */}
        {leaveApprovalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 max-w-4xl w-full mx-auto max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                  <UserCheck className="w-6 h-6 text-emerald-600" />
                  Leave Approvals
                </h3>
                <button
                  onClick={() => setLeaveApprovalOpen(false)}
                  className="text-gray-500 hover:text-gray-700 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Status filter tabs */}
              <div className="flex gap-2 mb-4">
                {["Pending", "Approved", "Rejected", "All"].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setLeaveStatusFilter(s);
                      fetchLeaves(s);
                    }}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      leaveStatusFilter === s
                        ? "bg-emerald-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {leavesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader className="h-8 w-8 animate-spin text-emerald-600" />
                </div>
              ) : leaves.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  No {leaveStatusFilter.toLowerCase()} leave applications found.
                </div>
              ) : (
                <div className="space-y-3">
                  {leaves.map((leave) => (
                    <div
                      key={leave._id}
                      className="border border-gray-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white font-medium">
                          {leave.employee?.name
                            ?.split(" ")
                            .map((n) => n[0])
                            .join("") || "?"}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900">
                            {leave.employee?.name || "Unknown"}
                            <span className="text-sm text-gray-500 font-normal">
                              {" "}
                              ({leave.employee?.empId})
                            </span>
                          </p>
                          <p className="text-sm text-gray-600">
                            {leave.leaveType} •{" "}
                            {formatDate(leave.startDate)} -{" "}
                            {formatDate(leave.endDate)}
                          </p>
                          <p className="text-sm text-gray-500 italic">
                            "{leave.reason}"
                          </p>
                          {/* Leave Balance */}
                          {(() => {
                            const remaining = getLeaveBalance(leave.employee?._id, leave.leaveType);
                            return remaining !== null ? (
                              <p className="text-xs text-blue-600 font-medium mt-1">
                                Remaining: {remaining} days
                              </p>
                            ) : null;
                          })()}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                            leave.status === "Approved"
                              ? "bg-green-100 text-green-800"
                              : leave.status === "Rejected"
                              ? "bg-red-100 text-red-800"
                              : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {leave.status}
                        </span>
                        {leave.status === "Pending" && (
                          <>
                            <button
                              onClick={() => handleApproveLeave(leave._id)}
                              disabled={leavesLoading}
                              className="px-4 py-2 bg-green-500 text-white text-sm rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleRejectLeave(leave._id)}
                              disabled={leavesLoading}
                              className="px-4 py-2 bg-red-500 text-white text-sm rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Face Recognition Modal */}
        {showFaceRecognition && selectedEmployeeForAttendance && (
          <FaceRecognition
            employee={selectedEmployeeForAttendance}
            action={attendanceAction}
            onFaceMatched={handleFaceMatched}
            onClose={() => {
              setShowFaceRecognition(false);
              setSelectedEmployeeForAttendance(null);
              setAttendanceAction("");
            }}
          />
        )}
      </div>
    </div>
  );
}
