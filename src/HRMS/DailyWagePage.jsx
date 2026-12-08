
import { useState, useEffect } from "react";
import {
  User,
  MapPin,
  Briefcase,
  Calendar,
  Clock,
  IndianRupee,
  Edit3,
  Trash2,
  Plus,
  Save,
  X,
  Filter,
  ChevronDown,
  ChevronUp,
  Search
} from "lucide-react";

// Modal component
function Modal({ isOpen, onClose, children }) {
  if (!isOpen) return null;
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl p-6 shadow-lg max-w-2xl w-full relative"
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-200 transition-colors"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>
        {children}
      </div>
    </div>
  );
}

export default function DailyWagePage() {
  const [workers, setWorkers] = useState([
    {
      id: 1,
      name: "Raj Kumar",
      site: "Warehouse",
      task: "Loading",
      date: "2023-10-15",
      hours: 8,
      wage: 800
    },
    {
      id: 2,
      name: "Vijay Singh",
      site: "Construction Site",
      task: "Plumbing",
      date: "2023-10-15",
      hours: 6,
      wage: 750
    },
    {
      id: 3,
      name: "Suresh Patel",
      site: "Office Building",
      task: "Electrical",
      date: "2023-10-16",
      hours: 7,
      wage: 900
    },
    {
      id: 4,
      name: "Anita Sharma",
      site: "Residential Complex",
      task: "Painting",
      date: "2023-10-17",
      hours: 5,
      wage: 600
    },
    {
      id: 5,
      name: "Mohan Singh",
      site: "Warehouse",
      task: "Unloading",
      date: "2023-11-05",
      hours: 8,
      wage: 800
    },
    {
      id: 6,
      name: "Priya Desai",
      site: "Construction Site",
      task: "Carpentry",
      date: "2023-11-10",
      hours: 6,
      wage: 720
    }
  ]);

  const [formData, setFormData] = useState({
    name: "",
    site: "",
    task: "",
    date: new Date().toISOString().split("T")[0],
    hours: "",
    wage: ""
  });

  const [editId, setEditId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  
  // Filter states
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [siteFilter, setSiteFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All");
  const [monthFilter, setMonthFilter] = useState("All");
  const [yearFilter, setYearFilter] = useState("All");

  // Pagination states
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [currentPage, setCurrentPage] = useState(1);

  // Get unique sites, months and years from data
  const sites = [...new Set(workers.map(worker => worker.site))];
  const years = [...new Set(workers.map(worker => new Date(worker.date).getFullYear()))].sort((a, b) => b - a);
  const months = [
    { value: '01', label: 'January' }, { value: '02', label: 'February' }, 
    { value: '03', label: 'March' }, { value: '04', label: 'April' }, 
    { value: '05', label: 'May' }, { value: '06', label: 'June' }, 
    { value: '07', label: 'July' }, { value: '08', label: 'August' }, 
    { value: '09', label: 'September' }, { value: '10', label: 'October' }, 
    { value: '11', label: 'November' }, { value: '12', label: 'December' }
  ];

  // Filter function
  const filteredWorkers = workers.filter(worker => {
    // Search filter
    if (searchQuery && !worker.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    
    // Site filter
    if (siteFilter !== "All" && worker.site !== siteFilter) {
      return false;
    }
    
    // Date filter
    if (dateFilter !== "All" && worker.date !== dateFilter) {
      return false;
    }
    
    // Month filter
    if (monthFilter !== "All") {
      const workerMonth = worker.date.split("-")[1];
      if (workerMonth !== monthFilter) return false;
    }
    
    // Year filter
    if (yearFilter !== "All") {
      const workerYear = worker.date.split("-")[0];
      if (workerYear !== yearFilter) return false;
    }
    
    return true;
  });

  // Handle form input changes
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  // Handle form submission
  const handleSubmit = (e) => {
    e.preventDefault();
    if (
      !formData.name ||
      !formData.site ||
      !formData.task ||
      !formData.date ||
      !formData.hours ||
      !formData.wage
    ) {
      return;
    }

    const workerData = {
      ...formData,
      id: editId || Math.max(...workers.map(w => w.id), 0) + 1,
      hours: Number(formData.hours),
      wage: Number(formData.wage)
    };

    if (editId) {
      setWorkers(workers.map((w) => (w.id === editId ? workerData : w)));
      setEditId(null);
    } else {
      setWorkers([...workers, workerData]);
    }

    setFormData({
      name: "",
      site: "",
      task: "",
      date: new Date().toISOString().split("T")[0],
      hours: "",
      wage: ""
    });
    setModalOpen(false); // Close modal on submit
    setCurrentPage(1);
  };

  // Edit worker entry
  const handleEdit = (worker) => {
    setFormData({
      name: worker.name,
      site: worker.site,
      task: worker.task,
      date: worker.date,
      hours: worker.hours,
      wage: worker.wage
    });
    setEditId(worker.id);
    setModalOpen(true);
  };

  // Delete worker entry
  const handleDelete = (id) => {
    setWorkers(workers.filter((worker) => worker.id !== id));
  };

  // Cancel editing
  const cancelEdit = () => {
    setEditId(null);
    setFormData({
      name: "",
      site: "",
      task: "",
      date: new Date().toISOString().split("T")[0],
      hours: "",
      wage: ""
    });
    setModalOpen(false);
  };

  // Reset all filters
  const resetFilters = () => {
    setSearchQuery("");
    setSiteFilter("All");
    setDateFilter("All");
    setMonthFilter("All");
    setYearFilter("All");
  };

  // Totals (using filtered data for stats)
  const totalWages = filteredWorkers.reduce((sum, w) => sum + w.wage, 0);
  const totalHours = filteredWorkers.reduce((sum, w) => sum + w.hours, 0);

  // Pagination calculations
  const totalPages = Math.ceil(filteredWorkers.length / itemsPerPage);
  const paginatedWorkers = filteredWorkers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Reset current page if itemsPerPage changes or workers change length
  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, filteredWorkers.length]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header & Stats cards */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-3 bg-blue-600 rounded-xl shadow-lg">
              <User className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-800">
                Daily Wage Management
              </h1>
              <p className="text-gray-600">
                Manage daily wage workers and track their productivity
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <User className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Workers</p>
                  <p className="text-2xl font-bold text-gray-800">{filteredWorkers.length}</p>
                </div>
              </div>
            </div>
            <div className="bg-white p-6 rounded-xl shadow-lg border border-gray-100 transition-transform hover:scale-[1.02]">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-[#EF7F1B]/10 rounded-lg">
                  <Clock className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-600">Total Hours</p>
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
                  <p className="text-sm text-gray-600">Total Wages</p>
                  <p className="text-2xl font-bold text-gray-800">
                    ₹{totalWages.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Add New Worker Button and Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <button
            onClick={() => {
              setModalOpen(true);
              setEditId(null);
              setFormData({
                name: "",
                site: "",
                task: "",
                date: new Date().toISOString().split("T")[0],
                hours: "",
                wage: ""
              });
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-semibold hover:from-blue-700 hover:to-indigo-700 transition-transform transform hover:scale-105 shadow-lg"
          >
            <Plus className="w-5 h-5" />
            Add New Worker Entry
          </button>
          
          <div className="flex gap-3">
            <div className="relative">
              <Search className="w-5 h-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search workers..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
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
                <label className="block mb-1 text-sm font-medium text-gray-700">Work Site</label>
                <select
                  value={siteFilter}
                  onChange={(e) => setSiteFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="All">All Sites</option>
                  {sites.map((site, i) => (
                    <option key={i} value={site}>{site}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block mb-1 text-sm font-medium text-gray-700">Month</label>
                <select
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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

        {/* Modal with Worker Form */}
        <Modal isOpen={modalOpen} onClose={cancelEdit}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">
              {editId ? "Edit Worker Entry" : "Add New Worker Entry"}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Worker Name
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Enter worker name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Work Site
                </label>
                <input
                  type="text"
                  name="site"
                  required
                  value={formData.site}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="E.g., Warehouse"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Task
                </label>
                <input
                  type="text"
                  name="task"
                  required
                  value={formData.task}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="E.g., Loading"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date
                </label>
                <input
                  type="date"
                  name="date"
                  required
                  value={formData.date}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Hours Worked
                </label>
                <input
                  type="number"
                  name="hours"
                  required
                  min="1"
                  max="24"
                  value={formData.hours}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="8"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Wage Amount
                </label>
                <input
                  type="number"
                  name="wage"
                  required
                  min="100"
                  value={formData.wage}
                  onChange={handleChange}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="800"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <button
                type="button"
                onClick={cancelEdit}
                className="flex items-center gap-2 px-6 py-3 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save className="w-4 h-4" />
                {editId ? "Update Entry" : "Add Entry"}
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
          
          <div className="text-sm text-gray-600">
            Showing {paginatedWorkers.length} of {filteredWorkers.length} entries
          </div>
          
          <div className="flex items-center gap-3">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              className={`px-4 py-2 rounded-lg ${
                currentPage <= 1
                  ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : "bg-blue-500 text-white hover:bg-blue-600"
              }`}
            >
              Prev
            </button>
            <span className="text-gray-700 font-medium">
              Page {currentPage} of {Math.max(1, totalPages)}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              className={`px-4 py-2 rounded-lg ${
                currentPage >= totalPages
                  ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : "bg-blue-500 text-white hover:bg-blue-600"
              }`}
            >
              Next
            </button>
          </div>
        </div>

        {/* Workers Table */}
        <div className="bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-800">Worker Records</h3>
            <p className="text-sm text-gray-600 mt-1">Manage and track all worker entries</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <User className="w-4 h-4" />
                      Worker
                    </div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      Site
                    </div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4" />
                      Task
                    </div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4" />
                      Date
                    </div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Hours
                    </div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    <div className="flex items-center gap-2">
                      <IndianRupee className="w-4 h-4" />
                      Wage
                    </div>
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-200">
                {paginatedWorkers.map((worker) => (
                  <tr
                    key={worker.id}
                    className="hover:bg-gray-50 transition-colors duration-150"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-[#EF7F1B]/10 rounded-full flex items-center justify-center">
                          <span className="text-blue-600 font-medium text-sm">
                            {worker.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="font-medium text-gray-900">{worker.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm">
                        {worker.site}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="px-3 py-1 bg-[#EF7F1B]/10 text-blue-700 rounded-full text-sm">
                        {worker.task}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{worker.date}</td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-gray-900">{worker.hours} hrs</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-semibold text-green-600">
                        ₹{worker.wage.toLocaleString()}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(worker)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors duration-200"
                          title="Edit worker"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(worker.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
                          title="Delete worker"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredWorkers.length === 0 && (
                  <tr>
                    <td colSpan="7" className="text-center py-8 text-gray-500">
                      {workers.length === 0 
                        ? "No workers added yet" 
                        : "No workers match your filters"}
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