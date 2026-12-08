import { useState, useEffect, useCallback } from "react";
import {
  Landmark,
  RefreshCw,
  Loader,
  CheckCircle,
  AlertTriangle,
  Save,
} from "lucide-react";
import apiService from "../services/api";
import Pagination, { paginate } from "../utils/Pagination";

const inr = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const todayStr = () => new Date().toISOString().split("T")[0];

const BankReconciliation = () => {
  const [banks, setBanks] = useState([]);
  const [bankAccountId, setBankAccountId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState(todayStr());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [stmtBalance, setStmtBalance] = useState("");
  const [stmtDate, setStmtDate] = useState(todayStr());
  const [savingStmt, setSavingStmt] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Load bank accounts once
  useEffect(() => {
    (async () => {
      try {
        const res = await apiService.getBankAccounts({ isActive: true });
        const list = res?.data || res || [];
        setBanks(list);
        if (list.length && !bankAccountId) setBankAccountId(list[0]._id);
      } catch (e) {
        setError(e.response?.data?.message || e.message || "Failed to load bank accounts");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchData = useCallback(async () => {
    if (!bankAccountId) return;
    setLoading(true);
    setError(null);
    try {
      const params = { bankAccountId, toDate };
      if (fromDate) params.fromDate = fromDate;
      const res = await apiService.getBankReconciliation(params);
      if (res.success) {
        setData(res.data);
        setStmtBalance(res.data.statementBalance != null ? String(res.data.statementBalance) : "");
        if (res.data.statementDate) setStmtDate(new Date(res.data.statementDate).toISOString().split("T")[0]);
      } else {
        setError(res.message || "Failed to load reconciliation");
      }
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load reconciliation");
    } finally {
      setLoading(false);
    }
  }, [bankAccountId, fromDate, toDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleClear = async (txn) => {
    try {
      await apiService.toggleBankClearance(bankAccountId, txn.voucherId, !txn.cleared, todayStr());
      await fetchData();
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to update");
    }
  };

  const saveStatement = async () => {
    setSavingStmt(true);
    setError(null);
    try {
      await apiService.saveBankStatement(bankAccountId, stmtBalance === "" ? null : Number(stmtBalance), stmtDate);
      await fetchData();
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to save statement");
    } finally {
      setSavingStmt(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-slate-700 rounded-lg"><Landmark className="h-6 w-6 text-white" /></div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Bank Reconciliation</h1>
              <p className="text-sm text-gray-500">Match your books against the bank statement</p>
            </div>
          </div>
          <button onClick={fetchData} className="inline-flex items-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Bank Account</label>
            <select value={bankAccountId} onChange={(e) => setBankAccountId(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
              {banks.map((b) => (
                <option key={b._id} value={b._id}>{b.accountName} — {b.bankName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">From (optional)</label>
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Up to (statement date)</label>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader className="h-8 w-8 animate-spin text-slate-700" /></div>
        ) : data ? (
          <>
            {/* Reconciliation summary */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 mb-4">
              <h2 className="font-semibold text-gray-900 mb-3">Reconciliation Statement</h2>
              <div className="space-y-2 text-sm">
                <Row label="Balance as per books" value={inr(data.bookBalance)} />
                <Row label="Add: Cheques issued, not yet cleared by bank" value={inr(data.unclearedPayments)} />
                <Row label="Less: Deposits recorded, not yet credited by bank" value={`- ${inr(data.unclearedDeposits)}`} />
                <div className="border-t border-gray-200 pt-2 mt-1 flex items-center justify-between font-semibold">
                  <span>Expected bank statement balance</span>
                  <span>{inr(data.expectedBankBalance)}</span>
                </div>
              </div>

              {/* Statement balance input */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end border-t border-gray-100 pt-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Actual bank statement balance</label>
                  <input type="number" step="0.01" value={stmtBalance} onChange={(e) => setStmtBalance(e.target.value)} placeholder="Enter from your statement" className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">Statement date</label>
                  <input type="date" value={stmtDate} onChange={(e) => setStmtDate(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
                </div>
                <button onClick={saveStatement} disabled={savingStmt} className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-800 disabled:bg-gray-300">
                  {savingStmt ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
                </button>
              </div>

              {data.difference != null && (
                <div className={`mt-4 p-3 rounded-lg border flex items-center gap-2 ${data.isReconciled ? "bg-green-50 border-green-200 text-green-700" : "bg-amber-50 border-amber-200 text-amber-700"}`}>
                  {data.isReconciled ? <CheckCircle className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
                  {data.isReconciled
                    ? "Reconciled — books match the bank statement."
                    : `Difference of ${inr(Math.abs(data.difference))} remains. Tick the items that have cleared the bank, or check for bank charges / interest / missing entries.`}
                </div>
              )}
            </div>

            {/* Transactions */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">Book Transactions</h2>
                <span className="text-xs text-gray-500">{data.summary.cleared} cleared / {data.summary.total} total</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-2 text-center">Cleared</th>
                      <th className="px-4 py-2 text-left">Date</th>
                      <th className="px-4 py-2 text-left">Voucher</th>
                      <th className="px-4 py-2 text-left">Particulars</th>
                      <th className="px-4 py-2 text-left">Mode</th>
                      <th className="px-4 py-2 text-right">Deposit</th>
                      <th className="px-4 py-2 text-right">Withdrawal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.transactions.length === 0 ? (
                      <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">No bank transactions in this period.</td></tr>
                    ) : (
                      paginate(data.transactions, page, pageSize).map((t) => (
                        <tr key={t.voucherId} className={`border-t border-gray-50 ${t.cleared ? "bg-green-50/40" : ""}`}>
                          <td className="px-4 py-2 text-center">
                            <input type="checkbox" checked={t.cleared} onChange={() => toggleClear(t)} className="h-4 w-4 cursor-pointer" />
                          </td>
                          <td className="px-4 py-2 whitespace-nowrap">{new Date(t.date).toLocaleDateString("en-IN")}</td>
                          <td className="px-4 py-2 font-mono text-xs">{t.voucherNumber}{t.reference ? ` · ${t.reference}` : ""}</td>
                          <td className="px-4 py-2">{t.particulars}</td>
                          <td className="px-4 py-2 text-xs text-gray-500">{t.mode}</td>
                          <td className="px-4 py-2 text-right text-green-700">{t.direction === "credit" ? inr(t.amount) : ""}</td>
                          <td className="px-4 py-2 text-right text-red-700">{t.direction === "debit" ? inr(t.amount) : ""}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {data.transactions.length > 0 && (
                <Pagination page={page} totalItems={data.transactions.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>

            <p className="text-xs text-gray-400 mt-4">
              Tip: tick a transaction once it appears on your bank statement. Anything left unticked is a timing difference (uncleared cheque or deposit-in-transit).
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
};

const Row = ({ label, value }) => (
  <div className="flex items-center justify-between">
    <span className="text-gray-600">{label}</span>
    <span className="text-gray-900">{value}</span>
  </div>
);

export default BankReconciliation;
