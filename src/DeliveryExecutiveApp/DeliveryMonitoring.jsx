import React, { useState, useEffect } from 'react';
import { CheckCircle, XCircle, Clock, RotateCcw, Image, MapPin, Phone, AlertTriangle, Truck } from 'lucide-react';
import apiService from '../services/api';
import useSelectedCompany from './hooks/useSelectedCompany';
import { DePageHeader, DeStatCard, DeLoading, DeEmptyState, DeAlert } from './components/de-ui';

const TABS = [
  { key: 'pending', label: 'Pending Confirmation', icon: Clock, color: 'orange' },
  { key: 'failed', label: 'Failed', icon: XCircle, color: 'red' },
  { key: 'rescheduled', label: 'Rescheduled', icon: RotateCcw, color: 'blue' },
];

export default function DeliveryMonitoring() {
  const { company, withCompany } = useSelectedCompany();
  const [activeTab, setActiveTab] = useState('pending');
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [stats, setStats] = useState({ pending: 0, failed: 0, rescheduled: 0 });

  useEffect(() => {
    fetchAssignments();
  }, [activeTab, company]);

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      const statusMap = { pending: 'delivered', failed: 'failed', rescheduled: 'rescheduled' };
      const response = await apiService.axios.get('/de/assignments/all', {
        params: withCompany({ status: statusMap[activeTab], limit: 50, adminPending: activeTab === 'pending' ? 'true' : undefined }),
      });

      let data = [];
      if (response?.success && Array.isArray(response.data)) {
        data = response.data;
      } else if (response?.success && Array.isArray(response.assignments)) {
        data = response.assignments;
      }

      // For pending tab, filter only those not yet admin-confirmed
      if (activeTab === 'pending') {
        data = data.filter((a) => !a.adminConfirmed);
      }

      setAssignments(data);

      // Update stats
      setStats((prev) => ({ ...prev, [activeTab]: data.length }));
    } catch (e) {
      console.error('Fetch error:', e);
      setAssignments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmDelivery = async (assignmentId) => {
    if (!window.confirm('Confirm this delivery? SalesOrder will be marked as Delivered.')) return;
    try {
      const res = await apiService.axios.post(`/de/assignments/assignment/${assignmentId}/admin-confirm`, withCompany({}));
      if (res?.success) {
        setAlert({ type: 'success', message: 'Delivery confirmed. Order marked as Delivered.' });
        fetchAssignments();
      }
    } catch (e) {
      setAlert({ type: 'error', message: e.message || 'Failed to confirm' });
    }
  };

  const handleRejectDelivery = async (assignmentId) => {
    const reason = window.prompt('Reason for rejection (sent back to executive):');
    if (!reason) return;
    try {
      const res = await apiService.axios.post(`/de/assignments/assignment/${assignmentId}/admin-reject`, withCompany({ reason }));
      if (res?.success) {
        setAlert({ type: 'success', message: 'Delivery rejected. Sent back to executive.' });
        fetchAssignments();
      }
    } catch (e) {
      setAlert({ type: 'error', message: e.message || 'Failed to reject' });
    }
  };

  const handleFailedAction = async (assignmentId, action) => {
    const msg = action === 'cancel' ? 'Cancel this assignment? Order goes back to assignment pool.' : 'Reassign? Order goes back to pool.';
    if (!window.confirm(msg)) return;
    try {
      const res = await apiService.axios.post(`/de/assignments/assignment/${assignmentId}/admin-handle-failed`, withCompany({ action }));
      if (res?.success) {
        setAlert({ type: 'success', message: res.message });
        fetchAssignments();
      }
    } catch (e) {
      setAlert({ type: 'error', message: e.message || 'Failed' });
    }
  };

  const formatDate = (d) => d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

  return (
    <div className="w-full">
      <DePageHeader
        title="Delivery Monitoring"
        subtitle="Review and confirm deliveries, handle failures and reschedules"
        icon={Truck}
        onRefresh={fetchAssignments}
        loading={loading}
      />

      {alert && (
        <DeAlert type={alert.type} message={alert.message} onClose={() => setAlert(null)} />
      )}

      {/* Tabs */}
      <div className="mb-4 flex gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              activeTab === tab.key
                ? `bg-${tab.color}-100 text-${tab.color}-800 border border-${tab.color}-300`
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
            {stats[tab.key] > 0 && (
              <span className={`ml-1 rounded-full bg-${tab.color}-500 text-white text-[10px] font-bold px-1.5 py-0.5`}>
                {stats[tab.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <DeLoading label="Loading assignments..." />
      ) : assignments.length === 0 ? (
        <DeEmptyState
          icon={activeTab === 'pending' ? CheckCircle : activeTab === 'failed' ? AlertTriangle : Clock}
          title={`No ${activeTab} assignments`}
          subtitle={activeTab === 'pending' ? 'All deliveries have been confirmed' : `No ${activeTab} deliveries to review`}
        />
      ) : (
        <div className="space-y-3">
          {assignments.map((assignment) => (
            <div key={assignment._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-bold text-slate-900">
                    #{assignment.salesOrder?.orderNumber || 'N/A'}
                    <span className="ml-2 text-sm font-normal text-slate-500">
                      {assignment.dealer?.name || assignment.salesOrder?.dealerName || ''}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Executive: <span className="font-medium">{assignment.deliveryExecutive?.name || '—'}</span>
                    {assignment.deliveryExecutive?.phone && ` · ${assignment.deliveryExecutive.phone}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {assignment.otpVerified && (
                    <span className="rounded-full bg-emerald-100 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">OTP ✓</span>
                  )}
                  {assignment.podImages?.length > 0 && (
                    <span className="rounded-full bg-blue-100 text-blue-700 px-2 py-0.5 text-[10px] font-bold flex items-center gap-1">
                      <Image size={10} /> {assignment.podImages.length}
                    </span>
                  )}
                </div>
              </div>

              {/* Details based on tab */}
              {activeTab === 'pending' && (
                <div className="mb-3 rounded-lg bg-slate-50 p-3 text-sm">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Delivered at</p>
                      <p className="font-medium">{formatDate(assignment.deliveryTime)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Amount</p>
                      <p className="font-medium">₹{assignment.salesOrder?.totalAmount?.toLocaleString() || '—'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">Photos</p>
                      <p className="font-medium">{assignment.podImages?.length || 0} uploaded</p>
                    </div>
                  </div>
                  {assignment.notes && <p className="mt-2 text-xs text-slate-600">Note: {assignment.notes}</p>}
                  {assignment.paymentSkipped && (
                    <p className="mt-2 text-xs text-amber-700 bg-amber-50 rounded px-2 py-1 inline-block">
                      ⏭️ Payment skipped: <strong>{assignment.paymentSkipReason}</strong>
                    </p>
                  )}
                  {assignment.paymentCollected && (
                    <p className="mt-2 text-xs text-emerald-700 bg-emerald-50 rounded px-2 py-1 inline-block">
                      ✅ Payment collected
                    </p>
                  )}
                </div>
              )}

              {/* POD Photos Gallery */}
              {assignment.podImages?.length > 0 && (
                <div className="mb-3 rounded-lg border border-slate-200 p-3">
                  <p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Proof of Delivery Photos</p>
                  <div className="flex gap-2 flex-wrap">
                    {assignment.podImages.map((img, idx) => {
                      const imgUrl = `${apiService.axios.defaults.baseURL.replace('/api', '')}${img}`;
                      return (
                        <a key={idx} href={imgUrl} target="_blank" rel="noreferrer" className="block">
                          <img
                            src={imgUrl}
                            alt={`POD ${idx + 1}`}
                            className="h-20 w-20 rounded-lg object-cover border border-slate-200 hover:border-blue-400 hover:shadow-md transition cursor-pointer"
                          />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Failed delivery photos */}
              {activeTab === 'failed' && assignment.failureDetails?.images?.length > 0 && (
                <div className="mb-3 rounded-lg border border-red-200 p-3">
                  <p className="text-[10px] font-bold text-red-400 uppercase mb-2">Failure Evidence Photos</p>
                  <div className="flex gap-2 flex-wrap">
                    {assignment.failureDetails.images.map((img, idx) => {
                      const imgUrl = `${apiService.axios.defaults.baseURL.replace('/api', '')}${img}`;
                      return (
                        <a key={idx} href={imgUrl} target="_blank" rel="noreferrer" className="block">
                          <img
                            src={imgUrl}
                            alt={`Failure ${idx + 1}`}
                            className="h-20 w-20 rounded-lg object-cover border border-red-200 hover:border-red-400 hover:shadow-md transition cursor-pointer"
                          />
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
                <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm">
                  <p className="font-bold text-red-800">Reason: {assignment.failureDetails?.reason || assignment.failureReason || '—'}</p>
                  {assignment.failureDetails?.note && <p className="text-xs text-red-600 mt-1">{assignment.failureDetails.note}</p>}
                  <p className="text-[10px] text-red-400 mt-1">Failed at: {formatDate(assignment.failureDetails?.failedAt || assignment.failedAt)}</p>
                  {assignment.failureDetails?.images?.length > 0 && (
                    <p className="text-xs text-red-600 mt-1">📷 {assignment.failureDetails.images.length} proof photo(s)</p>
                  )}
                </div>
              
              {activeTab === 'rescheduled' && (
                <div className="mb-3 rounded-lg bg-blue-50 p-3 text-sm">
                  {assignment.rescheduleHistory?.length > 0 && (
                    <>
                      <p className="font-bold text-blue-800">
                        Reason: {assignment.rescheduleHistory[assignment.rescheduleHistory.length - 1].reason}
                      </p>
                      <p className="text-xs text-blue-600 mt-1">
                        New date: {new Date(assignment.scheduledDate).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                      </p>
                      <p className="text-[10px] text-blue-400 mt-1">
                        Rescheduled {assignment.rescheduleHistory.length} time(s)
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-2 flex-wrap">
                {activeTab === 'pending' && (
                  <>
                    <button
                      onClick={() => handleConfirmDelivery(assignment._id)}
                      className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition"
                    >
                      <CheckCircle size={14} /> Confirm Delivered
                    </button>
                    <button
                      onClick={() => handleRejectDelivery(assignment._id)}
                      className="flex items-center gap-1.5 rounded-lg bg-red-100 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-200 transition"
                    >
                      <XCircle size={14} /> Reject
                    </button>
                  </>
                )}
                {activeTab === 'failed' && (
                  <>
                    <button
                      onClick={() => handleFailedAction(assignment._id, 'reassign')}
                      className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 transition"
                    >
                      <RotateCcw size={14} /> Put Back in Pool
                    </button>
                    <button
                      onClick={() => handleFailedAction(assignment._id, 'cancel')}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 transition"
                    >
                      <XCircle size={14} /> Cancel Order
                    </button>
                  </>
                )}
                {activeTab === 'rescheduled' && (
                  <>
                    <button
                      onClick={() => handleFailedAction(assignment._id, 'reassign')}
                      className="flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-bold text-white hover:bg-orange-700 transition"
                    >
                      <RotateCcw size={14} /> Reassign
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
