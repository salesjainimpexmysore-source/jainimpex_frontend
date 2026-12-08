import { useState, useEffect, useCallback } from "react";
import { Gauge, RefreshCw, Loader, FileSpreadsheet, Printer } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import { todayISO } from "../utils/reportConstants";

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * All ratios arrive pre-computed from the server. A null value means the
 * denominator was zero, which is shown as N/A rather than a misleading 0.
 */
const RatioRow = ({ label, value, hint, benchmark, format = "ratio" }) => {
  const display =
    value == null
      ? "N/A"
      : format === "pct"
        ? `${value}%`
        : format === "currency"
          ? fmt(value)
          : value;

  const tone =
    value == null
      ? "text-gray-400"
      : benchmark == null
        ? "text-gray-900"
        : benchmark(value)
          ? "text-green-700"
          : "text-amber-700";

  return (
    <div className="flex items-start justify-between py-2.5 border-b border-gray-100 last:border-0">
      <div>
        <p className="text-sm text-gray-800">{label}</p>
        {hint && <p className="text-xs text-gray-400 mt-0.5">{hint}</p>}
      </div>
      <span className={`text-sm font-bold ${tone}`}>{display}</span>
    </div>
  );
};

const RatioAnalysis = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [asOfDate, setAsOfDate] = useState(todayISO());

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getRatioAnalysis({ asOfDate });
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load ratio analysis");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load ratio analysis");
    } finally {
      setLoading(false);
    }
  }, [asOfDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const ratios = data?.ratios || {};
  const position = data?.position || {};

  const exportRows = () => [
    { Particular: "As on", Value: asOfDate },
    { Particular: "", Value: "" },
    { Particular: "LIQUIDITY", Value: "" },
    { Particular: "Current Ratio", Value: ratios.currentRatio ?? "N/A" },
    { Particular: "Working Capital", Value: ratios.workingCapital ?? "N/A" },
    { Particular: "", Value: "" },
    { Particular: "SOLVENCY", Value: "" },
    { Particular: "Debt / Equity", Value: ratios.debtEquityRatio ?? "N/A" },
    { Particular: "Equity Ratio %", Value: ratios.equityRatioPct ?? "N/A" },
    { Particular: "", Value: "" },
    { Particular: "PROFITABILITY", Value: "" },
    { Particular: "Gross Margin %", Value: ratios.grossMarginPct ?? "N/A" },
    { Particular: "Net Margin %", Value: ratios.netMarginPct ?? "N/A" },
    { Particular: "Return on Assets %", Value: ratios.returnOnAssetsPct ?? "N/A" },
    { Particular: "Return on Equity %", Value: ratios.returnOnEquityPct ?? "N/A" },
    { Particular: "Expense Ratio %", Value: ratios.expenseRatioPct ?? "N/A" },
    { Particular: "", Value: "" },
    { Particular: "POSITION", Value: "" },
    { Particular: "Total Assets", Value: position.totalAssets ?? 0 },
    { Particular: "Total Liabilities", Value: position.totalLiabilities ?? 0 },
    { Particular: "Equity", Value: position.equity ?? 0 },
    { Particular: "Net Profit", Value: position.netProfit ?? 0 },
    { Particular: "Current Assets", Value: position.currentAssets ?? 0 },
    { Particular: "Current Liabilities", Value: position.currentLiabilities ?? 0 },
  ];

  const handleExcel = async () => {
    if (!data) return;
    await downloadExcelWithLogging(
      exportRows(),
      `Ratio-Analysis-${asOfDate}.xlsx`,
      "Reports",
      "Ratio Analysis",
      "EXCEL",
      { asOfDate }
    );
  };

  const handlePrint = () => {
    if (!data) return;
    const rows = exportRows()
      .map(
        (r) =>
          `<tr${r.Value === "" && r.Particular ? ' class="head"' : ""}>
             <td>${r.Particular}</td><td class="num">${typeof r.Value === "number" ? r.Value.toLocaleString("en-IN") : r.Value}</td>
           </tr>`
      )
      .join("");
    printReport({
      title: "Ratio Analysis",
      metaLines: [`As on ${asOfDate}`],
      bodyHtml: `<table><tbody>${rows}</tbody></table>`,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-teal-600 rounded-lg">
              <Gauge className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Ratio Analysis</h1>
              <p className="text-sm text-gray-500">Key financial ratios from the books</p>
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
            <label className="block text-xs font-medium text-gray-600 mb-1">As of date</label>
            <input
              type="date"
              value={asOfDate}
              onChange={(e) => setAsOfDate(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700"
          >
            <RefreshCw className="h-4 w-4" /> Generate
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader className="h-8 w-8 animate-spin text-teal-600" />
          </div>
        ) : !data ? (
          <div className="text-center py-16 text-gray-400">No data available</div>
        ) : (
          <div className="space-y-4">
            {/* Position cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Total Assets", value: position.totalAssets },
                { label: "Total Liabilities", value: position.totalLiabilities },
                { label: "Equity", value: position.equity },
                { label: "Net Profit", value: position.netProfit, signed: true },
              ].map((c) => (
                <div key={c.label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
                  <p className="text-xs text-gray-500 mb-1">{c.label}</p>
                  <p className={`text-lg font-bold ${c.signed && c.value < 0 ? "text-red-700" : "text-gray-900"}`}>
                    {fmt(c.value)}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                <h3 className="text-sm font-bold text-gray-800 mb-2">Liquidity</h3>
                <RatioRow label="Current Ratio" value={ratios.currentRatio} hint="Current assets ÷ current liabilities" benchmark={(v) => v >= 1} />
                <RatioRow label="Working Capital" value={ratios.workingCapital} format="currency" hint="Current assets − current liabilities" benchmark={(v) => v >= 0} />
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                <h3 className="text-sm font-bold text-gray-800 mb-2">Solvency</h3>
                <RatioRow label="Debt / Equity" value={ratios.debtEquityRatio} hint="Total liabilities ÷ equity" benchmark={(v) => v < 2} />
                <RatioRow label="Equity Ratio" value={ratios.equityRatioPct} format="pct" hint="Equity ÷ total assets" benchmark={(v) => v > 0} />
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                <h3 className="text-sm font-bold text-gray-800 mb-2">Profitability</h3>
                <RatioRow label="Gross Margin" value={ratios.grossMarginPct} format="pct" hint="(Income − direct costs) ÷ income" benchmark={(v) => v > 0} />
                <RatioRow label="Net Margin" value={ratios.netMarginPct} format="pct" hint="Net profit ÷ income" benchmark={(v) => v > 0} />
                <RatioRow label="Return on Assets" value={ratios.returnOnAssetsPct} format="pct" hint="Net profit ÷ total assets" benchmark={(v) => v > 0} />
                <RatioRow label="Return on Equity" value={ratios.returnOnEquityPct} format="pct" hint="Net profit ÷ equity" benchmark={(v) => v > 0} />
                <RatioRow label="Expense Ratio" value={ratios.expenseRatioPct} format="pct" hint="Total expenses ÷ income" />
              </div>
            </div>

            {data.note && <p className="text-xs text-gray-400">{data.note}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

export default RatioAnalysis;
