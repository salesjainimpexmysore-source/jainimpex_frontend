import { useState, useEffect, useCallback } from "react";
import { TrendingUp, RefreshCw, Loader, FileSpreadsheet, Printer } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import { fyOptions } from "../utils/reportConstants";

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const Section = ({ section }) => {
  if (!section) return null;
  return (
    <div className="mb-4">
      <div className="flex justify-between items-center px-4 py-2 bg-gray-100 rounded-t-lg">
        <span className="text-sm font-bold text-gray-700">{section.label}</span>
        <span className="text-sm font-bold text-gray-900">{fmt(section.total)}</span>
      </div>
      <div className="border border-t-0 border-gray-100 rounded-b-lg divide-y divide-gray-50">
        {section.accounts.length === 0 ? (
          <div className="px-4 py-2 text-sm text-gray-400">No entries</div>
        ) : (
          section.accounts.map((a) => (
            <div key={a.accountName} className="flex justify-between px-6 py-2 text-sm">
              <span className="text-gray-700">{a.accountName}</span>
              <span className="text-gray-900">{fmt(a.amount)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const ProfitLoss = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [financialYear, setFinancialYear] = useState(fyOptions()[0]);

  const fetchPL = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getProfitLoss({ financialYear });
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load P&L");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load P&L");
    } finally {
      setLoading(false);
    }
  }, [financialYear]);

  useEffect(() => {
    fetchPL();
  }, [fetchPL]);

  const s = data?.summary;

  const handleExcel = () => {
    if (!data) return;
    const rows = [];
    const pushSection = (sec) => {
      rows.push({ Section: sec.label, Account: "", Amount: sec.total });
      sec.accounts.forEach((a) => rows.push({ Section: "", Account: a.accountName, Amount: a.amount }));
    };
    pushSection(data.sections.income);
    rows.push({ Section: "Gross Profit", Account: "", Amount: s.grossProfit });
    pushSection(data.sections.directCosts);
    pushSection(data.sections.indirectExpenses);
    rows.push({ Section: s.netProfit >= 0 ? "Net Profit" : "Net Loss", Account: "", Amount: Math.abs(s.netProfit) });
    downloadExcelWithLogging(rows, `Profit-and-Loss-FY-${financialYear}.xlsx`, "Reports", "Profit and Loss");
  };

  const handlePrint = () => {
    if (!data) return;
    const fnum = (n) => (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    const sectionHtml = (sec) => {
      let h = `<tr class="grp"><td>${sec.label}</td><td class="num">${fnum(sec.total)}</td></tr>`;
      sec.accounts.forEach((a) => { h += `<tr><td style="padding-left:24px">${a.accountName}</td><td class="num">${fnum(a.amount)}</td></tr>`; });
      return h;
    };
    let body = `<table><tbody>`;
    body += sectionHtml(data.sections.income);
    body += `<tr class="sub"><td>Gross Profit (Income − Direct Costs)</td><td class="num">${fnum(s.grossProfit)}</td></tr>`;
    body += sectionHtml(data.sections.directCosts);
    body += sectionHtml(data.sections.indirectExpenses);
    body += `<tr class="total"><td>${s.netProfit >= 0 ? "NET PROFIT" : "NET LOSS"}</td><td class="num">${fnum(Math.abs(s.netProfit))}</td></tr>`;
    body += `</tbody></table>`;
    printReport({ title: "Profit & Loss Statement", metaLines: [`FY ${financialYear}`], bodyHtml: body });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full max-w-4xl mx-auto">
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-teal-600 rounded-lg">
              <TrendingUp className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Profit &amp; Loss</h1>
              <p className="text-sm text-gray-500">Income, costs and net profit for the period</p>
            </div>
          </div>
          <div className="flex gap-2 items-end">
            <select
              value={financialYear}
              onChange={(e) => setFinancialYear(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500"
            >
              {fyOptions().map((fy) => <option key={fy} value={fy}>FY {fy}</option>)}
            </select>
            <button onClick={fetchPL} className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            {data && (
              <>
                <button onClick={handleExcel} className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                  <FileSpreadsheet className="h-4 w-4" /> Excel
                </button>
                <button onClick={handlePrint} className="inline-flex items-center gap-2 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-800">
                  <Printer className="h-4 w-4" /> Print / PDF
                </button>
              </>
            )}
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        {loading ? (
          <div className="flex items-center justify-center py-12"><Loader className="h-8 w-8 animate-spin text-teal-600" /></div>
        ) : data ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <Section section={data.sections.income} />

            <div className="flex justify-between px-4 py-2 bg-blue-50 rounded-lg mb-4">
              <span className="text-sm font-bold text-blue-800">Gross Profit (Income − Direct Costs)</span>
              <span className={`text-sm font-bold ${s.grossProfit >= 0 ? "text-blue-800" : "text-red-700"}`}>{fmt(s.grossProfit)}</span>
            </div>

            <Section section={data.sections.directCosts} />
            <Section section={data.sections.indirectExpenses} />

            <div className={`flex justify-between px-4 py-3 rounded-lg ${s.netProfit >= 0 ? "bg-green-600" : "bg-red-600"} text-white`}>
              <span className="text-base font-bold">{s.netProfit >= 0 ? "Net Profit" : "Net Loss"}</span>
              <span className="text-base font-bold">{fmt(Math.abs(s.netProfit))}</span>
            </div>

            {data.note && <p className="text-xs text-gray-400 mt-3">{data.note}</p>}
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default ProfitLoss;
