import React, { useState, useEffect, useMemo } from 'react';
import {
  Truck,
  Eye,
  X,
  Phone,
  MapPin,
  Calendar,
  Package,
  Navigation,
} from 'lucide-react';
import apiService from '../services/api';
import { MAPS_URLS } from '../config/maps.config';
import useSelectedCompany from './hooks/useSelectedCompany';
import {
  DePageHeader,
  DeStatCard,
  DeStatusBadge,
  DeAlert,
  DeEmptyState,
  DeLoading,
  DePagination,
  DeFilterPanel,
  fmtAmt,
  fmtDate,
  fmtDateTime,
} from './components/de-ui';

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100';

const MyDeliveries = () => {
  const { company, withCompany } = useSelectedCompany();
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    deliveryExecutive: '',
    status: 'all',
    startDate: '',
    endDate: '',
    search: '',
  });
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [error, setError] = useState('');
  const [deliveryExecutives, setDeliveryExecutives] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, itemsPerPage: 20 });

  useEffect(() => {
    fetchDeliveryExecutives();
  }, []);

  useEffect(() => {
    fetchAssignments();
  }, [filters, pagination.page, company]);

  const fetchDeliveryExecutives = async () => {
    try {
      const response = await apiService.axios.get('/de/assignments/executives');
      if (response?.success && Array.isArray(response.data)) {
        setDeliveryExecutives(response.data);
      }
    } catch (e) {
      console.error('Error fetching executives:', e);
    }
  };

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      setError('');
      const params = withCompany({
        page: pagination.page,
        limit: pagination.itemsPerPage,
        ...(filters.deliveryExecutive && { deliveryExecutive: filters.deliveryExecutive }),
        ...(filters.status && filters.status !== 'all' && { status: filters.status }),
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.search && { search: filters.search }),
      });
      const response = await apiService.axios.get('/de/assignments/all', { params });
      if (response?.success) {
        setAssignments(response.data || []);
        setPagination((prev) => ({
          ...prev,
          pages: response.pagination?.pages || 1,
          total: response.pagination?.total || 0,
        }));
      }
    } catch (e) {
      console.error(e);
      setError('Failed to load delivery assignments');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleChangeDate = async (assignment) => {
    // Create a temporary date input to use browser's native date picker
    const input = document.createElement('input');
    input.type = 'date';
    input.value = new Date().toISOString().split('T')[0];
    input.style.position = 'fixed';
    input.style.top = '50%';
    input.style.left = '50%';
    input.style.transform = 'translate(-50%, -50%)';
    input.style.zIndex = '9999';
    input.style.padding = '12px 20px';
    input.style.fontSize = '16px';
    input.style.border = '2px solid #EF7F1B';
    input.style.borderRadius = '12px';
    input.style.outline = 'none';
    document.body.appendChild(input);
    input.focus();
    input.showPicker?.();

    input.addEventListener('change', async () => {
      const newDate = input.value;
      document.body.removeChild(input);
      if (!newDate) return;

      try {
        const response = await apiService.axios.put(`/de/assignments/assignment/${assignment._id}/change-date`, withCompany({ newDate }));
        if (response?.success) {
          setError('');
          fetchAssignments();
        } else {
          alert(response?.message || 'Failed to change date');
        }
      } catch (e) {
        alert(e.message || 'Failed to change date');
      }
    });

    input.addEventListener('blur', () => {
      setTimeout(() => { if (document.body.contains(input)) document.body.removeChild(input); }, 200);
    });
  };

  const handleReassign = async (assignment) => {
    const execName = window.prompt('Enter new executive name or select from list.\n\nCurrent: ' + (assignment.deliveryExecutive?.name || 'None'));
    if (!execName) return;

    // Find executive by name
    const exec = deliveryExecutives.find(e => e.name.toLowerCase().includes(execName.toLowerCase()));
    if (!exec) {
      alert('Executive not found. Available: ' + deliveryExecutives.map(e => e.name).join(', '));
      return;
    }

    if (!window.confirm(`Reassign order #${assignment.salesOrder?.orderNumber || ''} to ${exec.name}?`)) return;

    try {
      const response = await apiService.axios.put(`/de/assignments/${assignment._id}/reassign`, {
        newExecutiveId: exec._id,
        reason: 'Admin reassignment',
        ...withCompany({}),
      });
      if (response?.success) {
        setError('');
        fetchAssignments();
      } else {
        alert(response?.message || 'Failed to reassign');
      }
    } catch (e) {
      alert(e.message || 'Failed to reassign');
    }
  };

  const handleCancelAssignment = async (assignment) => {
    if (!window.confirm(`Cancel delivery for order #${assignment.salesOrder?.orderNumber || ''}?\n\nThis will put the order back in the unassigned pool.`)) return;

    try {
      const response = await apiService.axios.delete(`/de/assignments/assignment/${assignment._id}/cancel`, {
        params: withCompany({}),
      });
      if (response?.success) {
        setError('');
        fetchAssignments();
      } else {
        alert(response?.message || 'Failed to cancel');
      }
    } catch (e) {
      alert(e.message || 'Failed to cancel');
    }
  };

  const clearFilters = () => {
    setFilters({
      deliveryExecutive: '',
      status: 'all',
      startDate: '',
      endDate: '',
      search: '',
    });
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const stats = useMemo(() => {
    const counts = { assigned: 0, in_transit: 0, delivered: 0, failed: 0, other: 0 };
    assignments.forEach((a) => {
      if (counts[a.status] !== undefined) counts[a.status]++;
      else counts.other++;
    });
    const amount = assignments.reduce((s, a) => s + (a.salesOrder?.totalAmount || 0), 0);
    return { counts, amount, total: pagination.total };
  }, [assignments, pagination.total]);

  const DetailModal = () => {
    if (!detailOpen || !selectedAssignment) return null;
    const a = selectedAssignment;
    const order = a.salesOrder || {};
    const dealer = a.dealer || {};
    const exec = a.deliveryExecutive || {};
    const lat =
      a.deliveryLocation?.latitude ||
      a.salesOrder?.deliveryLatitude ||
      dealer.location?.coordinates?.lat;
    const lng =
      a.deliveryLocation?.longitude ||
      a.salesOrder?.deliveryLongitude ||
      dealer.location?.coordinates?.lng;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div className="max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-4 text-white">
            <h3 className="font-bold">Delivery details</h3>
            <button type="button" onClick={() => setDetailOpen(false)} className="rounded-lg p-1 hover:bg-white/20">
              <X size={20} />
            </button>
          </div>
          <div className="max-h-[calc(90vh-64px)] overflow-y-auto p-5 space-y-4">
            <section className="rounded-xl border border-slate-200 p-4">
              <p className="mb-3 text-xs font-bold uppercase text-slate-500">Order</p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-slate-500">Order #</p>
                  <p className="font-bold text-orange-600">#{order.orderNumber || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Amount</p>
                  <p className="font-bold text-emerald-600">{fmtAmt(order.totalAmount)}</p>
                </div>
                <div>
                  <p className="text-slate-500">Status</p>
                  <DeStatusBadge status={a.status} />
                </div>
                <div>
                  <p className="text-slate-500">Scheduled</p>
                  <p className="font-medium">{fmtDateTime(a.scheduledDate)}</p>
                </div>
              </div>
            </section>
            <section className="rounded-xl border border-slate-200 p-4">
              <p className="mb-3 text-xs font-bold uppercase text-slate-500">Dealer</p>
              <p className="font-bold text-slate-900">{dealer.name || order.dealerName || 'N/A'}</p>
              {dealer.phone && (
                <p className="mt-1 flex items-center gap-1 text-sm text-slate-600">
                  <Phone size={14} /> {dealer.phone}
                </p>
              )}
              <p className="mt-2 text-sm text-slate-600">
                {a.deliveryLocation?.address || dealer.location?.formattedAddress || dealer.address || '—'}
              </p>
              {lat && lng && (
                <a
                  href={MAPS_URLS.getDirectionsUrl(lat, lng, dealer.name || 'Delivery')}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"
                >
                  <Navigation size={14} /> Navigate
                </a>
              )}
            </section>
            <section className="rounded-xl border border-slate-200 p-4">
              <p className="mb-2 text-xs font-bold uppercase text-slate-500">Executive</p>
              <p className="font-medium">{exec.name || 'N/A'}</p>
              {exec.phone && <p className="text-sm text-slate-500">{exec.phone}</p>}
              {a.failureReason && (
                <p className="mt-2 text-sm text-red-600">Failure: {a.failureReason}</p>
              )}
            </section>
            {/* POD Images */}
            {a.podImages?.length > 0 && (
              <section className="rounded-xl border border-slate-200 p-4">
                <p className="mb-3 text-xs font-bold uppercase text-slate-500">Proof of Delivery ({a.podImages.length} photo{a.podImages.length > 1 ? 's' : ''})</p>
                <div className="flex gap-2 flex-wrap">
                  {a.podImages.map((img, idx) => {
                    const imgUrl = `${apiService.axios.defaults.baseURL.replace('/api', '')}${img}`;
                    return (
                      <a key={idx} href={imgUrl} target="_blank" rel="noreferrer">
                        <img
                          src={imgUrl}
                          alt={`POD ${idx + 1}`}
                          className="h-20 w-20 rounded-lg object-cover border border-slate-200 hover:border-orange-400 hover:shadow-md transition cursor-pointer"
                        />
                      </a>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
          <div className="border-t border-slate-100 px-5 py-3">
            <button
              type="button"
              onClick={() => setDetailOpen(false)}
              className="w-full rounded-xl bg-slate-100 py-2 text-sm font-semibold text-slate-700"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full">
      <DePageHeader
        title="My Deliveries"
        subtitle="Track all delivery assignments across executives"
        icon={Truck}
        onRefresh={fetchAssignments}
        loading={loading}
      />

      <DeAlert type="error" message={error} onClose={() => setError('')} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <DeStatCard label="Total" value={stats.total} icon={Package} tone="blue" />
        <DeStatCard label="Assigned" value={stats.counts.assigned} tone="orange" />
        <DeStatCard label="In transit" value={stats.counts.in_transit} tone="blue" />
        <DeStatCard label="Delivered" value={stats.counts.delivered} tone="green" />
        <DeStatCard label="Failed" value={stats.counts.failed} tone="red" />
      </div>

      <DeFilterPanel onClear={clearFilters}>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Executive</label>
          <select
            className={inputCls}
            value={filters.deliveryExecutive}
            onChange={(e) => handleFilterChange('deliveryExecutive', e.target.value)}
          >
            <option value="">All executives</option>
            {deliveryExecutives.map((ex) => (
              <option key={ex._id} value={ex._id}>
                {ex.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
          <select
            className={inputCls}
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
          >
            <option value="all">All status</option>
            <option value="assigned">Assigned</option>
            <option value="in_transit">In transit</option>
            <option value="delivered">Delivered</option>
            <option value="failed">Failed</option>
            <option value="rescheduled">Rescheduled</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">From</label>
          <input
            type="date"
            className={inputCls}
            value={filters.startDate}
            onChange={(e) => handleFilterChange('startDate', e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Search</label>
          <input
            className={inputCls}
            placeholder="Order # or dealer..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
          />
        </div>
      </DeFilterPanel>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <DeLoading />
        ) : assignments.length === 0 ? (
          <DeEmptyState
            icon={Truck}
            title="No deliveries found"
            subtitle="Try adjusting filters or assign new orders"
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Dealer</th>
                    <th className="px-4 py-3">Executive</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Scheduled</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Stop</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {assignments.map((a) => {
                    const order = a.salesOrder || {};
                    const dealer = a.dealer || {};
                    const exec = a.deliveryExecutive || {};
                    return (
                      <tr
                        key={a._id}
                        className="border-b border-slate-50 transition hover:bg-orange-50/30"
                      >
                        <td className="px-4 py-3 font-bold text-orange-600">
                          #{order.orderNumber || 'N/A'}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{dealer.name || order.dealerName || '—'}</p>
                          {dealer.phone && (
                            <p className="text-xs text-slate-500">{dealer.phone}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{exec.name || '—'}</td>
                        <td className="px-4 py-3 font-bold text-emerald-700">
                          {fmtAmt(order.totalAmount)}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <span className="flex items-center gap-1">
                            <Calendar size={13} />
                            {fmtDate(a.scheduledDate)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <DeStatusBadge status={a.status} />
                        </td>
                        <td className="px-4 py-3 text-slate-500">
                          {a.deliverySequence ? `#${a.deliverySequence}` : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAssignment(a);
                                setDetailOpen(true);
                              }}
                              className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                              title="View Details"
                            >
                              <Eye size={16} />
                            </button>
                            {a.status !== 'delivered' && a.status !== 'cancelled' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleChangeDate(a)}
                                  className="rounded-lg p-2 text-purple-600 hover:bg-purple-50"
                                  title="Change delivery date"
                                >
                                  <Calendar size={16} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReassign(a)}
                                  className="rounded-lg p-2 text-orange-600 hover:bg-orange-50"
                                  title="Reassign to another executive"
                                >
                                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3h5v5"/><path d="M21 3l-7 7"/><path d="M8 21H3v-5"/><path d="M3 21l7-7"/></svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCancelAssignment(a)}
                                  className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                                  title="Cancel assignment"
                                >
                                  <X size={16} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <DePagination
                page={pagination.page}
                pages={pagination.pages}
                total={pagination.total}
                onPageChange={(p) => setPagination((prev) => ({ ...prev, page: p }))}
              />
            </div>
          </>
        )}
      </div>

      <DetailModal />
    </div>
  );
};

export default MyDeliveries;
