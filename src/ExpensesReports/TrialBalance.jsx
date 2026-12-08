import { useState, useEffect, useCallback, Fragment } from "react";
import { Scale, RefreshCw, Loader, CheckCircle, AlertTriangle, FileSpreadsheet, Printer } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import { fyOptions } from "../utils/reportConstants";

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Net opening as Dr/Cr text
const openingText = (r) => {
  const net = (r.openingDebit || 0) - (r.openingCredit || 0);
  if (Math.abs(net) < 0.005) return "—";
  return `${fmt(Math.abs(net))} ${net >= 0 ? "Dr" : "Cr"}`;
};

// Net closing as Dr/Cr text. Positive = debit balance, negative = credit balance.
const netClosingText = (net) => {
  const n = Number(net) || 0;
  if (Math.abs(n) < 0.005) return "—";
  return `${fmt(Math.abs(n))} ${n >= 0 ? "Dr" : "Cr"}`;
};

const TrialBalance = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split("T")[0]);
  const [financialYear, setFinancialYear] = useState("");

  const fetchTB = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getTrialBalance({
        asOfDate,
        financialYear: financialYear || undefined,
      });
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load trial balance");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load trial balance");
    } finally {
      setLoading(false);
    }
  }, [asOfDate, financialYear]);

  useEffect(() => {
    fetchTB();
  }, [fetchTB]);

  const totals = data?.totals;

  // The backend supplies the period movement totals. Fall back to summing the rows
  // so a partially-deployed backend renders a real figure instead of ₹0.00.
  const movementTotals = (() => {
    const rows = data?.rows || [];
    return {
      debit: totals?.totalMovementDebit ?? rows.reduce((s, r) => s + (r.movementDebit || 0), 0),
      credit: totals?.totalMovementCredit ?? rows.reduce((s, r) => s + (r.movementCredit || 0), 0),
    };
  })();

  const periodLabel = financialYear ? `FY ${financialYear}` : `As on ${new Date(asOfDate).toLocaleDateString("en-IN")}`;

  const handleExcel = () => {
    if (!data) return;
    const rows = [];
    data.grouped.forEach((g) => {
      g.accounts.forEach((r) => {
        rows.push({
          "Account Group": g.accountGroup,
          Account: r.accountName,
          ...(financialYear ? { "Opening (Net)": (r.openingDebit || 0) - (r.openingCredit || 0) } : {}),
          Debit: financialYear ? r.movementDebit : r.closingDebit,
          Credit: financialYear ? r.movementCredit : r.closingCredit,
          "Closing Debit": r.closingDebit,
          "Closing Credit": r.closingCredit,
        });
      });
    });
    rows.push({
      "Account Group": "",
      Account: "TOTAL",
      // In FY mode the Debit/Credit columns hold the year's movement, not the closing balance
      Debit: financialYear ? movementTotals.debit : totals.totalDebit,
      Credit: financialYear ? movementTotals.credit : totals.totalCredit,
      "Closing Debit": totals.totalDebit,
      "Closing Credit": totals.totalCredit,
    });
    downloadExcelWithLogging(rows, `Trial-Balance-${financialYear || asOfDate}.xlsx`, "Reports", "Trial Balance");
  };

  const handlePrint = () => {
    if (!data) return;
    // The printed report mirrors the on-screen columns exactly, including the
    // opening/closing columns in financial-year mode.
    const cols = financialYear ? 5 : 3;
    const num = (v) =>
      v ? Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—";

    const head = `<tr><th>Account</th>${financialYear ? `<th class="num">Opening</th>` : ""}<th class="num">Debit${financialYear ? " (year)" : ""}</th><th class="num">Credit${financialYear ? " (year)" : ""}</th>${financialYear ? `<th class="num">Closing</th>` : ""}</tr>`;

    let body = `<table><thead>${head}</thead><tbody>`;
    data.grouped.forEach((g) => {
      body += `<tr class="grp"><td colspan="${cols}">${g.accountGroup}</td></tr>`;
      g.accounts.forEach((r) => {
        body += `<tr><td>${r.accountName}</td>`;
        if (financialYear) body += `<td class="num">${openingText(r)}</td>`;
        body += `<td class="num">${num(financialYear ? r.movementDebit : r.closingDebit)}</td>`;
        body += `<td class="num">${num(financialYear ? r.movementCredit : r.closingCredit)}</td>`;
        if (financialYear) body += `<td class="num">${netClosingText((r.closingDebit || 0) - (r.closingCredit || 0))}</td>`;
        body += `</tr>`;
      });
      body += `<tr class="sub"><td class="num">Subtotal</td>`;
      if (financialYear) body += `<td class="num"></td>`;
      body += `<td class="num">${num(financialYear ? g.groupMovementDebit : g.groupDebit)}</td>`;
      body += `<td class="num">${num(financialYear ? g.groupMovementCredit : g.groupCredit)}</td>`;
      if (financialYear) body += `<td class="num">${netClosingText(g.groupNetClosing)}</td>`;
      body += `</tr>`;
    });
    body += `<tr class="total"><td>TOTAL${financialYear ? " (year movement)" : " (Closing)"}</td>`;
    if (financialYear) body += `<td class="num"></td>`;
    body += `<td class="num">${num(financialYear ? movementTotals.debit : totals.totalDebit)}</td>`;
    body += `<td class="num">${num(financialYear ? movementTotals.credit : totals.totalCredit)}</td>`;
    if (financialYear) body += `<td class="num">Dr ${num(totals.totalDebit)} / Cr ${num(totals.totalCredit)}</td>`;
    body += `</tr></tbody></table>`;

    printReport({
      title: "Trial Balance",
      metaLines: [
        periodLabel,
        totals.isBalanced ? "Balanced" : `Out of balance by ₹${Math.abs(totals.difference)}`,
      ],
      bodyHtml: body,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-600 rounded-lg">
              <Scale className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Trial Balance</h1>
              <p className="text-sm text-gray-500">Closing debit &amp; credit of every ledger account</p>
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

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">As of date</label>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Financial Year (optional)</label>
              <select
                value={financialYear}
                onChange={(e) => setFinancialYear(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500"
              >
                <option value="">All time (up to date)</option>
                {fyOptions().map((fy) => (
                  <option key={fy} value={fy}>{fy}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={fetchTB}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
              >
                <RefreshCw className="h-4 w-4" /> Generate
              </button>
            </div>
          </div>
        </div>

        {/* Balanced banner */}
        {totals && (
          <div className={`mb-4 p-3 rounded-lg flex items-center gap-2 ${totals.isBalanced ? "bg-green-50 border border-green-200 text-green-800" : "bg-red-50 border border-red-200 text-red-800"}`}>
            {totals.isBalanced ? <CheckCircle className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            {totals.isBalanced
              ? "Trial balance is balanced — total debits equal total credits."
              : `Out of balance by ${fmt(Math.abs(totals.difference))}. Check unbalanced or unposted entries.`}
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>
        )}

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader className="h-8 w-8 animate-spin text-purple-600" />
            </div>
          ) : !data || !(data.grouped || []).length ? (
            <div className="text-center py-16 text-gray-400">
              <Scale className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <div>No ledger activity for this period</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100 sticky top-0">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Account</th>
                    {financialYear && (
                      <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Opening</th>
                    )}
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">{financialYear ? "Debit (year)" : "Debit"}</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">{financialYear ? "Credit (year)" : "Credit"}</th>
                    {financialYear && (
                      <th className="px-4 py-3 text-right text-xs font-semibold text-purple-700 uppercase">Closing</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.grouped.map((group) => (
                    <Fragment key={group.accountGroup}>
                      <tr className="bg-gray-50/70">
                        <td colSpan={financialYear ? 5 : 3} className="px-4 py-2 text-sm font-bold text-gray-700 uppercase tracking-wide">
                          {group.accountGroup}
                        </td>
                      </tr>
                      {group.accounts.map((r) => (
                        <tr key={group.accountGroup + r.accountName} className="hover:bg-purple-50/40">
                          <td className="px-4 py-2.5 text-sm text-gray-800 pl-8">{r.accountName}</td>
                          {financialYear && (
                            <td className="px-4 py-2.5 text-sm text-right text-gray-500">{openingText(r)}</td>
                          )}
                          <td className="px-4 py-2.5 text-sm text-right text-gray-900">
                            {financialYear
                              ? (r.movementDebit ? fmt(r.movementDebit) : "—")
                              : (r.closingDebit ? fmt(r.closingDebit) : "—")}
                          </td>
                          <td className="px-4 py-2.5 text-sm text-right text-gray-900">
                            {financialYear
                              ? (r.movementCredit ? fmt(r.movementCredit) : "—")
                              : (r.closingCredit ? fmt(r.closingCredit) : "—")}
                          </td>
                          {financialYear && (
                            <td className="px-4 py-2.5 text-sm text-right font-medium text-purple-700">
                              {netClosingText((r.closingDebit || 0) - (r.closingCredit || 0))}
                            </td>
                          )}
                        </tr>
                      ))}
                      {/* Subtotals come straight from the backend — nothing is re-derived here */}
                      <tr className="bg-gray-50/40 border-t border-gray-200">
                        <td className="px-4 py-2 text-xs font-semibold text-gray-500 text-right pr-4">Subtotal</td>
                        {financialYear && <td></td>}
                        <td className="px-4 py-2 text-sm text-right font-semibold text-gray-700">
                          {fmt(financialYear ? group.groupMovementDebit : group.groupDebit)}
                        </td>
                        <td className="px-4 py-2 text-sm text-right font-semibold text-gray-700">
                          {fmt(financialYear ? group.groupMovementCredit : group.groupCredit)}
                        </td>
                        {financialYear && (
                          <td className="px-4 py-2 text-sm text-right font-semibold text-purple-700">
                            {netClosingText(group.groupNetClosing)}
                          </td>
                        )}
                      </tr>
                    </Fragment>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-purple-600 text-white">
                    <td className="px-4 py-3 text-sm font-bold">
                      {financialYear ? "TOTAL (year movement)" : "TOTAL (Closing)"}
                    </td>
                    {financialYear && <td></td>}
                    {financialYear ? (
                      <>
                        <td className="px-4 py-3 text-right text-sm font-bold">{fmt(movementTotals.debit)}</td>
                        <td className="px-4 py-3 text-right text-sm font-bold">{fmt(movementTotals.credit)}</td>
                        <td className="px-4 py-3 text-right text-sm font-bold">
                          Dr {fmt(totals.totalDebit)} / Cr {fmt(totals.totalCredit)}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-4 py-3 text-right text-sm font-bold">{fmt(totals.totalDebit)}</td>
                        <td className="px-4 py-3 text-right text-sm font-bold">{fmt(totals.totalCredit)}</td>
                      </>
                    )}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {data?.note && (
          <p className="text-xs text-gray-400 mt-3">{data.note}</p>
        )}
      </div>
    </div>
  );
};

export default TrialBalance;
