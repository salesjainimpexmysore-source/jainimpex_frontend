import { useState, useEffect, useCallback } from "react";
import { ArrowLeftRight, RefreshCw, Loader, FileSpreadsheet, Printer, CheckCircle, AlertTriangle, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import { currentFYStart, todayISO } from "../utils/reportConstants";

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const formatDate = (d) => {
  if (!d) return "—";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? "—" : dt.toLocaleDateString("en-IN");
};

const FundsFlow = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fromDate, setFromDate] = useState(currentFYStart());
  const [toDate, setToDate] = useState(todayISO());

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getFundsFlow({ fromDate, toDate });
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load funds flow");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load funds flow");
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const sources = data?.sources || [];
  const applications = data?.applications || [];
  const totals = data?.totals;

  const exportRows = () => {
    const rows = [
      { Section: "Period", Particulars: `${fromDate} to ${toDate}`, Amount: "" },
      { Section: "", Particulars: "", Amount: "" },
      { Section: "SOURCES", Particulars: "", Amount: "" },
      ...sources.map((s) => ({ Section: "", Particulars: `${s.label} (${s.kind})`, Amount: s.amount })),
      { Section: "", Particulars: "Total Sources", Amount: totals?.sources ?? 0 },
      { Section: "", Particulars: "", Amount: "" },
      { Section: "APPLICATIONS", Particulars: "", Amount: "" },
      ...applications.map((a) => ({ Section: "", Particulars: `${a.label} (${a.kind})`, Amount: a.amount })),
      { Section: "", Particulars: "Total Applications", Amount: totals?.applications ?? 0 },
    ];
    return rows;
  };

  const handleExcel = async () => {
    if (!data) return;
    await downloadExcelWithLogging(
      exportRows(),
      `Funds-Flow-${fromDate}-to-${toDate}.xlsx`,
      "Reports",
      "Funds Flow",
      "EXCEL",
      { fromDate, toDate }
    );
  };

  const handlePrint = () => {
    if (!data) return;
    const block = (title, rows, total) => `
      <h3>${title}</h3>
      <table>
        <tbody>
          ${rows
            .map(
              (r) => `<tr><td>${r.label}</td><td class="muted">${r.kind}</td><td class="num">${fmt(r.amount)}</td></tr>`
            )
            .join("")}
          <tr class="total"><td colspan="2">Total ${title}</td><td class="num">${fmt(total)}</td></tr>
        </tbody>
      </table>`;
    printReport({
      title: "Funds Flow",
      metaLines: [`${formatDate(fromDate)} to ${formatDate(toDate)}`],
      bodyHtml: block("Sources", sources, totals?.sources) + block("Applications", applications, totals?.applications),
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-cyan-600 rounded-lg">
              <ArrowLeftRight className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Funds Flow</h1>
              <p className="text-sm text-gray-500">Sources and applications of funds for the period</p>
            </div>
          </div>
          {data && (
            <div className="flex gap-2">
              <button onClick={handleExcel} className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm">
                <FileSpreadsheet className="h-4 w-4" /> Excel
              </button>
              <button onClick={handlePrint} className="inline-flex items-center gap-2 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-800 text-sm">
                <Printer className="h-4 w-4" /> Print / PDF
              </button>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4 flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">From date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">To date</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500"
            />
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-4 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700"
          >
            <RefreshCw className="h-4 w-4" /> Generate
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader className="h-8 w-8 animate-spin text-cyan-600" />
          </div>
        ) : !data ? (
          <div className="text-center py-16 text-gray-400">No data available</div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-center gap-3">
                <ArrowUpCircle className="h-6 w-6 text-green-600" />
                <div>
                  <p className="text-xs text-gray-500">Total Sources</p>
                  <p className="text-lg font-bold text-gray-900">{fmt(totals?.sources)}</p>
                </div>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-center gap-3">
                <ArrowDownCircle className="h-6 w-6 text-amber-600" />
                <div>
                  <p className="text-xs text-gray-500">Total Applications</p>
                  <p className="text-lg font-bold text-gray-900">{fmt(totals?.applications)}</p>
                </div>
              </div>
              <div className={`rounded-xl shadow-sm border p-4 flex items-center gap-3 ${totals?.isBalanced ? "bg-green-50 border-green-200" : "bg-amber-50 border-amber-200"}`}>
                {totals?.isBalanced ? (
                  <CheckCircle className="h-6 w-6 text-green-600" />
                ) : (
                  <AlertTriangle className="h-6 w-6 text-amber-600" />
                )}
                <div>
                  <p className="text-xs text-gray-600">Difference</p>
                  <p className={`text-sm font-bold ${totals?.isBalanced ? "text-green-700" : "text-amber-700"}`}>
                    {fmt(totals?.difference)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[
                { title: "Sources of Funds", rows: sources, total: totals?.sources },
                { title: "Applications of Funds", rows: applications, total: totals?.applications },
              ].map((panel) => (
                <div key={panel.title} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="px-5 py-3 bg-gray-50 border-b border-gray-100">
                    <h3 className="text-sm font-bold text-gray-800">{panel.title}</h3>
                  </div>
                  {panel.rows.length === 0 ? (
                    <p className="px-5 py-8 text-sm text-gray-400 text-center">Nothing in this period</p>
                  ) : (
                    <table className="w-full">
                      <tbody className="divide-y divide-gray-100">
                        {panel.rows.map((r, i) => (
                          <tr key={`${r.label}-${i}`} className="hover:bg-gray-50">
                            <td className="px-5 py-2.5">
                              <div className="text-sm text-gray-900">{r.label}</div>
                              <div className="text-xs text-gray-400">{r.kind}</div>
                            </td>
                            <td className="px-5 py-2.5 text-sm text-right text-gray-900">{fmt(r.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-cyan-600 text-white">
                          <td className="px-5 py-2.5 text-sm font-bold">Total</td>
                          <td className="px-5 py-2.5 text-sm font-bold text-right">{fmt(panel.total)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 text-sm text-gray-600">
              <span className="font-medium text-gray-700">Net result for the period: </span>
              <span className={data.netProfit >= 0 ? "text-green-700 font-bold" : "text-red-700 font-bold"}>
                {fmt(data.netProfit)}
              </span>
            </div>

            {data.note && <p className="text-xs text-gray-400">{data.note}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

export default FundsFlow;
