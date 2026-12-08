import { useState, useEffect } from 'react';
import {
  MapPin, Users, Calendar, Clock, Route as RouteIcon, Zap, RefreshCw,
  Plus, Edit, Trash2, Eye, ChevronRight, Check, X, Search, Filter,
  Navigation, ArrowRight
} from 'lucide-react';
import apiService from '../services/api';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtTime = (d) =>
  d ? new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '—';
const getDuration = (start, end) => {
  if (!start || !end) return null;
  const mins = Math.round((new Date(end) - new Date(start)) / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
};
const getInitials = (name = '') =>
  name.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('');
const getDayName = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { weekday: 'short' });
};
const getFullDayName = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
};

// ── Config ────────────────────────────────────────────────────────────────────
const COLORS = { primary: '#27187E', success: '#1D9E75', warning: '#E8A020', error: '#E24B4A' };

const STATUS_CFG = {
  draft:     { color: 'text-slate-600',   bg: 'bg-slate-100',   border: 'border-slate-200',   dot: 'bg-slate-400',   label: 'Draft' },
  active:    { color: 'text-[#27187E]',   bg: 'bg-indigo-50',   border: 'border-indigo-200',  dot: 'bg-[#27187E]',   label: 'Active' },
  completed: { color: 'text-[#1D9E75]',   bg: 'bg-emerald-50',  border: 'border-emerald-200', dot: 'bg-[#1D9E75]',   label: 'Completed' },
  cancelled: { color: 'text-[#E24B4A]',   bg: 'bg-red-50',      border: 'border-red-200',     dot: 'bg-[#E24B4A]',   label: 'Cancelled' },
};

const VISIT_CFG = {
  visited: { color: 'text-[#1D9E75]', bg: 'bg-emerald-50', border: 'border-emerald-200', label: 'Visited' },
  skipped: { color: 'text-[#E24B4A]', bg: 'bg-red-50',     border: 'border-red-200',     label: 'Skipped' },
  pending: { color: 'text-[#E8A020]', bg: 'bg-amber-50',   border: 'border-amber-200',   label: 'Pending' },
};

// ── Sub-components ────────────────────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const cfg = STATUS_CFG[status] || STATUS_CFG.draft;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};

const VisitBadge = ({ status }) => {
  const cfg = VISIT_CFG[status] || VISIT_CFG.pending;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
      {cfg.label}
    </span>
  );
};

const Loader = ({ text = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-3">
    <RefreshCw size={24} className="text-[#27187E] animate-spin" />
    <p className="text-sm text-gray-500 font-medium">{text}</p>
  </div>
);

const EmptyState = ({ icon: Icon, title, subtitle }) => (
  <div className="flex flex-col items-center justify-center py-16 gap-3">
    <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
      <Icon size={24} className="text-gray-400" />
    </div>
    <p className="text-sm font-semibold text-gray-500">{title}</p>
    {subtitle && <p className="text-xs text-gray-400">{subtitle}</p>}
  </div>
);

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════
const RoutePlanManagement = () => {
  // ── Tab state ─────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('plans');

  // ── Route Plans tab state ─────────────────────────────────────────────────
  const [routePlans, setRoutePlans] = useState([]);
  const [salesExecutives, setSalesExecutives] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ salesExecutive: '', status: '', startDate: '', endDate: '' });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [detailPlan, setDetailPlan] = useState(null);

  // ── Create Plan tab state ─────────────────────────────────────────────────
  const [createMode, setCreateMode] = useState('route'); // 'route' | 'se'
  const [routes, setRoutes] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [routeDealers, setRouteDealers] = useState([]);
  const [routeDealersLoading, setRouteDealersLoading] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [createDate, setCreateDate] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createSuccess, setCreateSuccess] = useState('');

  // SE mode state
  const [dealers, setDealers] = useState([]);
  const [selectedSE, setSelectedSE] = useState('');
  const [selectedDealers, setSelectedDealers] = useState([]);
  const [seDate, setSeDate] = useState('');
  const [seRemarks, setSeRemarks] = useState('');

  // ── Auto Generate tab state ───────────────────────────────────────────────
  const [autoRoute, setAutoRoute] = useState(null);
  const [autoStartDate, setAutoStartDate] = useState('');
  const [autoEndDate, setAutoEndDate] = useState('');
  const [autoSkipExisting, setAutoSkipExisting] = useState(true);
  const [autoPreview, setAutoPreview] = useState([]);
  const [autoGenerating, setAutoGenerating] = useState(false);
  const [autoResult, setAutoResult] = useState(null);

  // ── Edit modal state ──────────────────────────────────────────────────────
  const [editPlan, setEditPlan] = useState(null);
  const [editFormData, setEditFormData] = useState({ salesExecutive: '', date: '', dealers: [], remarks: '' });
  const [editDealers, setEditDealers] = useState([]);

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => { fetchRoutePlans(); }, [filters, pagination.page]);
  useEffect(() => { fetchSalesExecutives(); fetchRoutes(); }, []);

  // ── API calls ─────────────────────────────────────────────────────────────
  const fetchRoutePlans = async () => {
    try {
      setLoading(true);
      const response = await apiService.getRoutePlans({ ...filters, page: pagination.page, limit: pagination.limit });
      if (response.success) {
        setRoutePlans(response.routePlans || []);
        setPagination(prev => ({ ...prev, total: response.pagination?.total || 0, totalPages: response.pagination?.pages || 0 }));
      }
    } catch (error) {
      console.error('Failed to fetch route plans:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSalesExecutives = async () => {
    try {
      const response = await apiService.getUsers({ role: 'sales_executive' });
      if (response.success) setSalesExecutives(response.users || []);
    } catch (error) {
      console.error('Failed to fetch SEs:', error);
    }
  };

  const fetchRoutes = async () => {
    try {
      const response = await apiService.getRoutes({});
      if (response.success) setRoutes(response.routes || []);
    } catch (error) {
      console.error('Failed to fetch routes:', error);
    }
  };

  const fetchRouteDealers = async (routeId) => {
    try {
      setRouteDealersLoading(true);
      const response = await apiService.get(`/se/route-plan/admin/route-dealers/${routeId}`);
      if (response.success) {
        setRouteDealers(response.dealers || []);
      }
    } catch (error) {
      console.error('Failed to fetch route dealers:', error);
    } finally {
      setRouteDealersLoading(false);
    }
  };

  const fetchDealersBySE = async (seId) => {
    try {
      const se = salesExecutives.find(s => (s._id || s.id) === seId);
      const seRegionIds = (se?.assignedRegions || []).map(r => typeof r === 'object' ? (r._id || r).toString() : r.toString());
      const response = await apiService.getDealers({ limit: 1000, isActive: true });
      if (response.success) {
        const allDealers = response.dealers || [];
        if (seRegionIds.length === 0) { setDealers(allDealers); return; }
        const filtered = allDealers.filter(dealer => {
          const dealerRegion = dealer.regionId ? (typeof dealer.regionId === 'object' ? (dealer.regionId._id || dealer.regionId).toString() : dealer.regionId.toString()) : null;
          return dealerRegion && seRegionIds.includes(dealerRegion);
        });
        setDealers(filtered);
      }
    } catch (error) {
      console.error('Failed to fetch dealers:', error);
    }
  };

  const handleOptimizeOrder = async () => {
    if (!selectedRoute) return;
    try {
      setOptimizing(true);
      const response = await apiService.post('/se/route-plan/admin/optimize-order', { routeId: selectedRoute._id });
      if (response.success) {
        setRouteDealers(response.dealers || []);
      }
    } catch (error) {
      console.error('Failed to optimize order:', error);
      alert(error.response?.data?.message || 'Failed to optimize dealer order');
    } finally {
      setOptimizing(false);
    }
  };

  const handleCreateByRoute = async () => {
    if (!selectedRoute || !createDate) return;
    try {
      setCreateLoading(true);
      const data = {
        salesExecutive: selectedRoute.salesExecutive?._id || selectedRoute.salesExecutive,
        date: createDate,
        dealers: routeDealers.map((d, idx) => ({ dealer: d._id, visitOrder: d.visitOrder || idx + 1 })),
        remarks: `Auto-created from route: ${selectedRoute.name}`
      };
      const response = await apiService.createRoutePlan(data);
      if (response.success) {
        setCreateSuccess('Route plan created successfully!');
        setTimeout(() => setCreateSuccess(''), 4000);
        setCreateDate('');
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to create route plan');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleCreateBySE = async () => {
    if (!selectedSE || !seDate || selectedDealers.length === 0) return;
    try {
      setCreateLoading(true);
      const data = {
        salesExecutive: selectedSE,
        date: seDate,
        dealers: selectedDealers.map((id, idx) => ({ dealer: id, visitOrder: idx + 1 })),
        remarks: seRemarks
      };
      const response = await apiService.createRoutePlan(data);
      if (response.success) {
        setCreateSuccess('Route plan created successfully!');
        setTimeout(() => setCreateSuccess(''), 4000);
        setSelectedDealers([]);
        setSeDate('');
        setSeRemarks('');
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to create route plan');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleAutoGenerate = async () => {
    if (!autoRoute || !autoStartDate || !autoEndDate) return;
    try {
      setAutoGenerating(true);
      const response = await apiService.post('/se/route-plan/admin/auto-generate', {
        routeId: autoRoute._id,
        startDate: autoStartDate,
        endDate: autoEndDate,
        skipExisting: autoSkipExisting
      });
      if (response.success) {
        setAutoResult(response.data || response);
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to auto-generate plans');
    } finally {
      setAutoGenerating(false);
    }
  };

  const handleDeletePlan = async (planId) => {
    if (!window.confirm('Are you sure you want to delete this route plan?')) return;
    try {
      const response = await apiService.deleteRoutePlan(planId);
      if (response.success) fetchRoutePlans();
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to delete route plan');
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editPlan) return;
    try {
      setLoading(true);
      const response = await apiService.updateRoutePlan(editPlan._id, editFormData);
      if (response.success) {
        setEditPlan(null);
        fetchRoutePlans();
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to update route plan');
    } finally {
      setLoading(false);
    }
  };

  const openEditModal = (plan) => {
    setEditPlan(plan);
    const seId = plan.salesExecutive?._id || plan.salesExecutive?.id;
    setEditFormData({
      salesExecutive: seId,
      date: new Date(plan.date).toISOString().split('T')[0],
      dealers: plan.dealers.map(d => ({ dealer: d.dealer?._id || d.dealer?.id || d.dealer, visitOrder: d.visitOrder })),
      remarks: plan.remarks || ''
    });
    fetchDealersBySE(seId).then(() => setEditDealers(dealers));
  };

  // ── Auto-generate preview calculation ─────────────────────────────────────
  const computeAutoPreview = () => {
    if (!autoRoute || !autoStartDate || !autoEndDate) return [];
    const visitDays = (autoRoute.visitDays || []).map(d => d.toLowerCase());
    const dayMap = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
    const start = new Date(autoStartDate);
    const end = new Date(autoEndDate);
    const dates = [];
    const current = new Date(start);
    while (current <= end) {
      const dayName = current.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
      if (visitDays.includes(dayName)) {
        dates.push(new Date(current));
      }
      current.setDate(current.getDate() + 1);
    }
    return dates;
  };

  useEffect(() => {
    setAutoPreview(computeAutoPreview());
  }, [autoRoute, autoStartDate, autoEndDate]);

  // ── Derived stats ─────────────────────────────────────────────────────────
  const totalPlans = pagination.total || routePlans.length;
  const activePlans = routePlans.filter(p => p.status === 'active').length;
  const completedPlans = routePlans.filter(p => p.status === 'completed').length;

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ══════════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-slate-50">

      {/* ── Page Header ── */}
      <div className="bg-white border-b border-gray-200 px-6 py-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#27187E] flex items-center justify-center shadow-sm">
              <RouteIcon size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-gray-900 leading-tight">Route Plan Management</h1>
              <p className="text-sm text-gray-500">Assign, track, and auto-generate daily routes</p>
            </div>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex items-center gap-1 mt-4">
          {[
            { key: 'plans', label: 'Route Plans', icon: RouteIcon },
            { key: 'create', label: 'Create Plan', icon: Plus },
            { key: 'auto', label: 'Auto Generate', icon: Zap },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                  isActive
                    ? 'bg-[#27187E] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon size={15} />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-6 py-5 space-y-5">

        {/* ══════════════════════════════════════════════════════════════════
            TAB 1: ROUTE PLANS LIST
        ══════════════════════════════════════════════════════════════════ */}
        {activeTab === 'plans' && (
          <>
            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Total Plans', value: totalPlans, color: 'text-[#27187E]', bg: 'bg-indigo-50', border: 'border-indigo-200', icon: RouteIcon },
                { label: 'Active', value: activePlans, color: 'text-[#E8A020]', bg: 'bg-amber-50', border: 'border-amber-200', icon: Clock },
                { label: 'Completed', value: completedPlans, color: 'text-[#1D9E75]', bg: 'bg-emerald-50', border: 'border-emerald-200', icon: Check },
                { label: 'Executives', value: salesExecutives.length, color: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200', icon: Users },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.label} className={`rounded-2xl border ${s.border} ${s.bg} p-4 flex items-center gap-3`}>
                    <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-sm flex-shrink-0">
                      <Icon size={16} className={s.color} />
                    </div>
                    <div>
                      <p className={`text-2xl font-extrabold ${s.color} leading-none`}>{s.value}</p>
                      <p className="text-xs text-gray-500 mt-0.5 font-medium">{s.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Filters + Table */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
              {/* Filter Row */}
              <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap gap-3 items-center">
                <select
                  value={filters.salesExecutive}
                  onChange={e => setFilters(f => ({ ...f, salesExecutive: e.target.value }))}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50 text-gray-700 min-w-[160px]"
                >
                  <option value="">All Executives</option>
                  {salesExecutives.map(se => (
                    <option key={se._id || se.id} value={se._id || se.id}>{se.name || se.username}</option>
                  ))}
                </select>

                <select
                  value={filters.status}
                  onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50 text-gray-700 min-w-[130px]"
                >
                  <option value="">All Statuses</option>
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                <input
                  type="date"
                  value={filters.startDate}
                  onChange={e => setFilters(f => ({ ...f, startDate: e.target.value }))}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50 text-gray-700"
                  placeholder="Start Date"
                />
                <input
                  type="date"
                  value={filters.endDate}
                  onChange={e => setFilters(f => ({ ...f, endDate: e.target.value }))}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50 text-gray-700"
                  placeholder="End Date"
                />

                <button
                  onClick={fetchRoutePlans}
                  disabled={loading}
                  className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
                  title="Refresh"
                >
                  <RefreshCw size={15} className={`text-gray-500 ${loading ? 'animate-spin' : ''}`} />
                </button>

                {(filters.salesExecutive || filters.status || filters.startDate || filters.endDate) && (
                  <button
                    onClick={() => setFilters({ salesExecutive: '', status: '', startDate: '', endDate: '' })}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#E24B4A] hover:bg-red-50 rounded-xl border border-red-200 transition-colors"
                  >
                    <X size={12} /> Clear
                  </button>
                )}
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Date</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Sales Executive</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Dealers</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Progress</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="text-left px-4 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Timeline</th>
                      <th className="text-right px-5 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {loading ? (
                      <tr><td colSpan={7}><Loader text="Loading route plans..." /></td></tr>
                    ) : routePlans.length === 0 ? (
                      <tr><td colSpan={7}><EmptyState icon={RouteIcon} title="No route plans found" subtitle="Try adjusting filters or create a new plan" /></td></tr>
                    ) : (
                      routePlans.map((plan) => {
                        const seName = plan.salesExecutive?.name || plan.salesExecutive?.username || '—';
                        const totalDealers = plan.dealers?.length || 0;
                        const visited = plan.dealers?.filter(d => d.status === 'visited').length || 0;
                        const skipped = plan.dealers?.filter(d => d.status === 'skipped').length || 0;
                        const pending = totalDealers - visited - skipped;
                        const progressPct = totalDealers > 0 ? Math.round((visited / totalDealers) * 100) : 0;

                        return (
                          <tr key={plan._id} className="hover:bg-gray-50/60 transition-colors">
                            <td className="px-5 py-4">
                              <p className="font-bold text-gray-900 text-sm">{fmtDate(plan.date)}</p>
                              <p className="text-xs text-gray-400 mt-0.5">{getDayName(plan.date)}</p>
                            </td>
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-[#27187E] flex items-center justify-center flex-shrink-0">
                                  <span className="text-white text-xs font-bold">{getInitials(seName)}</span>
                                </div>
                                <div>
                                  <p className="font-semibold text-gray-900 text-sm">{seName}</p>
                                  {plan.salesExecutive?.phone && <p className="text-xs text-gray-400">{plan.salesExecutive.phone}</p>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <span className="text-sm font-bold text-gray-900">{totalDealers}</span>
                              <span className="text-xs text-gray-400 ml-1">dealers</span>
                            </td>
                            <td className="px-4 py-4">
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="text-[#1D9E75] font-bold">{visited}V</span>
                                  <span className="text-[#E8A020] font-bold">{pending}P</span>
                                  {skipped > 0 && <span className="text-[#E24B4A] font-bold">{skipped}S</span>}
                                </div>
                                <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                  <div className="h-full bg-[#1D9E75] rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-4"><StatusBadge status={plan.status} /></td>
                            <td className="px-4 py-4">
                              {plan.startTime ? (
                                <div className="space-y-0.5">
                                  <p className="text-xs text-gray-600 flex items-center gap-1">
                                    <Clock size={11} className="text-[#27187E]" /> {fmtTime(plan.startTime)}
                                  </p>
                                  {plan.endTime && (
                                    <p className="text-xs text-[#1D9E75] font-semibold">{getDuration(plan.startTime, plan.endTime)}</p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-gray-400">Not started</span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => setDetailPlan(plan)}
                                  className="p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#27187E] transition-colors"
                                  title="View Details"
                                >
                                  <Eye size={14} />
                                </button>
                                {plan.status === 'draft' && (
                                  <>
                                    <button
                                      onClick={() => openEditModal(plan)}
                                      className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#E8A020] transition-colors"
                                      title="Edit"
                                    >
                                      <Edit size={14} />
                                    </button>
                                    <button
                                      onClick={() => handleDeletePlan(plan._id)}
                                      className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-[#E24B4A] transition-colors"
                                      title="Delete"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="px-5 py-4 border-t border-gray-100 flex items-center justify-between">
                  <p className="text-xs text-gray-500">
                    Page <span className="font-bold text-gray-700">{pagination.page}</span> of{' '}
                    <span className="font-bold text-gray-700">{pagination.totalPages}</span>
                    {' '}· {pagination.total} total
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setPagination(p => ({ ...p, page: Math.max(1, p.page - 1) }))}
                      disabled={pagination.page <= 1}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Prev
                    </button>
                    <button
                      onClick={() => setPagination(p => ({ ...p, page: Math.min(p.totalPages, p.page + 1) }))}
                      disabled={pagination.page >= pagination.totalPages}
                      className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            TAB 2: CREATE PLAN
        ══════════════════════════════════════════════════════════════════ */}
        {activeTab === 'create' && (
          <div className="space-y-5">
            {/* Success message */}
            {createSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 flex items-center gap-3">
                <Check size={18} className="text-[#1D9E75]" />
                <p className="text-sm font-bold text-[#1D9E75]">{createSuccess}</p>
              </div>
            )}

            {/* Mode Toggle */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Creation Mode</p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCreateMode('route')}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    createMode === 'route' ? 'bg-[#27187E] text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <RouteIcon size={15} /> By Route
                </button>
                <button
                  onClick={() => setCreateMode('se')}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${
                    createMode === 'se' ? 'bg-[#27187E] text-white shadow-sm' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  <Users size={15} /> By SE
                </button>
              </div>
            </div>

            {/* ── By Route Mode ── */}
            {createMode === 'route' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Left: Route Selection */}
                <div className="lg:col-span-1 space-y-4">
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Select Route</p>
                    <select
                      value={selectedRoute?._id || ''}
                      onChange={(e) => {
                        const route = routes.find(r => r._id === e.target.value);
                        setSelectedRoute(route || null);
                        if (route) fetchRouteDealers(route._id);
                        else setRouteDealers([]);
                      }}
                      className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                    >
                      <option value="">Choose a route...</option>
                      {routes.map(r => (
                        <option key={r._id} value={r._id}>{r.name} ({r.code})</option>
                      ))}
                    </select>

                    {/* Route Info Card */}
                    {selectedRoute && (
                      <div className="mt-4 space-y-3">
                        <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 space-y-2">
                          <div className="flex items-center gap-2">
                            <RouteIcon size={14} className="text-[#27187E]" />
                            <p className="text-sm font-bold text-[#27187E]">{selectedRoute.name}</p>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <p className="text-gray-500">SE</p>
                              <p className="font-semibold text-gray-800">{selectedRoute.salesExecutive?.name || '—'}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Priority</p>
                              <p className="font-semibold text-gray-800 capitalize">{selectedRoute.priority || '—'}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Visit Days</p>
                              <p className="font-semibold text-gray-800">{(selectedRoute.visitDays || []).join(', ') || '—'}</p>
                            </div>
                            <div>
                              <p className="text-gray-500">Dealers</p>
                              <p className="font-semibold text-gray-800">{routeDealers.length}</p>
                            </div>
                          </div>
                        </div>

                        {/* Date picker */}
                        <div>
                          <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Plan Date</label>
                          <input
                            type="date"
                            value={createDate}
                            onChange={e => setCreateDate(e.target.value)}
                            className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={handleOptimizeOrder}
                            disabled={optimizing || routeDealers.length === 0}
                            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl text-sm font-bold bg-amber-50 text-[#E8A020] border border-amber-200 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                          >
                            <Navigation size={14} className={optimizing ? 'animate-spin' : ''} />
                            {optimizing ? 'Optimizing...' : 'Optimize Order'}
                          </button>
                          <button
                            onClick={handleCreateByRoute}
                            disabled={createLoading || !createDate || routeDealers.length === 0}
                            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl text-sm font-bold bg-[#27187E] text-white hover:bg-[#1f1366] disabled:opacity-50 transition-colors shadow-sm"
                          >
                            <Plus size={14} />
                            {createLoading ? 'Creating...' : 'Create Plan'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Dealer List */}
                <div className="lg:col-span-2">
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                      <p className="text-sm font-bold text-gray-900">Dealers on Route</p>
                      <span className="text-xs font-bold text-[#27187E] bg-indigo-50 px-2.5 py-1 rounded-full">
                        {routeDealers.length} dealers
                      </span>
                    </div>
                    {routeDealersLoading ? (
                      <Loader text="Loading dealers..." />
                    ) : routeDealers.length === 0 ? (
                      <EmptyState icon={Users} title="No dealers" subtitle="Select a route to see its dealers" />
                    ) : (
                      <div className="divide-y divide-gray-50 max-h-[500px] overflow-y-auto">
                        {routeDealers.map((dealer, idx) => (
                          <div key={dealer._id} className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50/60">
                            <div className="w-7 h-7 rounded-lg bg-[#27187E]/10 flex items-center justify-center flex-shrink-0">
                              <span className="text-xs font-bold text-[#27187E]">{dealer.visitOrder || idx + 1}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-gray-900 truncate">{dealer.name}</p>
                              <p className="text-xs text-gray-400 truncate">{dealer.code} {dealer.address ? `· ${dealer.address}` : ''}</p>
                            </div>
                            <MapPin size={13} className="text-gray-300 flex-shrink-0" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ── By SE Mode ── */}
            {createMode === 'se' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Left: SE Selection */}
                <div className="lg:col-span-1 space-y-4">
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Select Sales Executive</p>
                    <select
                      value={selectedSE}
                      onChange={(e) => {
                        setSelectedSE(e.target.value);
                        setSelectedDealers([]);
                        if (e.target.value) fetchDealersBySE(e.target.value);
                        else setDealers([]);
                      }}
                      className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                    >
                      <option value="">Choose SE...</option>
                      {salesExecutives.map(se => (
                        <option key={se._id || se.id} value={se._id || se.id}>{se.name || se.username}</option>
                      ))}
                    </select>

                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Plan Date</label>
                      <input
                        type="date"
                        value={seDate}
                        onChange={e => setSeDate(e.target.value)}
                        className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Remarks</label>
                      <textarea
                        value={seRemarks}
                        onChange={e => setSeRemarks(e.target.value)}
                        rows={2}
                        className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50 resize-none"
                        placeholder="Optional remarks..."
                      />
                    </div>

                    <div className="pt-2">
                      <p className="text-xs text-gray-500 mb-2">
                        Selected: <span className="font-bold text-[#27187E]">{selectedDealers.length}</span> dealers
                      </p>
                      <button
                        onClick={handleCreateBySE}
                        disabled={createLoading || !selectedSE || !seDate || selectedDealers.length === 0}
                        className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl text-sm font-bold bg-[#27187E] text-white hover:bg-[#1f1366] disabled:opacity-50 transition-colors shadow-sm"
                      >
                        <Plus size={14} />
                        {createLoading ? 'Creating...' : 'Create Plan'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right: Dealer Selection */}
                <div className="lg:col-span-2">
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                      <p className="text-sm font-bold text-gray-900">Select Dealers</p>
                      {dealers.length > 0 && (
                        <button
                          onClick={() => {
                            if (selectedDealers.length === dealers.length) setSelectedDealers([]);
                            else setSelectedDealers(dealers.map(d => d._id || d.id));
                          }}
                          className="text-xs font-bold text-[#27187E] hover:underline"
                        >
                          {selectedDealers.length === dealers.length ? 'Deselect All' : 'Select All'}
                        </button>
                      )}
                    </div>
                    {dealers.length === 0 ? (
                      <EmptyState icon={Users} title="No dealers" subtitle="Select an SE to see available dealers" />
                    ) : (
                      <div className="divide-y divide-gray-50 max-h-[500px] overflow-y-auto">
                        {dealers.map((dealer) => {
                          const dealerId = dealer._id || dealer.id;
                          const isSelected = selectedDealers.includes(dealerId);
                          return (
                            <div
                              key={dealerId}
                              onClick={() => {
                                if (isSelected) setSelectedDealers(prev => prev.filter(id => id !== dealerId));
                                else setSelectedDealers(prev => [...prev, dealerId]);
                              }}
                              className={`px-5 py-3 flex items-center gap-3 cursor-pointer transition-colors ${isSelected ? 'bg-indigo-50/60' : 'hover:bg-gray-50/60'}`}
                            >
                              <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                                isSelected ? 'bg-[#27187E] border-[#27187E]' : 'border-gray-300'
                              }`}>
                                {isSelected && <Check size={12} className="text-white" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-900 truncate">{dealer.name || dealer.firmName}</p>
                                <p className="text-xs text-gray-400 truncate">{dealer.code} {dealer.city ? `· ${dealer.city}` : ''}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            TAB 3: AUTO GENERATE
        ══════════════════════════════════════════════════════════════════ */}
        {activeTab === 'auto' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Left: Configuration */}
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
                <div className="flex items-center gap-2 mb-1">
                  <Zap size={16} className="text-[#E8A020]" />
                  <p className="text-sm font-bold text-gray-900">Auto Generate Plans</p>
                </div>
                <p className="text-xs text-gray-500">Automatically create route plans for all visit days within a date range.</p>

                {/* Route Selection */}
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Route</label>
                  <select
                    value={autoRoute?._id || ''}
                    onChange={(e) => {
                      const route = routes.find(r => r._id === e.target.value);
                      setAutoRoute(route || null);
                      setAutoResult(null);
                    }}
                    className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                  >
                    <option value="">Choose a route...</option>
                    {routes.map(r => (
                      <option key={r._id} value={r._id}>{r.name} ({r.code})</option>
                    ))}
                  </select>
                </div>

                {/* Route Info */}
                {autoRoute && (
                  <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      <RouteIcon size={14} className="text-[#27187E]" />
                      <p className="text-sm font-bold text-[#27187E]">{autoRoute.name}</p>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-gray-500">SE</p>
                        <p className="font-semibold text-gray-800">{autoRoute.salesExecutive?.name || '—'}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Visit Days</p>
                        <p className="font-semibold text-gray-800">{(autoRoute.visitDays || []).map(d => d.slice(0, 3)).join(', ') || '—'}</p>
                      </div>
                      <div>
                        <p className="text-gray-500">Duration</p>
                        <p className="font-semibold text-gray-800">{autoRoute.estimatedDuration || '—'}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Date Range */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Start Date</label>
                    <input
                      type="date"
                      value={autoStartDate}
                      onChange={e => { setAutoStartDate(e.target.value); setAutoResult(null); }}
                      className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">End Date</label>
                    <input
                      type="date"
                      value={autoEndDate}
                      onChange={e => { setAutoEndDate(e.target.value); setAutoResult(null); }}
                      className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                    />
                  </div>
                </div>

                {/* Skip existing toggle */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setAutoSkipExisting(!autoSkipExisting)}
                    className={`w-10 h-5 rounded-full transition-colors relative ${autoSkipExisting ? 'bg-[#1D9E75]' : 'bg-gray-300'}`}
                  >
                    <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${autoSkipExisting ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </button>
                  <span className="text-sm text-gray-700">Skip dates with existing plans</span>
                </div>

                {/* Generate Button */}
                <button
                  onClick={handleAutoGenerate}
                  disabled={autoGenerating || !autoRoute || !autoStartDate || !autoEndDate}
                  className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl text-sm font-bold bg-[#27187E] text-white hover:bg-[#1f1366] disabled:opacity-50 transition-colors shadow-sm"
                >
                  <Zap size={15} className={autoGenerating ? 'animate-pulse' : ''} />
                  {autoGenerating ? 'Generating...' : 'Generate Plans'}
                </button>
              </div>
            </div>

            {/* Right: Preview & Results */}
            <div className="space-y-4">
              {/* Preview */}
              {autoPreview.length > 0 && !autoResult && (
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-bold text-gray-900">Preview</p>
                    <span className="text-xs font-bold text-[#27187E] bg-indigo-50 px-2.5 py-1 rounded-full">
                      {autoPreview.length} plans
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-3">
                    Plans will be created on these dates based on visit days ({(autoRoute?.visitDays || []).join(', ')}):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {autoPreview.map((date, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs font-semibold text-[#27187E]">
                        <Calendar size={11} />
                        {getFullDayName(date)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Result */}
              {autoResult && (
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Check size={18} className="text-[#1D9E75]" />
                    <p className="text-sm font-bold text-[#1D9E75]">Generation Complete</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
                      <p className="text-2xl font-extrabold text-[#1D9E75]">{autoResult.created || 0}</p>
                      <p className="text-xs text-gray-600 font-medium mt-1">Plans Created</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-center">
                      <p className="text-2xl font-extrabold text-[#E8A020]">{autoResult.skipped || 0}</p>
                      <p className="text-xs text-gray-600 font-medium mt-1">Skipped</p>
                    </div>
                  </div>

                  {autoResult.totalDealersPerPlan && (
                    <p className="text-xs text-gray-500">
                      Each plan includes <span className="font-bold text-gray-700">{autoResult.totalDealersPerPlan}</span> dealers
                    </p>
                  )}

                  {autoResult.skippedDates && autoResult.skippedDates.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Skipped Dates</p>
                      <div className="flex flex-wrap gap-1.5">
                        {autoResult.skippedDates.map((d, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-[#E8A020]">
                            {fmtDate(d)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {autoResult.route && (
                    <p className="text-xs text-gray-400">Route: {autoResult.route.name || autoResult.route}</p>
                  )}

                  <button
                    onClick={() => { setAutoResult(null); setActiveTab('plans'); fetchRoutePlans(); }}
                    className="flex items-center gap-2 text-sm font-bold text-[#27187E] hover:underline"
                  >
                    View Plans <ArrowRight size={14} />
                  </button>
                </div>
              )}

              {/* Empty state */}
              {autoPreview.length === 0 && !autoResult && (
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
                  <EmptyState
                    icon={Calendar}
                    title="Configure to see preview"
                    subtitle="Select a route and date range to preview generated plans"
                  />
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          DETAIL MODAL
      ══════════════════════════════════════════════════════════════════════ */}
      {detailPlan && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm overflow-y-auto py-6 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl">
            {/* Header */}
            <div className="sticky top-0 z-10 bg-white rounded-t-2xl border-b border-gray-100 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#27187E] flex items-center justify-center">
                  <span className="text-white text-xs font-bold">
                    {getInitials(detailPlan.salesExecutive?.name || '')}
                  </span>
                </div>
                <div>
                  <p className="font-extrabold text-gray-900 text-base leading-tight">
                    {detailPlan.salesExecutive?.name || '—'}
                  </p>
                  <p className="text-xs text-gray-500">{fmtDate(detailPlan.date)} · {getDayName(detailPlan.date)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={detailPlan.status} />
                <button onClick={() => setDetailPlan(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {(() => {
                  const totalD = detailPlan.dealers?.length || 0;
                  const visitedD = detailPlan.dealers?.filter(d => d.status === 'visited').length || 0;
                  const skippedD = detailPlan.dealers?.filter(d => d.status === 'skipped').length || 0;
                  const pendingD = totalD - visitedD - skippedD;
                  return [
                    { label: 'Total', value: totalD, color: 'text-[#27187E]', bg: 'bg-indigo-50' },
                    { label: 'Visited', value: visitedD, color: 'text-[#1D9E75]', bg: 'bg-emerald-50' },
                    { label: 'Pending', value: pendingD, color: 'text-[#E8A020]', bg: 'bg-amber-50' },
                    { label: 'Skipped', value: skippedD, color: 'text-[#E24B4A]', bg: 'bg-red-50' },
                  ].map(s => (
                    <div key={s.label} className={`rounded-xl ${s.bg} p-3 text-center`}>
                      <p className={`text-xl font-extrabold ${s.color}`}>{s.value}</p>
                      <p className="text-xs text-gray-500 font-medium">{s.label}</p>
                    </div>
                  ));
                })()}
              </div>

              {/* Timeline info */}
              {detailPlan.startTime && (
                <div className="rounded-xl bg-[#27187E] text-white p-4 flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-indigo-300" />
                    <div>
                      <p className="text-xs text-indigo-300">Started</p>
                      <p className="text-sm font-bold">{fmtTime(detailPlan.startTime)}</p>
                    </div>
                  </div>
                  {detailPlan.endTime && (
                    <div className="flex items-center gap-2">
                      <Check size={14} className="text-indigo-300" />
                      <div>
                        <p className="text-xs text-indigo-300">Ended</p>
                        <p className="text-sm font-bold">{fmtTime(detailPlan.endTime)}</p>
                      </div>
                    </div>
                  )}
                  {detailPlan.totalDistance > 0 && (
                    <div className="flex items-center gap-2">
                      <Navigation size={14} className="text-indigo-300" />
                      <div>
                        <p className="text-xs text-indigo-300">Distance</p>
                        <p className="text-sm font-bold">{Number(detailPlan.totalDistance).toFixed(1)} km</p>
                      </div>
                    </div>
                  )}
                  {detailPlan.startTime && detailPlan.endTime && (
                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-indigo-300" />
                      <div>
                        <p className="text-xs text-indigo-300">Duration</p>
                        <p className="text-sm font-bold">{getDuration(detailPlan.startTime, detailPlan.endTime)}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Dealer List */}
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Dealer Visits</p>
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {(detailPlan.dealers || []).map((item, idx) => {
                    const dealer = item.dealer || {};
                    const vd = item.visitData || {};
                    return (
                      <div key={idx} className="p-3 rounded-xl border border-gray-100 hover:bg-gray-50/60">
                        <div className="flex items-center gap-3">
                          <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                            <span className="text-xs font-bold text-gray-600">{item.visitOrder || idx + 1}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">{dealer.name || '—'}</p>
                            <div className="flex items-center gap-2 text-xs text-gray-400">
                              {dealer.code && <span>{dealer.code}</span>}
                              {item.actualVisitTime && <span>· {fmtTime(item.actualVisitTime)}</span>}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {vd.orderTaken && (
                              <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-[#27187E] text-xs font-bold border border-indigo-200">
                                Order ₹{Number(vd.orderAmount || 0).toLocaleString('en-IN')}
                              </span>
                            )}
                            {vd.paymentReceived && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#1D9E75] text-xs font-bold border border-emerald-200">
                                Paid ₹{Number(vd.paymentAmount || 0).toLocaleString('en-IN')}
                              </span>
                            )}
                            <VisitBadge status={item.status} />
                          </div>
                        </div>
                        {/* Visit Notes / Remarks */}
                        {(item.remarks || vd.remarks) && (
                          <div className="mt-2 ml-10 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200">
                            <p className="text-xs text-amber-800">
                              <span className="font-bold">Note:</span> {item.remarks || vd.remarks}
                            </p>
                          </div>
                        )}
                        {/* Skip reason */}
                        {item.status === 'skipped' && (item.skipReason || item.remarks) && (
                          <div className="mt-2 ml-10 px-3 py-2 rounded-lg bg-red-50 border border-red-200">
                            <p className="text-xs text-red-700">
                              <span className="font-bold">Skip Reason:</span> {item.skipReason || item.remarks}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Remarks */}
              {detailPlan.remarks && (
                <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Remarks</p>
                  <p className="text-sm text-gray-700">{detailPlan.remarks}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          EDIT MODAL
      ══════════════════════════════════════════════════════════════════════ */}
      {editPlan && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-sm overflow-y-auto py-6 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <p className="text-base font-extrabold text-gray-900">Edit Route Plan</p>
              <button onClick={() => setEditPlan(null)} className="p-2 rounded-xl hover:bg-gray-100 text-gray-500 transition-colors">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Sales Executive</label>
                <select
                  value={editFormData.salesExecutive}
                  onChange={e => setEditFormData(prev => ({ ...prev, salesExecutive: e.target.value }))}
                  className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                >
                  <option value="">Select SE</option>
                  {salesExecutives.map(se => (
                    <option key={se._id || se.id} value={se._id || se.id}>{se.name || se.username}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Date</label>
                <input
                  type="date"
                  value={editFormData.date}
                  onChange={e => setEditFormData(prev => ({ ...prev, date: e.target.value }))}
                  className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">Remarks</label>
                <textarea
                  value={editFormData.remarks}
                  onChange={e => setEditFormData(prev => ({ ...prev, remarks: e.target.value }))}
                  rows={2}
                  className="mt-1 w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#27187E]/30 bg-gray-50 resize-none"
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-[#27187E] text-white hover:bg-[#1f1366] disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditPlan(null)}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RoutePlanManagement;
