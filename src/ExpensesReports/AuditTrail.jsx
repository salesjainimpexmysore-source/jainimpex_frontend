import { useState, useEffect, useCallback } from "react";
import {
  Shield,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Loader,
  ChevronDown,
  ChevronRight as ChevronRightSmall,
} from "lucide-react";
import apiService from "../services/api";

const ENTITY_OPTIONS = [
  { value: "", label: "All Documents" },
  { value: "DealerInvoice", label: "Dealer Invoice" },
  { value: "SupplierInvoice", label: "Supplier Invoice" },
  { value: "JournalVoucher", label: "Journal Voucher" },
  { value: "Voucher", label: "Receipt/Payment Voucher" },
  { value: "Expense", label: "Expense" },
];

const ACTION_OPTIONS = [
  { value: "", label: "All Actions" },
  { value: "CREATE", label: "Created" },
  { value: "UPDATE", label: "Edited" },
  { value: "STATUS_CHANGE", label: "Status Change" },
  { value: "CANCEL", label: "Cancelled" },
  { value: "DELETE", label: "Deleted" },
];

const actionStyle = (action) => {
  switch (action) {
    case "CREATE": return "bg-green-100 text-green-700";
    case "UPDATE": return "bg-blue-100 text-blue-700";
    case "STATUS_CHANGE": return "bg-amber-100 text-amber-700";
    case "CANCEL": return "bg-orange-100 text-orange-700";
    case "DELETE": return "bg-red-100 text-red-700";
    default: return "bg-gray-100 text-gray-700";
  }
};

const fmtVal = (v) => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
};

const AuditTrail = () => {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState({});

  const [entity, setEntity] = useState("");
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const fetchTrail = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiService.getAuditTrail({
        page,
        limit,
        entity: entity || undefined,
        action: action || undefined,
        search: debouncedSearch || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      if (res.success) {
        setEntries(res.data || []);
        setTotalPages(res.pagination?.totalPages || 1);
        setTotalRecords(res.pagination?.totalRecords || 0);
      }
    } catch (e) {
      console.error("Failed to load audit trail:", e);
    } finally {
      setLoading(false);
    }
  }, [page, limit, entity, action, debouncedSearch, startDate, endDate]);

  useEffect(() => {
    fetchTrail();
  }, [fetchTrail]);

  const toggle = (id) => setExpanded((p) => ({ ...p, [id]: !p[id] }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-600 rounded-lg">
              <Shield className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Audit Trail</h1>
              <p className="text-sm text-gray-500">
                Edit log of every change to financial documents (who, when &amp; before → after)
              </p>
            </div>
          </div>
          <button
            onClick={fetchTrail}
            className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="md:col-span-2 relative">
              <Search className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search document no, user, reason..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500">
              {ENTITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500">
              {ACTION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <div className="flex gap-2">
              <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm" title="From" />
              <input type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
                className="w-full px-2 py-2 border border-gray-300 rounded-lg text-sm" title="To" />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <span className="text-sm text-gray-600">{totalRecords.toLocaleString("en-IN")} log entries</span>
            <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-16 text-gray-400">
              <Shield className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <div>No audit entries found</div>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {entries.map((e) => {
                const hasChanges = (e.changes || []).length > 0;
                const isOpen = expanded[e._id];
                return (
                  <div key={e._id} className="px-4 py-3 hover:bg-gray-50/50">
                    <div
                      className={`flex items-start gap-3 ${hasChanges ? "cursor-pointer" : ""}`}
                      onClick={() => hasChanges && toggle(e._id)}
                    >
                      <div className="pt-0.5">
                        {hasChanges ? (
                          isOpen ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRightSmall className="h-4 w-4 text-gray-400" />
                        ) : <span className="inline-block w-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${actionStyle(e.action)}`}>
                            {e.action.replace("_", " ")}
                          </span>
                          <span className="text-sm font-medium text-gray-900">{e.entity}</span>
                          {e.documentNumber && (
                            <span className="text-sm font-mono text-gray-600">{e.documentNumber}</span>
                          )}
                          {hasChanges && (
                            <span className="text-xs text-gray-400">{e.changes.length} field(s) changed</span>
                          )}
                        </div>
                        {e.reason && (
                          <div className="text-xs text-gray-500 mt-1">Reason: {e.reason}</div>
                        )}
                      </div>
                      <div className="text-right whitespace-nowrap">
                        <div className="text-sm text-gray-700">{e.performedBy?.name || e.performedByName || "Unknown"}</div>
                        <div className="text-xs text-gray-400">{new Date(e.createdAt).toLocaleString("en-IN")}</div>
                      </div>
                    </div>

                    {hasChanges && isOpen && (
                      <div className="mt-3 ml-7 overflow-x-auto">
                        <table className="w-full text-sm border border-gray-100 rounded-lg">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">Field</th>
                              <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">Old Value</th>
                              <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">New Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {e.changes.map((c, i) => (
                              <tr key={i}>
                                <td className="px-3 py-2 font-medium text-gray-700">{c.field}</td>
                                <td className="px-3 py-2 text-red-600 line-through">{fmtVal(c.oldValue)}</td>
                                <td className="px-3 py-2 text-green-700 font-medium">{fmtVal(c.newValue)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm disabled:opacity-50">
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
              className="inline-flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded-lg text-sm disabled:opacity-50">
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuditTrail;
