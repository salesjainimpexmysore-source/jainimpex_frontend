
"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import {
  Plus,
  CheckCircle,
  XCircle,
  DollarSign,
  IndianRupee,
  FileText,
  Upload,
  Calendar,
  User,
  AlertCircle,
  Download,
  Filter,
  Send,
  Edit,
  Trash2,
  Settings,
  Type,
  TrendingUp,
  Clock,
  Users,
  Loader,
} from "lucide-react"
import { expenseTypeAPI, claimTypeAPI, expenseAPI, claimAPI, getBaseURL } from "../services/expenseService"
import apiService from "../services/api"

const ExpenseHeadMaster = () => {
  // State declarations
  const [expenses, setExpenses] = useState([])
  const [claims, setClaims] = useState([])
  const [activeTab, setActiveTab] = useState("expenses")
  const [showApprovalModal, setShowApprovalModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showClaimTypesModal, setShowClaimTypesModal] = useState(false)
  const [selectedClaim, setSelectedClaim] = useState(null)
  const [isExpenseFilterVisible, setIsExpenseFilterVisible] = useState(false)
  const [isClaimFilterVisible, setIsClaimFilterVisible] = useState(false)
  const [claimTypes, setClaimTypes] = useState([])
  const [showExpenseTypesModal, setShowExpenseTypesModal] = useState(false)
  const [newExpenseType, setNewExpenseType] = useState("")
  const [expenseTypes, setExpenseTypes] = useState([])
  const [newClaimType, setNewClaimType] = useState("")
  const [loading, setLoading] = useState(false)
  const [fileError, setFileError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const [seedResult, setSeedResult] = useState(null)

  // Edit states
  const [editingExpense, setEditingExpense] = useState(null)
  const [editingClaim, setEditingClaim] = useState(null)

  // Pagination states for expenses
  const [expensePagination, setExpensePagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  })

  // Pagination states for claims
  const [claimPagination, setClaimPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0
  })

  // Search states for dropdowns
  const [expenseTypeSearch, setExpenseTypeSearch] = useState('')
  const [claimTypeSearch, setClaimTypeSearch] = useState('')

  // Dropdown visibility states
  const [showExpenseTypeDropdown, setShowExpenseTypeDropdown] = useState(false)
  const [showClaimTypeDropdown, setShowClaimTypeDropdown] = useState(false)

  // Form states
  const [expenseForm, setExpenseForm] = useState({
    date: new Date().toISOString().split("T")[0],
    type: "",
    amount: "",
    person: "",
    description: "",
    document: null,
    fileName: "",
  })

  const [claimForm, setClaimForm] = useState({
    type: "",
    amount: "",
    person: "",
    description: "",
    document: null,
    fileName: "",
  })

  // Approval and payment states
  const [approvalAction, setApprovalAction] = useState("approve")
  const [reducedAmount, setReducedAmount] = useState("")
  const [approvalRemarks, setApprovalRemarks] = useState("")
  const [transactionNo, setTransactionNo] = useState("")
  const [paymentRemarks, setPaymentRemarks] = useState("")

  // Filter states
  const [expenseFilter, setExpenseFilter] = useState({
    date: "",
    type: "",
    minAmount: "",
    maxAmount: "",
    search: "",
  })

  const [claimFilter, setClaimFilter] = useState({
    date: "",
    type: "",
    minAmount: "",
    maxAmount: "",
    search: "",
    status: "",
    paymentStatus: "",
  })

  // Document view handler - using exported getBaseURL from expenseService
  const handleViewDocument = (document) => {
    if (!document || !document.filename) {
      alert('Document not available')
      return
    }

    // Construct the document URL using the exported function
    const baseURL = getBaseURL()
    const documentUrl = `${baseURL}/uploads/${document.filename}`
    console.log('Opening document:', documentUrl)
    
    // Open in new tab
    window.open(documentUrl, '_blank')
  }

  // Initialize data
  useEffect(() => {
    loadExpenseTypes()
    loadClaimTypes()
    loadExpenses(expenseFilter, 1)
    loadClaims(claimFilter, 1)
  }, [])

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowExpenseTypeDropdown(false);
        setShowClaimTypeDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // SearchableDropdown Component
  const SearchableDropdown = useCallback(({
    options,
    value,
    onChange,
    placeholder,
    searchValue,
    onSearchChange,
    disabled = false,
    required = false,
    showDropdown,
    setShowDropdown
  }) => {
    const filteredOptions = useMemo(() =>
      options.filter(option =>
        option.name?.toLowerCase().includes(searchValue.toLowerCase()) ||
        option.description?.toLowerCase().includes(searchValue.toLowerCase())
      ), [options, searchValue]
    );

    const handleInputChange = useCallback((e) => {
      onSearchChange(e.target.value);
      setShowDropdown(true);
    }, [onSearchChange, setShowDropdown]);

    const handleFocus = useCallback(() => {
      setShowDropdown(true);
    }, [setShowDropdown]);

    const handleOptionClick = useCallback((option) => {
      onChange(option._id);
      onSearchChange(option.name);
      setShowDropdown(false);
    }, [onChange, onSearchChange, setShowDropdown]);

    const handleClear = useCallback(() => {
      onChange('');
      onSearchChange('');
    }, [onChange, onSearchChange]);

    return (
      <div className="relative searchable-dropdown">
        <div className="relative">
          <input
            type="text"
            placeholder={placeholder}
            value={searchValue}
            onChange={handleInputChange}
            onFocus={handleFocus}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            disabled={disabled}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Show dropdown when focused or when there are options */}
        {showDropdown && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filteredOptions.length > 0 ? (
              filteredOptions.map(option => (
                <button
                  key={option._id}
                  type="button"
                  onClick={() => handleOptionClick(option)}
                  className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{option.name}</div>
                      {option.description && (
                        <div className="text-sm text-gray-500">{option.description}</div>
                      )}
                    </div>
                    {option.code && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {option.code}
                      </span>
                    )}
                  </div>
                </button>
              ))
            ) : (
              <div className="px-3 py-2 text-gray-500 text-center">No options found</div>
            )}
          </div>
        )}

        {/* Show selected value below the input */}
        {value && (
          <div className="mt-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
              {options.find(opt => opt._id === value)?.name}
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

  // API Functions with proper error handling
  const loadExpenseTypes = async () => {
    try {
      const response = await expenseTypeAPI.getAll({ limit: 100 })
      console.log('Expense types response:', response)
      // Handle different possible response structures
      const data = response?.data?.data || response?.data || []
      setExpenseTypes(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error loading expense types:', error)
      setExpenseTypes([])
    }
  }

  const loadClaimTypes = async () => {
    try {
      const response = await claimTypeAPI.getAll({ limit: 100 })
      console.log('Claim types response:', response)
      // Handle different possible response structures
      const data = response?.data?.data || response?.data || []
      setClaimTypes(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error('Error loading claim types:', error)
      setClaimTypes([])
    }
  }

  // Seed standard types across all company databases (super admin only)
  const seedAllCompanies = async () => {
    if (!window.confirm(
      'This will create standard Claim Types and Expense Types in ALL company databases.\n\n' +
      'Existing types will NOT be overwritten.\n\nProceed?'
    )) return;
    try {
      setSeeding(true);
      setSeedResult(null);
      const res = await apiService.axios.post('/admin/seed-types');
      setSeedResult(res.data);
      // Reload types for current company
      await loadClaimTypes();
      await loadExpenseTypes();
    } catch (err) {
      setSeedResult({ success: false, error: err.response?.data?.message || err.message });
    } finally {
      setSeeding(false);
    }
  };

  const loadExpenses = async (filters = {}, page = 1) => {
    try {
      setLoading(true)
      const params = {
        ...filters,
        page,
        limit: expensePagination.limit
      }
      const response = await expenseAPI.getAll(params)
      console.log('Expenses response:', response)
      // Handle different possible response structures
      const data = response?.data?.data || response?.data?.expenses || response?.data || []
      const pagination = response?.data?.pagination || response?.pagination || {}
      
      setExpenses(Array.isArray(data) ? data : [])
      setExpensePagination(prev => ({
        ...prev,
        page: pagination.page || page,
        total: pagination.total || data.length,
        totalPages: pagination.totalPages || Math.ceil((pagination.total || data.length) / expensePagination.limit)
      }))
    } catch (error) {
      console.error('Error loading expenses:', error)
      setExpenses([])
    } finally {
      setLoading(false)
    }
  }

  const loadClaims = async (filters = {}, page = 1) => {
    try {
      setLoading(true)
      const params = {
        ...filters,
        page,
        limit: claimPagination.limit
      }
      const response = await claimAPI.getAll(params)
      console.log('Claims response:', response)
      // Handle different possible response structures
      const data = response?.data?.data || response?.data?.claims || response?.data || []
      const pagination = response?.data?.pagination || response?.pagination || {}
      
      setClaims(Array.isArray(data) ? data : [])
      setClaimPagination(prev => ({
        ...prev,
        page: pagination.page || page,
        total: pagination.total || data.length,
        totalPages: pagination.totalPages || Math.ceil((pagination.total || data.length) / claimPagination.limit)
      }))
    } catch (error) {
      console.error('Error loading claims:', error)
      setClaims([])
    } finally {
      setLoading(false)
    }
  }

  // Expense Type Management
  const addExpenseType = async () => {
    if (newExpenseType && !expenseTypes.find(et => et.name === newExpenseType)) {
      try {
        setSubmitting(true)
        const response = await expenseTypeAPI.create({ 
          name: newExpenseType,
          description: newExpenseType
        })
        // Handle different response structures
        const newType = response?.data?.data || response?.data
        if (newType) {
          setExpenseTypes(prev => [...prev, newType])
        }
        setNewExpenseType("")
      } catch (error) {
        console.error('Error creating expense type:', error)
        alert('Error creating expense type: ' + error.message)
      } finally {
        setSubmitting(false)
      }
    }
  }

  const removeExpenseType = async (typeId) => {
    try {
      setSubmitting(true)
      await expenseTypeAPI.delete(typeId)
      setExpenseTypes(prev => prev.filter(et => et._id !== typeId))
    } catch (error) {
      console.error('Error deleting expense type:', error)
      alert('Error deleting expense type: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Claim Type Management
  const addClaimType = async () => {
    if (newClaimType && !claimTypes.find(ct => ct.name === newClaimType)) {
      try {
        setSubmitting(true)
        const response = await claimTypeAPI.create({ 
          name: newClaimType,
          description: newClaimType
        })
        // Handle different response structures
        const newType = response?.data?.data || response?.data
        if (newType) {
          setClaimTypes(prev => [...prev, newType])
        }
        setNewClaimType("")
      } catch (error) {
        console.error('Error creating claim type:', error)
        alert('Error creating claim type: ' + error.message)
      } finally {
        setSubmitting(false)
      }
    }
  }

  const removeClaimType = async (typeId) => {
    try {
      setSubmitting(true)
      await claimTypeAPI.delete(typeId)
      setClaimTypes(prev => prev.filter(ct => ct._id !== typeId))
    } catch (error) {
      console.error('Error deleting claim type:', error)
      alert('Error deleting claim type: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Expense Handlers
  const handleExpenseDocumentUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
      if (!allowedTypes.includes(file.type)) {
        setFileError("Please upload only PDF or Word documents")
        return
      }
      
      if (file.size > 10 * 1024 * 1024) {
        setFileError("File size must be less than 10MB")
        return
      }

      setExpenseForm({
        ...expenseForm,
        document: file,
        fileName: file.name,
      })
      setFileError("")
    }
  }

  const submitExpense = async (e) => {
    e.preventDefault()
    if (editingExpense) {
      // Update existing expense
      if (!expenseForm.document && !expenseForm.existingDocument) {
        setFileError("Please upload a document (PDF, DOC, or DOCX) or keep existing one.")
        return
      }
    } else {
      // Create new expense
      if (!expenseForm.document) {
        setFileError("Please upload a document (PDF, DOC, or DOCX).")
        return
      }
    }

    try {
      setSubmitting(true)
      if (editingExpense) {
        await expenseAPI.update(editingExpense._id, expenseForm)
        setEditingExpense(null)
      } else {
        await expenseAPI.create(expenseForm)
      }
      // Reset form and reload data
      setExpenseForm({
        date: new Date().toISOString().split("T")[0],
        type: "",
        amount: "",
        person: "",
        description: "",
        document: null,
        fileName: "",
        existingDocument: null,
      })
      // Clear search states
      setExpenseTypeSearch("");
      setShowExpenseTypeDropdown(false);
      loadExpenses(expenseFilter, expensePagination.page)
      setFileError("")
    } catch (error) {
      console.error('Error saving expense:', error)
      alert('Error saving expense: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditExpense = (expense) => {
    setEditingExpense(expense)
    const expenseTypeId = expense.type?._id || expense.type
    setExpenseForm({
      date: expense.date ? new Date(expense.date).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      type: expenseTypeId || "",
      amount: expense.amount?.toString() || "",
      person: expense.person || "",
      description: expense.description || "",
      document: null,
      fileName: expense.document?.filename || "",
      existingDocument: expense.document,
    })
    // Set search value to type name
    if (expense.type?.name) {
      setExpenseTypeSearch(expense.type.name)
    }
  }

  const handleDeleteExpense = async (expenseId) => {
    if (!window.confirm('Are you sure you want to delete this expense?')) {
      return
    }

    try {
      setSubmitting(true)
      await expenseAPI.delete(expenseId)
      loadExpenses(expenseFilter, expensePagination.page)
    } catch (error) {
      console.error('Error deleting expense:', error)
      alert('Error deleting expense: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelEditExpense = () => {
    setEditingExpense(null)
    setExpenseForm({
      date: new Date().toISOString().split("T")[0],
      type: "",
      amount: "",
      person: "",
      description: "",
      document: null,
      fileName: "",
      existingDocument: null,
    })
    setExpenseTypeSearch("")
    setShowExpenseTypeDropdown(false)
  }

  // Claim Handlers
  const handleClaimDocumentUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      const allowedTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
      if (!allowedTypes.includes(file.type)) {
        setFileError("Please upload only PDF or Word documents")
        return
      }
      
      if (file.size > 10 * 1024 * 1024) {
        setFileError("File size must be less than 10MB")
        return
      }

      setClaimForm({
        ...claimForm,
        document: file,
        fileName: file.name,
      })
      setFileError("")
    }
  }

  const submitClaim = async (e) => {
    e.preventDefault()
    if (editingClaim) {
      // Update existing claim - check if approved
      if (editingClaim.status === "approved" || editingClaim.status === "partially_approved") {
        alert("Cannot edit an approved claim. Please contact administrator.")
        return
      }
      if (!claimForm.document && !claimForm.existingDocument) {
        setFileError("Please upload a document (PDF, DOC, or DOCX) or keep existing one.")
        return
      }
    } else {
      // Create new claim
      if (!claimForm.document) {
        setFileError("Please upload a document (PDF, DOC, or DOCX).")
        return
      }
    }

    try {
      setSubmitting(true)
      if (editingClaim) {
        await claimAPI.update(editingClaim._id, claimForm)
        setEditingClaim(null)
      } else {
        await claimAPI.create(claimForm)
      }
      // Reset form and reload data
      setClaimForm({
        type: "",
        amount: "",
        person: "",
        description: "",
        document: null,
        fileName: "",
        existingDocument: null,
      })
      // Clear search states
      setClaimTypeSearch("");
      setShowClaimTypeDropdown(false);
      loadClaims(claimFilter, claimPagination.page)
      setFileError("")
    } catch (error) {
      console.error('Error saving claim:', error)
      alert('Error saving claim: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleEditClaim = (claim) => {
    // Check if claim is approved
    if (claim.status === "approved" || claim.status === "partially_approved") {
      alert("Cannot edit an approved claim. Please contact administrator.")
      return
    }
    
    setEditingClaim(claim)
    const claimTypeId = claim.type?._id || claim.type
    setClaimForm({
      type: claimTypeId || "",
      amount: claim.amount?.toString() || "",
      person: claim.person || "",
      description: claim.description || "",
      document: null,
      fileName: claim.document?.filename || "",
      existingDocument: claim.document,
    })
    // Set search value to type name
    if (claim.type?.name) {
      setClaimTypeSearch(claim.type.name)
    }
  }

  const handleDeleteClaim = async (claimId, claimStatus) => {
    // Check if claim is approved
    if (claimStatus === "approved" || claimStatus === "partially_approved") {
      alert("Cannot delete an approved claim. Please contact administrator.")
      return
    }

    if (!window.confirm('Are you sure you want to delete this claim?')) {
      return
    }

    try {
      setSubmitting(true)
      await claimAPI.delete(claimId)
      loadClaims(claimFilter, claimPagination.page)
    } catch (error) {
      console.error('Error deleting claim:', error)
      alert('Error deleting claim: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelEditClaim = () => {
    setEditingClaim(null)
    setClaimForm({
      type: "",
      amount: "",
      person: "",
      description: "",
      document: null,
      fileName: "",
      existingDocument: null,
    })
    setClaimTypeSearch("")
    setShowClaimTypeDropdown(false)
  }

  // Approval Handlers
  const handleApprovalSubmit = async () => {
    if (!selectedClaim) return

    try {
      setSubmitting(true)
      let action = approvalAction
      let amount = approvalAction === "reduce" ? Number.parseFloat(reducedAmount) : selectedClaim.amount
      let remarks = approvalRemarks

      if (action === "reject") amount = 0

      await claimAPI.approve(selectedClaim._id, {
        status: action === "reject" ? "rejected" : action === "reduce" ? "partially_approved" : "approved",
        approvedAmount: amount,
        remarks,
      })

      setShowApprovalModal(false)
      setSelectedClaim(null)
      setApprovalRemarks("")
      setReducedAmount("")
      loadClaims(claimFilter, claimPagination.page)
    } catch (error) {
      console.error('Error approving claim:', error)
      alert('Error approving claim: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handlePaymentSubmit = async () => {
    if (!selectedClaim) return

    try {
      setSubmitting(true)
      await claimAPI.updatePayment(selectedClaim._id, {
        paymentStatus: "paid",
        transactionNo,
        paymentRemarks,
      })

      setShowPaymentModal(false)
      setSelectedClaim(null)
      setTransactionNo("")
      setPaymentRemarks("")
      loadClaims(claimFilter, claimPagination.page)
    } catch (error) {
      console.error('Error processing payment:', error)
      alert('Error processing payment: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  // Filter Handlers
  const handleExpenseFilterChange = (e) => {
    const { name, value } = e.target
    const newFilter = {
      ...expenseFilter,
      [name]: value,
    }
    setExpenseFilter(newFilter)
    setExpensePagination(prev => ({ ...prev, page: 1 })) // Reset to first page
    loadExpenses(newFilter, 1)
  }

  const handleClaimFilterChange = (e) => {
    const { name, value } = e.target
    const newFilter = {
      ...claimFilter,
      [name]: value,
    }
    setClaimFilter(newFilter)
    setClaimPagination(prev => ({ ...prev, page: 1 })) // Reset to first page
    loadClaims(newFilter, 1)
  }

  const resetExpenseFilter = () => {
    const resetFilter = {
      date: "",
      type: "",
      minAmount: "",
      maxAmount: "",
      search: "",
    }
    setExpenseFilter(resetFilter)
    setExpensePagination(prev => ({ ...prev, page: 1 })) // Reset to first page
    loadExpenses(resetFilter, 1)
  }

  const resetClaimFilter = () => {
    const resetFilter = {
      date: "",
      type: "",
      minAmount: "",
      maxAmount: "",
      search: "",
      status: "",
      paymentStatus: "",
    }
    setClaimFilter(resetFilter)
    setClaimPagination(prev => ({ ...prev, page: 1 })) // Reset to first page
    loadClaims(resetFilter, 1)
  }

  // Pagination handlers
  const handleExpensePageChange = (newPage) => {
    setExpensePagination(prev => ({ ...prev, page: newPage }))
    loadExpenses(expenseFilter, newPage)
  }

  const handleClaimPageChange = (newPage) => {
    setClaimPagination(prev => ({ ...prev, page: newPage }))
    loadClaims(claimFilter, newPage)
  }

  // Form Change Handlers
  const handleExpenseChange = (e) => {
    const { name, value } = e.target
    setExpenseForm({
      ...expenseForm,
      [name]: value,
    })
  }

  const handleClaimChange = (e) => {
    const { name, value } = e.target
    setClaimForm({
      ...claimForm,
      [name]: value,
    })
  }

  // Modal Handlers
  const openApprovalModal = (claim) => {
    setSelectedClaim(claim)
    setApprovalAction("approve")
    setReducedAmount(claim.amount?.toString() || "")
    setApprovalRemarks("")
    setShowApprovalModal(true)
  }

  const openPaymentModal = (claim) => {
    setSelectedClaim(claim)
    setTransactionNo("")
    setPaymentRemarks("")
    setShowPaymentModal(true)
  }

  // Utility Functions
  const getStatusClass = (status) => {
    switch (status) {
      case "pending":
        return "bg-gradient-to-r from-amber-100 to-orange-100 text-amber-800"
      case "approved":
        return "bg-gradient-to-r from-emerald-100 to-green-100 text-emerald-800"
      case "rejected":
        return "bg-gradient-to-r from-red-100 to-rose-100 text-red-800"
      case "partially_approved":
        return "bg-gradient-to-r from-blue-100 to-indigo-100 text-blue-800"
      default:
        return "bg-gradient-to-r from-slate-100 to-gray-100 text-slate-800"
    }
  }

  // Calculate totals with safe array access
  const totalExpenses = expenses?.reduce((sum, expense) => sum + (expense.amount || 0), 0) || 0
  const pendingClaims = claims?.filter((claim) => claim.status === "pending").length || 0
  const approvedClaims = claims?.filter(
    (claim) => claim.status === "approved" || claim.status === "partially_approved",
  ).length || 0

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="w-full p-6">
        {/* Header */}
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 p-8 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-slate-800 to-slate-600 bg-clip-text text-transparent mb-2">
                Expense Management System
              </h1>
              <p className="text-slate-600 text-lg">Streamline your expense tracking and approval workflow</p>
            </div>
            {/* Seed button — creates standard types in all company DBs */}
            <div className="flex flex-col items-end gap-2">
              <button
                onClick={seedAllCompanies}
                disabled={seeding}
                className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold text-sm hover:from-indigo-700 hover:to-purple-700 disabled:opacity-60 transition-all duration-200 shadow-md"
              >
                {seeding ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Seeding…
                  </>
                ) : (
                  <>
                    <Settings className="w-4 h-4" />
                    Seed Types (All Companies)
                  </>
                )}
              </button>
              <p className="text-xs text-slate-400">Creates standard claim &amp; expense types in all company DBs</p>
            </div>
          </div>

          {/* Seed result banner */}
          {seedResult && (
            <div className={`mt-4 p-4 rounded-xl border text-sm ${seedResult.success ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
              <div className="flex items-center gap-2 font-semibold mb-2">
                {seedResult.success
                  ? <CheckCircle className="w-4 h-4" />
                  : <AlertCircle className="w-4 h-4" />}
                {seedResult.message || seedResult.error}
              </div>
              {seedResult.report && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-2">
                  {Object.entries(seedResult.report).map(([company, data]) => (
                    <div key={company} className="bg-white/60 rounded-lg p-3 border border-current/10">
                      <p className="font-bold capitalize mb-1">{company}</p>
                      {data.success ? (
                        <>
                          <p className="text-xs">Claims created: <span className="font-semibold">{data.claimTypes?.created?.length || 0}</span> · skipped: {data.claimTypes?.skipped?.length || 0}</p>
                          <p className="text-xs">Expenses created: <span className="font-semibold">{data.expenseTypes?.created?.length || 0}</span> · skipped: {data.expenseTypes?.skipped?.length || 0}</p>
                        </>
                      ) : (
                        <p className="text-xs text-red-600">{data.error}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => setSeedResult(null)} className="mt-2 text-xs underline opacity-60 hover:opacity-100">Dismiss</button>
            </div>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white/80 backdrop-blur-sm rounded-xl shadow-lg border border-white/20 p-6 hover:shadow-xl transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 mb-1">Total Expenses</p>
                <p className="text-3xl font-bold text-slate-800">₹{totalExpenses.toFixed(2)}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-emerald-400 to-emerald-600 flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm rounded-xl shadow-lg border border-white/20 p-6 hover:shadow-xl transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 mb-1">Pending Claims</p>
                <p className="text-3xl font-bold text-slate-800">{pendingClaims}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-amber-400 to-orange-500 flex items-center justify-center">
                <Clock className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>

          <div className="bg-white/80 backdrop-blur-sm rounded-xl shadow-lg border border-white/20 p-6 hover:shadow-xl transition-all duration-300">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 mb-1">Approved Claims</p>
                <p className="text-3xl font-bold text-slate-800">{approvedClaims}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-gradient-to-r from-blue-400 to-blue-600 flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white/80 backdrop-blur-sm rounded-2xl shadow-xl border border-white/20 overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-slate-200/50">
            <button
              className={`flex items-center px-8 py-6 text-sm font-semibold transition-all duration-300 ${
                activeTab === "expenses"
                  ? "text-blue-600 border-b-3 border-blue-600 bg-blue-50/50"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-50/50"
              }`}
              onClick={() => setActiveTab("expenses")}
            >
              <IndianRupee className="w-5 h-5 mr-3" />
              Expenses Management
            </button>
            <button
              className={`flex items-center px-8 py-6 text-sm font-semibold transition-all duration-300 ${
                activeTab === "claims"
                  ? "text-blue-600 border-b-3 border-blue-600 bg-blue-50/50"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-50/50"
              }`}
              onClick={() => setActiveTab("claims")}
            >
              <FileText className="w-5 h-5 mr-3" />
              Employees Claim Approval
            </button>
          </div>

          <div className="p-8">
            {activeTab === "expenses" ? (
              <div className="expenses-section">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-slate-800">Expense History</h2>
                  <div className="flex space-x-2">
                    <button
                      className="p-3 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all duration-300"
                      onClick={() => {
                        setIsExpenseFilterVisible(!isExpenseFilterVisible)
                        setIsClaimFilterVisible(false)
                      }}
                    >
                      <Filter className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Expense Filters */}
                {isExpenseFilterVisible && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-slate-800 mb-4">Filter Expenses</h3>
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Date</label>
                        <input
                          type="date"
                          name="date"
                          value={expenseFilter.date}
                          onChange={handleExpenseFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Type</label>
                        <select
                          name="type"
                          value={expenseFilter.type}
                          onChange={handleExpenseFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">All</option>
                          {expenseTypes?.map((type) => (
                            <option key={type._id} value={type._id}>
                              {type.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Min Amount</label>
                        <input
                          type="number"
                          name="minAmount"
                          value={expenseFilter.minAmount}
                          onChange={handleExpenseFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="0.00"
                          step="0.01"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Max Amount</label>
                        <input
                          type="number"
                          name="maxAmount"
                          value={expenseFilter.maxAmount}
                          onChange={handleExpenseFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Infinity"
                          step="0.01"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Search Person</label>
                        <input
                          type="text"
                          name="search"
                          value={expenseFilter.search}
                          onChange={handleExpenseFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Search by person..."
                        />
                      </div>
                    </div>
                    <div className="flex justify-end mt-4">
                      <button
                        onClick={resetExpenseFilter}
                        className="px-6 py-3 bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-xl hover:from-slate-700 hover:to-slate-800 font-medium transition-all duration-300"
                      >
                        Reset Filters
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Add Expense Form */}
                  <div className="bg-gradient-to-br from-slate-50 to-blue-50 p-8 rounded-2xl border border-slate-200/50">
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-2xl font-bold text-slate-800 flex items-center">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center mr-3">
                          {editingExpense ? <Edit className="w-4 h-4 text-white" /> : <Plus className="w-4 h-4 text-white" />}
                        </div>
                        {editingExpense ? "Edit Expense" : "Add New Expense"}
                      </h2>
                      <div className="flex items-center gap-2">
                        {editingExpense && (
                          <button
                            onClick={handleCancelEditExpense}
                            className="text-slate-600 hover:text-slate-800 flex items-center text-sm font-medium bg-slate-50 px-3 py-2 rounded-lg hover:bg-slate-100 transition-all duration-300"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          onClick={() => setShowExpenseTypesModal(true)}
                          className="text-blue-600 hover:text-blue-800 flex items-center text-sm font-medium bg-blue-50 px-3 py-2 rounded-lg hover:bg-blue-100 transition-all duration-300"
                        >
                          <Settings className="w-4 h-4 mr-1" />
                          Manage Types
                        </button>
                      </div>
                    </div>
                    <form onSubmit={submitExpense} className="space-y-6">
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Date</label>
                        <div className="relative">
                          <Calendar className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input
                            type="date"
                            name="date"
                            value={expenseForm.date}
                            onChange={handleExpenseChange}
                            className="pl-12 w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Type of Expense</label>
                        <SearchableDropdown
                          options={expenseTypes || []}
                          value={expenseForm.type}
                          onChange={(value) => setExpenseForm({ ...expenseForm, type: value })}
                          placeholder="Search expense types..."
                          searchValue={expenseTypeSearch}
                          onSearchChange={setExpenseTypeSearch}
                          showDropdown={showExpenseTypeDropdown}
                          setShowDropdown={setShowExpenseTypeDropdown}
                          disabled={submitting}
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Amount</label>
                        <div className="relative">
                          <IndianRupee className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input
                            type="number"
                            name="amount"
                            value={expenseForm.amount}
                            onChange={handleExpenseChange}
                            className="pl-12 w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                            required
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Person Name</label>
                        <div className="relative">
                          <User className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input
                            type="text"
                            name="person"
                            value={expenseForm.person}
                            onChange={handleExpenseChange}
                            className="pl-12 w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                            required
                            placeholder="Enter person name"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Description</label>
                        <textarea
                          name="description"
                          value={expenseForm.description}
                          onChange={handleExpenseChange}
                          className="w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                          rows="3"
                          placeholder="Enter expense description"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Upload Document</label>
                        <label className={`flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-xl cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all duration-300 bg-white/50 ${fileError ? 'border-red-400' : 'border-slate-300'}`}>
                          <div className="flex flex-col items-center justify-center pt-5 pb-6">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-blue-100 to-indigo-100 flex items-center justify-center mb-4">
                              <Upload className="w-6 h-6 text-blue-600" />
                            </div>
                            <p className="text-sm text-slate-600 font-medium">
                              {expenseForm.fileName || expenseForm.existingDocument?.filename || "Click to upload or drag and drop"}
                            </p>
                            <p className="text-xs text-slate-400 mt-2">
                              {editingExpense && expenseForm.existingDocument ? "Current: " + expenseForm.existingDocument.filename + " - Upload new to replace" : "PDF, DOC, DOCX up to 10MB"}
                            </p>
                          </div>
                          <input
                            type="file"
                            name="document"
                            onChange={handleExpenseDocumentUpload}
                            className="hidden"
                            accept=".pdf,.doc,.docx"
                          />
                        </label>
                        {fileError && (
                          <p className="text-sm text-red-600 mt-2 flex items-center">
                            <AlertCircle className="w-4 h-4 mr-1" />
                            {fileError}
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-4 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 flex items-center justify-center shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {submitting ? <Loader className="w-5 h-5 mr-2 animate-spin" /> : editingExpense ? <Edit className="w-5 h-5 mr-2" /> : <Plus className="w-5 h-5 mr-2" />}
                        {submitting ? (editingExpense ? "Updating Expense..." : "Adding Expense...") : (editingExpense ? "Update Expense" : "Add Expense")}
                      </button>
                    </form>
                  </div>

                  {/* Expense List */}
                  <div>
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-2xl font-bold text-slate-800">Expense History</h2>
                      <div className="text-sm text-slate-500">
                        {expenses?.length || 0} expenses found
                      </div>
                    </div>

                    <div className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-2xl overflow-hidden shadow-lg">
                      {loading ? (
                        <div className="text-center py-16">
                          <Loader className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-4" />
                          <p className="text-slate-600">Loading expenses...</p>
                        </div>
                      ) : !expenses || expenses.length === 0 ? (
                        <div className="text-center py-16">
                          <div className="w-16 h-16 rounded-2xl bg-gradient-to-r from-slate-100 to-slate-200 flex items-center justify-center mx-auto mb-4">
                            <IndianRupee className="w-8 h-8 text-slate-400" />
                          </div>
                          <p className="text-slate-500 text-lg font-medium">No expenses recorded yet.</p>
                          <p className="text-sm text-slate-400 mt-2">Add your first expense using the form</p>
                        </div>
                      ) : (
                        <div className="space-y-4 max-h-[500px] overflow-y-auto p-4">
                          {expenses?.map((expense) => (
                            <div
                              key={expense._id}
                              className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-2xl p-6 hover:shadow-lg transition-all duration-300"
                            >
                              <div className="flex justify-between">
                                <div>
                                  <h3 className="font-semibold text-slate-800 text-lg">{expense.type?.name}</h3>
                                  <p className="text-sm text-slate-500">
                                    Submitted by {expense.person} on {new Date(expense.date).toLocaleDateString()}
                                  </p>
                                  {expense.description && (
                                    <p className="text-sm text-slate-600 mt-2">{expense.description}</p>
                                  )}
                                </div>
                                <div className="text-right">
                                  <p className="font-bold text-slate-800 text-xl">₹{expense.amount?.toFixed(2)}</p>
                                </div>
                              </div>
                              <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between">
                                <div className="flex gap-2">
                                  {expense.document && (
                                    <button
                                      onClick={() => handleViewDocument(expense.document)}
                                      className="text-sm text-blue-600 hover:text-blue-800 flex items-center font-medium bg-blue-50 px-3 py-2 rounded-lg hover:bg-blue-100 transition-all duration-300"
                                    >
                                      <Download className="w-4 h-4 mr-1" />
                                      View Document
                                    </button>
                                  )}
                                </div>
                                <div className="flex gap-2">
                                  <button
                                    onClick={() => handleEditExpense(expense)}
                                    disabled={editingExpense?._id === expense._id || submitting}
                                    className="text-sm text-amber-600 hover:text-amber-800 flex items-center font-medium bg-amber-50 px-3 py-2 rounded-lg hover:bg-amber-100 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    <Edit className="w-4 h-4 mr-1" />
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => handleDeleteExpense(expense._id)}
                                    disabled={submitting}
                                    className="text-sm text-red-600 hover:text-red-800 flex items-center font-medium bg-red-50 px-3 py-2 rounded-lg hover:bg-red-100 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                                  >
                                    <Trash2 className="w-4 h-4 mr-1" />
                                    Delete
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      {/* Pagination Controls for Expenses */}
                      {expenses && expenses.length > 0 && expensePagination.totalPages > 1 && (
                        <div className="mt-6 flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleExpensePageChange(expensePagination.page - 1)}
                            disabled={expensePagination.page === 1 || loading}
                            className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
                          >
                            Previous
                          </button>
                          <span className="px-4 py-2 text-slate-700">
                            Page {expensePagination.page} of {expensePagination.totalPages} ({expensePagination.total} total)
                          </span>
                          <button
                            onClick={() => handleExpensePageChange(expensePagination.page + 1)}
                            disabled={expensePagination.page >= expensePagination.totalPages || loading}
                            className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="claims-section">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-slate-800">Claims Waiting Approval</h2>
                  <div className="flex space-x-2">
                    <button
                      className="p-3 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all duration-300"
                      onClick={() => {
                        setIsClaimFilterVisible(!isClaimFilterVisible)
                        setIsExpenseFilterVisible(false)
                      }}
                    >
                      <Filter className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Claim Filters */}
                {isClaimFilterVisible && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-slate-800 mb-4">Filter Claims</h3>
                    <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Date</label>
                        <input
                          type="date"
                          name="date"
                          value={claimFilter.date}
                          onChange={handleClaimFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Type</label>
                        <select
                          name="type"
                          value={claimFilter.type}
                          onChange={handleClaimFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">All</option>
                          {claimTypes?.map((type) => (
                            <option key={type._id} value={type._id}>
                              {type.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
                        <select
                          name="status"
                          value={claimFilter.status}
                          onChange={handleClaimFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">All</option>
                          <option value="pending">Pending</option>
                          <option value="approved">Approved</option>
                          <option value="partially_approved">Partially Approved</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Payment Status</label>
                        <select
                          name="paymentStatus"
                          value={claimFilter.paymentStatus}
                          onChange={handleClaimFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">All</option>
                          <option value="unpaid">Unpaid</option>
                          <option value="paid">Paid</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Min Amount</label>
                        <input
                          type="number"
                          name="minAmount"
                          value={claimFilter.minAmount}
                          onChange={handleClaimFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="0.00"
                          step="0.01"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Max Amount</label>
                        <input
                          type="number"
                          name="maxAmount"
                          value={claimFilter.maxAmount}
                          onChange={handleClaimFilterChange}
                          className="w-full p-3 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          placeholder="Infinity"
                          step="0.01"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end mt-4">
                      <button
                        onClick={resetClaimFilter}
                        className="px-6 py-3 bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-xl hover:from-slate-700 hover:to-slate-800 font-medium transition-all duration-300"
                      >
                        Reset Filters
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                  {/* Add Claim Form */}
                  <div className="bg-gradient-to-br from-slate-50 to-blue-50 p-8 rounded-2xl border border-slate-200/50">
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-2xl font-bold text-slate-800 flex items-center">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center mr-3">
                          {editingClaim ? <Edit className="w-4 h-4 text-white" /> : <Plus className="w-4 h-4 text-white" />}
                        </div>
                        {editingClaim ? "Edit Claim" : "Add New Claim"}
                      </h2>
                      <div className="flex items-center gap-2">
                        {editingClaim && (
                          <button
                            onClick={handleCancelEditClaim}
                            className="text-slate-600 hover:text-slate-800 flex items-center text-sm font-medium bg-slate-50 px-3 py-2 rounded-lg hover:bg-slate-100 transition-all duration-300"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          onClick={() => setShowClaimTypesModal(true)}
                          className="text-blue-600 hover:text-blue-800 flex items-center text-sm font-medium bg-blue-50 px-3 py-2 rounded-lg hover:bg-blue-100 transition-all duration-300"
                        >
                          <Settings className="w-4 h-4 mr-1" />
                          Manage Types
                        </button>
                      </div>
                    </div>
                    <form onSubmit={submitClaim} className="space-y-6">
                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Type of Claim</label>
                        <SearchableDropdown
                          options={claimTypes || []}
                          value={claimForm.type}
                          onChange={(value) => setClaimForm({ ...claimForm, type: value })}
                          placeholder="Search claim types..."
                          searchValue={claimTypeSearch}
                          onSearchChange={setClaimTypeSearch}
                          showDropdown={showClaimTypeDropdown}
                          setShowDropdown={setShowClaimTypeDropdown}
                          disabled={submitting}
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Amount</label>
                        <div className="relative">
                          <IndianRupee className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input
                            type="number"
                            name="amount"
                            value={claimForm.amount}
                            onChange={handleClaimChange}
                            className="pl-12 w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                            required
                            min="0"
                            step="0.01"
                            placeholder="0.00"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Person Name</label>
                        <div className="relative">
                          <User className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input
                            type="text"
                            name="person"
                            value={claimForm.person}
                            onChange={handleClaimChange}
                            className="pl-12 w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                            required
                            placeholder="Enter person name"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Description</label>
                        <textarea
                          name="description"
                          value={claimForm.description}
                          onChange={handleClaimChange}
                          className="w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                          rows="3"
                          placeholder="Enter claim description"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">Upload Document</label>
                        <label className={`flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-xl cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-all duration-300 bg-white/50 ${fileError ? 'border-red-400' : 'border-slate-300'}`}>
                          <div className="flex flex-col items-center justify-center pt-5 pb-6">
                            <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-blue-100 to-indigo-100 flex items-center justify-center mb-4">
                              <Upload className="w-6 h-6 text-blue-600" />
                            </div>
                            <p className="text-sm text-slate-600 font-medium">
                              {claimForm.fileName || claimForm.existingDocument?.filename || "Click to upload or drag and drop"}
                            </p>
                            <p className="text-xs text-slate-400 mt-2">
                              {editingClaim && claimForm.existingDocument ? "Current: " + claimForm.existingDocument.filename + " - Upload new to replace" : "PDF, DOC, DOCX up to 10MB"}
                            </p>
                          </div>
                          <input
                            type="file"
                            name="document"
                            onChange={handleClaimDocumentUpload}
                            className="hidden"
                            accept=".pdf,.doc,.docx"
                          />
                        </label>
                        {fileError && (
                          <p className="text-sm text-red-600 mt-2 flex items-center">
                            <AlertCircle className="w-4 h-4 mr-1" />
                            {fileError}
                          </p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white py-4 px-6 rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-all duration-300 flex items-center justify-center shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {submitting ? <Loader className="w-5 h-5 mr-2 animate-spin" /> : editingClaim ? <Edit className="w-5 h-5 mr-2" /> : <Send className="w-5 h-5 mr-2" />}
                        {submitting ? (editingClaim ? "Updating Claim..." : "Submitting Claim...") : (editingClaim ? "Update Claim" : "Submit Claim")}
                      </button>
                    </form>
                  </div>

                  {/* Claims List */}
                  <div>
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-2xl font-bold text-slate-800">Claims Waiting Approval</h2>
                      <div className="text-sm text-slate-500">
                        {claims?.length || 0} claims found
                      </div>
                    </div>

                    <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                      {loading ? (
                        <div className="text-center py-16">
                          <Loader className="w-8 h-8 text-blue-600 animate-spin mx-auto mb-4" />
                          <p className="text-slate-600">Loading claims...</p>
                        </div>
                      ) : !claims || claims.length === 0 ? (
                        <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-2xl bg-white/50">
                          <div className="w-16 h-16 rounded-2xl bg-gradient-to-r from-slate-100 to-slate-200 flex items-center justify-center mx-auto mb-4">
                            <FileText className="w-8 h-8 text-slate-400" />
                          </div>
                          <p className="text-slate-500 text-lg font-medium">No claims submitted yet.</p>
                          <p className="text-sm text-slate-400 mt-2">Submit your first claim using the form</p>
                        </div>
                      ) : (
                        claims?.map((claim) => (
                          <div
                            key={claim._id}
                            className="bg-white/80 backdrop-blur-sm border border-slate-200 rounded-2xl p-4 hover:shadow-lg transition-all duration-300 break-words"
                          >
                            <div className="flex flex-col sm:flex-row justify-between gap-4">
                              <div className="flex-1 min-w-0">
                                <h3 className="font-semibold text-slate-800 text-base truncate">{claim.type?.name}</h3>
                                <p className="text-xs text-slate-500 truncate">
                                  Submitted by {claim.person} on {new Date(claim.createdAt).toLocaleDateString()}
                                </p>
                                {claim.description && (
                                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">{claim.description}</p>
                                )}
                              </div>
                              <div className="text-right flex-shrink-0">
                                <p className="font-bold text-slate-800 text-lg whitespace-nowrap">₹{claim.amount?.toFixed(2)}</p>
                                <div
                                  className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold mt-1 ${getStatusClass(claim.status)}`}
                                >
                                  {claim.status === "pending" && <AlertCircle className="w-3 h-3 mr-1" />}
                                  {claim.status === "approved" && <CheckCircle className="w-3 h-3 mr-1" />}
                                  {claim.status === "rejected" && <XCircle className="w-3 h-3 mr-1" />}
                                  {claim.status === "partially_approved" && <Edit className="w-3 h-3 mr-1" />}
                                  {claim.status?.replace("_", " ") || "Unknown"}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row justify-between gap-3 mt-4">
                              <div className="flex flex-wrap gap-2 items-center">
                                {claim.document && (
                                  <button
                                    onClick={() => handleViewDocument(claim.document)}
                                    className="text-xs text-blue-600 hover:text-blue-800 flex items-center font-medium bg-blue-50 px-2 py-1.5 rounded-lg hover:bg-blue-100 transition-all duration-300 whitespace-nowrap"
                                  >
                                    <Download className="w-3 h-3 mr-1" />
                                    View
                                  </button>
                                )}
                                {/* Edit/Delete buttons - only show if not approved */}
                                {(claim.status === "pending" || claim.status === "rejected") && (
                                  <>
                                    <button
                                      onClick={() => handleEditClaim(claim)}
                                      disabled={editingClaim?._id === claim._id || submitting || claim.status === "approved" || claim.status === "partially_approved"}
                                      className="text-xs text-amber-600 hover:text-amber-800 flex items-center font-medium bg-amber-50 px-2 py-1.5 rounded-lg hover:bg-amber-100 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                                      title={claim.status === "approved" || claim.status === "partially_approved" ? "Cannot edit approved claim" : "Edit claim"}
                                    >
                                      <Edit className="w-3 h-3 mr-1" />
                                      Edit
                                    </button>
                                    <button
                                      onClick={() => handleDeleteClaim(claim._id, claim.status)}
                                      disabled={submitting || claim.status === "approved" || claim.status === "partially_approved"}
                                      className="text-xs text-red-600 hover:text-red-800 flex items-center font-medium bg-red-50 px-2 py-1.5 rounded-lg hover:bg-red-100 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                                      title={claim.status === "approved" || claim.status === "partially_approved" ? "Cannot delete approved claim" : "Delete claim"}
                                    >
                                      <Trash2 className="w-3 h-3 mr-1" />
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>

                              <div className="flex flex-wrap gap-2">
                                {claim.status === "pending" && (
                                  <button
                                    onClick={() => openApprovalModal(claim)}
                                    className="px-3 py-1.5 bg-gradient-to-r from-amber-100 to-orange-100 text-amber-800 text-xs font-semibold rounded-lg hover:from-amber-200 hover:to-orange-200 flex items-center transition-all duration-300 whitespace-nowrap"
                                  >
                                    <AlertCircle className="w-3 h-3 mr-1" />
                                    Needs Approval
                                  </button>
                                )}

                                {claim.paymentStatus !== "paid" && (
                                  <button
                                    onClick={() => openPaymentModal(claim)}
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center transition-all duration-300 whitespace-nowrap ${
                                      claim.status === "pending" || claim.status === "rejected"
                                        ? "bg-slate-100 text-slate-400 cursor-not-allowed"
                                        : "bg-gradient-to-r from-emerald-100 to-green-100 text-emerald-800 hover:from-emerald-200 hover:to-green-200"
                                    }`}
                                    disabled={claim.status === "pending" || claim.status === "rejected"}
                                    title={
                                      claim.status === "pending"
                                        ? "Your claim is not approved. Waiting for approval."
                                        : claim.status === "rejected"
                                        ? "Claim rejected, cannot pay"
                                        : ""
                                    }
                                  >
                                    <IndianRupee className="w-4 h-4 mr-1" />
                                    Pay
                                  </button>
                                )}

                                {claim.paymentStatus === "paid" && (
                                  <span className="px-4 py-2 bg-gradient-to-r from-emerald-100 to-green-100 text-emerald-800 text-sm font-semibold rounded-lg flex items-center">
                                    <CheckCircle className="w-4 h-4 mr-1" />
                                    Paid
                                  </span>
                                )}
                              </div>
                            </div>

                            {claim.status !== "pending" && (
                              <div className="mt-4 pt-4 border-t border-slate-100">
                                <p className="text-sm text-slate-600">
                                  <span className="font-semibold">Approved Amount:</span> ₹
                                  {claim.approvedAmount?.toFixed(2)}
                                </p>
                                {claim.remarks && (
                                  <p className="text-sm text-slate-600">
                                    <span className="font-semibold">Remarks:</span> {claim.remarks}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                      {/* Pagination Controls for Claims */}
                      {claims && claims.length > 0 && claimPagination.totalPages > 1 && (
                        <div className="mt-6 flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleClaimPageChange(claimPagination.page - 1)}
                            disabled={claimPagination.page === 1 || loading}
                            className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
                          >
                            Previous
                          </button>
                          <span className="px-4 py-2 text-slate-700">
                            Page {claimPagination.page} of {claimPagination.totalPages} ({claimPagination.total} total)
                          </span>
                          <button
                            onClick={() => handleClaimPageChange(claimPagination.page + 1)}
                            disabled={claimPagination.page >= claimPagination.totalPages || loading}
                            className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300"
                          >
                            Next
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Approval Modal */}
      {showApprovalModal && selectedClaim && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl max-w-md w-full p-8 border border-white/20">
            <h3 className="text-2xl font-bold text-slate-800 mb-6 flex items-center">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center mr-3">
                <Edit className="w-4 h-4 text-white" />
              </div>
              Process Claim
            </h3>

            <div className="mb-6 p-6 bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl border border-slate-200/50 shadow-inner">
              <p className="font-semibold text-lg text-slate-800 mb-2">{selectedClaim.type?.name}</p>
              <p className="text-slate-600 mb-1">Amount: ₹{selectedClaim.amount?.toFixed(2)}</p>
              <p className="text-slate-600">Submitted by: {selectedClaim.person}</p>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Action</label>
                <select
                  value={approvalAction}
                  onChange={(e) => setApprovalAction(e.target.value)}
                  className="w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                >
                  <option value="approve">Approve Full Amount</option>
                  <option value="reduce">Reduce Amount</option>
                  <option value="reject">Reject</option>
                </select>
              </div>

              {approvalAction === "reduce" && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-2">
                    Reduced Amount
                  </label>
                  <div className="relative">
                    <IndianRupee className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
                    <input
                      type="number"
                      value={reducedAmount}
                      onChange={(e) => setReducedAmount(e.target.value)}
                      className="pl-12 w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                      min="0"
                      max={selectedClaim.amount}
                      step="0.01"
                      placeholder="0.00"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Remarks</label>
                <textarea
                  value={approvalRemarks}
                  onChange={(e) => setApprovalRemarks(e.target.value)}
                  className="w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                  rows="4"
                  placeholder="Add remarks here"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-8">
              <button
                onClick={() => setShowApprovalModal(false)}
                className="px-6 py-3 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-50 font-medium transition-all duration-300 shadow-sm hover:shadow"
              >
                Cancel
              </button>
              <button
                onClick={handleApprovalSubmit}
                disabled={submitting}
                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 font-medium transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? <Loader className="w-4 h-4 animate-spin" /> : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      {showPaymentModal && selectedClaim && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl max-w-md w-full p-8 border border-white/20">
            <h3 className="text-2xl font-bold text-slate-800 mb-6 flex items-center">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-emerald-500 to-green-600 flex items-center justify-center mr-3">
                <IndianRupee className="w-4 h-4 text-white" />
              </div>
              Process Payment
            </h3>

            <div className="mb-6 p-6 bg-gradient-to-br from-slate-50 to-blue-50 rounded-xl border border-slate-200/50 shadow-inner">
              <p className="font-semibold text-lg text-slate-800 mb-2">{selectedClaim.type?.name}</p>
              <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
                <p className="text-slate-600">Original Amount:</p>
                <p className="text-slate-800 font-semibold">₹{selectedClaim.amount?.toFixed(2)}</p>

                <p className="text-slate-600">Approved Amount:</p>
                <p className="text-slate-800 font-semibold">₹{selectedClaim.approvedAmount?.toFixed(2)}</p>

                {selectedClaim.status === "rejected" && (
                  <>
                    <p className="text-red-600">Status:</p>
                    <p className="text-red-600 font-semibold">Rejected</p>
                  </>
                )}

                {selectedClaim.status === "partially_approved" && (
                  <>
                    <p className="text-amber-600">Reduced by:</p>
                    <p className="text-amber-600 font-semibold">
                      ₹{((selectedClaim.amount || 0) - (selectedClaim.approvedAmount || 0)).toFixed(2)}
                    </p>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Transaction Number</label>
                <input
                  type="text"
                  value={transactionNo}
                  onChange={(e) => setTransactionNo(e.target.value)}
                  className="w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                  placeholder="Enter transaction number"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Remarks</label>
                <textarea
                  value={paymentRemarks}
                  onChange={(e) => setPaymentRemarks(e.target.value)}
                  className="w-full p-4 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm transition-all duration-300"
                  rows="4"
                  placeholder="Add payment remarks here"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-8">
              <button
                onClick={() => setShowPaymentModal(false)}
                className="px-6 py-3 border border-slate-300 rounded-xl text-slate-700 hover:bg-slate-50 font-medium transition-all duration-300 shadow-sm hover:shadow"
              >
                Cancel
              </button>
              <button
                onClick={handlePaymentSubmit}
                disabled={submitting}
                className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white rounded-xl hover:from-emerald-700 hover:to-green-700 font-medium transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? <Loader className="w-4 h-4 animate-spin" /> : "Submit Payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expense Types Management Modal */}
      {showExpenseTypesModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl max-w-md w-full p-8 border border-white/20">
            <h3 className="text-2xl font-bold text-slate-800 mb-6 flex items-center">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center mr-3">
                <Settings className="w-4 h-4 text-white" />
              </div>
              Manage Expense Types
            </h3>

            <div className="mb-6">
              <label className="block text-sm font-semibold text-slate-700 mb-3">Add New Expense Type</label>
              <div className="flex space-x-3">
                <input
                  type="text"
                  value={newExpenseType}
                  onChange={(e) => setNewExpenseType(e.target.value)}
                  className="flex-1 p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm"
                  placeholder="Enter new expense type"
                />
                <button
                  onClick={addExpenseType}
                  disabled={submitting}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? <Loader className="w-4 h-4 animate-spin" /> : "Add"}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-3">Current Expense Types</label>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 max-h-60 overflow-y-auto bg-white/50">
                {expenseTypes?.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">No expense types added yet</p>
                ) : (
                  expenseTypes?.map((type) => (
                    <div
                      key={type._id}
                      className="flex items-center justify-between p-4 hover:bg-slate-50/50 transition-all duration-300"
                    >
                      <span className="font-medium text-slate-700">{type.name}</span>
                      <button
                        onClick={() => removeExpenseType(type._id)}
                        disabled={submitting}
                        className="text-red-500 hover:text-red-700 p-1 rounded-lg hover:bg-red-50 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end mt-8">
              <button
                onClick={() => setShowExpenseTypesModal(false)}
                className="px-6 py-3 bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-xl hover:from-slate-700 hover:to-slate-800 font-medium transition-all duration-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Claim Types Management Modal */}
      {showClaimTypesModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white/95 backdrop-blur-sm rounded-2xl shadow-2xl max-w-md w-full p-8 border border-white/20">
            <h3 className="text-2xl font-bold text-slate-800 mb-6 flex items-center">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center mr-3">
                <Settings className="w-4 h-4 text-white" />
              </div>
              Manage Claim Types
            </h3>

            <div className="mb-6">
              <label className="block text-sm font-semibold text-slate-700 mb-3">Add New Claim Type</label>
              <div className="flex space-x-3">
                <input
                  type="text"
                  value={newClaimType}
                  onChange={(e) => setNewClaimType(e.target.value)}
                  className="flex-1 p-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white/80 backdrop-blur-sm"
                  placeholder="Enter new claim type"
                />
                <button
                  onClick={addClaimType}
                  disabled={submitting}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 font-medium transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? <Loader className="w-4 h-4 animate-spin" /> : "Add"}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-3">Current Claim Types</label>
              <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 max-h-60 overflow-y-auto bg-white/50">
                {claimTypes?.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">No claim types added yet</p>
                ) : (
                  claimTypes?.map((type) => (
                    <div
                      key={type._id}
                      className="flex items-center justify-between p-4 hover:bg-slate-50/50 transition-all duration-300"
                    >
                      <span className="font-medium text-slate-700">{type.name}</span>
                      <button
                        onClick={() => removeClaimType(type._id)}
                        disabled={submitting}
                        className="text-red-500 hover:text-red-700 p-1 rounded-lg hover:bg-red-50 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end mt-8">
              <button
                onClick={() => setShowClaimTypesModal(false)}
                className="px-6 py-3 bg-gradient-to-r from-slate-600 to-slate-700 text-white rounded-xl hover:from-slate-700 hover:to-slate-800 font-medium transition-all duration-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ExpenseHeadMaster
