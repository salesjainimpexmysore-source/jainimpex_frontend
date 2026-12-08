import { useState, useEffect, useCallback } from "react";
import { BookOpen, RefreshCw, Loader, FileSpreadsheet, Printer } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import Pagination, { paginate } from "../utils/Pagination";

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const todayStr = () => new Date().toISOString().split("T")[0];
const fyStartStr = () => {
  const now = new Date();
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return `${startYear}-04-01`;
};

const GeneralLedger = () => {
  const [accounts, setAccounts] = useState([]);
  const [accountName, setAccountName] = useState("");
  const [fromDate, setFromDate] = useState(fyStartStr());
  const [toDate, setToDate] = useState(todayStr());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiService.getLedgerAccounts();
        if (res.success) {
          setAccounts(res.data || []);
          if ((res.data || []).length && !accountName) setAccountName(res.data[0].accountName);
        }
      } catch (e) {
        console.error("Failed to load ledger accounts:", e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchLedger = useCallback(async () => {
    if (!accountName) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.getGeneralLedger({ accountName, fromDate, toDate });
      if (res.success) setData(res.data);
      else setError(res.message || "Failed to load ledger");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load ledger");
    } finally {
      setLoading(false);
    }
  }, [accountName, fromDate, toDate]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  const handleExcel = () => {
    if (!data) return;
    const rows = [];
    rows.push({ Date: "", Voucher: "", Narration: "Opening Balance", Debit: "", Credit: "", Balance: `${data.opening.amount} ${data.opening.type}` });
    data.rows.forEach((r) => rows.push({
      Date: new Date(r.date).toLocaleDateString("en-IN"),
      Voucher: r.voucherNumber,
      Narration: r.narration,
      Debit: r.debit || "",
      Credit: r.credit || "",
      Balance: `${r.balance} ${r.balanceType}`,
    }));
    rows.push({ Date: "", Voucher: "", Narration: "TOTALS / CLOSING", Debit: data.totals.totalDebit, Credit: data.totals.totalCredit, Balance: `${data.closing.amount} ${data.closing.type}` });
    downloadExcelWithLogging(rows, `Ledger-${accountName}-${fromDate}_${toDate}.xlsx`, "Reports", "General Ledger");
  };

  const handlePrint = () => {
    if (!data) return;
    const fnum = (n) => n ? (Number(n)).toLocaleString("en-IN", { minimumFractionDigits: 2 }) : "—";
    let body = `<table><thead><tr><th>Date</th><th>Voucher</th><th>Narration</th><th class="num">Debit</th><th class="num">Credit</th><th class="num">Balance</th></tr></thead><tbody>`;
    body += `<tr class="sub"><td colspan="5">Opening Balance</td><td class="num">${data.opening.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })} ${data.opening.type}</td></tr>`;
    data.rows.forEach((r) => {
      body += `<tr><td>${new Date(r.date).toLocaleDateString("en-IN")}</td><td>${r.voucherNumber}</td><td>${r.narration || ""}</td><td class="num">${fnum(r.debit)}</td><td class="num">${fnum(r.credit)}</td><td class="num">${r.balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })} ${r.balanceType}</td></tr>`;
    });
    body += `<tr class="total"><td colspan="3">TOTALS</td><td class="num">${data.totals.totalDebit.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td><td class="num">${data.totals.totalCredit.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td><td class="num">${data.closing.amount.toLocaleString("en-IN", { minimumFractionDigits: 2 })} ${data.closing.type}</td></tr>`;
    body += `</tbody></table>`;
    printReport({ title: `Ledger — ${accountName}`, metaLines: [`${new Date(fromDate).toLocaleDateString("en-IN")} to ${new Date(toDate).toLocaleDateString("en-IN")}`], bodyHtml: body });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        <div className="mb-6 flex items-center gap-3">
          <div className="p-2 bg-cyan-600 rounded-lg">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">General Ledger</h1>
            <p className="text-sm text-gray-500">All transactions for a ledger account with running balance</p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Account</label>
              <select value={accountName} onChange={(e) => setAccountName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-cyan-500">
                {accounts.map((a) => (
                  <option key={a.accountName} value={a.accountName}>{a.accountName} ({a.accountGroup})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">From</label>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">To</label>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg" />
            </div>
          </div>
          <div className="mt-3">
            <button onClick={fetchLedger} className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-700">
              <RefreshCw className="h-4 w-4" /> Generate
            </button>
            {data && (
              <>
                <button onClick={handleExcel} className="ml-2 inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                  <FileSpreadsheet className="h-4 w-4" /> Excel
                </button>
                <button onClick={handlePrint} className="ml-2 inline-flex items-center gap-2 px-4 py-2 bg-gray-700 text-white rounded-lg hover:bg-gray-800">
                  <Printer className="h-4 w-4" /> Print / PDF
                </button>
              </>
            )}
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader className="h-8 w-8 animate-spin text-cyan-600" /></div>
          ) : data ? (
            <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Voucher</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Narration</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Debit</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Credit</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr className="bg-gray-50/60">
                    <td colSpan={5} className="px-4 py-2 text-sm font-medium text-gray-600">Opening Balance</td>
                    <td className="px-4 py-2 text-right text-sm font-semibold text-gray-800">{fmt(data.opening.amount)} {data.opening.type}</td>
                  </tr>
                  {data.rows.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-gray-400">No transactions in this period</td></tr>
                  ) : (
                    paginate(data.rows, page, pageSize).map((r, i) => (
                      <tr key={i} className="hover:bg-cyan-50/40">
                        <td className="px-4 py-2 text-sm text-gray-700">{new Date(r.date).toLocaleDateString("en-IN")}</td>
                        <td className="px-4 py-2 text-sm font-mono text-gray-600">{r.voucherNumber}</td>
                        <td className="px-4 py-2 text-sm text-gray-600">{r.narration}</td>
                        <td className="px-4 py-2 text-right text-sm text-gray-900">{r.debit ? fmt(r.debit) : "—"}</td>
                        <td className="px-4 py-2 text-right text-sm text-gray-900">{r.credit ? fmt(r.credit) : "—"}</td>
                        <td className="px-4 py-2 text-right text-sm font-medium text-gray-900">{fmt(r.balance)} {r.balanceType}</td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-100 font-semibold">
                    <td colSpan={3} className="px-4 py-2 text-sm text-right">Totals</td>
                    <td className="px-4 py-2 text-right text-sm">{fmt(data.totals.totalDebit)}</td>
                    <td className="px-4 py-2 text-right text-sm">{fmt(data.totals.totalCredit)}</td>
                    <td className="px-4 py-2 text-right text-sm text-cyan-700">{fmt(data.closing.amount)} {data.closing.type}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {data.rows.length > 0 && (
              <Pagination page={page} totalItems={data.rows.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
            )}
            </>
          ) : (
            <div className="text-center py-16 text-gray-400">Select an account to view its ledger</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default GeneralLedger;
