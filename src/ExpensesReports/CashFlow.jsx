import { useState, useEffect, useCallback } from "react";
import { Waves, RefreshCw, Loader, FileSpreadsheet, Printer, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import { buildFYOptions } from "../utils/reportConstants";

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fnum = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CashFlow = () => {
  const fyOptions = buildFYOptions();
  const [financialYear, setFinancialYear] = useState(fyOptions[0]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getCashFlow({ financialYear });
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load cash flow");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load cash flow");
    } finally {
      setLoading(false);
    }
  }, [financialYear]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const exportExcel = () => {
    if (!data) return;
    const rows = [];
    rows.push({ Section: "Opening Cash & Bank", Account: "", Inflow: "", Outflow: "", Net: data.openingCash });
    data.activities.forEach((act) => {
      rows.push({ Section: act.label, Account: "", Inflow: "", Outflow: "", Net: "" });
      act.inflows.forEach((l) => rows.push({ Section: "", Account: l.accountName, Inflow: l.amount, Outflow: "", Net: "" }));
      act.outflows.forEach((l) => rows.push({ Section: "", Account: l.accountName, Inflow: "", Outflow: l.amount, Net: "" }));
      rows.push({ Section: `Net cash from ${act.label}`, Account: "", Inflow: "", Outflow: "", Net: act.total });
    });
    rows.push({ Section: "Net Change in Cash", Account: "", Inflow: "", Outflow: "", Net: data.summary.netCashFlow });
    rows.push({ Section: "Closing Cash & Bank", Account: "", Inflow: "", Outflow: "", Net: data.summary.closingCash });
    downloadExcelWithLogging(rows, `Cash-Flow-FY-${financialYear}.xlsx`, "Reports", "Cash Flow Statement");
  };

  const exportPrint = () => {
    if (!data) return;
    let body = `<table><tbody>`;
    body += `<tr class="sub"><td>Opening Cash &amp; Bank Balance</td><td class="num">${fnum(data.openingCash)}</td></tr>`;
    data.activities.forEach((act) => {
      body += `<tr class="grp"><td>${act.label}</td><td class="num"></td></tr>`;
      act.inflows.forEach((l) => { body += `<tr><td>&nbsp;&nbsp;${l.accountName}</td><td class="num">${fnum(l.amount)}</td></tr>`; });
      act.outflows.forEach((l) => { body += `<tr><td>&nbsp;&nbsp;${l.accountName}</td><td class="num">(${fnum(l.amount)})</td></tr>`; });
      body += `<tr class="sub"><td>Net cash from ${act.label}</td><td class="num">${fnum(act.total)}</td></tr>`;
    });
    body += `<tr class="total"><td>Net Change in Cash</td><td class="num">${fnum(data.summary.netCashFlow)}</td></tr>`;
    body += `<tr class="sub"><td>Closing Cash &amp; Bank Balance</td><td class="num">${fnum(data.summary.closingCash)}</td></tr>`;
    body += `</tbody></table>`;
    printReport({ title: "Cash Flow Statement", metaLines: [`FY ${financialYear}`], bodyHtml: body });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-700 rounded-lg"><Waves className="h-6 w-6 text-white" /></div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Cash Flow Statement</h1>
              <p className="text-sm text-gray-500">Where cash came from and where it went</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {fyOptions.map((fy) => <option key={fy} value={fy}>FY {fy}</option>)}
            </select>
            <button onClick={exportExcel} disabled={!data} className="inline-flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300">
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </button>
            <button onClick={exportPrint} disabled={!data} className="inline-flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300">
              <Printer className="h-4 w-4" /> Print
            </button>
            <button onClick={fetchData} className="inline-flex items-center gap-2 px-3 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader className="h-8 w-8 animate-spin text-slate-700" /></div>
        ) : data ? (
          <>
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <SummaryCard label="Operating" value={data.summary.operating} />
              <SummaryCard label="Investing" value={data.summary.investing} />
              <SummaryCard label="Financing" value={data.summary.financing} />
              <SummaryCard label="Net Change" value={data.summary.netCashFlow} highlight />
            </div>

            {/* Opening */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-3 flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Opening Cash &amp; Bank Balance</span>
              <span className="font-semibold text-gray-900">{fmt(data.openingCash)}</span>
            </div>

            {/* Activities */}
            <div className="space-y-4">
              {data.activities.map((act) => (
                <div key={act.key} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-semibold text-gray-900">{act.label}</h2>
                    <span className={`font-semibold ${act.total >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(act.total)}</span>
                  </div>
                  <div className="divide-y divide-gray-50">
                    {act.inflows.length === 0 && act.outflows.length === 0 ? (
                      <div className="px-4 py-3 text-sm text-gray-400">No activity</div>
                    ) : (
                      <>
                        {act.inflows.map((l, i) => (
                          <div key={`in-${i}`} className="px-4 py-2 flex items-center justify-between text-sm">
                            <span className="flex items-center gap-2 text-gray-700"><ArrowDownCircle className="h-4 w-4 text-green-500" /> {l.accountName}</span>
                            <span className="text-green-700">{fmt(l.amount)}</span>
                          </div>
                        ))}
                        {act.outflows.map((l, i) => (
                          <div key={`out-${i}`} className="px-4 py-2 flex items-center justify-between text-sm">
                            <span className="flex items-center gap-2 text-gray-700"><ArrowUpCircle className="h-4 w-4 text-red-500" /> {l.accountName}</span>
                            <span className="text-red-700">({fmt(l.amount)})</span>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Closing */}
            <div className="bg-slate-700 text-white rounded-xl shadow-sm p-4 mt-4 flex items-center justify-between">
              <span className="font-medium">Closing Cash &amp; Bank Balance</span>
              <span className="text-lg font-bold">{fmt(data.summary.closingCash)}</span>
            </div>

            <p className="text-xs text-gray-400 mt-4">{data.note}</p>
          </>
        ) : null}
      </div>
    </div>
  );
};

const SummaryCard = ({ label, value, highlight }) => (
  <div className={`rounded-xl border shadow-sm p-4 text-center ${highlight ? "bg-slate-700 text-white border-slate-700" : "bg-white border-gray-100"}`}>
    <p className={`text-xs ${highlight ? "text-slate-200" : "text-gray-500"}`}>{label}</p>
    <p className={`text-lg font-bold ${highlight ? "text-white" : value >= 0 ? "text-green-600" : "text-red-600"}`}>{fmt(value)}</p>
  </div>
);

export default CashFlow;
