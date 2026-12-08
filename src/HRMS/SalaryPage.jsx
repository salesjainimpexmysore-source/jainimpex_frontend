
import { useState, useEffect } from 'react';
import { 
  IndianRupee, Calculator, TrendingUp, Users, Plus, Trash2, CheckCircle,
  AlertTriangle, Loader, PieChart, DollarSign, Award, Clock, X, Search,
  Calendar, Filter, ChevronDown, ChevronUp, Download, FileText,
  User
} from 'lucide-react';

const employeeList = ['Raj Sharma', 'Priya Singh', 'Amit Kumar', 'Sneha Patel'];

// Simple Modal component
function Modal({ isOpen, onClose, children }) {
  if (!isOpen) return null;
  return (
    <div 
      onClick={onClose} 
      className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50"
    >
      <div 
        onClick={e => e.stopPropagation()} 
        className="bg-white rounded-2xl p-6 shadow-lg max-w-md w-full relative"
      >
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

export default function SalaryPage() {
  const [salaries, setSalaries] = useState([
    { id: 1, employee: 'Raj Sharma', department: 'Sales', basic: 25000, overtime: 3500, incentives: 4200, deductions: 1200, total: 31500, status: 'processed', date: '2023-10-15' },
    { id: 2, employee: 'Priya Singh', department: 'Marketing', basic: 28000, overtime: 2100, incentives: 3800, deductions: 1500, total: 32400, status: 'processed', date: '2023-10-16' },
    { id: 3, employee: 'Amit Kumar', department: 'IT', basic: 32000, overtime: 4200, incentives: 5500, deductions: 1800, total: 39900, status: 'pending', date: '2023-10-17' },
    { id: 4, employee: 'Sneha Patel', department: 'HR', basic: 30000, overtime: 1500, incentives: 3000, deductions: 1000, total: 33500, status: 'processed', date: '2023-09-05' },
    { id: 5, employee: 'Vikram Singh', department: 'Finance', basic: 35000, overtime: 2500, incentives: 4500, deductions: 2000, total: 40000, status: 'pending', date: '2023-09-12' },
    { id: 6, employee: 'Anjali Mehta', department: 'Sales', basic: 27000, overtime: 3200, incentives: 3800, deductions: 1300, total: 32700, status: 'processed', date: '2023-08-22' },
  ]);

  const [formData, setFormData] = useState({
    employee: '',
    department: 'Sales',
    basic: '',
    overtime: '',
    incentives: '',
    deductions: '',
    date: new Date().toISOString().split('T')[0]
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Pagination
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

  // Get unique years from salary data
  const getUniqueYears = () => {
    const years = salaries.map(salary => salary.date.split('-')[0]);
    return [...new Set(years)].sort((a, b) => b - a);
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.employee.trim()) newErrors.employee = 'Employee name is required';
    if (!formData.basic) newErrors.basic = 'Basic pay is required';
    else if (isNaN(formData.basic)) newErrors.basic = 'Must be a valid number';
    else if (Number(formData.basic) <= 0) newErrors.basic = 'Must be greater than zero';

    if (formData.overtime && (isNaN(formData.overtime) || Number(formData.overtime) < 0))
      newErrors.overtime = 'Must be a positive number';

    if (formData.incentives && (isNaN(formData.incentives) || Number(formData.incentives) < 0))
      newErrors.incentives = 'Must be a positive number';

    if (formData.deductions && (isNaN(formData.deductions) || Number(formData.deductions) < 0))
      newErrors.deductions = 'Must be a positive number';

    if (!formData.date) newErrors.date = 'Date is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    if (validateForm()) {
      setTimeout(() => {
        const basic = Number(formData.basic);
        const overtime = Number(formData.overtime || 0);
        const incentives = Number(formData.incentives || 0);
        const deductions = Number(formData.deductions || 0);

        const newSalary = {
          ...formData,
          id: salaries.length + 1,
          basic,
          overtime,
          incentives,
          deductions,
          total: basic + overtime + incentives - deductions,
          status: 'pending'
        };

        setSalaries([...salaries, newSalary]);
        setFormData({
          employee: '',
          department: 'Sales',
          basic: '',
          overtime: '',
          incentives: '',
          deductions: '',
          date: new Date().toISOString().split('T')[0]
        });
        setErrors({});
        setNotification({ type: 'success', message: 'Salary record added successfully!' });
        setIsSubmitting(false);
        setCurrentPage(1);
        setModalOpen(false);

        setTimeout(() => setNotification(null), 3000);
      }, 600);
    } else {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (id) => {
    setSalaries(salaries.filter(item => item.id !== id));
    setNotification({ type: 'warning', message: 'Salary record deleted!' });
    setTimeout(() => setNotification(null), 3000);
  };

  const toggleStatus = (id) => {
    setSalaries(salaries.map(salary =>
      salary.id === id
        ? { ...salary, status: salary.status === 'pending' ? 'processed' : 'pending' }
        : salary
    ));
  };

  // Filter salaries based on search and date filters
  const filteredSalaries = salaries.filter(salary => {
    // Filter by status
    if (filter !== 'all' && salary.status !== filter) return false;
    
    // Filter by search query
    if (searchQuery && !salary.employee.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    
    // Filter by date
    if (dateFilter && salary.date !== dateFilter) return false;
    
    // Filter by month and year
    if (monthFilter || yearFilter) {
      const [year, month] = salary.date.split('-');
      if (monthFilter && month !== monthFilter) return false;
      if (yearFilter && year !== yearFilter) return false;
    }
    
    return true;
  });

  const totalPages = Math.ceil(filteredSalaries.length / itemsPerPage);
  const paginatedSalaries = filteredSalaries.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, filter, searchQuery, dateFilter, monthFilter, yearFilter]);

  const totalBasic = filteredSalaries.reduce((sum, item) => sum + item.basic, 0);
  const totalOvertime = filteredSalaries.reduce((sum, item) => sum + item.overtime, 0);
  const totalIncentives = filteredSalaries.reduce((sum, item) => sum + item.incentives, 0);
  const totalDeductions = filteredSalaries.reduce((sum, item) => sum + item.deductions, 0);
  const totalOverall = filteredSalaries.reduce((sum, item) => sum + item.total, 0);
  const pendingCount = filteredSalaries.filter(s => s.status === 'pending').length;
  const processedCount = filteredSalaries.filter(s => s.status === 'processed').length;

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatDate = (dateString) => {
    const options = { day: '2-digit', month: 'short', year: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-IN', options);
  };

  const getDepartmentColor = (department) => {
    const colors = {
      'Sales': 'bg-[#EF7F1B]/10 text-blue-800',
      'Marketing': 'bg-purple-100 text-purple-800',
      'IT': 'bg-green-100 text-green-800',
      'HR': 'bg-orange-100 text-orange-800',
      'Finance': 'bg-red-100 text-red-800'
    };
    return colors[department] || 'bg-gray-100 text-gray-800';
  };

  const resetFilters = () => {
    setSearchQuery('');
    setDateFilter('');
    setMonthFilter('');
    setYearFilter('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-gradient-to-r from-green-600 to-emerald-600 rounded-lg">
              <IndianRupee className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Salary Processing</h1>
          </div>
          <p className="text-gray-600">Manage employee salaries, bonuses, and deductions</p>
        </div>

        {/* Notification */}
        {notification && (
          <div className={`fixed top-6 right-6 z-50 p-4 rounded-2xl shadow-xl transition-all transform ${
            notification.type === 'success' 
              ? 'bg-green-50 text-green-800 border border-green-200' 
              : 'bg-yellow-50 text-yellow-800 border border-yellow-200'
          }`}>
            <div className="flex items-center gap-2">
              {notification.type === 'success' ? <CheckCircle className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
              <span className="font-medium">{notification.message}</span>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Employees</p>
                <p className="text-2xl font-bold text-gray-900">{filteredSalaries.length}</p>
              </div>
              <div className="p-3 bg-[#EF7F1B]/10 rounded-xl">
                <User className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Pending</p>
                <p className="text-2xl font-bold text-orange-600">{pendingCount}</p>
              </div>
              <div className="p-3 bg-orange-100 rounded-xl">
                <Clock className="h-6 w-6 text-orange-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Processed</p>
                <p className="text-2xl font-bold text-green-600">{processedCount}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-xl">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Payroll</p>
                <p className="text-lg font-bold text-purple-600">{formatCurrency(totalOverall)}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-xl">
                <Calculator className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg Salary</p>
                <p className="text-lg font-bold text-indigo-600">
                  {formatCurrency(filteredSalaries.length ? totalOverall / filteredSalaries.length : 0)}
                </p>
              </div>
              <div className="p-3 bg-indigo-100 rounded-xl">
                <TrendingUp className="h-6 w-6 text-indigo-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Action Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-3">
            <button 
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-semibold hover:from-green-700 hover:to-emerald-700 transition-transform transform hover:scale-105 shadow-lg"
            >
              <Plus className="h-5 w-5" />
              Add Salary Record
            </button>
            
            {/* <button className="inline-flex items-center gap-2 px-6 py-3 bg-white text-gray-700 border border-gray-300 rounded-xl font-medium hover:bg-gray-50 transition-colors shadow-sm">
              <Download className="h-5 w-5" />
              Export Data
            </button> */}
          </div>
          
          <div className="flex gap-2">
            <button 
              onClick={() => setShowFilters(!showFilters)}
              className="inline-flex items-center gap-2 px-4 py-3 bg-white text-gray-700 border border-gray-300 rounded-xl font-medium hover:bg-gray-50 transition-colors shadow-sm"
            >
              <Filter className="h-5 w-5" />
              Filters
              {showFilters ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="bg-white rounded-2xl p-6 mb-6 shadow-sm border border-gray-100">
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">Search Employee</label>
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Search by name..."
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Date</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Month</label>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                >
                  <option value="">All Months</option>
                  <option value="01">January</option>
                  <option value="02">February</option>
                  <option value="03">March</option>
                  <option value="04">April</option>
                  <option value="05">May</option>
                  <option value="06">June</option>
                  <option value="07">July</option>
                  <option value="08">August</option>
                  <option value="09">September</option>
                  <option value="10">October</option>
                  <option value="11">November</option>
                  <option value="12">December</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Year</label>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                >
                  <option value="">All Years</option>
                  {getUniqueYears().map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
            </div>
            
            <div className="flex justify-end mt-4">
              <button 
                onClick={resetFilters}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}

        {/* Status Filter Tabs */}
        <div className="flex gap-2 mb-6 bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              filter === 'all' ? 'bg-[#EF7F1B]/10 text-blue-800' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            All ({salaries.length})
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              filter === 'pending' ? 'bg-orange-100 text-orange-800' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Pending ({pendingCount})
          </button>
          <button
            onClick={() => setFilter('processed')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              filter === 'processed' ? 'bg-green-100 text-green-800' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Processed ({processedCount})
          </button>
        </div>

        {/* Modal with Add Salary Form */}
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-xl font-bold text-gray-900">Add Wage Record</h2>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Employee Name</label>
              <select
                required
                value={formData.employee}
                onChange={(e) => setFormData({ ...formData, employee: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="" disabled>Select employee</option>
                {employeeList.map((emp, idx) => (
                  <option key={idx} value={emp}>{emp}</option>
                ))}
              </select>
              {errors.employee && <p className="mt-1 text-xs text-red-600">{errors.employee}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Department</label>
              <select
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
              >
                <option value="Sales">Sales</option>
                <option value="Marketing">Marketing</option>
                <option value="IT">IT</option>
                <option value="HR">HR</option>
                <option value="Finance">Finance</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all"
                />
              </div>
              {errors.date && <p className="mt-1 text-xs text-red-600">{errors.date}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Basic Pay (₹)</label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  type="number"
                  value={formData.basic}
                  onChange={(e) => setFormData({ ...formData, basic: e.target.value })}
                  className={`w-full pl-12 pr-4 py-3 border rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all ${
                    errors.basic ? 'border-red-500' : 'border-gray-200'
                  }`}
                  placeholder="25000"
                  min="0"
                  step="100"
                />
              </div>
              {errors.basic && <p className="mt-1 text-xs text-red-600">{errors.basic}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Overtime (₹)</label>
                <div className="relative">
                  <Clock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <input
                    type="number"
                    value={formData.overtime}
                    onChange={(e) => setFormData({ ...formData, overtime: e.target.value })}
                    className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all ${
                      errors.overtime ? 'border-red-500' : 'border-gray-200'
                    }`}
                    placeholder="0"
                    min="0"
                    step="100"
                  />
                </div>
                {errors.overtime && <p className="mt-1 text-xs text-red-600">{errors.overtime}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Incentives (₹)</label>
                <div className="relative">
                  <Award className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                  <input
                    type="number"
                    value={formData.incentives}
                    onChange={(e) => setFormData({ ...formData, incentives: e.target.value })}
                    className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all ${
                      errors.incentives ? 'border-red-500' : 'border-gray-200'
                    }`}
                    placeholder="0"
                    min="0"
                    step="100"
                  />
                </div>
                {errors.incentives && <p className="mt-1 text-xs text-red-600">{errors.incentives}</p>}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Deductions (₹)</label>
              <div className="relative">
                <PieChart className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <input
                  type="number"
                  value={formData.deductions}
                  onChange={(e) => setFormData({ ...formData, deductions: e.target.value })}
                  className={`w-full pl-10 pr-4 py-3 border rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all ${
                    errors.deductions ? 'border-red-500' : 'border-gray-200'
                  }`}
                  placeholder="0"
                  min="0"
                  step="100"
                />
              </div>
              {errors.deductions && <p className="mt-1 text-xs text-red-600">{errors.deductions}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white py-3 px-4 rounded-xl font-medium hover:from-green-700 hover:to-emerald-700 disabled:opacity-75 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader className="animate-spin h-5 w-5" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="h-5 w-5" />
                  Add Record
                </>
              )}
            </button>
          </form>
        </Modal>

        {/* Pagination controls */}
        <div className="flex items-center justify-between mt-4 mb-2 px-6">
          <div className="flex items-center gap-4">
            <div>
              <label htmlFor="itemsPerPage" className="mr-2 font-medium text-gray-700">Show:</label>
              <select
                id="itemsPerPage"
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="border border-gray-300 rounded-lg px-3 py-2"
              >
                {[5, 10, 20, 50].map(count => (
                  <option key={count} value={count}>{count}</option>
                ))}
              </select>
            </div>
            <p className="text-gray-600 text-sm">
              Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredSalaries.length)} of {filteredSalaries.length} entries
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
              className={`px-4 py-2 rounded-lg ${currentPage <= 1 ? 'bg-gray-200 cursor-not-allowed' : 'bg-blue-500 text-white hover:bg-blue-600'} transition-colors`}
            >
              Previous
            </button>
            <span className="text-gray-700 font-medium">{currentPage} / {totalPages || 1}</span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
              className={`px-4 py-2 rounded-lg ${currentPage >= totalPages ? 'bg-gray-200 cursor-not-allowed' : 'bg-blue-500 text-white hover:bg-blue-600'} transition-colors`}
            >
              Next
            </button>
          </div>
        </div>

        {/* Salary table */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
          <div className="p-6 border-b border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Salary Records</h2>
                <p className="text-gray-600">Manage employee salaries and compensation</p>
              </div>
              <div className="text-sm text-gray-500">
                {filter !== 'all' && `Showing ${filter} records`}
                {(dateFilter || monthFilter || yearFilter) && ' with filters applied'}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="p-8 flex justify-center">
              <Loader className="animate-spin h-8 w-8 text-blue-500" />
            </div>
          ) : filteredSalaries.length === 0 ? (
            <div className="p-8 text-center">
              <Calculator className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No wage records found</h3>
              <p className="text-gray-500">Try changing your filters or add a new record.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Basic</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Overtime</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Incentives</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Deductions</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedSalaries.map((salary) => (
                    <tr key={salary.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {formatDate(salary.date)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center text-white font-medium text-sm mr-3">
                            {salary.employee.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">{salary.employee}</p>
                            <span className={`inline-block px-2 py-1 text-xs rounded-full ${getDepartmentColor(salary.department)}`}>
                              {salary.department}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono">{formatCurrency(salary.basic)}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono">{formatCurrency(salary.overtime)}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono">{formatCurrency(salary.incentives)}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-mono text-red-600">-{formatCurrency(salary.deductions)}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold">{formatCurrency(salary.total)}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => toggleStatus(salary.id)}
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium transition-all ${
                            salary.status === 'processed'
                              ? 'bg-green-100 text-green-800 hover:bg-green-200'
                              : 'bg-orange-100 text-orange-800 hover:bg-orange-200'
                          }`}
                        >
                          <div className={`w-2 h-2 rounded-full mr-2 ${
                            salary.status === 'processed' ? 'bg-green-400' : 'bg-orange-400'
                          }`}></div>
                          {salary.status === 'processed' ? 'Processed' : 'Pending'}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <button
                          onClick={() => handleDelete(salary.id)}
                          className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                          title="Delete record"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}

                  <tr className="bg-gradient-to-r from-blue-50 to-indigo-50 font-bold">
                    <td className="px-6 py-4 text-sm text-gray-900" colSpan="2">
                      Total ({filteredSalaries.length} records)
                    </td>
                    <td className="px-6 py-4 text-sm">{formatCurrency(totalBasic)}</td>
                    <td className="px-6 py-4 text-sm">{formatCurrency(totalOvertime)}</td>
                    <td className="px-6 py-4 text-sm">{formatCurrency(totalIncentives)}</td>
                    <td className="px-6 py-4 text-sm text-red-600">-{formatCurrency(totalDeductions)}</td>
                    <td className="px-6 py-4 text-lg font-bold text-blue-600">{formatCurrency(totalOverall)}</td>
                    <td className="px-6 py-4"></td>
                    <td className="px-6 py-4"></td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}