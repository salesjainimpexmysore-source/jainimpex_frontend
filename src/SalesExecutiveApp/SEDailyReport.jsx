import { useState, useEffect, useCallback } from 'react';
import {
  BarChart3, Calendar, MapPin, Users, ShoppingCart, IndianRupee,
  Clock, Route, Store, RefreshCw, Download, TrendingUp, Battery,
} from 'lucide-react';
import apiService from '../services/api';

const fmtMins = (m) => {
  if (!m) return '—';
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return h ? `${h}h ${mm}m` : `${mm}m`;
};

const fmtTime = (v) => v ? new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }) : '—';
const fmtCurrency = (n) => n ? `₹${new Intl.NumberFormat('en-IN').format(Math.round(n))}` : '₹0';

export default function SEDailyReport() {
  const [data, setData] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [generating, setGenerating] = useState(false);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const token = sessionStorage.getItem('token');
      const res = await fetch(
        `${apiService.axios.defaults.baseURL}/se/daily-summary?date=${date}`,
        { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
      );
      const json = await res.json();
      if (res.ok && json.success) {
        setData(json.data || []);
        setTotals(json.totals || null);
      }
    } catch (e) {
      console.error('Failed to fetch report:', e);
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => { fetchReport(); }, [fetchReport]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const token = sessionStorage.getItem('token');
      await fetch(
        `${apiService.axios.defaults.baseURL}/se/daily-summary/generate`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ date }),
        }
      );
      // Wait a moment then refresh
      setTimeout(() => { fetchReport(); setGenerating(false); }, 3000);
    } catch (e) {
      setGenerating(false);
    }
  };

  const exportCSV = () => {
    if (!data.length) return;
    const headers = ['Name', 'Phone', 'Check-In', 'Check-Out', 'Work Duration', 'Distance (km)', 'Active Time', 'Idle Time', 'Moving Time', 'Dealers Visited', 'Dealers Assigned', 'Coverage %', 'Orders', 'Order Value', 'Collections', 'Collection Amt'];
    const rows = data.map(r => [
      r.userName, r.userPhone, fmtTime(r.checkInTime), fmtTime(r.checkOutTime),
      fmtMins(r.workDurationMin), r.totalDistanceKm, fmtMins(r.activeTimeMin),
      fmtMins(r.idleTimeMin), fmtMins(r.movingTimeMin), r.dealersVisited,
      r.dealersAssigned, r.visitCoveragePercent, r.ordersPlaced, r.orderValue,
      r.collectionsCount, r.collectionAmount,
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `SE_Daily_Report_${date}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl p-4">
      {/* Header */}
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100">
          <BarChart3 size={20} className="text-indigo-600" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-slate-900">SE Daily Performance Report</h2>
          <p className="text-xs text-slate-500">Auto-generated at 9 PM daily · Shows travel, visits, orders & collections</p>
        </div>
      </div>

      {/* Controls */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-slate-500" />
          <input
            type="date"
            value={date}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-300"
          />
        </div>
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 transition"
        >
          <RefreshCw size={13} className={generating ? 'animate-spin' : ''} />
          {generating ? 'Generating...' : 'Generate Now'}
        </button>
        <button
          onClick={exportCSV}
          disabled={!data.length}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition"
        >
          <Download size={13} /> Export CSV
        </button>
      </div>

      {/* Summary Cards */}
      {totals && data.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard icon={<Users size={16} />} label="SEs Reported" value={data.length} color="blue" />
          <StatCard icon={<Route size={16} />} label="Total Distance" value={`${totals.totalDistance} km`} color="indigo" />
          <StatCard icon={<Store size={16} />} label="Dealers Visited" value={totals.totalVisits} color="emerald" />
          <StatCard icon={<TrendingUp size={16} />} label="Avg Coverage" value={`${totals.avgCoverage}%`} color="amber" />
          <StatCard icon={<ShoppingCart size={16} />} label="Orders" value={`${totals.totalOrders} (${fmtCurrency(totals.totalOrderValue)})`} color="purple" />
          <StatCard icon={<IndianRupee size={16} />} label="Collections" value={fmtCurrency(totals.totalCollections)} color="teal" />
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw size={24} className="animate-spin text-indigo-400" />
        </div>
      ) : data.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <BarChart3 size={40} className="mx-auto mb-3 text-slate-300" />
          <p className="font-medium text-slate-600">No report data for this date</p>
          <p className="text-sm text-slate-400 mt-1">Click "Generate Now" to create the report, or it auto-generates at 9 PM</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="px-4 py-3 text-left text-[11px] font-bold uppercase text-slate-500">Sales Executive</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Check-In</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Check-Out</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Work</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Distance</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Moving</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Idle</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Visits</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Coverage</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Orders</th>
                  <th className="px-3 py-3 text-center text-[11px] font-bold uppercase text-slate-500">Collections</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row, i) => (
                  <tr key={row._id || i} className="border-b border-slate-50 hover:bg-slate-50/50 transition">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{row.userName}</p>
                      <p className="text-[11px] text-slate-400">{row.userPhone}</p>
                    </td>
                    <td className="px-3 py-3 text-center text-xs text-slate-700">{fmtTime(row.checkInTime)}</td>
                    <td className="px-3 py-3 text-center text-xs text-slate-700">{fmtTime(row.checkOutTime)}</td>
                    <td className="px-3 py-3 text-center text-xs font-medium text-slate-800">{fmtMins(row.workDurationMin)}</td>
                    <td className="px-3 py-3 text-center">
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">{row.totalDistanceKm} km</span>
                    </td>
                    <td className="px-3 py-3 text-center text-xs text-emerald-700 font-medium">{fmtMins(row.movingTimeMin)}</td>
                    <td className="px-3 py-3 text-center text-xs text-amber-700 font-medium">{fmtMins(row.idleTimeMin)}</td>
                    <td className="px-3 py-3 text-center text-xs font-medium text-slate-800">
                      {row.dealersVisited} / {row.dealersAssigned}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        row.visitCoveragePercent >= 75 ? 'bg-emerald-50 text-emerald-700' :
                        row.visitCoveragePercent >= 40 ? 'bg-amber-50 text-amber-700' :
                        'bg-rose-50 text-rose-700'
                      }`}>
                        {row.visitCoveragePercent}%
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center text-xs text-slate-700">
                      {row.ordersPlaced > 0 ? `${row.ordersPlaced} (${fmtCurrency(row.orderValue)})` : '—'}
                    </td>
                    <td className="px-3 py-3 text-center text-xs text-slate-700">
                      {row.collectionsCount > 0 ? `${row.collectionsCount} (${fmtCurrency(row.collectionAmount)})` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    purple: 'bg-purple-50 text-purple-600',
    teal: 'bg-teal-50 text-teal-600',
  };
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex items-center gap-2 mb-1">
        <div className={`flex h-6 w-6 items-center justify-center rounded-lg ${colors[color]}`}>{icon}</div>
        <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
      </div>
      <p className="text-base font-bold text-slate-900">{value}</p>
    </div>
  );
}
