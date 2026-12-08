import { useState, useEffect, useMemo, useCallback } from 'react';
import { Calendar, Plus, Trash2, Download, ChevronLeft, ChevronRight, Gift, Sun, Users } from 'lucide-react';
import apiService from '../services/api';
import { useAuth } from '../Context/AuthContext';

// Google Calendar public Indian Holidays calendar ID
const GOOGLE_CALENDAR_ID = 'en.indian%23holiday%40group.v.calendar.google.com';
const GOOGLE_API_KEY = 'AIzaSyB_CAWYRZF_IfAUMsPDSRc_BEL-6TTgJFY';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dateKeyIST = (value) => new Date(new Date(value).getTime() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);

export default function HolidayCalendar() {
  const { user, hasPermission } = useAuth();
  const canViewSalary = user?.role === 'super_admin' || hasPermission('salary.management');
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth()); // 0-indexed
  const [holidays, setHolidays] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [newHoliday, setNewHoliday] = useState({ name: '', type: 'festival' });
  const [googleFestivals, setGoogleFestivals] = useState({}); // date string -> festival name from Google

  // Attendance report states
  const [reportEmployee, setReportEmployee] = useState('all');
  const [reportFrom, setReportFrom] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; });
  const [reportTo, setReportTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportPage, setReportPage] = useState(1);
  const reportPerPage = 25;

  // Salary breakdown states
  const [salaryBreakdown, setSalaryBreakdown] = useState(null);
  const [salaryLoading, setSalaryLoading] = useState(false);

  const fetchSalaryBreakdown = async () => {
    if (reportEmployee === 'all') { alert('Select a specific employee to view salary breakdown'); return; }
    setSalaryLoading(true);
    setSalaryBreakdown(null);
    try {
      // Determine month/year from reportFrom date
      const fromD = new Date(reportFrom);
      const m = fromD.getMonth() + 1;
      const y = fromD.getFullYear();
      const res = await apiService.axios.get(`/salary-breakdown/${reportEmployee}?month=${m}&year=${y}`);
      if (res.success) setSalaryBreakdown(res);
    } catch (e) {
      console.error('Salary breakdown error:', e);
      alert('Failed: ' + (e?.response?.data?.message || e.message));
    } finally { setSalaryLoading(false); }
  };

  // Fetch Indian holidays from Google Calendar API
  const fetchGoogleHolidays = useCallback(async () => {
    try {
      const timeMin = `${year}-01-01T00:00:00Z`;
      const timeMax = `${year}-12-31T23:59:59Z`;
      const url = `https://www.googleapis.com/calendar/v3/calendars/${GOOGLE_CALENDAR_ID}/events?key=${GOOGLE_API_KEY}&timeMin=${timeMin}&timeMax=${timeMax}&singleEvents=true&orderBy=startTime&maxResults=100`;
      
      const response = await fetch(url);
      if (!response.ok) throw new Error('Google Calendar API failed');
      const data = await response.json();
      
      const festivalMap = {};
      if (data.items) {
        data.items.forEach(event => {
          // Google Calendar holiday events have "date" (all-day) in start
          const dateStr = event.start?.date; // format: "2026-01-26"
          if (dateStr) {
            const key = dateStr.slice(5); // "01-26"
            festivalMap[key] = event.summary; // "Republic Day"
          }
        });
      }
      setGoogleFestivals(festivalMap);
    } catch {
      setGoogleFestivals({});
    }
  }, [year]);

  const fetchHolidays = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiService.axios.get('/hrms/holidays', { params: { year } });
      if (res.success) {
        setHolidays((res.holidays || []).map(h => ({
          ...h, date: dateKeyIST(h.date),
        })));
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [year]);

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await apiService.getEmployees({ limit: 1000 });
      if (res.success) setEmployees(res.employees || []);
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    fetchHolidays();
    fetchEmployees();
    fetchGoogleHolidays();
  }, [fetchHolidays, fetchEmployees, fetchGoogleHolidays]);

  // Calendar grid for current month
  const calendarDays = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const grid = [];
    for (let i = 0; i < firstDay; i++) grid.push(null);
    for (let d = 1; d <= daysInMonth; d++) grid.push(d);
    return grid;
  }, [year, month]);

  // Holiday map: date string -> holiday info
  const holidayMap = useMemo(() => {
    const map = {};
    holidays.forEach(h => { map[h.date] = h; });
    return map;
  }, [holidays]);

  const getDateStr = (day) => {
    if (!day) return '';
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const getSuggestion = (day) => {
    if (!day) return null;
    const key = `${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    // First try Google Calendar data, then fallback
    return googleFestivals[key] || null;
  };

  const isSunday = (day) => {
    if (!day) return false;
    return new Date(year, month, day).getDay() === 0;
  };

  const isToday = (day) => {
    if (!day) return false;
    const t = new Date();
    return day === t.getDate() && month === t.getMonth() && year === t.getFullYear();
  };

  const handleDayClick = (day) => {
    if (!day) return;
    const dateStr = getDateStr(day);
    if (holidayMap[dateStr]) return; // already a holiday
    setSelectedDate(dateStr);
    const suggestion = getSuggestion(day);
    setNewHoliday({ name: suggestion || '', type: 'festival' });
    setShowAddModal(true);
  };

  const handleAddHoliday = async () => {
    if (!selectedDate || !newHoliday.name.trim()) { alert('Enter holiday name'); return; }
    try {
      const res = await apiService.axios.post('/hrms/holidays', {
        date: selectedDate, name: newHoliday.name.trim(), type: newHoliday.type,
      });
      if (res.success) { await fetchHolidays(); setShowAddModal(false); }
    } catch (e) {
      alert('Failed: ' + (e.response?.data?.message || e.message));
    }
  };

  const handleDeleteHoliday = async (id) => {
    if (!window.confirm('Remove this holiday?')) return;
    try {
      await apiService.axios.delete(`/hrms/holidays/${id}`);
      await fetchHolidays();
    } catch { alert('Failed to delete'); }
  };

  const prevMonth = () => { if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const nextMonth = () => { if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1); };

  // ── Attendance Report ──
  const generateReport = async () => {
    setReportLoading(true);
    setReportPage(1);
    try {
      const params = { startDate: reportFrom, endDate: reportTo, includeAbsent: 'true', limit: 5000, page: 1 };
      if (reportEmployee !== 'all') params.employeeId = reportEmployee;

      const res = await apiService.axios.get('/attendance', { params });
      if (res.success) {
        const records = res.attendance || [];
        // Fetch holidays in range for display
        const rangeHolidays = holidays.filter(h => h.date >= reportFrom && h.date <= reportTo);
        // Calculate summary stats
        const presentCount = records.filter(r => ['Present', 'Late', 'Half Day'].includes(r.status)).length;
        const lateCount = records.filter(r => r.status === 'Late').length;
        const absentCount = records.filter(r => r.status === 'Absent').length;
        const leaveCount = records.filter(r => r.status === 'Leave').length;
        const weeklyOffCount = records.filter(r => r.status === 'Weekly Off').length;
        const holidayCount = records.filter(r => r.status === 'Holiday').length;
        const totalLateMin = records.reduce((s, r) => s + (r.lateMinutes || 0), 0);
        const totalHours = records.reduce((s, r) => s + (r.workingHours || 0), 0);

        setReportData({
          records,
          holidays: rangeHolidays,
          summary: { presentCount, lateCount, absentCount, leaveCount, totalLateMin, totalHours, sundayCount: weeklyOffCount, holidayCount },
          employee: reportEmployee === 'all' ? 'All Employees' : employees.find(e => e._id === reportEmployee)?.name || '',
          total: res.total || records.length,
        });
      }
    } catch (e) {
      console.error('Report error:', e);
      alert('Failed to load report: ' + (e?.response?.data?.message || e.message));
    }
    finally { setReportLoading(false); }
  };

  // Paginated records
  const paginatedRecords = useMemo(() => {
    if (!reportData) return [];
    const start = (reportPage - 1) * reportPerPage;
    return reportData.records.slice(start, start + reportPerPage);
  }, [reportData, reportPage]);

  const totalReportPages = reportData ? Math.ceil(reportData.records.length / reportPerPage) : 0;

  const downloadCSV = () => {
    if (!reportData || !reportData.records.length) { alert('Generate report first'); return; }
    const headers = ['Date', 'Day', 'Employee', 'EmpID', 'Department', 'Status', 'Punch In', 'Punch Out', 'Hours Worked', 'Late (min)', 'Remark'];
    const rows = reportData.records.map(r => {
      const date = new Date(r.date);
      const dayName = DAY_NAMES[date.getDay()];
      const dateStr = date.toLocaleDateString('en-IN');
      const isHoliday = r.status === 'Holiday' || reportData.holidays.some(h => h.date === dateKeyIST(r.date));
      const isWeeklyOff = r.status === 'Weekly Off';
      let remark = '';
      if (isHoliday) remark = r.holidayName || 'Holiday';
      else if (isWeeklyOff) remark = 'Weekly Off';
      else if (r.status === 'Leave') remark = r.leaveType || 'Leave';
      return [
        dateStr, dayName,
        r.employee?.name || '-', r.employee?.empId || '-', r.employee?.department || '-',
        r.status || '-',
        r.punchIn?.time ? new Date(r.punchIn.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
        r.punchOut?.time ? new Date(r.punchOut.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
        (r.workingHours || 0).toFixed(2),
        r.lateMinutes || 0,
        remark,
      ];
    });
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-report-${reportFrom}-to-${reportTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full px-4 py-4 sm:px-6 space-y-6">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-100">
          <Calendar size={22} className="text-purple-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Holiday Calendar & Attendance Report</h1>
          <p className="text-xs text-slate-500">Mark company holidays, view festivals, generate attendance reports</p>
        </div>
      </div>

      {/* ═══ CALENDAR SECTION ═══ */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        {/* Month navigation */}
        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-purple-50 to-indigo-50 border-b">
          <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-white/80 transition"><ChevronLeft size={20} /></button>
          <h2 className="text-lg font-bold text-slate-800">{MONTH_NAMES[month]} {year}</h2>
          <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-white/80 transition"><ChevronRight size={20} /></button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 px-6 py-3 bg-slate-50 border-b text-xs">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-200 border border-red-300"></span> Holiday</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-100 border border-blue-200"></span> Sunday (Weekly Off)</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-100 border border-amber-200"></span> Festival Suggestion</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-200 border border-emerald-300"></span> Today</span>
        </div>

        {/* Calendar Grid */}
        <div className="p-4">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {DAY_NAMES.map(d => (
              <div key={d} className={`text-center text-xs font-bold py-2 ${d === 'Sun' ? 'text-red-500' : 'text-slate-500'}`}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((day, idx) => {
              if (!day) return <div key={idx} className="h-20" />;
              const dateStr = getDateStr(day);
              const holiday = holidayMap[dateStr];
              const suggestion = getSuggestion(day);
              const sunday = isSunday(day);
              const todayFlag = isToday(day);

              let bgClass = 'bg-white hover:bg-slate-50 cursor-pointer';
              if (holiday) bgClass = 'bg-red-50 border-red-200';
              else if (sunday) bgClass = 'bg-blue-50 border-blue-100';
              else if (suggestion) bgClass = 'bg-amber-50 border-amber-100 hover:bg-amber-100 cursor-pointer';

              return (
                <div
                  key={idx}
                  onClick={() => !holiday && handleDayClick(day)}
                  className={`h-20 rounded-lg border p-1.5 relative transition-all ${bgClass} ${todayFlag ? 'ring-2 ring-emerald-400' : ''}`}
                >
                  <div className={`text-sm font-bold ${sunday ? 'text-red-500' : holiday ? 'text-red-700' : 'text-slate-700'}`}>
                    {day}
                  </div>
                  {holiday && (
                    <div className="mt-0.5">
                      <span className="text-[9px] font-semibold text-red-700 leading-tight block truncate">{holiday.name}</span>
                      <span className="text-[8px] text-red-500 capitalize">{holiday.type}</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteHoliday(holiday._id); }}
                        className="absolute top-1 right-1 p-0.5 rounded hover:bg-red-200 text-red-400 hover:text-red-700"
                      ><Trash2 size={10} /></button>
                    </div>
                  )}
                  {!holiday && suggestion && (
                    <div className="mt-0.5">
                      <span className="text-[9px] text-amber-700 leading-tight block truncate italic">{suggestion}</span>
                      <span className="text-[8px] text-amber-500">Click to mark</span>
                    </div>
                  )}
                  {!holiday && sunday && !suggestion && (
                    <div className="mt-1">
                      <span className="text-[9px] text-blue-500 font-medium">Weekly Off</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Holiday list for this month */}
        <div className="border-t px-6 py-4">
          <h3 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
            <Gift size={14} className="text-purple-500" /> Holidays in {MONTH_NAMES[month]} {year}
          </h3>
          {holidays.filter(h => h.date.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)).length === 0 ? (
            <p className="text-xs text-slate-400">No holidays marked for this month. Click on a date to add.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {holidays.filter(h => h.date.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)).map(h => (
                <span key={h._id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200">
                  <Sun size={11} /> {new Date(h.date + 'T12:00:00').getDate()} - {h.name} ({h.type})
                  <button onClick={() => handleDeleteHoliday(h._id)} className="ml-1 text-red-400 hover:text-red-700"><Trash2 size={11} /></button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ═══ ADD HOLIDAY MODAL ═══ */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Plus size={18} className="text-purple-600" /> Mark Holiday
            </h3>
            <p className="text-sm text-slate-500 mb-4">Date: <strong>{selectedDate}</strong></p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Holiday Name</label>
                <input
                  type="text" className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-purple-400 outline-none"
                  placeholder="E.g., Diwali, Independence Day"
                  value={newHoliday.name} onChange={e => setNewHoliday({ ...newHoliday, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Type</label>
                <select className="w-full px-3 py-2 border rounded-lg text-sm" value={newHoliday.type} onChange={e => setNewHoliday({ ...newHoliday, type: e.target.value })}>
                  <option value="national">National Holiday</option>
                  <option value="festival">Festival</option>
                  <option value="company">Company Holiday</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={() => setShowAddModal(false)} className="flex-1 px-4 py-2 border rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50">Cancel</button>
              <button onClick={handleAddHoliday} className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-semibold hover:bg-purple-700">Add Holiday</button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ ATTENDANCE REPORT SECTION ═══ */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-indigo-50 to-blue-50 border-b">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Users size={18} className="text-indigo-600" /> Attendance Report
          </h2>
          <p className="text-xs text-slate-500 mt-1">Custom date range, per-employee or all. Shows holidays, weekly off, late details.</p>
        </div>

        {/* Report Filters */}
        <div className="flex flex-wrap items-end gap-4 px-6 py-4 border-b bg-slate-50">
          <div className="min-w-[200px]">
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">Employee</label>
            <select className="w-full px-3 py-2 border rounded-lg text-sm" value={reportEmployee} onChange={e => setReportEmployee(e.target.value)}>
              <option value="all">All Employees</option>
              {employees.map(e => <option key={e._id} value={e._id}>{e.name} ({e.empId})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">From Date</label>
            <input type="date" className="px-3 py-2 border rounded-lg text-sm" value={reportFrom} onChange={e => setReportFrom(e.target.value)} />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">To Date</label>
            <input type="date" className="px-3 py-2 border rounded-lg text-sm" value={reportTo} onChange={e => setReportTo(e.target.value)} />
          </div>
          <button onClick={generateReport} disabled={reportLoading}
            className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
            {reportLoading ? 'Loading...' : 'Generate'}
          </button>
          {reportEmployee !== 'all' && canViewSalary && (
            <button onClick={fetchSalaryBreakdown} disabled={salaryLoading}
              className="px-5 py-2 bg-orange-600 text-white rounded-lg text-sm font-semibold hover:bg-orange-700 disabled:opacity-50">
              {salaryLoading ? 'Loading...' : '₹ Salary Breakdown'}
            </button>
          )}
          {reportData && (
            <button onClick={downloadCSV} className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700">
              <Download size={14} /> Download CSV
            </button>
          )}
        </div>

        {/* Summary Stats */}
        {reportData && reportData.summary && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 px-6 py-4 border-b">
            <div className="text-center p-2 rounded-lg bg-emerald-50 border border-emerald-100">
              <p className="text-lg font-bold text-emerald-700">{reportData.summary.presentCount}</p>
              <p className="text-[10px] text-emerald-600 font-medium">Present</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-amber-50 border border-amber-100">
              <p className="text-lg font-bold text-amber-700">{reportData.summary.lateCount}</p>
              <p className="text-[10px] text-amber-600 font-medium">Late Days</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-rose-50 border border-rose-100">
              <p className="text-lg font-bold text-rose-700">{reportData.summary.absentCount}</p>
              <p className="text-[10px] text-rose-600 font-medium">Absent</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-violet-50 border border-violet-100">
              <p className="text-lg font-bold text-violet-700">{reportData.summary.leaveCount}</p>
              <p className="text-[10px] text-violet-600 font-medium">Leave</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-red-50 border border-red-100">
              <p className="text-lg font-bold text-red-700">{reportData.summary.holidayCount}</p>
              <p className="text-[10px] text-red-600 font-medium">Holidays</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-blue-50 border border-blue-100">
              <p className="text-lg font-bold text-blue-700">{reportData.summary.sundayCount}</p>
              <p className="text-[10px] text-blue-600 font-medium">Weekly Off</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-orange-50 border border-orange-100">
              <p className="text-lg font-bold text-orange-700">{reportData.summary.totalLateMin}</p>
              <p className="text-[10px] text-orange-600 font-medium">Total Late (min)</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-indigo-50 border border-indigo-100">
              <p className="text-lg font-bold text-indigo-700">{reportData.summary.totalHours.toFixed(1)}</p>
              <p className="text-[10px] text-indigo-600 font-medium">Total Hours</p>
            </div>
          </div>
        )}

        {/* Holidays in range */}
        {reportData && reportData.holidays.length > 0 && (
          <div className="px-6 py-2 border-b bg-red-50 flex flex-wrap gap-2 items-center">
            <span className="text-[10px] font-bold text-red-700 uppercase">Holidays:</span>
            {reportData.holidays.map(h => (
              <span key={h._id} className="text-[10px] px-2 py-0.5 bg-red-100 text-red-800 rounded-full font-medium">
                {new Date(h.date + 'T12:00:00').getDate()} {MONTH_NAMES[new Date(h.date + 'T12:00:00').getMonth()].slice(0,3)} — {h.name}
              </span>
            ))}
          </div>
        )}

        {/* Report Table */}
        {reportData && (
          <div className="px-6 py-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Showing {((reportPage - 1) * reportPerPage) + 1}–{Math.min(reportPage * reportPerPage, reportData.records.length)} of {reportData.records.length} records
                {reportData.employee !== 'All Employees' && <span className="ml-2 font-medium text-indigo-600">({reportData.employee})</span>}
              </span>
            </div>
            {reportData.records.length === 0 ? (
              <p className="text-center text-slate-400 py-8">No attendance records found for this period.</p>
            ) : (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-left text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Day</th>
                    <th className="px-3 py-2">Employee</th>
                    <th className="px-3 py-2">ID</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Punch In</th>
                    <th className="px-3 py-2">Punch Out</th>
                    <th className="px-3 py-2">Hours</th>
                    <th className="px-3 py-2">Late (min)</th>
                    <th className="px-3 py-2">Remark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedRecords.map((r, i) => {
                    const date = new Date(r.date);
                    const dateISO = dateKeyIST(r.date);
                    const isWeeklyOff = r.status === 'Weekly Off';
                    const isHol = r.status === 'Holiday' || reportData.holidays.some(h => h.date === dateISO);
                    let rowBg = '';
                    if (isHol) rowBg = 'bg-red-50';
                    else if (isWeeklyOff) rowBg = 'bg-blue-50';

                    let remark = '';
                    if (isHol) remark = r.holidayName || reportData.holidays.find(h => h.date === dateISO)?.name || 'Holiday';
                    else if (isWeeklyOff) remark = 'Weekly Off';
                    else if (r.status === 'Leave') remark = r.leaveType || 'Leave';

                    return (
                    <tr key={r._id || i} className={`hover:bg-slate-50 ${rowBg}`}>
                      <td className="px-3 py-2 text-slate-700 font-medium">{date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</td>
                      <td className="px-3 py-2 text-slate-500">{DAY_NAMES[date.getDay()]}</td>
                      <td className="px-3 py-2 font-medium">{r.employee?.name || '-'}</td>
                      <td className="px-3 py-2 text-slate-500">{r.employee?.empId || '-'}</td>
                      <td className="px-3 py-2">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          r.status === 'Present' ? 'bg-emerald-100 text-emerald-700' :
                          r.status === 'Late' ? 'bg-amber-100 text-amber-700' :
                          r.status === 'Absent' ? 'bg-rose-100 text-rose-700' :
                          r.status === 'Leave' ? 'bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-600'
                        }`}>{r.status}</span>
                      </td>
                      <td className="px-3 py-2 text-slate-600">{r.punchIn?.time ? new Date(r.punchIn.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                      <td className="px-3 py-2 text-slate-600">{r.punchOut?.time ? new Date(r.punchOut.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-'}</td>
                      <td className="px-3 py-2 font-semibold">{(r.workingHours || 0).toFixed(1)}</td>
                      <td className="px-3 py-2 text-amber-600 font-medium">{r.lateMinutes || 0}</td>
                      <td className="px-3 py-2">
                        {remark && <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${isHol ? 'bg-red-100 text-red-700' : isWeeklyOff ? 'bg-blue-100 text-blue-700' : 'bg-violet-100 text-violet-700'}`}>{remark}</span>}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}

            {/* Pagination */}
            {totalReportPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <button onClick={() => setReportPage(p => Math.max(1, p - 1))} disabled={reportPage === 1}
                  className="px-3 py-1.5 text-xs border rounded-lg disabled:opacity-40 hover:bg-slate-50 font-medium">
                  <ChevronLeft size={14} className="inline" /> Previous
                </button>
                <span className="text-xs text-slate-500">Page {reportPage} of {totalReportPages}</span>
                <button onClick={() => setReportPage(p => Math.min(totalReportPages, p + 1))} disabled={reportPage === totalReportPages}
                  className="px-3 py-1.5 text-xs border rounded-lg disabled:opacity-40 hover:bg-slate-50 font-medium">
                  Next <ChevronRight size={14} className="inline" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ═══ SALARY BREAKDOWN SECTION ═══ */}
      {salaryBreakdown && (
        <div className="mt-5 rounded-2xl border border-orange-200 bg-white shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-orange-50 to-amber-50 border-b">
            <h2 className="text-lg font-bold text-slate-800">₹ Salary Breakdown — {salaryBreakdown.employee?.name}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {salaryBreakdown.period?.month}/{salaryBreakdown.period?.year} · {salaryBreakdown.period?.daysInMonth} days ·
              {' '}Shift {salaryBreakdown.employee?.shiftStart}–{salaryBreakdown.employee?.shiftEnd} ·
              Weekly off: {Array.isArray(salaryBreakdown.employee?.weeklyOff) ? salaryBreakdown.employee.weeklyOff.join(', ') : salaryBreakdown.employee?.weeklyOff}
            </p>
          </div>

          {salaryBreakdown.comparison && (
            <div className={`px-6 py-3 border-b text-xs ${salaryBreakdown.comparison.matches ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
              <strong>{salaryBreakdown.comparison.matches ? 'Generated slip matches current recalculation.' : 'Generated slip differs from current recalculation.'}</strong>{' '}
              Persisted ₹{salaryBreakdown.comparison.persistedNetSalary}, recalculated ₹{salaryBreakdown.comparison.recalculatedNetSalary}, difference ₹{salaryBreakdown.comparison.difference}.
            </div>
          )}
          {salaryBreakdown.provisional && (
            <div className="px-6 py-3 bg-amber-50 border-b border-amber-200 text-xs text-amber-800">
              <strong>Provisional salary till last completed day.</strong>{' '}
              {salaryBreakdown.attendanceSummary?.pendingOrMissingDays > 0
                ? `${salaryBreakdown.attendanceSummary.pendingOrMissingDays} missing/pending attendance day(s) are currently shown at provisional 1×. Final salary generation is blocked until they are reviewed.`
                : 'Future dates are not counted as absent.'}
            </div>
          )}

          {salaryBreakdown.attendanceSummary?.workingTimeDataQualityWarnings?.length > 0 && (
            <div className="px-6 py-3 bg-yellow-50 border-b border-yellow-200 text-xs text-yellow-900">
              <strong>Historical working-time warning:</strong>{' '}
              {salaryBreakdown.attendanceSummary.workingTimeDataQualityWarnings.length} day(s) have no completed punch pair and retain stored working hours. Review the highlighted day notes before finalizing salary.
            </div>
          )}

          {/* Salary summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 px-6 py-4 border-b">
            <div className="text-center p-2 rounded-lg bg-emerald-50 border border-emerald-100">
              <p className="text-lg font-bold text-emerald-700">₹{salaryBreakdown.earnings?.gross?.toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-emerald-600 font-medium">Gross Salary</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-blue-50 border border-blue-100">
              <p className="text-lg font-bold text-blue-700">₹{salaryBreakdown.earnings?.otAmount?.toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-blue-600 font-medium">OT Earnings</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-rose-50 border border-rose-100">
              <p className="text-lg font-bold text-rose-700">₹{salaryBreakdown.deductions?.totalDeductions?.toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-rose-600 font-medium">Total Deductions</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-indigo-50 border border-indigo-100">
              <p className="text-lg font-bold text-indigo-700">₹{salaryBreakdown.netSalary?.toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-indigo-600 font-medium">Net Salary</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-amber-50 border border-amber-100">
              <p className="text-lg font-bold text-amber-700">₹{salaryBreakdown.salary?.perDayByMonth?.toLocaleString('en-IN')}</p>
              <p className="text-[10px] text-amber-600 font-medium">Per Day (÷{salaryBreakdown.period?.daysInMonth})</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-violet-50 border border-violet-100">
              <p className="text-lg font-bold text-violet-700">₹{salaryBreakdown.salary?.perMinuteRate?.toFixed(4)}</p>
              <p className="text-[10px] text-violet-600 font-medium">Per Minute</p>
            </div>
          </div>

          {/* Attendance summary */}
          <div className="grid grid-cols-3 md:grid-cols-9 gap-2 px-6 py-3 border-b bg-slate-50 text-center text-[10px]">
            <div><span className="font-bold text-slate-700 text-sm">{salaryBreakdown.attendanceSummary?.workingDays}</span><br/>Working Days</div>
            <div><span className="font-bold text-emerald-600 text-sm">{salaryBreakdown.attendanceSummary?.presentDays}</span><br/>Present</div>
            <div><span className="font-bold text-violet-600 text-sm">{salaryBreakdown.attendanceSummary?.leaveDays}</span><br/>Paid Leave</div>
            <div><span className="font-bold text-rose-600 text-sm">{salaryBreakdown.attendanceSummary?.absentDaysCount}</span><br/>Absent</div>
            <div><span className="font-bold text-amber-600 text-sm">{salaryBreakdown.attendanceSummary?.lateDays}</span><br/>Late Days</div>
            <div><span className="font-bold text-blue-600 text-sm">{salaryBreakdown.attendanceSummary?.otMinutes}</span><br/>OT min</div>
            <div><span className="font-bold text-orange-600 text-sm">{salaryBreakdown.attendanceSummary?.halfDayCount}</span><br/>Half Days</div>
            <div><span className="font-bold text-rose-600 text-sm">{salaryBreakdown.attendanceSummary?.excessBreakMinutes || 0}</span><br/>Excess Break min</div>
            <div><span className="font-bold text-rose-700 text-sm">₹{salaryBreakdown.deductions?.excessBreakPenalty || 0}</span><br/>Break Penalty</div>
          </div>

          {/* Deduction breakdown */}
          <div className="px-6 py-4 border-b">
            <h3 className="text-sm font-bold text-slate-700 mb-2">Deduction Breakdown</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>Late Deduction</span><span className="font-semibold text-rose-600">₹{salaryBreakdown.deductions?.lateDeduction}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>Half-Day / Shortfall</span><span className="font-semibold text-rose-600">₹{salaryBreakdown.deductions?.halfDayShortfallDeduction}</span></div>
              <div className="flex justify-between p-2 bg-rose-50 rounded"><span>Excess Break ({salaryBreakdown.attendanceSummary?.excessBreakMinutes || 0} min × ₹{salaryBreakdown.attendanceSummary?.excessBreakDeductionPerMinute || 0}/min)</span><span className="font-semibold text-rose-700">₹{salaryBreakdown.deductions?.excessBreakPenalty || 0}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>Absent LOP (Σ X={salaryBreakdown.attendanceSummary?.absentPenaltyUnits})</span><span className="font-semibold text-rose-600">₹{salaryBreakdown.deductions?.absentLopAmount}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>PF</span><span className="font-semibold text-slate-600">₹{salaryBreakdown.deductions?.pf}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>Professional Tax</span><span className="font-semibold text-slate-600">₹{salaryBreakdown.deductions?.professionalTax}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>TDS</span><span className="font-semibold text-slate-600">₹{salaryBreakdown.deductions?.tds}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>Other Deductions</span><span className="font-semibold text-slate-600">₹{salaryBreakdown.deductions?.otherDeductions}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>Loan Installment</span><span className="font-semibold text-rose-600">₹{salaryBreakdown.deductions?.loanDeduction}</span></div>
              <div className="flex justify-between p-2 bg-slate-50 rounded"><span>Manual Adjustment</span><span className="font-semibold text-rose-600">₹{salaryBreakdown.deductions?.manualAdjustment}</span></div>
            </div>
          </div>

          {/* Formulas */}
          <div className="px-6 py-3 border-b bg-indigo-50">
            <h3 className="text-[11px] font-bold text-indigo-700 uppercase mb-1">Calculation Formulas</h3>
            <div className="space-y-1 text-[11px] text-indigo-600 font-mono">
              <p>{salaryBreakdown.formulas?.late}</p>
              <p>{salaryBreakdown.formulas?.absent}</p>
              <p>{salaryBreakdown.formulas?.halfDay}</p>
              <p>{salaryBreakdown.formulas?.break}</p>
              <p className="font-bold">{salaryBreakdown.formulas?.net}</p>
            </div>
          </div>

          {/* Day-wise table */}
          <div className="px-6 py-4">
            <h3 className="text-sm font-bold text-slate-700 mb-2">Day-Wise Detail</h3>
            <div className="overflow-x-auto">
              <table className="min-w-[1350px] w-full text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Date</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Day</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Status</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">In</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Out</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Worked / Required</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Break observed / completed</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Excess / Penalty</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Late</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Paid OT</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Offset OT</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">X</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Day Deduction</th>
                    <th className="px-2 py-2 text-left font-medium text-slate-500">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(salaryBreakdown.days || []).map((d, i) => {
                    let bg = '';
                    if (d.isHoliday || d.status === 'Holiday') bg = 'bg-red-50/50';
                    else if (d.isWeeklyOff) bg = 'bg-blue-50/50';
                    else if (d.status === 'Absent') bg = 'bg-rose-50/50';
                    else if (d.status === 'Leave') bg = 'bg-violet-50/50';
                    else if (d.status === 'Late') bg = 'bg-amber-50/50';
                    return (
                      <tr key={i} className={bg}>
                        <td className="px-2 py-1.5">{d.date}</td>
                        <td className="px-2 py-1.5">{d.dow}</td>
                        <td className="px-2 py-1.5">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            d.status === 'Present' ? 'bg-emerald-100 text-emerald-700' :
                            d.status === 'Late' ? 'bg-amber-100 text-amber-700' :
                            d.status === 'Absent' ? 'bg-rose-100 text-rose-700' :
                            d.status === 'Leave' ? 'bg-violet-100 text-violet-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>{d.status}</span>
                          {d.leaveType && <span className="ml-1 text-[9px] text-slate-400">{d.leaveType}</span>}
                        </td>
                        <td className="px-2 py-1.5 text-emerald-600">{d.punchIn || '—'}</td>
                        <td className="px-2 py-1.5 text-rose-600">{d.punchOut || '—'}</td>
                        <td className="px-2 py-1.5">{d.workedMinutes != null ? `${d.workedMinutes}m / ${d.requiredMinutes || 0}m` : '—'}</td>
                        <td className="px-2 py-1.5 text-slate-600">{`${d.observedBreakMinutes || 0}m / ${d.completedActualBreakMinutes || 0}m`}</td>
                        <td className="px-2 py-1.5 text-rose-600 font-semibold">{d.excessBreakMinutes > 0 ? `${d.excessBreakMinutes}m / ₹${d.breakPenalty || 0}` : '—'}</td>
                        <td className="px-2 py-1.5 text-amber-600">{d.lateMinutes > 0 ? d.lateMinutes + 'm' : '—'}</td>
                        <td className="px-2 py-1.5 text-emerald-600">{d.paidOtMinutes > 0 ? `${d.paidOtMinutes}m / ₹${d.otAmount || 0}` : '—'}</td>
                        <td className="px-2 py-1.5 text-blue-600">{d.offsetOtMinutes > 0 ? `${d.offsetOtMinutes}m` : '—'}</td>
                        <td className="px-2 py-1.5 text-rose-600 font-semibold">{d.absentMultiplier != null ? d.absentMultiplier + '×' : '—'}</td>
                        <td className="px-2 py-1.5 text-rose-600 font-semibold">{d.estimatedDayDeduction > 0 ? `₹${d.estimatedDayDeduction}` : '—'}</td>
                        <td className="px-2 py-1.5 text-slate-500 max-w-[300px]" title={d.note}>{d.note || ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
