
import { useState, useEffect } from 'react';
import { Clock, User, Calendar, IndianRupee, Calculator, Edit3, Trash2, Plus, Save, X, TrendingUp, Filter, ChevronDown, ChevronUp, Search } from 'lucide-react';

const employeeList = ['Raj Sharma', 'Priya Singh', 'Amit Kumar', 'Sneha Patel'];

// Modal component
function Modal({ isOpen, onClose, children }) {
  if (!isOpen) return null;
  return (
    <div onClick={onClose} className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
      <div onClick={e => e.stopPropagation()} className="bg-white rounded-xl p-6 shadow-lg max-w-3xl w-full relative">
        <button onClick={onClose} aria-label="Close modal" className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-200 transition-colors">
          <X className="w-5 h-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

export default function OvertimePage() {
  const [overtimeEntries, setOvertimeEntries] = useState([
    { id: 1, employee: 'Raj Sharma', date: '2023-10-15', hours: 2, rateType: 'hourly', rate: 300, amount: 600 },
    { id: 2, employee: 'Priya Singh', date: '2023-10-15', hours: 1, rateType: 'fixed', rate: 500, amount: 500 },
    { id: 3, employee: 'Amit Kumar', date: '2023-10-16', hours: 3, rateType: 'hourly', rate: 350, amount: 1050 },
    { id: 4, employee: 'Sneha Patel', date: '2023-10-17', hours: 0, rateType: 'fixed', rate: 800, amount: 800 },
    { id: 5, employee: 'Raj Sharma', date: '2023-11-05', hours: 4, rateType: 'hourly', rate: 300, amount: 1200 },
    { id: 6, employee: 'Priya Singh', date: '2023-11-10', hours: 2.5, rateType: 'hourly', rate: 400, amount: 1000 },
  ]);

  const [formData, setFormData] = useState({
    employee: '',
    date: new Date().toISOString().split('T')[0],
    hours: '',
    rateType: 'hourly',
    rate: ''
  });

  const [editId, setEditId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Filter states
  const [showFilters, setShowFilters] = useState(false);
  const [employeeFilter, setEmployeeFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Pagination
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  // Get unique years and months from data
  const years = [...new Set(overtimeEntries.map(entry => new Date(entry.date).getFullYear()))].sort((a, b) => b - a);
  const months = [
    { value: '01', label: 'January' }, { value: '02', label: 'February' }, 
    { value: '03', label: 'March' }, { value: '04', label: 'April' }, 
    { value: '05', label: 'May' }, { value: '06', label: 'June' }, 
    { value: '07', label: 'July' }, { value: '08', label: 'August' }, 
    { value: '09', label: 'September' }, { value: '10', label: 'October' }, 
    { value: '11', label: 'November' }, { value: '12', label: 'December' }
  ];

  // Filter function
  const filteredEntries = overtimeEntries.filter(entry => {
    // Employee filter
    if (employeeFilter !== 'All' && entry.employee !== employeeFilter) return false;
    
    // Date filter
    if (dateFilter !== 'All' && entry.date !== dateFilter) return false;
    
    // Month filter
    if (monthFilter !== 'All') {
      const entryMonth = entry.date.split('-')[1];
      if (entryMonth !== monthFilter) return false;
    }
    
    // Year filter
    if (yearFilter !== 'All') {
      const entryYear = entry.date.split('-')[0];
      if (entryYear !== yearFilter) return false;
    }
    
    // Search query
    if (searchQuery && !entry.employee.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    
    return true;
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const calculateAmount = () => {
    if (formData.rateType === 'hourly') {
      return formData.hours && formData.rate
        ? (parseFloat(formData.hours) * parseFloat(formData.rate)).toFixed(2)
        : '0.00';
    }
    return formData.rate || '0.00';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.employee || !formData.date || !formData.rate ||
      (formData.rateType === 'hourly' && !formData.hours)) {
      return;
    }

    const amount = parseFloat(calculateAmount());
    const newEntry = {
      ...formData,
      id: editId || Math.max(...overtimeEntries.map(e => e.id), 0) + 1,
      hours: formData.rateType === 'hourly' ? parseFloat(formData.hours) : 0,
      rate: parseFloat(formData.rate),
      amount
    };

    if (editId) {
      setOvertimeEntries(overtimeEntries.map(entry => entry.id === editId ? newEntry : entry));
      setEditId(null);
    } else {
      setOvertimeEntries([...overtimeEntries, newEntry]);
    }

    setFormData({
      employee: '',
      date: new Date().toISOString().split('T')[0],
      hours: '',
      rateType: 'hourly',
      rate: ''
    });
    setModalOpen(false);
    setCurrentPage(1);
  };

  const handleEdit = (entry) => {
    setFormData({
      employee: entry.employee,
      date: entry.date,
      hours: entry.hours.toString(),
      rateType: entry.rateType,
      rate: entry.rate.toString()
    });
    setEditId(entry.id);
    setModalOpen(true);
  };

  const handleDelete = (id) => {
    setOvertimeEntries(overtimeEntries.filter(entry => entry.id !== id));
  };

  const cancelEdit = () => {
    setEditId(null);
    setFormData({
      employee: '',
      date: new Date().toISOString().split('T')[0],
      hours: '',
      rateType: 'hourly',
      rate: ''
    });
    setModalOpen(false);
  };

  const resetFilters = () => {
    setEmployeeFilter('All');
    setDateFilter('All');
    setMonthFilter('All');
    setYearFilter('All');
    setSearchQuery('');
  };

  const totalAmount = filteredEntries.reduce((sum, entry) => sum + entry.amount, 0);
  const totalHours = filteredEntries.reduce((sum, entry) => sum + (entry.hours || 0), 0);
  const avgRate = totalHours > 0 ? (totalAmount / totalHours).toFixed(2) : '0.00';

  // Pagination calculations
  const totalPages = Math.ceil(filteredEntries.length / itemsPerPage);
  const paginatedEntries = filteredEntries.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, filteredEntries.length]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-orange-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header and stats */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-orange-600 rounded-xl shadow-lg">
              <Clock className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-800">Overtime Management</h1>
              <p className="text-gray-600">Track and calculate employee overtime payments</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#EF7F1B]/10 rounded-lg">
                  <User className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Entries</p>
                  <p className="text-2xl font-bold text-gray-800">{filteredEntries.length}</p>
                </div>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Clock className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total OT Hours</p>
                  <p className="text-2xl font-bold text-gray-800">{totalHours} hrs</p>
                </div>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-purple-100 rounded-lg">
                  <IndianRupee className="w-5 h-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Amount</p>
                  <p className="text-2xl font-bold text-gray-800">₹{totalAmount.toLocaleString()}</p>
                </div>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-100 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Avg Rate</p>
                  <p className="text-2xl font-bold text-gray-800">₹{avgRate}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Add Overtime button and Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <button
            onClick={() => {
              setEditId(null);
              setFormData({
                employee: '',
                date: new Date().toISOString().split('T')[0],
                hours: '',
                rateType: 'hourly',
                rate: '',
              });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-600 to-orange-700 text-white rounded-xl font-semibold hover:from-orange-700 hover:to-orange-800 transition-transform transform hover:scale-105 shadow-lg"
          >
            <Plus className="w-5 h-5" />
            Add New Overtime Entry
          </button>
          
          <div className="flex gap-3">
            <div className="relative">
              <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search employee..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
              />
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Filter className="w-5 h-5" />
              Filters
              {showFilters ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="bg-white p-4 rounded-xl shadow-lg mb-6 border border-gray-100">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
              <Filter className="w-5 h-5" />
              Filter Options
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block mb-1 text-sm font-medium text-gray-700">Employee</label>
                <select
                  value={employeeFilter}
                  onChange={(e) => setEmployeeFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                >
                  <option value="All">All Employees</option>
                  {employeeList.map((emp, i) => (
                    <option key={i} value={emp}>{emp}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block mb-1 text-sm font-medium text-gray-700">Month</label>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                >
                  <option value="All">All Months</option>
                  {months.map(month => (
                    <option key={month.value} value={month.value}>{month.label}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block mb-1 text-sm font-medium text-gray-700">Year</label>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                >
                  <option value="All">All Years</option>
                  {years.map(year => (
                    <option key={year} value={year.toString()}>{year}</option>
                  ))}
                </select>
              </div>
              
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

        {/* Modal with Overtime Form */}
        <Modal isOpen={modalOpen} onClose={cancelEdit}>
          <form onSubmit={handleSubmit} className="space-y-4 max-w-xl mx-auto">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">{editId ? 'Edit Overtime Entry' : 'Add New Overtime Entry'}</h3>

            <div className="space-y-4">
              <div>
                <label className="block mb-1 font-medium text-gray-700">
                  Employee Name
                </label>
                <select
                  required
                  name="employee"
                  value={formData.employee}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                >
                  <option value="" disabled>Select employee</option>
                  {employeeList.map((emp, i) => (
                    <option key={i} value={emp}>{emp}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1 font-medium text-gray-700">Date</label>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-gray-700">Rate Type</label>
                <select
                  name="rateType"
                  value={formData.rateType}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                >
                  <option value="hourly">Hourly Rate</option>
                  <option value="fixed">Fixed Amount</option>
                </select>
              </div>

              {formData.rateType === 'hourly' && (
                <div>
                  <label className="block mb-1 font-medium text-gray-700">Overtime Hours</label>
                  <input
                    type="number"
                    name="hours"
                    step="0.5"
                    min="0"
                    value={formData.hours}
                    onChange={handleChange}
                    placeholder="2.5"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                  />
                </div>
              )}

              <div>
                <label className="block mb-1 font-medium text-gray-700">
                  {formData.rateType === 'hourly' ? 'Hourly Rate' : 'Fixed Amount'}
                </label>
                <input
                  type="number"
                  name="rate"
                  min="0"
                  value={formData.rate}
                  onChange={handleChange}
                  placeholder={formData.rateType === 'hourly' ? '300' : '500'}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent transition-all"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-gray-700">Total Amount</label>
                <div className="w-full px-4 py-3 bg-green-50 border-2 border-green-200 rounded-lg font-bold text-green-700 flex items-center gap-2">
                  <IndianRupee className="w-5 h-5" /> ₹{calculateAmount()}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={cancelEdit}
                className="px-6 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
              >
                <X className="w-5 h-5 inline-block mr-1" />
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors flex items-center gap-2"
              >
                <Save className="w-5 h-5" />
                {editId ? 'Update Entry' : 'Add Entry'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Pagination Controls */}
        <div className="flex flex-col sm:flex-row items-center justify-between mt-4 mb-2 gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="itemsPerPage" className="text-sm font-medium text-gray-700">Items per page:</label>
            <select
              id="itemsPerPage"
              value={itemsPerPage}
              onChange={e => setItemsPerPage(Number(e.target.value))}
              className="border border-gray-300 rounded-lg px-3 py-1"
            >
              {[5, 10, 20, 50].map(n => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
          
          <div className="text-sm text-gray-600">
            Showing {paginatedEntries.length} of {filteredEntries.length} entries
          </div>
          
          <div className="flex items-center gap-3">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
              className={`px-4 py-2 rounded-lg ${currentPage <= 1 ? 'bg-gray-200 text-gray-500 cursor-not-allowed' : 'bg-orange-600 text-white hover:bg-orange-700'}`}
            >
              Prev
            </button>
            <span className="text-gray-700 font-medium">
              Page {currentPage} of {Math.max(1, totalPages)}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
              className={`px-4 py-2 rounded-lg ${currentPage >= totalPages ? 'bg-gray-200 text-gray-500 cursor-not-allowed' : 'bg-orange-600 text-white hover:bg-orange-700'}`}
            >
              Next
            </button>
          </div>
        </div>

        {/* Overtime Entries Table */}
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800">Overtime Records</h3>
            <p className="text-sm text-gray-600 mt-1">Track and manage all overtime entries</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2"><User className="w-4 h-4" /> Employee</div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2"><Calendar className="w-4 h-4" /> Date</div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2"><Calculator className="w-4 h-4" /> Type</div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2"><Clock className="w-4 h-4" /> Hours</div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2"><IndianRupee className="w-4 h-4" /> Rate</div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2"><TrendingUp className="w-4 h-4" /> Amount</div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedEntries.map(entry => (
                  <tr key={entry.id} className="hover:bg-gray-50 transition-colors duration-150">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-orange-100 rounded-full flex items-center justify-center">
                          <span className="text-orange-600 font-medium text-sm">{entry.employee.charAt(0).toUpperCase()}</span>
                        </div>
                        <span className="font-medium text-gray-900">{entry.employee}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{entry.date}</td>
                    <td className="px-6 py-4">
                      <span className={`px-3 py-1 rounded-full text-xs ${entry.rateType === 'hourly' ? 'bg-[#EF7F1B]/10 text-blue-700' : 'bg-green-100 text-green-700'}`}>
                        {entry.rateType === 'hourly' ? 'Hourly' : 'Fixed'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {entry.rateType === 'hourly' ? <span className="font-medium text-gray-900">{entry.hours} hrs</span> : <span className="text-gray-500">-</span>}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-gray-900">₹{entry.rate.toLocaleString()}</span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        <span className="font-bold text-green-600">₹{entry.amount.toLocaleString()}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button onClick={() => handleEdit(entry)} className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg transition-colors" title="Edit entry">
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(entry.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete entry">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredEntries.length === 0 && (
                  <tr>
                    <td colSpan="7" className="text-center py-8 text-gray-500">
                      {overtimeEntries.length === 0 
                        ? "No overtime entries yet. Add some above." 
                        : "No entries match your filters."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}