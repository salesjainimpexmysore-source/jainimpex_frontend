import React, { useState, useEffect } from 'react';
import { History, Eye, X, TrendingUp, CheckCircle, XCircle, Package } from 'lucide-react';
import apiService from '../services/api';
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
  fmtDateTime,
} from './components/de-ui';

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100';

export default function DeliveryHistory() {
  const { company, withCompany } = useSelectedCompany();
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', startDate: '', endDate: '', search: '', dealer: '' });
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    totalDeliveries: 0,
    delivered: 0,
    failed: 0,
    inTransit: 0,
    successRate: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, itemsPerPage: 20 });

  useEffect(() => {
    fetchDeliveries();
    fetchStats();
  }, [filters, pagination.page, company]);

  const fetchDeliveries = async () => {
    try {
      setLoading(true);
      setError('');
      const params = withCompany({
        page: pagination.page,
        limit: pagination.itemsPerPage,
        ...(filters.status && { status: filters.status }),
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.search && { search: filters.search }),
        ...(filters.dealer && { dealer: filters.dealer }),
      });
      const response = await apiService.axios.get('/de/delivery-history/all', { params });
      if (response?.success) {
        setDeliveries(response.data || []);
        setPagination((prev) => ({
          ...prev,
          pages: response.pagination?.pages || 1,
          total: response.pagination?.total || 0,
        }));
      }
    } catch (e) {
      setError('Failed to load delivery history');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const params = withCompany({
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
      });
      const response = await apiService.axios.get('/de/delivery-history/stats/all', { params });
      if (response?.success) setStats(response.data || {});
    } catch (e) {
      console.error(e);
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const refresh = () => {
    fetchDeliveries();
    fetchStats();
  };

  return (
    <div className="w-full">
      <DePageHeader
        title="Delivery History"
        subtitle="Completed, failed, and past delivery records"
        icon={History}
        onRefresh={refresh}
        loading={loading}
      />

      <DeAlert type="error" message={error} onClose={() => setError('')} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DeStatCard label="Total" value={stats.totalDeliveries || 0} icon={Package} tone="blue" />
        <DeStatCard label="Delivered" value={stats.delivered || 0} icon={CheckCircle} tone="green" />
        <DeStatCard label="Failed" value={stats.failed || 0} icon={XCircle} tone="red" />
        <DeStatCard
          label="Success rate"
          value={`${stats.successRate || 0}%`}
          icon={TrendingUp}
          tone="violet"
        />
      </div>

      <DeFilterPanel
        onClear={() => {
          setFilters({ status: '', startDate: '', endDate: '', search: '', dealer: '' });
          setPagination((p) => ({ ...p, page: 1 }));
        }}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Search</label>
          <input
            className={inputCls}
            placeholder="Order, dealer..."
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
          <select
            className={inputCls}
            value={filters.status}
            onChange={(e) => handleFilterChange('status', e.target.value)}
          >
            <option value="">All</option>
            <option value="delivered">Delivered</option>
            <option value="failed">Failed</option>
            <option value="in_transit">In transit</option>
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
          <label className="mb-1 block text-xs font-semibold text-slate-600">To</label>
          <input
            type="date"
            className={inputCls}
            value={filters.endDate}
            onChange={(e) => handleFilterChange('endDate', e.target.value)}
          />
        </div>
      </DeFilterPanel>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <DeLoading />
        ) : deliveries.length === 0 ? (
          <DeEmptyState icon={History} title="No history" subtitle="No deliveries match your filters" />
        ) : (
          <>
            <div className="divide-y divide-slate-100">
              {deliveries.map((d) => {
                const order = d.salesOrder || {};
                const dealer = d.dealer || {};
                const exec = d.deliveryExecutive || {};
                return (
                  <div
                    key={d._id}
                    className="flex flex-wrap items-center gap-4 px-4 py-3 transition hover:bg-slate-50"
                  >
                    <div className="min-w-[100px]">
                      <p className="text-xs text-slate-500">Order</p>
                      <p className="font-bold text-orange-600">#{order.orderNumber || 'N/A'}</p>
                    </div>
                    <div className="min-w-[140px] flex-1">
                      <p className="text-xs text-slate-500">Dealer</p>
                      <p className="font-medium text-slate-900">{dealer.name || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Executive</p>
                      <p className="text-sm">{exec.name || '—'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Amount</p>
                      <p className="font-bold text-emerald-700">{fmtAmt(order.totalAmount)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Completed</p>
                      <p className="text-sm">{fmtDateTime(d.deliveryTime)}</p>
                    </div>
                    <DeStatusBadge status={d.status} />
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(d);
                        setDetailOpen(true);
                      }}
                      className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                    >
                      <Eye size={18} />
                    </button>
                  </div>
                );
              })}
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

      {detailOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Delivery record</h3>
              <button type="button" onClick={() => setDetailOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-slate-500">Order:</span>{' '}
                <strong>#{selected.salesOrder?.orderNumber}</strong>
              </p>
              <p>
                <span className="text-slate-500">Dealer:</span> {selected.dealer?.name}
              </p>
              <p>
                <span className="text-slate-500">Executive:</span>{' '}
                {selected.deliveryExecutive?.name}
              </p>
              <DeStatusBadge status={selected.status} />
              {selected.failureReason && (
                <p className="text-red-600">Reason: {selected.failureReason}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setDetailOpen(false)}
              className="mt-4 w-full rounded-xl bg-slate-100 py-2 text-sm font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
