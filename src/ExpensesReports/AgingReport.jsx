import { useState, useEffect, useCallback, Fragment } from "react";
import { Clock, RefreshCw, Loader, ChevronDown, ChevronRight, FileSpreadsheet, Printer } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import Pagination, { paginate } from "../utils/Pagination";
import { AGING_BUCKETS as BUCKETS, agingBucketColor as bucketColor, todayISO } from "../utils/reportConstants";

const fnum = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const today = todayISO;

const AgingReport = () => {
  const [mode, setMode] = useState("receivables"); // or payables
  const [asOfDate, setAsOfDate] = useState(today());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setExpanded({});
    try {
      const fn = mode === "receivables" ? apiService.getReceivablesAging : apiService.getPayablesAging;
      const res = await fn.call(apiService, { asOfDate });
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load aging report");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load aging report");
    } finally {
      setLoading(false);
    }
  }, [mode, asOfDate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const partyLabel = mode === "receivables" ? "Dealer" : "Supplier";
  const reportTitle = mode === "receivables" ? "Receivables Aging (AR)" : "Payables Aging (AP)";

  const exportExcel = () => {
    if (!data) return;
    const rows = data.parties.map((p) => {
      const r = { [partyLabel]: p.partyName };
      BUCKETS.forEach((b) => { r[b.label] = p[b.key] || 0; });
      r.Total = p.total;
      return r;
    });
    const totalRow = { [partyLabel]: "TOTAL" };
    BUCKETS.forEach((b) => { totalRow[b.label] = data.totals[b.key] || 0; });
    totalRow.Total = data.totals.total;
    rows.push(totalRow);
    downloadExcelWithLogging(rows, `${reportTitle.replace(/[^a-z0-9]+/gi, "-")}-${asOfDate}.xlsx`, "Reports", reportTitle);
  };

  const exportPrint = () => {
    if (!data) return;
    let body = `<table><thead><tr><th>${partyLabel}</th>`;
    BUCKETS.forEach((b) => { body += `<th class="num">${b.label}</th>`; });
    body += `<th class="num">Total</th></tr></thead><tbody>`;
    data.parties.forEach((p) => {
      body += `<tr><td>${p.partyName}</td>`;
      BUCKETS.forEach((b) => { body += `<td class="num">${p[b.key] ? fnum(p[b.key]) : "-"}</td>`; });
      body += `<td class="num">${fnum(p.total)}</td></tr>`;
    });
    body += `<tr class="total"><td>TOTAL</td>`;
    BUCKETS.forEach((b) => { body += `<td class="num">${fnum(data.totals[b.key])}</td>`; });
    body += `<td class="num">${fnum(data.totals.total)}</td></tr>`;
    body += `</tbody></table>`;
    printReport({ title: reportTitle, metaLines: [`As of ${new Date(asOfDate).toLocaleDateString("en-IN")}`], bodyHtml: body });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        <div className="mb-6 flex items-center gap-3">
          <div className="p-2 bg-amber-600 rounded-lg"><Clock className="h-6 w-6 text-white" /></div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Aging Report</h1>
            <p className="text-sm text-gray-500">Outstanding {mode === "receivables" ? "receivables" : "payables"} bucketed by age</p>
          </div>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4 flex flex-wrap items-end gap-3">
          <div className="flex gap-2">
            <button onClick={() => setMode("receivables")}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${mode === "receivables" ? "bg-amber-600 text-white" : "bg-white text-gray-700 border border-gray-200"}`}>
              Receivables (AR)
            </button>
            <button onClick={() => setMode("payables")}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${mode === "payables" ? "bg-amber-600 text-white" : "bg-white text-gray-700 border border-gray-200"}`}>
              Payables (AP)
            </button>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">As of date</label>
            <input type="date" value={asOfDate} onChange={(e) => setAsOfDate(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg" />
          </div>
          <button onClick={fetchData} className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <button onClick={exportExcel} disabled={!data} className="inline-flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300">
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </button>
          <button onClick={exportPrint} disabled={!data} className="inline-flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300">
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>

        {/* Bucket summary cards */}
        {data && (
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4">
            {BUCKETS.map((b) => (
              <div key={b.key} className="bg-white rounded-xl border border-gray-100 shadow-sm p-3">
                <p className="text-xs font-medium text-gray-500">{b.label}</p>
                <p className={`text-lg font-bold ${bucketColor(b.key)}`}>{fmt(data.totals[b.key])}</p>
              </div>
            ))}
            <div className="bg-amber-600 rounded-xl shadow-sm p-3 text-white">
              <p className="text-xs font-medium opacity-90">Total Outstanding</p>
              <p className="text-lg font-bold">{fmt(data.totals.total)}</p>
            </div>
          </div>
        )}

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader className="h-8 w-8 animate-spin text-amber-600" /></div>
          ) : data && data.parties.length > 0 ? (
            <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">{partyLabel}</th>
                    {BUCKETS.map((b) => (
                      <th key={b.key} className="px-3 py-3 text-right text-xs font-semibold text-gray-600 uppercase">{b.label}</th>
                    ))}
                    <th className="px-4 py-3 text-right text-xs font-semibold text-amber-700 uppercase">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginate(data.parties, page, pageSize).map((p) => (
                    <Fragment key={p.partyId}>
                      <tr className="hover:bg-amber-50/40 cursor-pointer" onClick={() => setExpanded((e) => ({ ...e, [p.partyId]: !e[p.partyId] }))}>
                        <td className="px-4 py-2.5 font-medium text-gray-800 flex items-center gap-1">
                          {expanded[p.partyId] ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                          {p.partyName}
                        </td>
                        {BUCKETS.map((b) => (
                          <td key={b.key} className={`px-3 py-2.5 text-right ${p[b.key] ? bucketColor(b.key) : "text-gray-300"}`}>
                            {p[b.key] ? fmt(p[b.key]) : "—"}
                          </td>
                        ))}
                        <td className="px-4 py-2.5 text-right font-semibold text-gray-900">{fmt(p.total)}</td>
                      </tr>
                      {expanded[p.partyId] && p.invoices.map((inv) => (
                        <tr key={inv.invoiceNumber} className="bg-gray-50/50 text-xs">
                          <td className="px-4 py-1.5 pl-10 text-gray-600">
                            <span className="font-mono">{inv.invoiceNumber}</span>
                            <span className="text-gray-400"> · {new Date(inv.invoiceDate).toLocaleDateString("en-IN")}</span>
                            {inv.daysOverdue > 0 && <span className="text-red-500"> · {inv.daysOverdue}d overdue</span>}
                          </td>
                          <td colSpan={5} className="px-3 py-1.5 text-right text-gray-500">
                            Paid {fmt(inv.paid)} of {fmt(inv.total)}
                          </td>
                          <td className="px-4 py-1.5 text-right font-medium text-gray-700">{fmt(inv.outstanding)}</td>
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-amber-600 text-white font-bold">
                    <td className="px-4 py-3">TOTAL</td>
                    {BUCKETS.map((b) => (
                      <td key={b.key} className="px-3 py-3 text-right">{fmt(data.totals[b.key])}</td>
                    ))}
                    <td className="px-4 py-3 text-right">{fmt(data.totals.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <Pagination page={page} totalItems={data.parties.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
            </>
          ) : (
            <div className="text-center py-16 text-gray-400">
              <Clock className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <div>No outstanding {mode === "receivables" ? "receivables" : "payables"}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AgingReport;
