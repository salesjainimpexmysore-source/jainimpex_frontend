import { useState } from "react";
import { FileCheck2, Upload, Loader, CheckCircle, AlertTriangle, FileSpreadsheet, X } from "lucide-react";
import apiService from "../services/api";
import { downloadExcelWithLogging } from "../utils/downloadLogger";
import Pagination, { paginate } from "../utils/Pagination";
import { buildFYOptions } from "../utils/reportConstants";

const fmt = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// dd-mm-yyyy or dd/mm/yyyy -> yyyy-mm-dd (portal format); otherwise return as-is
const normalizeDate = (v) => {
  if (v == null || v === "") return "";
  if (v instanceof Date) return v.toISOString().split("T")[0];
  const s = String(v).trim();
  const m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (m) {
    const [, d, mo, y] = m;
    const yyyy = y.length === 2 ? `20${y}` : y;
    return `${yyyy}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  return s;
};

const num = (v) => {
  if (v == null || v === "") return 0;
  return Number(String(v).replace(/[^0-9.-]/g, "")) || 0;
};

const findCol = (headers, ...tests) =>
  headers.findIndex((h) => {
    const t = String(h || "").toLowerCase();
    return tests.every((fn) => fn(t));
  });
const has = (sub) => (t) => t.includes(sub);
const hasAny = (...subs) => (t) => subs.some((s) => t.includes(s));

const GSTR2BReconciliation = () => {
  const fyOptions = buildFYOptions();
  const [financialYear, setFinancialYear] = useState(fyOptions[0]);
  const [fileName, setFileName] = useState("");
  const [parsedRows, setParsedRows] = useState([]);
  const [parseError, setParseError] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("onlyInBooks");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setData(null);
    setFileName(file.name);
    try {
      const XLSX = await import("xlsx");
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      // Prefer a sheet whose name mentions B2B, else the first sheet
      const sheetName = wb.SheetNames.find((n) => /b2b/i.test(n)) || wb.SheetNames[0];
      const sheet = wb.Sheets[sheetName];
      const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, defval: "" });

      // Find the header row (contains GSTIN and Taxable)
      let headerIdx = -1;
      for (let i = 0; i < Math.min(aoa.length, 15); i++) {
        const row = aoa[i].map((c) => String(c).toLowerCase());
        if (row.some((c) => c.includes("gstin")) && row.some((c) => c.includes("taxable"))) {
          headerIdx = i;
          break;
        }
      }
      if (headerIdx === -1) {
        setParseError("Could not find a header row with GSTIN and Taxable Value. Please upload the GSTR-2B B2B sheet exported from the portal.");
        setParsedRows([]);
        return;
      }

      const headers = aoa[headerIdx];
      const cGstin = findCol(headers, has("gstin"));
      const cInvNo = findCol(headers, has("invoice"), hasAny("number", "no"));
      const cInvDate = findCol(headers, has("invoice"), has("date"));
      const cTaxable = findCol(headers, has("taxable"));
      const cIgst = findCol(headers, hasAny("integrated"));
      const cCgst = findCol(headers, hasAny("central"));
      const cSgst = findCol(headers, hasAny("state", "ut tax", "state/ut"));
      const cTotal = findCol(headers, hasAny("invoice value", "total"));

      const rows = [];
      for (let i = headerIdx + 1; i < aoa.length; i++) {
        const r = aoa[i];
        const gstin = cGstin >= 0 ? String(r[cGstin] || "").trim() : "";
        const taxable = cTaxable >= 0 ? num(r[cTaxable]) : 0;
        // skip blank/total rows
        if (!gstin && !taxable) continue;
        if (!/^[0-9A-Z]{15}$/i.test(gstin.replace(/\s+/g, ""))) continue;
        rows.push({
          gstin,
          invoiceNumber: cInvNo >= 0 ? String(r[cInvNo] || "").trim() : "",
          invoiceDate: cInvDate >= 0 ? normalizeDate(r[cInvDate]) : "",
          taxableValue: taxable,
          igst: cIgst >= 0 ? num(r[cIgst]) : 0,
          cgst: cCgst >= 0 ? num(r[cCgst]) : 0,
          sgst: cSgst >= 0 ? num(r[cSgst]) : 0,
          total: cTotal >= 0 ? num(r[cTotal]) : 0,
        });
      }

      if (rows.length === 0) {
        setParseError("No valid GSTR-2B rows found in the file.");
      }
      setParsedRows(rows);
    } catch (err) {
      console.error(err);
      setParseError("Failed to read the file. Make sure it is a valid Excel/CSV exported from the GST portal.");
      setParsedRows([]);
    }
  };

  const runReconcile = async () => {
    if (parsedRows.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiService.reconcileGSTR2B({ financialYear, rows: parsedRows });
      if (res.success) setData(res.data);
      else setError(res.message || "Reconciliation failed");
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Reconciliation failed");
    } finally {
      setLoading(false);
    }
  };

  const exportExcel = () => {
    if (!data) return;
    const tag = (arr, status) => arr.map((r) => ({
      Status: status,
      GSTIN: r.gstin || "",
      Supplier: r.supplierName || "",
      "Book Invoice": r.bookInvoice ?? r.invoiceNumber ?? "",
      "Portal Invoice": r.portalInvoice ?? "",
      "Book Tax": r.bookTax ?? r.tax ?? "",
      "Portal Tax": r.portalTax ?? "",
      "Tax Diff": r.taxDiff ?? "",
    }));
    const rows = [
      ...tag(data.mismatched, "Mismatch"),
      ...tag(data.onlyInBooks, "In books only (ITC at risk)"),
      ...tag(data.onlyIn2B, "In portal only (not recorded)"),
    ];
    if (rows.length === 0) return;
    downloadExcelWithLogging(rows, `GSTR2B-Reconciliation-FY-${financialYear}.xlsx`, "Reports", "GSTR-2B Reconciliation");
  };

  const clearFile = () => { setFileName(""); setParsedRows([]); setData(null); setParseError(null); };

  const tabs = data ? [
    { key: "onlyInBooks", label: `ITC at risk (${data.summary.onlyInBooksCount})`, rows: data.onlyInBooks, kind: "single" },
    { key: "onlyIn2B", label: `Not recorded (${data.summary.onlyIn2BCount})`, rows: data.onlyIn2B, kind: "single" },
    { key: "mismatched", label: `Mismatches (${data.summary.mismatchedCount})`, rows: data.mismatched, kind: "pair" },
    { key: "matched", label: `Matched (${data.summary.matchedCount})`, rows: data.matched, kind: "pair" },
  ] : [];
  const activeRows = tabs.find((t) => t.key === tab)?.rows || [];
  const activeKind = tabs.find((t) => t.key === tab)?.kind;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-center gap-3">
          <div className="p-2 bg-indigo-700 rounded-lg"><FileCheck2 className="h-6 w-6 text-white" /></div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">GSTR-2B Reconciliation</h1>
            <p className="text-sm text-gray-500">Match supplier-uploaded purchases against your books to protect input tax credit</p>
          </div>
        </div>

        {/* Upload card */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 mb-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Financial Year</label>
              <select value={financialYear} onChange={(e) => setFinancialYear(e.target.value)} className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm">
                {fyOptions.map((fy) => <option key={fy} value={fy}>FY {fy}</option>)}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs text-gray-500 mb-1">GSTR-2B file (Excel/CSV from GST portal)</label>
              {fileName ? (
                <div className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg bg-gray-50">
                  <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                  <span className="text-sm text-gray-700 flex-1 truncate">{fileName}</span>
                  <span className="text-xs text-gray-400">{parsedRows.length} rows</span>
                  <button onClick={clearFile}><X className="h-4 w-4 text-gray-400 hover:text-gray-600" /></button>
                </div>
              ) : (
                <label className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 text-sm text-gray-600">
                  <Upload className="h-4 w-4" /> Choose file
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
                </label>
              )}
            </div>
          </div>
          {parseError && <div className="mt-3 p-2 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-sm">{parseError}</div>}
          <div className="mt-3 flex items-center gap-2">
            <button onClick={runReconcile} disabled={parsedRows.length === 0 || loading} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-700 text-white rounded-lg hover:bg-indigo-800 disabled:bg-gray-300">
              {loading ? <Loader className="h-4 w-4 animate-spin" /> : <FileCheck2 className="h-4 w-4" />} Reconcile
            </button>
            {data && (
              <button onClick={exportExcel} className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
                <FileSpreadsheet className="h-4 w-4" /> Export issues
              </button>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-2">Tip: on the GST portal, download GSTR-2B → open the B2B sheet. Your data never leaves your session until you click Reconcile.</p>
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        {data && (
          <>
            {/* Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
              <Card label="ITC in your books" value={fmt(data.summary.booksTax)} />
              <Card label="ITC as per portal" value={fmt(data.summary.portalTax)} />
              <Card label="ITC at risk" value={fmt(data.summary.itcAtRisk)} tone="amber" />
              <Card label="Not recorded" value={fmt(data.summary.itcUnclaimed)} tone="red" />
            </div>

            {/* Tabs */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="flex flex-wrap border-b border-gray-100">
                {tabs.map((t) => (
                  <button key={t.key} onClick={() => { setTab(t.key); setPage(1); }}
                    className={`px-4 py-2.5 text-sm font-medium ${tab === t.key ? "text-indigo-700 border-b-2 border-indigo-600" : "text-gray-500 hover:text-gray-700"}`}>
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto">
                {activeRows.length === 0 ? (
                  <div className="py-12 text-center text-gray-400 flex flex-col items-center gap-2">
                    <CheckCircle className="h-8 w-8 text-green-500" /> Nothing here — all good.
                  </div>
                ) : activeKind === "single" ? (
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                      <tr>
                        <th className="px-4 py-2 text-left">GSTIN</th>
                        <th className="px-4 py-2 text-left">Supplier</th>
                        <th className="px-4 py-2 text-left">Invoice</th>
                        <th className="px-4 py-2 text-right">Taxable</th>
                        <th className="px-4 py-2 text-right">Tax</th>
                        <th className="px-4 py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {paginate(activeRows, page, pageSize).map((r, i) => (
                        <tr key={i}>
                          <td className="px-4 py-2 font-mono text-xs">{r.gstin || "—"}</td>
                          <td className="px-4 py-2">{r.supplierName || "—"}</td>
                          <td className="px-4 py-2">{r.invoiceNumber || "—"}</td>
                          <td className="px-4 py-2 text-right">{fmt(r.taxable)}</td>
                          <td className="px-4 py-2 text-right">{fmt(r.tax)}</td>
                          <td className="px-4 py-2 text-right">{fmt(r.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 text-gray-500 text-xs uppercase">
                      <tr>
                        <th className="px-4 py-2 text-left">GSTIN</th>
                        <th className="px-4 py-2 text-left">Supplier</th>
                        <th className="px-4 py-2 text-left">Book Inv</th>
                        <th className="px-4 py-2 text-left">Portal Inv</th>
                        <th className="px-4 py-2 text-right">Book Tax</th>
                        <th className="px-4 py-2 text-right">Portal Tax</th>
                        <th className="px-4 py-2 text-right">Diff</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {paginate(activeRows, page, pageSize).map((r, i) => (
                        <tr key={i}>
                          <td className="px-4 py-2 font-mono text-xs">{r.gstin || "—"}</td>
                          <td className="px-4 py-2">{r.supplierName || "—"}</td>
                          <td className="px-4 py-2">{r.bookInvoice || "—"}</td>
                          <td className="px-4 py-2">{r.portalInvoice || "—"}</td>
                          <td className="px-4 py-2 text-right">{fmt(r.bookTax)}</td>
                          <td className="px-4 py-2 text-right">{fmt(r.portalTax)}</td>
                          <td className={`px-4 py-2 text-right ${Math.abs(r.taxDiff) > 1 ? "text-red-600 font-semibold" : "text-gray-500"}`}>{fmt(r.taxDiff)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {activeRows.length > 0 && (
                <Pagination page={page} totalItems={activeRows.length} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>

            <div className="mt-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800 flex gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
              <span>{data.note}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const Card = ({ label, value, tone }) => {
  const color = tone === "amber" ? "text-amber-600" : tone === "red" ? "text-red-600" : "text-gray-900";
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-lg font-bold ${color}`}>{value}</p>
    </div>
  );
};

export default GSTR2BReconciliation;
