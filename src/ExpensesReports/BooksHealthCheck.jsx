import { useState, useEffect, useCallback } from "react";
import { Stethoscope, RefreshCw, Loader, CheckCircle, AlertTriangle, XCircle } from "lucide-react";
import apiService from "../services/api";

const statusMeta = {
  pass: { icon: CheckCircle, color: "text-green-600", bg: "bg-green-50 border-green-200", label: "OK" },
  warn: { icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50 border-amber-200", label: "Review" },
  fail: { icon: XCircle, color: "text-red-600", bg: "bg-red-50 border-red-200", label: "Problem" },
};

const BooksHealthCheck = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getBooksHealthCheck();
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to run health check");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to run health check");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full max-w-4xl mx-auto">
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-700 rounded-lg"><Stethoscope className="h-6 w-6 text-white" /></div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Books Health Check</h1>
              <p className="text-sm text-gray-500">Surfaces accounting data inconsistencies before audit</p>
            </div>
          </div>
          <button onClick={fetchData} className="inline-flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800">
            <RefreshCw className="h-4 w-4" /> Re-run
          </button>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader className="h-8 w-8 animate-spin text-slate-700" /></div>
        ) : data ? (
          <>
            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-center"><p className="text-xs text-gray-500">Passed</p><p className="text-2xl font-bold text-green-600">{data.summary.pass}</p></div>
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-center"><p className="text-xs text-gray-500">To Review</p><p className="text-2xl font-bold text-amber-600">{data.summary.warn}</p></div>
              <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 text-center"><p className="text-xs text-gray-500">Problems</p><p className="text-2xl font-bold text-red-600">{data.summary.fail}</p></div>
            </div>

            <div className="space-y-3">
              {data.checks.map((c) => {
                const meta = statusMeta[c.status] || statusMeta.warn;
                const Icon = meta.icon;
                return (
                  <div key={c.id} className={`rounded-xl border p-4 ${meta.bg}`}>
                    <div className="flex items-start gap-3">
                      <Icon className={`h-5 w-5 mt-0.5 flex-shrink-0 ${meta.color}`} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-gray-900">{c.title}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${meta.color}`}>{meta.label}</span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{c.detail}</p>
                        {c.items && c.items.length > 0 && (
                          <div className="mt-2 text-xs text-gray-500">
                            {c.items.slice(0, 10).map((it, i) => (
                              <div key={i} className="font-mono">{it.invoiceNumber}: total ₹{it.totalAmount}, paid ₹{it.paidAmount}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-xs text-gray-400 mt-4">Generated {new Date(data.generatedAt).toLocaleString("en-IN")}. This is a read-only diagnostic — it changes nothing.</p>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default BooksHealthCheck;
