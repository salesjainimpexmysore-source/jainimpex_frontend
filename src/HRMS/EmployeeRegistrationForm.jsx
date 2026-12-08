import React, { useState, useEffect } from "react";
import {
  User,
  Building,
  DollarSign,
  Search,
  Plus,
  UserCheck,
  Calendar,
  Edit,
  Trash2,
  Download,
  Filter,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader,
  AlertCircle,
  Save,
  Camera,
  Eye,
  IndianRupee
} from "lucide-react";
import { useAuth } from "../Context/AuthContext";
import apiService from "../services/api";
import FaceCapture from "../Components/FaceCapture";

const EmployeeRegistrationForm = () => {
  const { user: currentUser } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [employees, setEmployees] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEmployees, setTotalEmployees] = useState(0);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    empId: "Auto-generated",
    biometricCardNo: "",
    isSalesExecutive: false,
    linkedUserId: "",
    designation: "",
    department: "",
    dateOfJoining: "",
    shiftStart: "10:00", // Point 3
    shiftEnd: "18:00",
    weeklyOff: ["Sunday"],
    leaveLapseCycle: "yearly",
    phoneNumber: "", // NEW
    email: "", // NEW
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branch: "",
    basicSalary: "",
    salaryType: "fixed",
    hra: "",
    conveyance: "",
    medicalAllowance: "",
    specialAllowance: "",
    pf: "",
    professionalTax: "",
    tds: "",
    otherDeductions: "",
  });
  const [errors, setErrors] = useState({});
  const [notification, setNotification] = useState({ message: "", type: "" });
  const [sortConfig, setSortConfig] = useState({
    key: null,
    direction: "ascending",
  });
  const [faceImage, setFaceImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [showFaceCapture, setShowFaceCapture] = useState(false);
  const [selectedEmployeeForFace, setSelectedEmployeeForFace] = useState(null);

  // View (read-only details) modal
  const [viewEmployee, setViewEmployee] = useState(null);
  const openViewModal = async (emp) => {
    try {
      setLoading(true);
      const res = await apiService.getEmployee(emp._id);
      setViewEmployee(res.success ? res.employee : emp);
    } catch {
      setViewEmployee(emp);
    } finally {
      setLoading(false);
    }
  };

  // Biometric device cards (for the card-picker)
  const [deviceCards, setDeviceCards] = useState([]);
  const [cardSearch, setCardSearch] = useState("");
  const [loadingCards, setLoadingCards] = useState(false);

  const fetchDeviceCards = async () => {
    try {
      setLoadingCards(true);
      const res = await apiService.getBiometricDeviceCards();
      if (res.success) setDeviceCards(res.cards || []);
    } catch (e) {
      console.error("Failed to load device cards:", e);
    } finally {
      setLoadingCards(false);
    }
  };

  // Sales Executive users (for the SE checkbox auto-fill)
  const [seUsers, setSeUsers] = useState([]);
  const [seSearch, setSeSearch] = useState("");
  const fetchSEUsers = async () => {
    try {
      const res = await apiService.getUsers({ role: "sales_executive", limit: 500 });
      if (res.success) setSeUsers(res.users || []);
    } catch (e) {
      console.error("Failed to load SE users:", e);
    }
  };

  // Handle face capture from webcam
  const handleFaceCapture = (file, preview, faceDescriptor) => {
    setFaceImage(file);
    setImagePreview(preview);
    setShowFaceCapture(false);

    if (faceDescriptor) {
      setFormData((prev) => ({ ...prev, faceDescriptor }));
    }

    if (errors.faceImage) {
      setErrors((prev) => ({ ...prev, faceImage: "" }));
    }
  };

  // Clear image
  const clearImage = () => {
    setFaceImage(null);
    setImagePreview(null);
    setFormData((prev) => ({ ...prev, faceDescriptor: null }));
    if (document.getElementById("faceImage")) {
      document.getElementById("faceImage").value = "";
    }
  };

  // Fetch employees from API
  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await apiService.getEmployees({
        page: currentPage,
        limit: itemsPerPage,
        search: searchQuery,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction === "ascending" ? "asc" : "desc",
      });

      if (response.success) {
        setEmployees(response.employees);
        setTotalPages(response.totalPages);
        setTotalEmployees(response.total);
      }
    } catch (error) {
      console.error("Failed to fetch employees:", error);
      setNotification({
        message: error.message || "Failed to fetch employees",
        type: "error",
      });
      setTimeout(() => setNotification({ message: "", type: "" }), 4000);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, [currentPage, itemsPerPage, searchQuery, sortConfig]);

  // Open modal for adding new employee
  const openModal = () => {
    setIsModalOpen(true);
    setIsEditing(false);
    setEditingEmployeeId(null);
    setCardSearch("");
    fetchDeviceCards();
    fetchSEUsers();
    setFormData({
      name: "",
      empId: "Auto-generated",
      biometricCardNo: "",
      isSalesExecutive: false,
      linkedUserId: "",
      designation: "",
      department: "",
      dateOfJoining: "",
      shiftStart: "10:00",
      shiftEnd: "18:00",
      weeklyOff: ["Sunday"],
      leaveLapseCycle: "yearly",
      phoneNumber: "", // NEW
      email: "", // NEW
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      branch: "",
      basicSalary: "",
      salaryType: "fixed",
      hra: "",
      conveyance: "",
      medicalAllowance: "",
      specialAllowance: "",
      pf: "",
      professionalTax: "",
      tds: "",
      otherDeductions: "",
      faceDescriptor: null,
    });

    setFaceImage(null);
    setImagePreview(null);
    setErrors({});
  };

  // Open modal for editing employee
  const openEditModal = async (employee) => {
    try {
      setLoading(true);
      const response = await apiService.getEmployee(employee._id);

      if (response.success) {
        setIsModalOpen(true);
        setIsEditing(true);
        setEditingEmployeeId(employee._id);
        setCardSearch("");
        fetchDeviceCards();

        const dateOfJoining = employee.dateOfJoining
          ? new Date(employee.dateOfJoining).toISOString().split("T")[0]
          : "";

        setFormData({
          name: employee.name || "",
          empId: employee.empId || "Auto-generated",
          biometricCardNo: employee.biometricCardNo || "",
          isSalesExecutive: employee.isSalesExecutive || false,
          linkedUserId: employee.linkedUserId || "",
          designation: employee.designation || "",
          department: employee.department || "",
          dateOfJoining: dateOfJoining,
          shiftStart: employee.shiftStart || "10:00",
          shiftEnd: employee.shiftEnd || "18:00",
          weeklyOff: Array.isArray(employee.weeklyOff) ? employee.weeklyOff : (employee.weeklyOff ? [employee.weeklyOff] : ["Sunday"]),
          leaveLapseCycle: employee.leaveLapseCycle || "yearly",
          phoneNumber: employee.phoneNumber || "", // NEW
          email: employee.email || "", // NEW
          bankName: employee.bankName || "",
          accountNumber: employee.accountNumber || "",
          ifscCode: employee.ifscCode || "",
          branch: employee.branch || "",
          basicSalary: employee.basicSalary?.toString() || "",
          salaryType: employee.salaryType || "fixed",
          hra: employee.hra?.toString() || "",
          conveyance: employee.conveyance?.toString() || "",
          medicalAllowance: employee.medicalAllowance?.toString() || "",
          specialAllowance: employee.specialAllowance?.toString() || "",
          pf: employee.pf?.toString() || "",
          professionalTax: employee.professionalTax?.toString() || "",
          tds: employee.tds?.toString() || "",
          otherDeductions: employee.otherDeductions?.toString() || "",
        });
        setErrors({});
      }
    } catch (error) {
      console.error("Failed to fetch employee details:", error);
      setNotification({
        message: error.message || "Failed to load employee details",
        type: "error",
      });
      setTimeout(() => setNotification({ message: "", type: "" }), 4000);
    } finally {
      setLoading(false);
    }
  };

  // Close modal
  const closeModal = () => {
    setIsModalOpen(false);
    setIsEditing(false);
    setEditingEmployeeId(null);
  };

  // Handle input changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "salaryType") {
      // When switching salary type, reset all salary fields
      setFormData((prev) => ({
        ...prev,
        [name]: value,
        basicSalary: "",
        hra: "",
        conveyance: "",
        medicalAllowance: "",
        specialAllowance: "",
        pf: "",
        professionalTax: "",
        tds: "",
        otherDeductions: "",
      }));
    } else {
      setFormData((prev) => ({ ...prev, [name]: value }));
    }

    // Clear specific error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  // Validate form fields
  const validateForm = () => {
    const newErrors = {};

    // Common validations
    if (!formData.name.trim()) newErrors.name = "Name is required";
    if (!formData.designation.trim())
      newErrors.designation = "Designation is required";
    if (!formData.department.trim())
      newErrors.department = "Department is required";
    if (!formData.dateOfJoining)
      newErrors.dateOfJoining = "Date of Joining is required";
    if (!formData.bankName.trim()) newErrors.bankName = "Bank Name is required";

    if (!formData.accountNumber.trim()) {
      newErrors.accountNumber = "Account Number is required";
    } else if (!/^\d{9,18}$/.test(formData.accountNumber)) {
      newErrors.accountNumber = "Account Number must be 9-18 digits";
    }

    if (!formData.ifscCode.trim()) {
      newErrors.ifscCode = "IFSC Code is required";
    } else if (
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(formData.ifscCode.toUpperCase())
    ) {
      newErrors.ifscCode = "Invalid IFSC Code format (e.g., SBIN0001234)";
    }

    if (!formData.branch.trim()) newErrors.branch = "Branch is required";

    // Phone number — optional, but must be 10 digits if provided
    if (formData.phoneNumber && formData.phoneNumber.trim()) {
      if (!/^[0-9]{10}$/.test(formData.phoneNumber.trim())) {
        newErrors.phoneNumber = "Phone number must be exactly 10 digits";
      }
    }

    // Email — optional, but must be a valid format if provided
    if (formData.email && formData.email.trim()) {
      if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(formData.email.trim())) {
        newErrors.email = "Please enter a valid email address";
      }
    }

    // Salary validations based on type
    if (!formData.basicSalary) {
      if (formData.salaryType === "fixed") {
        newErrors.basicSalary = "Basic Salary is required";
      } else if (formData.salaryType === "daily") {
        newErrors.basicSalary = "Daily Rate is required";
      } else if (formData.salaryType === "hourly") {
        newErrors.basicSalary = "Hourly Rate is required";
      }
    } else if (parseFloat(formData.basicSalary) <= 0) {
      if (formData.salaryType === "fixed") {
        newErrors.basicSalary = "Basic Salary must be greater than 0";
      } else if (formData.salaryType === "daily") {
        newErrors.basicSalary = "Daily Rate must be greater than 0";
      } else if (formData.salaryType === "hourly") {
        newErrors.basicSalary = "Hourly Rate must be greater than 0";
      }
    }

    // Face image is OPTIONAL for now (can be added later). No validation block.

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Calculate salaries based on salary type
  const calculateSalaries = () => {
    if (formData.salaryType === "fixed") {
      const basic = parseFloat(formData.basicSalary) || 0;
      const hra = parseFloat(formData.hra) || 0;
      const conveyance = parseFloat(formData.conveyance) || 0;
      const medical = parseFloat(formData.medicalAllowance) || 0;
      const special = parseFloat(formData.specialAllowance) || 0;
      const pf = parseFloat(formData.pf) || 0;
      const profTax = parseFloat(formData.professionalTax) || 0;
      const tds = parseFloat(formData.tds) || 0;
      const otherDed = parseFloat(formData.otherDeductions) || 0;

      const gross = basic + hra + conveyance + medical + special;
      const net = gross - (pf + profTax + tds + otherDed);

      return {
        grossSalary: gross.toFixed(2),
        netSalary: Math.max(0, net).toFixed(2),
      };
    } else {
      // For variable salary, show the rate as both gross and net
      const rate = parseFloat(formData.basicSalary) || 0;
      return {
        grossSalary: rate.toFixed(2),
        netSalary: rate.toFixed(2),
      };
    }
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    console.log("Form submission started:", {
      isEditing,
      editingEmployeeId,
      formData: {
        ...formData,
        faceDescriptor: formData.faceDescriptor ? "Present" : "Not present",
      },
      faceImage: faceImage ? "Present" : "Not present",
    });

    if (validateForm()) {
      try {
        setLoading(true);

        const formDataToSend = new FormData();

        // Append common employee data
        formDataToSend.append("name", formData.name.trim());
        // Employee ID — send only if manually entered (blank = backend auto-generates)
        if (formData.empId && formData.empId.trim() && formData.empId.trim() !== "Auto-generated") {
          formDataToSend.append("empId", formData.empId.trim());
        }
        // Biometric card link (always send, even empty, so it can be cleared)
        formDataToSend.append("biometricCardNo", (formData.biometricCardNo || "").trim());
        // Sales executive link
        formDataToSend.append("isSalesExecutive", formData.isSalesExecutive ? "true" : "false");
        formDataToSend.append("linkedUserId", formData.linkedUserId || "");
        formDataToSend.append("designation", formData.designation.trim());
        formDataToSend.append("department", formData.department.trim());
        formDataToSend.append("dateOfJoining", formData.dateOfJoining);
        formDataToSend.append("shiftStart", formData.shiftStart || "10:00");
        formDataToSend.append("shiftEnd", formData.shiftEnd || "18:00");
        formDataToSend.append("weeklyOff", JSON.stringify(Array.isArray(formData.weeklyOff) ? formData.weeklyOff : [formData.weeklyOff || "Sunday"]));
        formDataToSend.append("leaveLapseCycle", formData.leaveLapseCycle || "yearly");
        formDataToSend.append("phoneNumber", formData.phoneNumber.trim()); // NEW
        formDataToSend.append("email", formData.email.trim().toLowerCase());
        formDataToSend.append("bankName", formData.bankName.trim());
        formDataToSend.append("accountNumber", formData.accountNumber.trim());
        formDataToSend.append("ifscCode", formData.ifscCode.trim());
        formDataToSend.append("branch", formData.branch.trim());
        formDataToSend.append("basicSalary", formData.basicSalary.toString());
        formDataToSend.append("salaryType", formData.salaryType);

        // Handle allowances and deductions based on salary type
        if (formData.salaryType === "fixed") {
          formDataToSend.append("hra", (formData.hra || 0).toString());
          formDataToSend.append(
            "conveyance",
            (formData.conveyance || 0).toString()
          );
          formDataToSend.append(
            "medicalAllowance",
            (formData.medicalAllowance || 0).toString()
          );
          formDataToSend.append(
            "specialAllowance",
            (formData.specialAllowance || 0).toString()
          );
          formDataToSend.append("pf", (formData.pf || 0).toString());
          formDataToSend.append(
            "professionalTax",
            (formData.professionalTax || 0).toString()
          );
          formDataToSend.append("tds", (formData.tds || 0).toString());
          formDataToSend.append(
            "otherDeductions",
            (formData.otherDeductions || 0).toString()
          );
        } else {
          // For daily/hourly rates, set all allowances and deductions to 0
          formDataToSend.append("hra", "0");
          formDataToSend.append("conveyance", "0");
          formDataToSend.append("medicalAllowance", "0");
          formDataToSend.append("specialAllowance", "0");
          formDataToSend.append("pf", "0");
          formDataToSend.append("professionalTax", "0");
          formDataToSend.append("tds", "0");
          formDataToSend.append("otherDeductions", "0");
        }

        // Append face image and embedding
        if (faceImage) {
          formDataToSend.append("faceImage", faceImage);
        }

        if (formData.faceDescriptor) {
          formDataToSend.append(
            "faceEmbedding",
            JSON.stringify(formData.faceDescriptor)
          );
        }

        console.log("FormData contents:");
        for (let [key, value] of formDataToSend.entries()) {
          console.log(key, typeof value === "object" ? "File object" : value);
        }

        let response;
        if (isEditing && editingEmployeeId) {
          console.log("Updating employee:", editingEmployeeId);
          response = await apiService.updateEmployeeWithImage(
            editingEmployeeId,
            formDataToSend
          );
        } else {
          console.log("Creating new employee");
          response = await apiService.createEmployeeWithImage(formDataToSend);
        }

        if (response.success) {
          setNotification({
            message: `Employee ${
              isEditing ? "updated" : "registered"
            } successfully!`,
            type: "success",
          });
          closeModal();
          fetchEmployees();
        }
      } catch (error) {
        console.error("Form submission error:", error);
        setNotification({
          message:
            error.message ||
            `Failed to ${isEditing ? "update" : "register"} employee`,
          type: "error",
        });
      } finally {
        setLoading(false);
      }
    } else {
      setNotification({
        message: "Please fix the errors in the form before submitting.",
        type: "error",
      });
    }

    setTimeout(() => setNotification({ message: "", type: "" }), 4000);
  };

  // Cancel form
  const cancelForm = () => {
    closeModal();
  };

  // Handle sorting
  const handleSort = (key) => {
    let direction = "ascending";
    if (sortConfig.key === key && sortConfig.direction === "ascending") {
      direction = "descending";
    }
    setSortConfig({ key, direction });
  };

  // Sort employees
  const sortedEmployees = React.useMemo(() => {
    let sortableItems = [...employees];
    if (sortConfig.key !== null) {
      sortableItems.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === "ascending" ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === "ascending" ? 1 : -1;
        }
        return 0;
      });
    }
    return sortableItems;
  }, [employees, sortConfig]);

  // Mask account number
  const maskAccountNumber = (accNo) => {
    if (!accNo) return "";
    const len = accNo.length;
    return len > 4 ? "*".repeat(len - 4) + accNo.slice(-4) : accNo;
  };

  // Delete employee
  const deleteEmployee = async (id) => {
    if (window.confirm("Are you sure you want to delete this employee?")) {
      try {
        setLoading(true);
        const response = await apiService.deleteEmployee(id);

        if (response.success) {
          setNotification({
            message: "Employee deleted successfully!",
            type: "success",
          });
          fetchEmployees();
        }
      } catch (error) {
        setNotification({
          message: error.message || "Failed to delete employee",
          type: "error",
        });
      } finally {
        setLoading(false);
      }

      setTimeout(() => setNotification({ message: "", type: "" }), 4000);
    }
  };

  const { grossSalary, netSalary } = calculateSalaries();

  // Calculate estimates for daily/hourly rates
  const calculateMonthlyEstimate = () => {
    const rate = parseFloat(formData.basicSalary) || 0;
    if (formData.salaryType === "daily") {
      return (rate * 26).toFixed(2); // Assuming 26 working days
    } else if (formData.salaryType === "hourly") {
      return (rate * 8 * 26).toFixed(2); // Assuming 8 hours/day, 26 days
    }
    return "0";
  };

  // Pagination calculations
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = employees;

  // Go to first page
  const goToFirstPage = () => setCurrentPage(1);

  // Go to last page
  const goToLastPage = () => setCurrentPage(totalPages);

  // Go to next page
  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  // Go to previous page
  const goToPrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  // Handle items per page change
  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(Number(e.target.value));
    setCurrentPage(1);
  };

  // Reset to first page when search query changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50">
      <div className="w-full p-6">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            Employee Management System
          </h1>
          <p className="text-gray-600">
            Streamline your employee registration and management
          </p>
        </div>

        {/* Navigation */}
        <div className="flex justify-center mb-8">
          <div className="bg-white rounded-full p-1 shadow-lg">
            <button
              onClick={openModal}
              disabled={loading}
              className="px-6 py-3 rounded-full font-medium transition-all duration-300 flex items-center space-x-2 bg-[#EF7F1B] text-white shadow-md hover:from-[#E5720F] hover:to-[#F58E2A] disabled:opacity-50"
            >
              {loading ? (
                <Loader size={18} className="animate-spin mr-2" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Register Employee</span>
            </button>
          </div>
        </div>

        {/* Notification */}
        {notification.message && (
          <div
            className={`mb-6 p-4 rounded-lg shadow-md ${
              notification.type === "success"
                ? "bg-green-100 border border-green-300 text-green-800"
                : "bg-red-100 border border-red-300 text-red-800"
            }`}
          >
            <div className="flex items-center">
              {notification.type === "success" ? (
                <UserCheck className="w-5 h-5 mr-2" />
              ) : (
                <AlertCircle className="w-5 h-5 mr-2" />
              )}
              {notification.message}
            </div>
          </div>
        )}

        {/* View (read-only) Details Modal */}
        {viewEmployee && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl overflow-hidden w-full max-w-3xl max-h-[90vh] overflow-y-auto">
              <div className="bg-gradient-to-r from-slate-700 to-slate-600 p-5 flex justify-between items-center sticky top-0">
                <h2 className="text-xl font-bold text-white flex items-center">
                  <Eye className="w-5 h-5 mr-2" /> Employee Details
                </h2>
                <button onClick={() => setViewEmployee(null)} className="text-white hover:text-gray-200">
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="p-6 space-y-6">
                {/* header: photo + name */}
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-xl bg-gray-100 overflow-hidden flex items-center justify-center border">
                    {viewEmployee.faceImage ? (
                      <img
                        src={apiService.getEmployeeFaceImageUrl(viewEmployee._id)}
                        alt="face"
                        className="w-full h-full object-cover"
                        onError={(e) => { e.target.style.display = "none"; }}
                      />
                    ) : (
                      <User className="w-8 h-8 text-gray-400" />
                    )}
                  </div>
                  <div>
                    <div className="text-lg font-bold text-gray-800">{viewEmployee.name}</div>
                    <div className="text-sm text-gray-500">{viewEmployee.designation} · {viewEmployee.department}</div>
                    <div className="mt-1 inline-flex items-center gap-2 text-xs">
                      <span className={`px-2 py-0.5 rounded-full ${viewEmployee.status === "Active" ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-600"}`}>{viewEmployee.status}</span>
                      <span className={`px-2 py-0.5 rounded-full ${viewEmployee.faceEmbedding ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"}`}>
                        {viewEmployee.faceEmbedding ? "Face recognition ready" : "No face descriptor"}
                      </span>
                    </div>
                  </div>
                </div>

                {(() => {
                  const Row = ({ label, value }) => (
                    <div className="flex justify-between gap-4 py-1.5 border-b border-gray-100 text-sm">
                      <span className="text-gray-500">{label}</span>
                      <span className="text-gray-800 font-medium text-right">{value ?? "—"}</span>
                    </div>
                  );
                  const v = viewEmployee;
                  const money = (n) => (n || n === 0 ? `₹${Number(n).toLocaleString()}` : "—");
                  const doj = v.dateOfJoining ? new Date(v.dateOfJoining).toLocaleDateString() : "—";
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8">
                      <div>
                        <h4 className="text-xs font-semibold uppercase text-[#EF7F1B] mb-1">Basic</h4>
                        <Row label="Employee ID" value={v.empId} />
                        <Row label="Biometric Card" value={v.biometricCardNo || "Not linked"} />
                        <Row label="Phone" value={v.phoneNumber} />
                        <Row label="Email" value={v.email} />
                        <Row label="Date of Joining" value={doj} />
                        <h4 className="text-xs font-semibold uppercase text-[#EF7F1B] mt-4 mb-1">Shift & Leave</h4>
                        <Row label="Shift" value={`${v.shiftStart || "—"} – ${v.shiftEnd || "—"}`} />
                        <Row label="Weekly Off" value={Array.isArray(v.weeklyOff) ? v.weeklyOff.join(', ') : v.weeklyOff} />
                        <Row label="Leave Lapse" value={v.leaveLapseCycle} />
                      </div>
                      <div>
                        <h4 className="text-xs font-semibold uppercase text-[#EF7F1B] mb-1">Bank</h4>
                        <Row label="Bank" value={v.bankName} />
                        <Row label="Account No" value={v.accountNumber} />
                        <Row label="IFSC" value={v.ifscCode} />
                        <Row label="Branch" value={v.branch} />
                        <h4 className="text-xs font-semibold uppercase text-[#EF7F1B] mt-4 mb-1">Salary ({v.salaryType})</h4>
                        {v.salaryType === "fixed" ? (
                          <>
                            <Row label="Basic" value={money(v.basicSalary)} />
                            <Row label="HRA" value={money(v.hra)} />
                            <Row label="Conveyance" value={money(v.conveyance)} />
                            <Row label="Medical" value={money(v.medicalAllowance)} />
                            <Row label="Special" value={money(v.specialAllowance)} />
                            <Row label="PF" value={money(v.pf)} />
                            <Row label="Prof. Tax" value={money(v.professionalTax)} />
                            <Row label="TDS" value={money(v.tds)} />
                            <Row label="Other Deductions" value={money(v.otherDeductions)} />
                            <Row label="Gross" value={money(v.grossSalary)} />
                            <Row label="Net" value={money(v.netSalary)} />
                          </>
                        ) : (
                          <Row label={v.salaryType === "daily" ? "Daily Rate" : "Hourly Rate"} value={money(v.basicSalary)} />
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
              <div className="px-6 py-4 bg-gray-50 flex justify-end gap-2 sticky bottom-0">
                <button
                  onClick={() => { const e = viewEmployee; setViewEmployee(null); openEditModal(e); }}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 flex items-center gap-1.5"
                >
                  <Edit className="w-4 h-4" /> Edit
                </button>
                <button onClick={() => setViewEmployee(null)} className="px-4 py-2 rounded-lg border border-gray-300 text-gray-600 text-sm font-semibold hover:bg-gray-100">
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Registration/Edit Form Modal */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl overflow-hidden w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <div className="bg-gradient-to-r from-[#EF7F1B] to-[#FF9E44] p-6 flex justify-between items-center">
                <h2 className="text-2xl font-bold text-white flex items-center">
                  <User className="w-6 h-6 mr-2" />
                  {isEditing ? "Edit Employee" : "Employee Registration Form"}
                </h2>
                <button
                  onClick={closeModal}
                  className="text-white hover:text-gray-200"
                  disabled={loading}
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-8">
                {/* In-modal error banner (format / submission errors) */}
                {notification.message && notification.type === "error" && (
                  <div className="p-4 rounded-lg bg-red-100 border border-red-300 text-red-800 flex items-center">
                    <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0" />
                    <span>{notification.message}</span>
                  </div>
                )}
                {Object.keys(errors).length > 0 && (
                  <div className="p-4 rounded-lg bg-amber-50 border border-amber-300 text-amber-800 flex items-start">
                    <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                    <span>
                      Please fix the highlighted fields below before submitting.
                    </span>
                  </div>
                )}
                {/* Basic Information */}
                <div className="space-y-6">
                  <div className="flex items-center space-x-2 mb-4">
                    <User className="w-5 h-5 text-[#EF7F1B]" />
                    <h3 className="text-xl font-semibold text-gray-800">
                      Basic Information
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.name
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="Enter full name"
                      />
                      {errors.name && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.name}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Employee ID
                      </label>
                      <input
                        type="text"
                        name="empId"
                        value={formData.empId === "Auto-generated" ? "" : formData.empId}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                        placeholder="Enter ID or leave blank to auto-generate"
                      />
                      <p className="text-xs text-gray-400 mt-1">
                        Optional. Leave blank to auto-generate. The attendance-machine link is set by the Biometric Card field.
                      </p>
                    </div>

                    {/* Biometric Card picker — links this employee to a device card */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Biometric Card (Attendance Machine)
                      </label>
                      <input
                        type="text"
                        value={cardSearch}
                        onChange={(e) => setCardSearch(e.target.value)}
                        disabled={loading}
                        className="w-full p-2 mb-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B] text-sm"
                        placeholder="Search card no or name…"
                      />
                      <select
                        name="biometricCardNo"
                        value={formData.biometricCardNo || ""}
                        onChange={handleChange}
                        disabled={loading || loadingCards}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B] bg-white"
                      >
                        <option value="">
                          {loadingCards ? "Loading cards…" : "— Not linked —"}
                        </option>
                        {/* keep current value selectable even if filtered out */}
                        {formData.biometricCardNo &&
                          !deviceCards.some((c) => c.cardNo === formData.biometricCardNo) && (
                            <option value={formData.biometricCardNo}>
                              {formData.biometricCardNo} (current)
                            </option>
                          )}
                        {deviceCards
                          .filter((c) => {
                            const q = cardSearch.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              c.cardNo.toLowerCase().includes(q) ||
                              (c.deviceName || "").toLowerCase().includes(q) ||
                              (c.empCode || "").toLowerCase().includes(q)
                            );
                          })
                          .map((c) => {
                            const takenByOther =
                              c.linked && c.linkedEmpId !== formData.empId &&
                              c.cardNo !== formData.biometricCardNo;
                            return (
                              <option key={c.cardNo} value={c.cardNo} disabled={takenByOther}>
                                {c.cardNo}
                                {c.deviceName ? ` — ${c.deviceName}` : ""}
                                {c.empCode ? ` (${c.empCode})` : ""}
                                {takenByOther ? `  ✓ linked: ${c.linkedEmployeeName}` : ""}
                              </option>
                            );
                          })}
                      </select>
                      <p className="text-xs text-gray-400 mt-1">
                        Pick the card enrolled on the machine. Punches for this card map to this employee.
                      </p>
                    </div>

                    {/* Sales Executive toggle + user picker */}
                    <div className="md:col-span-2">
                      <label className="flex items-center gap-2 cursor-pointer mb-2">
                        <input
                          type="checkbox"
                          checked={formData.isSalesExecutive}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setFormData((prev) => ({
                              ...prev,
                              isSalesExecutive: checked,
                              linkedUserId: checked ? prev.linkedUserId : "",
                              name: checked ? prev.name : prev.name,
                            }));
                            if (checked && seUsers.length === 0) fetchSEUsers();
                          }}
                          disabled={loading}
                          className="h-4 w-4 rounded border-gray-300 text-[#EF7F1B] focus:ring-[#EF7F1B]"
                        />
                        <span className="text-sm font-medium text-gray-700">Is Sales Executive</span>
                      </label>
                      {formData.isSalesExecutive && (
                        <div className="mt-1">
                          <input
                            type="text"
                            value={seSearch}
                            onChange={(e) => setSeSearch(e.target.value)}
                            placeholder="Search SE by name or phone…"
                            className="w-full p-2 mb-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B] text-sm"
                          />
                          <select
                            value={formData.linkedUserId || ""}
                            onChange={(e) => {
                              const userId = e.target.value;
                              const user = seUsers.find((u) => u._id === userId);
                              if (user) {
                                setFormData((prev) => ({
                                  ...prev,
                                  linkedUserId: userId,
                                  name: user.name || prev.name,
                                  phoneNumber: user.phone || prev.phoneNumber,
                                  designation: "Sales Executive",
                                }));
                              } else {
                                setFormData((prev) => ({ ...prev, linkedUserId: "" }));
                              }
                            }}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B] bg-white text-sm"
                          >
                            <option value="">— Select Sales Executive —</option>
                            {seUsers
                              .filter((u) => {
                                const q = seSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (u.name || "").toLowerCase().includes(q) || (u.phone || "").includes(q);
                              })
                              .map((u) => (
                                <option key={u._id} value={u._id}>
                                  {u.name} ({u.phone})
                                </option>
                              ))}
                          </select>
                          <p className="text-xs text-gray-400 mt-1">
                            Select the SE from User Management. Name and phone will auto-fill. Their mobile app attendance will sync here.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* NEW: Phone Number Field */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        name="phoneNumber"
                        value={formData.phoneNumber}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                        placeholder="Enter 10-digit phone number"
                        pattern="[0-9]{10}"
                      />
                      {errors.phoneNumber && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.phoneNumber}
                        </p>
                      )}
                    </div>

                    {/* NEW: Email Field */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Email Address
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                        placeholder="Enter email address"
                      />
                      {errors.email && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Designation <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="designation"
                        value={formData.designation}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.designation
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="e.g., Software Engineer"
                      />
                      {errors.designation && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.designation}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Department <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="department"
                        value={formData.department}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.department
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="e.g., IT Department"
                      />
                      {errors.department && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.department}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Date of Joining <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        name="dateOfJoining"
                        value={formData.dateOfJoining}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.dateOfJoining
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                      />
                      {errors.dateOfJoining && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.dateOfJoining}
                        </p>
                      )}
                    </div>

                    {/* Shift & Weekly Off (Point 3) */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Shift Start <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        name="shiftStart"
                        value={formData.shiftStart}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Shift End <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="time"
                        name="shiftEnd"
                        value={formData.shiftEnd}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Weekly Off <span className="text-red-500">*</span>
                      </label>
                      <div className="flex flex-wrap gap-2 p-3 border-2 border-gray-200 rounded-lg">
                        {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d) => {
                          const offDays = Array.isArray(formData.weeklyOff) ? formData.weeklyOff : (formData.weeklyOff ? [formData.weeklyOff] : []);
                          const isChecked = offDays.includes(d);
                          return (
                            <label key={d} className={`flex items-center gap-1 px-2 py-1 rounded-lg cursor-pointer text-xs font-medium border transition ${isChecked ? 'bg-orange-100 border-orange-400 text-orange-800' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'}`}>
                              <input
                                type="checkbox"
                                checked={isChecked}
                                disabled={loading}
                                onChange={() => {
                                  const current = Array.isArray(formData.weeklyOff) ? [...formData.weeklyOff] : (formData.weeklyOff && formData.weeklyOff !== 'None' ? [formData.weeklyOff] : []);
                                  if (isChecked) {
                                    setFormData({ ...formData, weeklyOff: current.filter(x => x !== d) });
                                  } else {
                                    setFormData({ ...formData, weeklyOff: [...current, d] });
                                  }
                                }}
                                className="sr-only"
                              />
                              {d.slice(0, 3)}
                            </label>
                          );
                        })}
                      </div>
                      <p className="text-xs text-gray-400 mt-1">Select one or more days off per week</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Leave Lapse Cycle <span className="text-red-500">*</span>
                      </label>
                      <select
                        name="leaveLapseCycle"
                        value={formData.leaveLapseCycle}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                      >
                        <option value="yearly">Yearly (accumulate, lapse at FY end)</option>
                        <option value="monthly">Monthly (use-it-or-lose-it each month)</option>
                      </select>
                      <p className="text-xs text-gray-400 mt-1">
                        Use "Monthly" for helpers / dispatch staff — unused leave lapses every month.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Face Image Capture */}
                <div className="space-y-6">
                  <div className="flex items-center space-x-2 mb-4">
                    <User className="w-5 h-5 text-[#EF7F1B]" />
                    <h3 className="text-xl font-semibold text-gray-800">
                      Face Image for Recognition
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Live Face Photo <span className="text-gray-400 text-xs">(optional)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowFaceCapture(true)}
                        disabled={loading}
                        className={`w-full bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white py-3 px-4 rounded-lg transition-colors flex items-center justify-center ${
                          errors.faceImage ? "ring-2 ring-red-400" : ""
                        }`}
                      >
                        <Camera className="w-4 h-4 mr-2" />
                        {imagePreview ? "Retake Live Photo" : "Take Live Photo"}
                      </button>
                      {errors.faceImage && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.faceImage}
                        </p>
                      )}
                      <p className="text-xs text-gray-500 mt-1">
                        Capture a live front-facing photo from the camera. This builds the
                        face descriptor used for recognition (uploads are not allowed).
                      </p>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Image Preview
                      </label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center">
                        {imagePreview ? (
                          <div className="space-y-2">
                            <img
                              src={imagePreview}
                              alt="Face preview"
                              className="w-32 h-32 object-cover rounded-lg mx-auto"
                            />
                            <button
                              type="button"
                              onClick={clearImage}
                              className="text-red-500 text-sm hover:text-red-700"
                            >
                              Remove Photo
                            </button>
                          </div>
                        ) : (
                          <div className="text-gray-400">
                            <User className="w-12 h-12 mx-auto mb-2" />
                            <p className="text-sm">No photo captured</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bank Details */}
                <div className="space-y-6">
                  <div className="flex items-center space-x-2 mb-4">
                    <Building className="w-5 h-5 text-[#EF7F1B]" />
                    <h3 className="text-xl font-semibold text-gray-800">
                      Bank Details
                    </h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Bank Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="bankName"
                        value={formData.bankName}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.bankName
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="e.g., State Bank of India"
                      />
                      {errors.bankName && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.bankName}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Account Number <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="accountNumber"
                        value={formData.accountNumber}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.accountNumber
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="Enter account number (9-18 digits)"
                      />
                      {errors.accountNumber && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.accountNumber}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        IFSC Code <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="ifscCode"
                        value={formData.ifscCode}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.ifscCode
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="e.g., SBIN0001234"
                        style={{ textTransform: "uppercase" }}
                      />
                      {errors.ifscCode && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.ifscCode}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Branch <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="branch"
                        value={formData.branch}
                        onChange={handleChange}
                        disabled={loading}
                        className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                          errors.branch
                            ? "border-red-300 focus:border-red-500"
                            : "border-gray-200 focus:border-[#EF7F1B]"
                        } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                        placeholder="Enter branch name"
                      />
                      {errors.branch && (
                        <p className="text-red-500 text-sm mt-1">
                          {errors.branch}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Salary Type */}
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold text-gray-800">
                    Salary Type
                  </h3>
                  <div className="flex space-x-6">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="salaryType"
                        value="fixed"
                        checked={formData.salaryType === "fixed"}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-4 h-4 text-[#EF7F1B]"
                      />
                      <span className="text-gray-700">Fixed Salary</span>
                    </label>
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="salaryType"
                        value="daily"
                        checked={formData.salaryType === "daily"}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-4 h-4 text-[#EF7F1B]"
                      />
                      <span className="text-gray-700">Daily Rate</span>
                    </label>
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="salaryType"
                        value="hourly"
                        checked={formData.salaryType === "hourly"}
                        onChange={handleChange}
                        disabled={loading}
                        className="w-4 h-4 text-[#EF7F1B]"
                      />
                      <span className="text-gray-700">Hourly Rate</span>
                    </label>
                  </div>
                </div>

                {/* Salary Inputs - Conditional Rendering */}
                {formData.salaryType === "fixed" && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Earnings for Fixed Salary */}
                    <div className="space-y-6">
                      <div className="flex items-center space-x-2 mb-4">
                        <IndianRupee className="w-5 h-5 text-[#EF7F1B]" />
                        <h3 className="text-xl font-semibold text-gray-800">
                          Earnings
                        </h3>
                      </div>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Basic Salary <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="number"
                            name="basicSalary"
                            value={formData.basicSalary}
                            onChange={handleChange}
                            disabled={loading}
                            className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                              errors.basicSalary
                                ? "border-red-300 focus:border-red-500"
                                : "border-gray-200 focus:border-[#EF7F1B]"
                            } ${
                              loading ? "bg-gray-100 cursor-not-allowed" : ""
                            }`}
                            min="0"
                            step="0.01"
                            placeholder="Enter basic salary"
                          />
                          {errors.basicSalary && (
                            <p className="text-red-500 text-sm mt-1">
                              {errors.basicSalary}
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            House Rent Allowance (HRA)
                          </label>
                          <input
                            type="number"
                            name="hra"
                            value={formData.hra}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter HRA amount"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Conveyance Allowance
                          </label>
                          <input
                            type="number"
                            name="conveyance"
                            value={formData.conveyance}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter conveyance amount"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Medical Allowance
                          </label>
                          <input
                            type="number"
                            name="medicalAllowance"
                            value={formData.medicalAllowance}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter medical allowance"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Special Allowance
                          </label>
                          <input
                            type="number"
                            name="specialAllowance"
                            value={formData.specialAllowance}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter special allowance"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Gross Salary
                          </label>
                          <input
                            type="text"
                            value={`₹${grossSalary}`}
                            readOnly
                            className="w-full p-3 border-2 border-gray-200 rounded-lg bg-orange-50 text-orange-700 font-semibold"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Deductions for Fixed Salary */}
                    <div className="space-y-6">
                      <div className="flex items-center space-x-2 mb-4">
                        <IndianRupee className="w-5 h-5 text-[#EF7F1B]" />
                        <h3 className="text-xl font-semibold text-gray-800">
                          Deductions
                        </h3>
                      </div>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Provident Fund (PF)
                          </label>
                          <input
                            type="number"
                            name="pf"
                            value={formData.pf}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter PF amount"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Professional Tax
                          </label>
                          <input
                            type="number"
                            name="professionalTax"
                            value={formData.professionalTax}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter professional tax"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Tax Deducted at Source (TDS)
                          </label>
                          <input
                            type="number"
                            name="tds"
                            value={formData.tds}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter TDS amount"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Other Deductions
                          </label>
                          <input
                            type="number"
                            name="otherDeductions"
                            value={formData.otherDeductions}
                            onChange={handleChange}
                            disabled={loading}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B]"
                            min="0"
                            step="0.01"
                            placeholder="Enter other deductions"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Net Salary
                          </label>
                          <input
                            type="text"
                            value={`₹${netSalary}`}
                            readOnly
                            className="w-full p-3 border-2 border-gray-200 rounded-lg bg-amber-50 text-amber-700 font-semibold"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Daily Rate Input */}
                {formData.salaryType === "daily" && (
                  <div className="space-y-6">
                    <div className="flex items-center space-x-2 mb-4">
                      <IndianRupee className="w-5 h-5 text-[#EF7F1B]" />
                      <h3 className="text-xl font-semibold text-gray-800">
                        Daily Rate
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Daily Rate <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          name="basicSalary"
                          value={formData.basicSalary}
                          onChange={handleChange}
                          disabled={loading}
                          className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                            errors.basicSalary
                              ? "border-red-300 focus:border-red-500"
                              : "border-gray-200 focus:border-[#EF7F1B]"
                          } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                          min="0"
                          step="0.01"
                          placeholder="Enter daily rate"
                        />
                        {errors.basicSalary && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.basicSalary}
                          </p>
                        )}
                        <p className="text-xs text-gray-500 mt-1">
                          Amount paid per working day
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Estimated Monthly (26 days)
                        </label>
                        <input
                          type="text"
                          value={`₹${calculateMonthlyEstimate()}`}
                          readOnly
                          className="w-full p-3 border-2 border-gray-200 rounded-lg bg-blue-50 text-blue-700 font-semibold"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Hourly Rate Input */}
                {formData.salaryType === "hourly" && (
                  <div className="space-y-6">
                    <div className="flex items-center space-x-2 mb-4">
                      <IndianRupee className="w-5 h-5 text-[#EF7F1B]" />
                      <h3 className="text-xl font-semibold text-gray-800">
                        Hourly Rate
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Hourly Rate <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="number"
                          name="basicSalary"
                          value={formData.basicSalary}
                          onChange={handleChange}
                          disabled={loading}
                          className={`w-full p-3 border-2 rounded-lg transition-all duration-200 focus:outline-none ${
                            errors.basicSalary
                              ? "border-red-300 focus:border-red-500"
                              : "border-gray-200 focus:border-[#EF7F1B]"
                          } ${loading ? "bg-gray-100 cursor-not-allowed" : ""}`}
                          min="0"
                          step="0.01"
                          placeholder="Enter hourly rate"
                        />
                        {errors.basicSalary && (
                          <p className="text-red-500 text-sm mt-1">
                            {errors.basicSalary}
                          </p>
                        )}
                        <p className="text-xs text-gray-500 mt-1">
                          Amount paid per working hour
                        </p>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Estimated Monthly (8hrs/day, 26 days)
                        </label>
                        <input
                          type="text"
                          value={`₹${calculateMonthlyEstimate()}`}
                          readOnly
                          className="w-full p-3 border-2 border-gray-200 rounded-lg bg-blue-50 text-blue-700 font-semibold"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Form Buttons */}
                <div className="flex justify-center space-x-4 pt-6">
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-8 py-3 bg-gradient-to-r from-[#EF7F1B] to-[#FF9E44] text-white rounded-lg font-medium hover:from-[#E5720F] hover:to-[#F58E2A] transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                  >
                    {loading ? (
                      <>
                        <Loader size={18} className="animate-spin mr-2" />
                        {isEditing ? "Updating..." : "Registering..."}
                      </>
                    ) : (
                      <>
                        {isEditing ? (
                          <>
                            <Save size={18} className="mr-2" />
                            Update Employee
                          </>
                        ) : (
                          "Register Employee"
                        )}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={cancelForm}
                    disabled={loading}
                    className="px-8 py-3 bg-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-400 transition-all duration-200 flex items-center disabled:opacity-50"
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Employee List */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-xl p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-800 mb-4 md:mb-0">
                Employee Directory
              </h2>
              <div className="flex flex-col md:flex-row items-start md:items-center space-y-4 md:space-y-0 md:space-x-4">
                <div className="flex items-center">
                  <label className="text-sm text-gray-600 mr-2">Show</label>
                  <select
                    value={itemsPerPage}
                    onChange={handleItemsPerPageChange}
                    disabled={loading}
                    className="border border-gray-300 rounded-md p-1 text-sm disabled:opacity-50"
                  >
                    <option value="5">5</option>
                    <option value="10">10</option>
                    <option value="20">20</option>
                    <option value="50">50</option>
                  </select>
                  <span className="text-sm text-gray-600 ml-2">entries</span>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search employees..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 pr-4 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:border-[#EF7F1B] w-64"
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <Loader
                  size={32}
                  className="animate-spin text-[#EF7F1B] mx-auto mb-4"
                />
                <p className="text-gray-500">Loading employees...</p>
              </div>
            ) : employees.length === 0 ? (
              <div className="text-center py-12">
                <User className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">
                  {searchQuery
                    ? "No employees match your search criteria."
                    : "No employees registered yet. Start by adding your first employee!"}
                </p>
                {!searchQuery && (
                  <button
                    onClick={openModal}
                    className="mt-4 px-6 py-2 bg-[#EF7F1B] text-white rounded-lg hover:bg-[#E5720F] transition-colors duration-200"
                  >
                    Add First Employee
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg shadow">
                  <table className="min-w-full bg-white">
                    <thead className="bg-gray-50 border-b-2 border-gray-200">
                      <tr>
                        <th
                          className="p-3 text-sm font-semibold tracking-wide text-left cursor-pointer hover:bg-gray-100"
                          onClick={() => handleSort("name")}
                        >
                          <div className="flex items-center">
                            Employee Name
                            {sortConfig.key === "name" && (
                              <span className="ml-1">
                                {sortConfig.direction === "ascending"
                                  ? "↑"
                                  : "↓"}
                              </span>
                            )}
                          </div>
                        </th>
                        <th
                          className="p-3 text-sm font-semibold tracking-wide text-left cursor-pointer hover:bg-gray-100"
                          onClick={() => handleSort("empId")}
                        >
                          <div className="flex items-center">
                            ID
                            {sortConfig.key === "empId" && (
                              <span className="ml-1">
                                {sortConfig.direction === "ascending"
                                  ? "↑"
                                  : "↓"}
                              </span>
                            )}
                          </div>
                        </th>
                        <th
                          className="p-3 text-sm font-semibold tracking-wide text-left cursor-pointer hover:bg-gray-100"
                          onClick={() => handleSort("designation")}
                        >
                          <div className="flex items-center">
                            Designation
                            {sortConfig.key === "designation" && (
                              <span className="ml-1">
                                {sortConfig.direction === "ascending"
                                  ? "↑"
                                  : "↓"}
                              </span>
                            )}
                          </div>
                        </th>
                        <th
                          className="p-3 text-sm font-semibold tracking-wide text-left cursor-pointer hover:bg-gray-100"
                          onClick={() => handleSort("department")}
                        >
                          <div className="flex items-center">
                            Department
                            {sortConfig.key === "department" && (
                              <span className="ml-1">
                                {sortConfig.direction === "ascending"
                                  ? "↑"
                                  : "↓"}
                              </span>
                            )}
                          </div>
                        </th>
                        <th className="p-3 text-sm font-semibold tracking-wide text-left">
                          Salary Type
                        </th>
                        <th className="p-3 text-sm font-semibold tracking-wide text-left">
                          Bank Details
                        </th>
                        <th
                          className="p-3 text-sm font-semibold tracking-wide text-left cursor-pointer hover:bg-gray-100"
                          onClick={() => handleSort("netSalary")}
                        >
                          <div className="flex items-center">
                            Rate/Salary
                            {sortConfig.key === "netSalary" && (
                              <span className="ml-1">
                                {sortConfig.direction === "ascending"
                                  ? "↑"
                                  : "↓"}
                              </span>
                            )}
                          </div>
                        </th>
                        <th className="p-3 text-sm font-semibold tracking-wide text-center">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {employees.map((emp) => (
                        <tr key={emp._id} className="hover:bg-gray-50">
                          <td className="p-3 text-sm text-gray-700 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 w-10 h-10">
                                <div className="flex items-center justify-center w-10 h-10 bg-orange-100 rounded-full">
                                  <User className="w-5 h-5 text-[#EF7F1B]" />
                                </div>
                              </div>
                              <div className="ml-4">
                                <div className="font-medium text-gray-900">
                                  {emp.name}
                                </div>
                                <div className="text-gray-500">
                                  Joined:{" "}
                                  {new Date(
                                    emp.dateOfJoining
                                  ).toLocaleDateString()}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-sm text-gray-700 whitespace-nowrap">
                            <span className="px-2 py-1 bg-orange-100 text-[#EF7F1B] rounded-full text-xs font-medium">
                              {emp.empId}
                            </span>
                          </td>
                          <td className="p-3 text-sm text-gray-700 whitespace-nowrap">
                            {emp.designation}
                          </td>
                          <td className="p-3 text-sm text-gray-700 whitespace-nowrap">
                            <span className="px-2 py-1 bg-amber-100 text-amber-800 rounded-full text-xs">
                              {emp.department}
                            </span>
                          </td>
                          <td className="p-3 text-sm text-gray-700 whitespace-nowrap">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${
                                emp.salaryType === "fixed"
                                  ? "bg-green-100 text-green-800"
                                  : emp.salaryType === "daily"
                                  ? "bg-blue-100 text-blue-800"
                                  : "bg-purple-100 text-purple-800"
                              }`}
                            >
                              {emp.salaryType === "fixed"
                                ? "Fixed"
                                : emp.salaryType === "daily"
                                ? "Daily"
                                : "Hourly"}
                            </span>
                          </td>
                          <td className="p-3 text-sm text-gray-700">
                            <div className="space-y-1">
                              <div className="font-medium">{emp.bankName}</div>
                              <div className="text-gray-500">
                                A/C: {maskAccountNumber(emp.accountNumber)}
                              </div>
                              <div className="text-gray-500">
                                IFSC: {emp.ifscCode}
                              </div>
                            </div>
                          </td>
                          <td className="p-3 text-sm text-gray-700 whitespace-nowrap">
                            <div className="font-bold text-[#EF7F1B]">
                              {emp.salaryType === "fixed" ? "₹" : ""}
                              {emp.netSalary?.toLocaleString()}
                              {emp.salaryType === "daily"
                                ? "/day"
                                : emp.salaryType === "hourly"
                                ? "/hour"
                                : ""}
                            </div>
                            {emp.salaryType === "fixed" && (
                              <div className="text-xs text-gray-500">
                                Gross: ₹{emp.grossSalary?.toLocaleString()}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-sm text-gray-700 whitespace-nowrap">
                            <div className="flex justify-center space-x-2">
                              <button
                                className="p-2 text-slate-600 hover:bg-slate-100 rounded-full transition-colors disabled:opacity-50"
                                onClick={() => openViewModal(emp)}
                                disabled={loading}
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                className="p-2 text-blue-600 hover:bg-blue-100 rounded-full transition-colors disabled:opacity-50"
                                onClick={() => openEditModal(emp)}
                                disabled={loading}
                                title="Edit Employee"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                className="p-2 text-green-600 hover:bg-green-100 rounded-full transition-colors disabled:opacity-50"
                                onClick={() => {
                                  setSelectedEmployeeForFace(emp);
                                  setShowFaceCapture(true);
                                }}
                                disabled={loading}
                                title="Update Face Image"
                              >
                                <Camera className="w-4 h-4" />
                              </button>
                              <button
                                className="p-2 text-red-600 hover:bg-red-100 rounded-full transition-colors disabled:opacity-50"
                                onClick={() => deleteEmployee(emp._id)}
                                disabled={loading}
                                title="Delete Employee"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                <div className="flex flex-col md:flex-row items-center justify-between mt-6 px-2 py-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-gray-700 mb-4 md:mb-0">
                    Showing {indexOfFirstItem + 1} to{" "}
                    {Math.min(indexOfLastItem, totalEmployees)} of{" "}
                    {totalEmployees} entries
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={goToFirstPage}
                      disabled={currentPage === 1 || loading}
                      className="p-1 rounded-md border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                    >
                      <ChevronsLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={goToPrevPage}
                      disabled={currentPage === 1 || loading}
                      className="p-1 rounded-md border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {/* Page numbers */}
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNumber;
                      if (totalPages <= 5) {
                        pageNumber = i + 1;
                      } else if (currentPage <= 3) {
                        pageNumber = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNumber = totalPages - 4 + i;
                      } else {
                        pageNumber = currentPage - 2 + i;
                      }

                      return (
                        <button
                          key={pageNumber}
                          onClick={() => setCurrentPage(pageNumber)}
                          disabled={loading}
                          className={`w-8 h-8 rounded-md text-sm ${
                            currentPage === pageNumber
                              ? "bg-[#EF7F1B] text-white"
                              : "border border-gray-300 hover:bg-gray-100"
                          } disabled:opacity-50`}
                        >
                          {pageNumber}
                        </button>
                      );
                    })}

                    <button
                      onClick={goToNextPage}
                      disabled={currentPage === totalPages || loading}
                      className="p-1 rounded-md border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={goToLastPage}
                      disabled={currentPage === totalPages || loading}
                      className="p-1 rounded-md border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
                    >
                      <ChevronsRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Face Capture Modal */}
      {showFaceCapture && (
        <FaceCapture
          onCapture={handleFaceCapture}
          onClose={() => setShowFaceCapture(false)}
          employeeName={formData.name}
        />
      )}
    </div>
  );
};

export default EmployeeRegistrationForm;
