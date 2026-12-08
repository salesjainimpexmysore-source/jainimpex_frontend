
import { useState } from 'react';
import { 
  Building2, 
  Clock, 
  Calendar, 
  Plus, 
  Trash2, 
  Users, 
  Star,
  Sun,
  Moon,
  Briefcase,
  Gift,
  ChevronDown,
  Search,
  Filter,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export default function ShiftPage() {
  // Departments and Shifts
  const [departments, setDepartments] = useState([
    { 
      id: 1, 
      name: 'Sales', 
      color: 'blue',
      shifts: [
        { name: 'Morning Shift', time: '9:00 AM - 6:00 PM', type: 'day' },
        { name: 'Evening Shift', time: '12:00 PM - 9:00 PM', type: 'evening' }
      ] 
    },
    { 
      id: 2, 
      name: 'Warehouse', 
      color: 'green',
      shifts: [
        { name: 'Day Shift', time: '8:00 AM - 4:00 PM', type: 'day' },
        { name: 'Night Shift', time: '8:00 PM - 4:00 AM', type: 'night' }
      ] 
    },
    {
      id: 3,
      name: 'IT Support',
      color: 'purple',
      shifts: [
        { name: 'Standard Hours', time: '9:00 AM - 5:00 PM', type: 'day' },
        { name: 'On-Call', time: '24/7 Rotation', type: 'flexible' }
      ]
    }
  ]);
  
  const [holidays, setHolidays] = useState([
    { id: 1, date: '2024-12-25', name: 'Christmas Day', type: 'national' },
    { id: 2, date: '2024-01-01', name: 'New Year Day', type: 'national' },
    { id: 3, date: '2024-03-08', name: 'Holi', type: 'festival' },
    { id: 4, date: '2024-08-15', name: 'Independence Day', type: 'national' },
    { id: 5, date: '2024-05-01', name: 'Labor Day', type: 'national' },
    { id: 6, date: '2024-10-02', name: 'Gandhi Jayanti', type: 'national' },
    { id: 7, date: '2024-12-26', name: 'Boxing Day', type: 'company' },
    { id: 8, date: '2024-11-14', name: 'Diwali', type: 'festival' },
    { id: 9, date: '2024-09-10', name: 'Eid', type: 'festival' },
    { id: 10, date: '2024-04-14', name: 'Good Friday', type: 'company' },
    { id: 11, date: '2024-07-04', name: 'US Independence Day', type: 'national' },
    { id: 12, date: '2024-02-14', name: "Valentine's Day", type: 'company' }
  ]);
  
  const [newDept, setNewDept] = useState({ name: '', color: 'blue' });
  const [newShift, setNewShift] = useState({ deptId: '', name: '', time: '', type: 'day' });
  const [newHoliday, setNewHoliday] = useState({ date: '', name: '', type: 'national' });

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [holidayTypeFilter, setHolidayTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [yearFilter, setYearFilter] = useState('all');
  const [showFilters, setShowFilters] = useState(false);
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const colorOptions = [
    { value: 'blue', label: 'Blue', bg: 'bg-blue-500' },
    { value: 'green', label: 'Green', bg: 'bg-green-500' },
    { value: 'purple', label: 'Purple', bg: 'bg-purple-500' },
    { value: 'red', label: 'Red', bg: 'bg-red-500' },
    { value: 'orange', label: 'Orange', bg: 'bg-orange-500' },
    { value: 'indigo', label: 'Indigo', bg: 'bg-indigo-500' }
  ];

  // Filter holidays based on search and filters
  const filteredHolidays = holidays.filter(holiday => {
    // Search filter
    if (searchQuery && !holiday.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    
    // Type filter
    if (holidayTypeFilter !== 'all' && holiday.type !== holidayTypeFilter) {
      return false;
    }
    
    // Status filter
    const isUpcoming = new Date(holiday.date) > new Date();
    if (statusFilter === 'upcoming' && !isUpcoming) {
      return false;
    }
    if (statusFilter === 'past' && isUpcoming) {
      return false;
    }
    
    // Month filter
    if (monthFilter !== 'all') {
      const holidayMonth = new Date(holiday.date).getMonth() + 1;
      if (holidayMonth.toString() !== monthFilter) {
        return false;
      }
    }
    
    // Year filter
    if (yearFilter !== 'all') {
      const holidayYear = new Date(holiday.date).getFullYear().toString();
      if (holidayYear !== yearFilter) {
        return false;
      }
    }
    
    return true;
  });

  // Pagination
  const totalPages = Math.ceil(filteredHolidays.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedHolidays = filteredHolidays.slice(startIndex, startIndex + itemsPerPage);

  // Get unique years from holidays
  const getUniqueYears = () => {
    const years = holidays.map(holiday => new Date(holiday.date).getFullYear().toString());
    return ['all', ...new Set(years)].sort((a, b) => a === 'all' ? -1 : b === 'all' ? 1 : b - a);
  };

  // Department CRUD
  const addDepartment = () => {
    if (!newDept.name) return;
    const newDepartment = {
      id: departments.length + 1,
      name: newDept.name,
      color: newDept.color,
      shifts: []
    };
    setDepartments([...departments, newDepartment]);
    setNewDept({ name: '', color: 'blue' });
  };

  const deleteDepartment = (id) => {
    setDepartments(departments.filter(dept => dept.id !== id));
  };

  // Shift CRUD
  const addShift = () => {
    if (!newShift.name || !newShift.deptId || !newShift.time) return;
    
    setDepartments(departments.map(dept => 
      dept.id === parseInt(newShift.deptId)
        ? {...dept, shifts: [...dept.shifts, { name: newShift.name, time: newShift.time, type: newShift.type }]}
        : dept
    ));
    
    setNewShift({ deptId: '', name: '', time: '', type: 'day' });
  };

  const deleteShift = (deptId, shiftIndex) => {
    setDepartments(departments.map(dept => 
      dept.id === deptId
        ? {...dept, shifts: dept.shifts.filter((_, i) => i !== shiftIndex)}
        : dept
    ));
  };

  // Holiday CRUD
  const addHoliday = () => {
    if (!newHoliday.date || !newHoliday.name) return;
    const newHolidayEntry = {
      id: holidays.length + 1,
      date: newHoliday.date,
      name: newHoliday.name,
      type: newHoliday.type
    };
    setHolidays([...holidays, newHolidayEntry]);
    setNewHoliday({ date: '', name: '', type: 'national' });
  };

  const deleteHoliday = (id) => {
    setHolidays(holidays.filter(holiday => holiday.id !== id));
  };

  const getColorClasses = (color) => {
    const colorMap = {
      blue: { bg: 'bg-blue-500', light: 'bg-[#EF7F1B]/10', text: 'text-blue-800', border: 'border-blue-200' },
      green: { bg: 'bg-green-500', light: 'bg-green-100', text: 'text-green-800', border: 'border-green-200' },
      purple: { bg: 'bg-purple-500', light: 'bg-purple-100', text: 'text-purple-800', border: 'border-purple-200' },
      red: { bg: 'bg-red-500', light: 'bg-red-100', text: 'text-red-800', border: 'border-red-200' },
      orange: { bg: 'bg-orange-500', light: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-200' },
      indigo: { bg: 'bg-indigo-500', light: 'bg-indigo-100', text: 'text-indigo-800', border: 'border-indigo-200' }
    };
    return colorMap[color] || colorMap.blue;
  };

  const getShiftIcon = (type) => {
    switch (type) {
      case 'day': return <Sun className="h-4 w-4" />;
      case 'night': return <Moon className="h-4 w-4" />;
      case 'evening': return <Clock className="h-4 w-4" />;
      default: return <Briefcase className="h-4 w-4" />;
    }
  };

  const getHolidayTypeColor = (type) => {
    switch (type) {
      case 'national': return 'bg-red-100 text-red-800 border border-red-200';
      case 'festival': return 'bg-orange-100 text-orange-800 border border-orange-200';
      case 'company': return 'bg-[#EF7F1B]/10 text-blue-800 border border-blue-200';
      default: return 'bg-gray-100 text-gray-800 border border-gray-200';
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setHolidayTypeFilter('all');
    setStatusFilter('all');
    setMonthFilter('all');
    setYearFilter('all');
    setCurrentPage(1);
  };

  const totalShifts = departments.reduce((sum, dept) => sum + dept.shifts.length, 0);
  const upcomingHolidays = holidays.filter(h => new Date(h.date) > new Date()).length;

  return (
    <div className="bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6 min-h-screen">
      <div className="w-full">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg">
              <Clock className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-gray-900">Shift & Holiday Management</h1>
          </div>
          <p className="text-gray-600">Manage department shifts and company holidays</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Departments</p>
                <p className="text-2xl font-bold text-gray-900">{departments.length}</p>
              </div>
              <div className="p-3 bg-[#EF7F1B]/10 rounded-xl">
                <Building2 className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Shifts</p>
                <p className="text-2xl font-bold text-green-600">{totalShifts}</p>
              </div>
              <div className="p-3 bg-green-100 rounded-xl">
                <Users className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Holidays</p>
                <p className="text-2xl font-bold text-purple-600">{holidays.length}</p>
              </div>
              <div className="p-3 bg-purple-100 rounded-xl">
                <Gift className="h-6 w-6 text-purple-600" />
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Upcoming</p>
                <p className="text-2xl font-bold text-orange-600">{upcomingHolidays}</p>
              </div>
              <div className="p-3 bg-orange-100 rounded-xl">
                <Star className="h-6 w-6 text-orange-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Department Management */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 mb-8">
          <div className="flex items-center gap-2 mb-6">
            <Building2 className="h-6 w-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">Department Shift Mapping</h2>
          </div>
          
          {/* Add Department Form */}
          <div className="bg-gray-50 rounded-xl p-6 mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Add New Department</h3>
            <div className="flex flex-col md:flex-row gap-4">
              <input
                type="text"
                placeholder="Department Name (e.g., Marketing)"
                value={newDept.name}
                onChange={(e) => setNewDept({...newDept, name: e.target.value})}
                className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
              <select
                value={newDept.color}
                onChange={(e) => setNewDept({...newDept, color: e.target.value})}
                className="px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                {colorOptions.map(color => (
                  <option key={color.value} value={color.value}>{color.label}</option>
                ))}
              </select>
              <button
                onClick={addDepartment}
                className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-medium hover:from-green-700 hover:to-emerald-700 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>
          
          {/* Department Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
            {departments.map(dept => {
              const colors = getColorClasses(dept.color);
              return (
                <div key={dept.id} className={`border-2 ${colors.border} rounded-2xl p-6 bg-gradient-to-br from-white to-gray-50 hover:shadow-lg transition-all`}>
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 ${colors.bg} rounded-xl flex items-center justify-center`}>
                        <Building2 className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">{dept.name}</h3>
                        <p className="text-sm text-gray-600">{dept.shifts.length} shifts</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => deleteDepartment(dept.id)}
                      className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  
                  {/* Add Shift Form */}
                  <div className="bg-white rounded-xl p-4 mb-4 border border-gray-100">
                    <h4 className="text-sm font-semibold text-gray-700 mb-3">Add New Shift</h4>
                    <div className="space-y-3">
                      <input
                        type="text"
                        placeholder="Shift name"
                        value={newShift.deptId === dept.id.toString() ? newShift.name : ''}
                        onChange={(e) => setNewShift({
                          ...newShift,
                          deptId: dept.id.toString(), 
                          name: e.target.value
                        })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm"
                      />
                      <input
                        type="text"
                        placeholder="Time (e.g., 9:00 AM - 5:00 PM)"
                        value={newShift.deptId === dept.id.toString() ? newShift.time : ''}
                        onChange={(e) => setNewShift({
                          ...newShift,
                          deptId: dept.id.toString(), 
                          time: e.target.value
                        })}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm"
                      />
                      <div className="flex gap-2">
                        <select
                          value={newShift.deptId === dept.id.toString() ? newShift.type : 'day'}
                          onChange={(e) => setNewShift({
                            ...newShift,
                            deptId: dept.id.toString(),
                            type: e.target.value
                          })}
                          className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm"
                        >
                          <option value="day">Day Shift</option>
                          <option value="night">Night Shift</option>
                          <option value="evening">Evening Shift</option>
                          <option value="flexible">Flexible</option>
                        </select>
                        <button
                          onClick={addShift}
                          className={`px-4 py-2 ${colors.bg} text-white rounded-lg hover:opacity-90 transition-all text-sm font-medium`}
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  {/* Shift List */}
                  <div className="space-y-2">
                    {dept.shifts.map((shift, index) => (
                      <div key={index} className={`flex justify-between items-center ${colors.light} p-3 rounded-xl border ${colors.border}`}>
                        <div className="flex items-center gap-3">
                          <div className={`p-2 ${colors.bg} rounded-lg`}>
                            {getShiftIcon(shift.type)}
                            <span className="text-white text-xs sr-only">{shift.type}</span>
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{shift.name}</p>
                            <p className="text-sm text-gray-600">{shift.time}</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => deleteShift(dept.id, index)}
                          className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    {dept.shifts.length === 0 && (
                      <p className="text-gray-500 text-center py-4 text-sm">No shifts added yet</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        
        {/* Holiday Management */}
        <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
          <div className="flex items-center gap-2 mb-6">
            <Calendar className="h-6 w-6 text-purple-600" />
            <h2 className="text-2xl font-bold text-gray-900">Holiday Management</h2>
          </div>
          
          {/* Add Holiday Form */}
          <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-6 mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Add New Holiday</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
                <input
                  type="date"
                  value={newHoliday.date}
                  onChange={(e) => setNewHoliday({...newHoliday, date: e.target.value})}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Holiday Name</label>
                <input
                  type="text"
                  value={newHoliday.name}
                  onChange={(e) => setNewHoliday({...newHoliday, name: e.target.value})}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  placeholder="E.g., Diwali"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
                <select
                  value={newHoliday.type}
                  onChange={(e) => setNewHoliday({...newHoliday, type: e.target.value})}
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                >
                  <option value="national">National Holiday</option>
                  <option value="festival">Festival</option>
                  <option value="company">Company Holiday</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  onClick={addHoliday}
                  className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-medium hover:from-purple-700 hover:to-indigo-700 transition-all transform hover:scale-105 shadow-lg flex items-center justify-center"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
          
          {/* Search and Filter Bar */}
          <div className="mb-6">
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search holidays..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                />
              </div>
              
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2 px-4 py-3 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
              >
                <Filter className="h-5 w-5" />
                Filters
                {showFilters ? <ChevronDown className="h-5 w-5" /> : <ChevronDown className="h-5 w-5 transform rotate-180" />}
              </button>
            </div>
            
            {/* Expanded Filters */}
            {showFilters && (
              <div className="mt-4 p-4 bg-gray-50 rounded-xl grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Holiday Type</label>
                  <select
                    value={holidayTypeFilter}
                    onChange={(e) => setHolidayTypeFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  >
                    <option value="all">All Types</option>
                    <option value="national">National</option>
                    <option value="festival">Festival</option>
                    <option value="company">Company</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  >
                    <option value="all">All Status</option>
                    <option value="upcoming">Upcoming</option>
                    <option value="past">Past</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Month</label>
                  <select
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  >
                    <option value="all">All Months</option>
                    <option value="1">January</option>
                    <option value="2">February</option>
                    <option value="3">March</option>
                    <option value="4">April</option>
                    <option value="5">May</option>
                    <option value="6">June</option>
                    <option value="7">July</option>
                    <option value="8">August</option>
                    <option value="9">September</option>
                    <option value="10">October</option>
                    <option value="11">November</option>
                    <option value="12">December</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Year</label>
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all"
                  >
                    {getUniqueYears().map(year => (
                      <option key={year} value={year}>
                        {year === 'all' ? 'All Years' : year}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="md:col-span-4 flex justify-end">
                  <button
                    onClick={resetFilters}
                    className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium flex items-center gap-2"
                  >
                    <X className="h-4 w-4" />
                    Reset Filters
                  </button>
                </div>
              </div>
            )}
          </div>
          
          {/* Items Per Page Selector and Pagination */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-4">
            <div className="flex items-center">
              <span className="text-sm text-gray-600 mr-2">Show:</span>
              <div className="relative">
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="appearance-none bg-white border border-gray-300 rounded-lg py-2 pl-3 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
                  <ChevronDown className="h-4 w-4" />
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(p => Math.max(p - 1, 1))}
                disabled={currentPage === 1}
                className={`p-2 rounded-lg ${currentPage === 1 ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              
              <span className="text-sm text-gray-600">
                Page {currentPage} of {totalPages || 1}
              </span>
              
              <button
                onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))}
                disabled={currentPage === totalPages || totalPages === 0}
                className={`p-2 rounded-lg ${currentPage === totalPages || totalPages === 0 ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
          
          {/* Holiday List */}
          <div className="overflow-hidden rounded-2xl border border-gray-200">
            {filteredHolidays.length === 0 ? (
              <div className="p-8 text-center">
                <Gift className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No holidays found</h3>
                <p className="text-gray-500">Try adjusting your search or filters</p>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Holiday Name</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedHolidays.map(holiday => {
                    const isUpcoming = new Date(holiday.date) > new Date();
                    const formattedDate = new Date(holiday.date).toLocaleDateString('en-US', {
                      weekday: 'short',
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    });
                    
                    return (
                      <tr key={holiday.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <Calendar className="h-5 w-5 text-gray-400 mr-3" />
                            <div>
                              <p className="text-sm font-medium text-gray-900">{formattedDate}</p>
                              <p className="text-xs text-gray-500">{holiday.date}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <Gift className="h-5 w-5 text-purple-500 mr-3" />
                            <p className="text-sm font-medium text-gray-900">{holiday.name}</p>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${getHolidayTypeColor(holiday.type)}`}>
                            {holiday.type.charAt(0).toUpperCase() + holiday.type.slice(1)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {isUpcoming ? (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                              Upcoming
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              <div className="w-2 h-2 bg-gray-400 rounded-full mr-2"></div>
                              Past
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <button 
                            onClick={() => deleteHoliday(holiday.id)}
                            className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          
          {/* Total holidays count */}
          <div className="mt-4 text-sm text-gray-500">
            Showing {Math.min(itemsPerPage, filteredHolidays.length)} of {filteredHolidays.length} holidays
            {(searchQuery || holidayTypeFilter !== 'all' || statusFilter !== 'all' || monthFilter !== 'all' || yearFilter !== 'all') && 
              ' (filtered)'}
          </div>
        </div>
      </div>
    </div>
  );
}