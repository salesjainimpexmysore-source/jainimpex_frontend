import { useState, useEffect, useCallback } from "react";
import {
  ClipboardCheck,
  RefreshCw,
  Loader,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Clock,
  Lock,
  ExternalLink,
} from "lucide-react";
import { Link } from "react-router-dom";
import apiService from "../services/api";
import balanceSheetService from "../services/balanceSheetService";
import { buildFYOptions } from "../utils/reportConstants";

const autoMeta = {
  pass: { icon: CheckCircle, color: "text-green-600", bg: "bg-green-50 border-green-200", label: "Done" },
  pending: { icon: Clock, color: "text-amber-600", bg: "bg-amber-50 border-amber-200", label: "Pending" },
  fail: { icon: XCircle, color: "text-red-600", bg: "bg-red-50 border-red-200", label: "Problem" },
};

const YearEndChecklist = () => {
  const fyOptions = buildFYOptions();
  const [financialYear, setFinancialYear] = useState(fyOptions[0]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(null);
  const [closing, setClosing] = useState(false);
  const [message, setMessage] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getYearEndChecklist(financialYear);
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load checklist");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load checklist");
    } finally {
      setLoading(false);
    }
  }, [financialYear]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleItem = async (item) => {
    setSaving(item.key);
    setMessage(null);
    try {
      const done = item.status !== "done";
      const res = await apiService.toggleYearEndChecklistItem(item.key, financialYear, done);
      if (res.success) await fetchData();
      else setError(res.message || "Failed to update");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to update");
    } finally {
      setSaving(null);
    }
  };

  const handleCloseYear = async () => {
    if (!data?.readyToClose) return;
    if (!window.confirm(
      `Close financial year ${financialYear}? This carries closing balances forward as next year's opening balances and locks the period against further edits.`
    )) return;
    setClosing(true);
    setMessage(null);
    setError(null);
    try {
      const res = await balanceSheetService.closeFinancialYear(financialYear, "Closed via Year-End Checklist");
      if (res?.success || res?.data?.success) {
        setMessage(`Financial year ${financialYear} closed successfully.`);
        await fetchData();
      } else {
        setError(res?.message || res?.data?.message || "Failed to close year");
      }
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to close year");
    } finally {
      setClosing(false);
    }
  };

  const pct = data ? Math.round((data.summary.complete / data.summary.total) * 100) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full max-w-4xl mx-auto">
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-700 rounded-lg">
              <ClipboardCheck className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Year-End Checklist</h1>
              <p className="text-sm text-gray-500">Step-by-step guide to closing your financial year</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={financialYear}
              onChange={(e) => setFinancialYear(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              {fyOptions.map((fy) => (
                <option key={fy} value={fy}>FY {fy}</option>
              ))}
            </select>
            <button
              onClick={fetchData}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}
        {message && <div className="mb-4 p-3 rounded-lg bg-green-100 text-green-800 border border-green-200">{message}</div>}

        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader className="h-8 w-8 animate-spin text-slate-700" /></div>
        ) : data ? (
          <>
            {/* Progress + status */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700">
                  {data.summary.complete} of {data.summary.total} steps complete
                </span>
                {data.isClosed && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-700">
                    <Lock className="h-3 w-3" /> Year Closed
                  </span>
                )}
              </div>
              <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full bg-green-500 transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>

            {/* Auto-detected checks */}
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Automatic checks</h2>
            <div className="space-y-3 mb-6">
              {data.autoItems.map((c) => {
                const meta = autoMeta[c.status] || autoMeta.pending;
                const Icon = meta.icon;
                return (
                  <div key={c.key} className={`rounded-xl border p-4 ${meta.bg}`}>
                    <div className="flex items-start gap-3">
                      <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${meta.color}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-gray-900">{c.title}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${meta.color}`}>{meta.label}</span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{c.description}</p>
                        <p className="text-xs text-gray-500 mt-1">{c.detail}</p>
                        {c.link && (
                          <Link to={c.link} className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-2">
                            Open <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Manual confirmation steps */}
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Confirm manually</h2>
            <div className="space-y-3 mb-6">
              {data.manualItems.map((m) => {
                const done = m.status === "done";
                return (
                  <div key={m.key} className={`rounded-xl border p-4 ${done ? "bg-green-50 border-green-200" : "bg-white border-gray-100"}`}>
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleItem(m)}
                        disabled={saving === m.key || data.isClosed}
                        className="mt-0.5 flex-shrink-0 disabled:opacity-50"
                        title={done ? "Mark as not done" : "Mark as done"}
                      >
                        {saving === m.key ? (
                          <Loader className="h-5 w-5 animate-spin text-slate-500" />
                        ) : done ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : (
                          <div className="h-5 w-5 rounded border-2 border-gray-300" />
                        )}
                      </button>
                      <div className="flex-1 min-w-0">
                        <h3 className={`font-semibold ${done ? "text-gray-500 line-through" : "text-gray-900"}`}>{m.title}</h3>
                        <p className="text-sm text-gray-600 mt-1">{m.description}</p>
                        {m.link && (
                          <Link to={m.link} className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline mt-2">
                            Open <ExternalLink className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Close Year */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              {data.isClosed ? (
                <div className="flex items-center gap-2 text-green-700">
                  <Lock className="h-5 w-5" />
                  <span className="font-medium">Financial year {financialYear} is closed.</span>
                </div>
              ) : (
                <>
                  <div className="flex items-start gap-2 mb-3">
                    {data.readyToClose ? (
                      <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                    ) : (
                      <AlertTriangle className="h-5 w-5 text-amber-500 mt-0.5" />
                    )}
                    <p className="text-sm text-gray-600">
                      {data.readyToClose
                        ? "All checks pass and every step is confirmed. You can safely close this year."
                        : "Complete every step above (and clear any problems) before closing the year."}
                    </p>
                  </div>
                  <button
                    onClick={handleCloseYear}
                    disabled={!data.readyToClose || closing}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg font-medium text-white bg-slate-700 hover:bg-slate-800 disabled:bg-gray-300 disabled:cursor-not-allowed"
                  >
                    {closing ? <Loader className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                    Close Year {financialYear}
                  </button>
                </>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default YearEndChecklist;
