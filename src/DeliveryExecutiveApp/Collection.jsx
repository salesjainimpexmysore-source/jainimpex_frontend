import React, { useCallback, useState, useEffect } from 'react';
import { Banknote, Eye, X, CheckCircle, XCircle, SkipForward } from 'lucide-react';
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
  DeButton,
  fmtAmt,
  fmtDateTime,
  PAYMENT_STATUS,
} from './components/de-ui';

const inputCls =
  'w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100';

const modeLabel = (m) =>
  ({ cash: 'Cash', cheque: 'Cheque', upi: 'UPI', account: 'Account', mixed: 'Mixed' }[m] || m);

export default function Collection() {
  const { company, withCompany } = useSelectedCompany();
  const [collections, setCollections] = useState([]);
  const [skippedPayments, setSkippedPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    deliveryExecutive: '',
    dealer: '',
    verificationStatus: '',
    startDate: '',
    endDate: '',
    search: '',
  });
  const [selected, setSelected] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [bankAccounts, setBankAccounts] = useState([]);
  const [receivingBankAccount, setReceivingBankAccount] = useState('');
  const [summary, setSummary] = useState({
    totalCash: 0,
    totalCheque: 0,
    totalAmount: 0,
    totalPayments: 0,
  });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0, itemsPerPage: 20 });

  const fetchSkippedPayments = useCallback(async () => {
    try {
      const response = await apiService.axios.get('/de/assignments/all', {
        params: withCompany({ status: 'delivered', limit: 50 }),
      });
      if (response?.success) {
        const skipped = (response.data || []).filter(a => a.paymentSkipped);
        setSkippedPayments(skipped);
      }
    } catch { /* silent */ }
  }, [withCompany]);

  const fetchCollections = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const params = withCompany({
        page: pagination.page,
        limit: pagination.itemsPerPage,
        ...(filters.deliveryExecutive && { deliveryExecutive: filters.deliveryExecutive }),
        ...(filters.dealer && { dealer: filters.dealer }),
        ...(filters.verificationStatus && { verificationStatus: filters.verificationStatus }),
        ...(filters.startDate && { startDate: filters.startDate }),
        ...(filters.endDate && { endDate: filters.endDate }),
        ...(filters.search && { search: filters.search }),
      });
      const response = await apiService.axios.get('/de/payments/all', { params });
      if (response?.success) {
        setCollections(response.data || []);
        setSummary(
          response.summary || { totalCash: 0, totalCheque: 0, totalAmount: 0, totalPayments: 0 },
        );
        setPagination((prev) => ({
          ...prev,
          pages: response.pagination?.pages || 1,
          total: response.pagination?.total || 0,
        }));
      }
    } catch {
      setError('Failed to load collections');
    } finally {
      setLoading(false);
    }
  }, [filters, pagination.itemsPerPage, pagination.page, withCompany]);

  useEffect(() => {
    fetchCollections();
    fetchSkippedPayments();
  }, [fetchCollections, fetchSkippedPayments]);

  useEffect(() => {
    apiService.getBankAccounts()
      .then((response) => {
        const accounts = response?.data || [];
        setBankAccounts(accounts);
        const preferred = accounts.find((account) => account.isPrimary)
          || (accounts.length === 1 ? accounts[0] : null);
        setReceivingBankAccount(preferred?._id || '');
      })
      .catch(() => {
        setBankAccounts([]);
        setReceivingBankAccount('');
      });
  }, [company]);

  const handleFilterChange = (field, value) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleVerify = async (status) => {
    if (!selected) return;
    const requiresBank = Number(selected.upiDetails?.amount || 0) > 0
      || Number(selected.accountDetails?.amount || 0) > 0;
    if (status === 'verified' && requiresBank && !receivingBankAccount) {
      setError('Select the company bank account that received the online payment');
      return;
    }
    try {
      setVerifying(true);
      await apiService.axios.put(`/de/payments/${selected._id}/verify`, {
        verificationStatus: status,
        verificationNotes,
        bankAccount: receivingBankAccount || undefined,
        company,
      });
      setSuccess(`Payment ${status === 'verified' ? 'verified' : 'rejected'}`);
      setDetailOpen(false);
      fetchCollections();
      setTimeout(() => setSuccess(''), 3000);
    } catch (e) {
      setError(e.response?.data?.message || 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const pendingCount = collections.filter((c) => c.verificationStatus === 'pending').length;

  return (
    <div className="w-full">
      <DePageHeader
        title="Collections"
        subtitle="Verify payments collected by delivery executives"
        icon={Banknote}
        onRefresh={fetchCollections}
        loading={loading}
      />

      <DeAlert type="error" message={error} onClose={() => setError('')} />
      <DeAlert type="success" message={success} onClose={() => setSuccess('')} />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <DeStatCard label="Total collected" value={fmtAmt(summary.totalAmount)} tone="green" />
        <DeStatCard label="Cash" value={fmtAmt(summary.totalCash)} tone="orange" />
        <DeStatCard label="Cheque" value={fmtAmt(summary.totalCheque)} tone="blue" />
        <DeStatCard label="Pending verify" value={pendingCount} tone="red" />
      </div>

      <DeFilterPanel
        onClear={() => {
          setFilters({
            deliveryExecutive: '',
            dealer: '',
            verificationStatus: '',
            startDate: '',
            endDate: '',
            search: '',
          });
          setPagination((p) => ({ ...p, page: 1 }));
        }}
      >
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Search</label>
          <input
            className={inputCls}
            value={filters.search}
            onChange={(e) => handleFilterChange('search', e.target.value)}
            placeholder="Order, dealer..."
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
          <select
            className={inputCls}
            value={filters.verificationStatus}
            onChange={(e) => handleFilterChange('verificationStatus', e.target.value)}
          >
            <option value="">All</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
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
        ) : collections.length === 0 ? (
          <DeEmptyState icon={Banknote} title="No collections" subtitle="No payment records found" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold uppercase text-slate-500">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Dealer</th>
                    <th className="px-4 py-3">Executive</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {collections.map((c) => (
                    <tr key={c._id} className="border-b border-slate-50 hover:bg-orange-50/20">
                      <td className="px-4 py-3 font-bold text-orange-600">
                        #{c.salesOrder?.orderNumber || 'N/A'}
                      </td>
                      <td className="px-4 py-3">{c.dealer?.name || '—'}</td>
                      <td className="px-4 py-3">{c.deliveryExecutive?.name || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold">
                          {modeLabel(c.paymentMode)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-bold text-emerald-700">
                        {fmtAmt(c.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{fmtDateTime(c.collectedAt)}</td>
                      <td className="px-4 py-3">
                        <DeStatusBadge
                          status={c.verificationStatus}
                          config={PAYMENT_STATUS}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(c);
                            setVerificationNotes('');
                            setDetailOpen(true);
                          }}
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Eye size={18} />
                        </button>
                      </td>
                    </tr>
                  ))}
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

      {/* Skipped Payments Section */}
      {skippedPayments.length > 0 && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/30 shadow-sm">
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-3">
            <SkipForward size={16} className="text-amber-600" />
            <h3 className="text-sm font-bold text-amber-800">Skipped Collections ({skippedPayments.length})</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-amber-100 text-xs font-bold uppercase text-amber-700">
                  <th className="px-4 py-2">Order</th>
                  <th className="px-4 py-2">Dealer</th>
                  <th className="px-4 py-2">Executive</th>
                  <th className="px-4 py-2">Amount</th>
                  <th className="px-4 py-2">Reason</th>
                  <th className="px-4 py-2">Skipped At</th>
                </tr>
              </thead>
              <tbody>
                {skippedPayments.map((a) => (
                  <tr key={a._id} className="border-b border-amber-50 hover:bg-amber-50/50">
                    <td className="px-4 py-2 font-bold text-orange-600">
                      #{a.salesOrder?.orderNumber || 'N/A'}
                    </td>
                    <td className="px-4 py-2">{a.dealer?.name || '—'}</td>
                    <td className="px-4 py-2">{a.deliveryExecutive?.name || '—'}</td>
                    <td className="px-4 py-2 font-bold text-slate-700">
                      {fmtAmt(a.salesOrder?.totalAmount)}
                    </td>
                    <td className="px-4 py-2">
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                        {a.paymentSkipReason || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-500 text-xs">
                      {a.paymentSkippedAt ? fmtDateTime(a.paymentSkippedAt) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {detailOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-bold">Payment details</h3>
              <button type="button" onClick={() => setDetailOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="space-y-2 text-sm">
              <p>
                Order <strong>#{selected.salesOrder?.orderNumber}</strong>
              </p>
              <p>Dealer: {selected.dealer?.name}</p>
              <p>Order Amount: {fmtAmt(selected.salesOrder?.totalAmount)}</p>
              <p>Collected Amount: <strong className="text-emerald-700">{fmtAmt(selected.totalAmount)}</strong></p>
              {selected.totalAmount !== selected.salesOrder?.totalAmount && (
                <p className="text-xs text-amber-600">
                  ⚠️ Difference: {fmtAmt((selected.totalAmount || 0) - (selected.salesOrder?.totalAmount || 0))}
                </p>
              )}
              <p>Mode: {modeLabel(selected.paymentMode)}</p>
              <p>Executive: {selected.deliveryExecutive?.name || '—'}</p>
              <p>Date: {fmtDateTime(selected.collectedAt)}</p>
              {selected.notes && <p className="text-slate-500">Notes: {selected.notes}</p>}
              <DeStatusBadge status={selected.verificationStatus} config={PAYMENT_STATUS} />
              <textarea
                className={`${inputCls} mt-2 min-h-[80px]`}
                placeholder="Verification notes..."
                value={verificationNotes}
                onChange={(e) => setVerificationNotes(e.target.value)}
              />
              {(Number(selected.upiDetails?.amount || 0) > 0 || Number(selected.accountDetails?.amount || 0) > 0) && (
                <div className="mt-3">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Company receiving bank *</label>
                  <select className={inputCls} value={receivingBankAccount} onChange={(e) => setReceivingBankAccount(e.target.value)}>
                    <option value="">Select bank account</option>
                    {bankAccounts.filter((account) => account.isActive !== false).map((account) => (
                      <option key={account._id} value={account._id}>{account.accountName} — {account.bankName}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            {selected.verificationStatus === 'pending' && (
              <div className="mt-4 flex gap-2">
                <DeButton
                  variant="success"
                  className="flex-1"
                  icon={CheckCircle}
                  loading={verifying}
                  onClick={() => handleVerify('verified')}
                >
                  Verify
                </DeButton>
                <DeButton
                  variant="danger"
                  className="flex-1"
                  icon={XCircle}
                  loading={verifying}
                  onClick={() => handleVerify('rejected')}
                >
                  Reject
                </DeButton>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
