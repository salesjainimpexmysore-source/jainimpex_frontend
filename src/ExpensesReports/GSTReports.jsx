import { useState, useEffect, useCallback } from "react";
import { Receipt, RefreshCw, Loader, FileSpreadsheet, Printer } from "lucide-react";
import apiService from "../services/api";
import { printReport } from "../utils/reportPrint";
import { downloadExcelWithLogging } from "../utils/downloadLogger";

const fmt = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split("T")[0];
};
const today = () => new Date().toISOString().split("T")[0];

const TABS = [
  { id: "gstr1", label: "GSTR-1 (Sales)" },
  { id: "gstr3b", label: "GSTR-3B Summary" },
  { id: "hsn", label: "HSN/SAC Summary" },
];

const getGstr1Rates = (data) => data?.rateWise || data?.hsnSummary || [];

const GSTReports = () => {
  const [tab, setTab] = useState("gstr1");
  const [fromDate, setFromDate] = useState(monthStart());
  const [toDate, setToDate] = useState(today());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [gstr1, setGstr1] = useState(null);
  const [gstr3b, setGstr3b] = useState(null);
  const [hsn, setHsn] = useState(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { fromDate, toDate };
      if (tab === "gstr1") {
        const res = await apiService.getGSTR1(params);
        if (res.success) setGstr1(res.data); else setError(res.message);
      } else if (tab === "gstr3b") {
        const res = await apiService.getGSTR3B(params);
        if (res.success) setGstr3b(res.data); else setError(res.message);
      } else {
        const res = await apiService.getHSNSummary(params);
        if (res.success) setHsn(res.data); else setError(res.message);
      }
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load GST report");
    } finally {
      setLoading(false);
    }
  }, [tab, fromDate, toDate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const period = `${fromDate} to ${toDate}`;
  const hasData = (tab === "gstr1" && gstr1) || (tab === "gstr3b" && gstr3b) || (tab === "hsn" && hsn);

  const handleExcel = () => {
    let rows = [];
    let name = "GST-Report";
    if (tab === "gstr1" && gstr1) {
      name = "GSTR-1";
      rows = (gstr1.invoices || []).map((i) => ({
        Invoice: i.invoiceNumber, Date: new Date(i.invoiceDate).toLocaleDateString("en-IN"),
        Party: i.partyName, GSTIN: i.gstin, Taxable: i.taxableValue, Tax: i.taxAmount, Total: i.invoiceValue,
      }));
    } else if (tab === "hsn" && hsn) {
      name = "HSN-SAC-Summary";
      // Include both HSN and SAC rows
      const hsnRows = (hsn.hsnRows || hsn.rows || []).map((r) => ({
        Type: 'HSN',
        Code: r.hsnCode,
        "GST %": r.gstRate,
        Qty: r.quantity,
        Taxable: r.taxableValue,
        CGST: r.cgst,
        SGST: r.sgst,
        "Total Tax": r.totalTax,
        "Total Value": r.totalValue,
      }));
      const sacRows = (hsn.sacRows || []).map((r) => ({
        Type: 'SAC',
        Code: r.sacCode,
        "GST %": r.gstRate,
        Qty: '-',
        Taxable: r.taxableValue,
        CGST: r.cgst,
        SGST: r.sgst,
        "Total Tax": r.totalTax,
        "Total Value": r.totalValue,
      }));
      rows = [...hsnRows, ...sacRows];
    } else if (tab === "gstr3b" && gstr3b) {
      name = "GSTR-3B";
      rows = [
        { Section: "Outward (Sales)", Taxable: gstr3b.outward.taxableValue, CGST: gstr3b.outward.cgst, SGST: gstr3b.outward.sgst, Tax: gstr3b.outward.outputTax },
        { Section: "Inward (ITC)", Taxable: gstr3b.inward.taxableValue, CGST: gstr3b.inward.cgst, SGST: gstr3b.inward.sgst, Tax: gstr3b.inward.inputCredit },
        { Section: "Net GST Payable", Taxable: "", CGST: "", SGST: "", Tax: gstr3b.netGstPayable },
      ];
    }
    if (rows.length) downloadExcelWithLogging(rows, `${name}-${fromDate}_${toDate}.xlsx`, "GST Reports", name);
  };

  const handlePrint = () => {
    const fnum = (n) => (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });
    let title = "GST Report";
    let body = "";
    if (tab === "gstr1" && gstr1) {
      title = "GSTR-1 (Outward Supplies)";
      body = `<div class="section-title">Rate-wise Summary</div><table><thead><tr><th>GST %</th><th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">Total Tax</th></tr></thead><tbody>`;
      getGstr1Rates(gstr1).forEach((r) => { body += `<tr><td>${r.gstRate}%</td><td class="num">${fnum(r.taxableValue)}</td><td class="num">${fnum(r.cgst)}</td><td class="num">${fnum(r.sgst)}</td><td class="num">${fnum(r.totalTax)}</td></tr>`; });
      body += `<tr class="total"><td>Total</td><td class="num">${fnum(gstr1.totals?.taxableValue)}</td><td class="num">${fnum(gstr1.totals?.cgst)}</td><td class="num">${fnum(gstr1.totals?.sgst)}</td><td class="num">${fnum(gstr1.totals?.totalTax)}</td></tr></tbody></table>`;
    } else if (tab === "hsn" && hsn) {
      title = "HSN/SAC Summary";
      // HSN Section
      body = `<div class="section-title">HSN Summary (Products)</div><table><thead><tr><th>HSN</th><th class="num">GST %</th><th class="num">Qty</th><th class="num">Taxable</th><th class="num">Total Tax</th><th class="num">Total Value</th></tr></thead><tbody>`;
      (hsn.hsnRows || hsn.rows || []).forEach((r) => { body += `<tr><td>${r.hsnCode}</td><td class="num">${r.gstRate}%</td><td class="num">${r.quantity}</td><td class="num">${fnum(r.taxableValue)}</td><td class="num">${fnum(r.totalTax)}</td><td class="num">${fnum(r.totalValue)}</td></tr>`; });
      body += `<tr class="total"><td colspan="2">HSN Total</td><td class="num">${(hsn.hsnTotals || hsn.totals).quantity}</td><td class="num">${fnum((hsn.hsnTotals || hsn.totals).taxableValue)}</td><td class="num">${fnum((hsn.hsnTotals || hsn.totals).totalTax)}</td><td class="num">${fnum((hsn.hsnTotals || hsn.totals).totalValue)}</td></tr></tbody></table>`;
      
      // SAC Section
      if (hsn.sacRows && hsn.sacRows.length > 0) {
        body += `<div class="section-title" style="margin-top:24px">SAC Summary (Services)</div><table><thead><tr><th>SAC</th><th class="num">GST %</th><th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">Total Tax</th><th class="num">Total Value</th></tr></thead><tbody>`;
        hsn.sacRows.forEach((r) => { body += `<tr><td>${r.sacCode}</td><td class="num">${r.gstRate}%</td><td class="num">${fnum(r.taxableValue)}</td><td class="num">${fnum(r.cgst)}</td><td class="num">${fnum(r.sgst)}</td><td class="num">${fnum(r.totalTax)}</td><td class="num">${fnum(r.totalValue)}</td></tr>`; });
        body += `<tr class="total"><td colspan="2">SAC Total</td><td class="num">${fnum(hsn.sacTotals.taxableValue)}</td><td class="num">${fnum(hsn.sacTotals.cgst)}</td><td class="num">${fnum(hsn.sacTotals.sgst)}</td><td class="num">${fnum(hsn.sacTotals.totalTax)}</td><td class="num">${fnum(hsn.sacTotals.totalValue)}</td></tr></tbody></table>`;
      }
    } else if (tab === "gstr3b" && gstr3b) {
      title = "GSTR-3B Summary";
      body = `<table><tbody>`;
      body += `<tr class="grp"><td>Outward (Sales) — Output Tax</td><td class="num">${fnum(gstr3b.outward.outputTax)}</td></tr>`;
      body += `<tr><td style="padding-left:24px">Taxable Value</td><td class="num">${fnum(gstr3b.outward.taxableValue)}</td></tr>`;
      body += `<tr class="grp"><td>Inward (Purchases) — Input Credit</td><td class="num">${fnum(gstr3b.inward.inputCredit)}</td></tr>`;
      body += `<tr><td style="padding-left:24px">Taxable Value</td><td class="num">${fnum(gstr3b.inward.taxableValue)}</td></tr>`;
      body += `<tr class="total"><td>Net GST Payable</td><td class="num">${fnum(gstr3b.netGstPayable)}</td></tr>`;
      body += `</tbody></table>`;
    }
    if (body) printReport({ title, metaLines: [period], bodyHtml: body });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        <div className="mb-6 flex items-center gap-3">
          <div className="p-2 bg-rose-600 rounded-lg"><Receipt className="h-6 w-6 text-white" /></div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">GST Reports</h1>
            <p className="text-sm text-gray-500">GSTR-1, GSTR-3B summary &amp; HSN-wise summary</p>
          </div>
        </div>

        {/* Controls */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">From</label>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">To</label>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg" />
            </div>
            <button onClick={fetchData} className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700">
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
            {hasData && (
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

        {/* Tabs */}
        <div className="flex gap-2 mb-4">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === t.id ? "bg-rose-600 text-white" : "bg-white text-gray-700 border border-gray-200 hover:bg-gray-50"}`}>
              {t.label}
            </button>
          ))}
        </div>

        {error && <div className="mb-4 p-3 rounded-lg bg-red-100 text-red-800 border border-red-200">{error}</div>}

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader className="h-8 w-8 animate-spin text-rose-600" /></div>
          ) : (
            <>
              {/* GSTR-1 */}
              {tab === "gstr1" && gstr1 && (
                <div className="p-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Rate-wise summary ({gstr1.invoiceCount} invoices)</h3>
                  <div className="overflow-x-auto mb-6">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">GST %</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Taxable Value</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">CGST</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">SGST</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Total Tax</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Invoice Value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {getGstr1Rates(gstr1).map((r) => (
                          <tr key={r.gstRate}>
                            <td className="px-3 py-2">{r.gstRate}%</td>
                            <td className="px-3 py-2 text-right">{fmt(r.taxableValue)}</td>
                            <td className="px-3 py-2 text-right">{fmt(r.cgst)}</td>
                            <td className="px-3 py-2 text-right">{fmt(r.sgst)}</td>
                            <td className="px-3 py-2 text-right">{fmt(r.totalTax)}</td>
                            <td className="px-3 py-2 text-right">{fmt(r.invoiceValue)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-rose-50 font-semibold">
                          <td className="px-3 py-2">Total</td>
                          <td className="px-3 py-2 text-right">{fmt(gstr1.totals?.taxableValue)}</td>
                          <td className="px-3 py-2 text-right">{fmt(gstr1.totals?.cgst)}</td>
                          <td className="px-3 py-2 text-right">{fmt(gstr1.totals?.sgst)}</td>
                          <td className="px-3 py-2 text-right">{fmt(gstr1.totals?.totalTax)}</td>
                          <td className="px-3 py-2 text-right">{fmt(gstr1.totals?.invoiceValue)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Invoice-wise (B2B/B2C)</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">Invoice</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">Date</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">Party</th>
                          <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">GSTIN</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Taxable</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Tax</th>
                          <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(gstr1.invoices || []).map((inv) => (
                          <tr key={inv.invoiceNumber} className="hover:bg-rose-50/40">
                            <td className="px-3 py-2 font-mono text-gray-600">{inv.invoiceNumber}</td>
                            <td className="px-3 py-2">{new Date(inv.invoiceDate).toLocaleDateString("en-IN")}</td>
                            <td className="px-3 py-2">{inv.partyName}</td>
                            <td className="px-3 py-2 text-gray-500">{inv.gstin || "—"}</td>
                            <td className="px-3 py-2 text-right">{fmt(inv.taxableValue)}</td>
                            <td className="px-3 py-2 text-right">{fmt(inv.taxAmount)}</td>
                            <td className="px-3 py-2 text-right">{fmt(inv.invoiceValue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* SAC Summary if available */}
                  {gstr1.sacSummary && gstr1.sacSummary.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                        <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded text-xs font-bold">SAC</span>
                        Service Charges Summary
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-purple-50">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-semibold text-purple-700">SAC Code</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-purple-700">GST %</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-purple-700">Taxable Value</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-purple-700">CGST</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-purple-700">SGST</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-purple-700">Total Tax</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-purple-700">Total Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {gstr1.sacSummary.map((r, i) => (
                              <tr key={i} className="hover:bg-purple-50/40">
                                <td className="px-3 py-2 font-mono text-gray-600">{r.sacCode}</td>
                                <td className="px-3 py-2 text-right">{r.gstRate}%</td>
                                <td className="px-3 py-2 text-right">{fmt(r.taxableValue)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.cgst)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.sgst)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.totalTax)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.totalValue)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <p className="text-xs text-gray-400 mt-3">{gstr1.note}</p>
                </div>
              )}

              {/* GSTR-3B */}
              {tab === "gstr3b" && gstr3b && (
                <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="border border-gray-100 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Outward (Sales)</h3>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between"><span className="text-gray-500">Taxable</span><span>{fmt(gstr3b.outward.taxableValue)}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">CGST</span><span>{fmt(gstr3b.outward.cgst)}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">SGST</span><span>{fmt(gstr3b.outward.sgst)}</span></div>
                      <div className="flex justify-between font-semibold border-t pt-1"><span>Output Tax</span><span>{fmt(gstr3b.outward.outputTax)}</span></div>
                      <div className="text-xs text-gray-400">{gstr3b.outward.invoiceCount} invoices</div>
                    </div>
                  </div>
                  <div className="border border-gray-100 rounded-xl p-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Inward (Purchases / ITC)</h3>
                    <div className="space-y-1 text-sm">
                      <div className="flex justify-between"><span className="text-gray-500">Taxable</span><span>{fmt(gstr3b.inward.taxableValue)}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">CGST</span><span>{fmt(gstr3b.inward.cgst)}</span></div>
                      <div className="flex justify-between"><span className="text-gray-500">SGST</span><span>{fmt(gstr3b.inward.sgst)}</span></div>
                      <div className="flex justify-between font-semibold border-t pt-1"><span>Input Credit</span><span>{fmt(gstr3b.inward.inputCredit)}</span></div>
                      <div className="text-xs text-gray-400">{gstr3b.inward.invoiceCount} invoices</div>
                    </div>
                  </div>
                  <div className={`rounded-xl p-4 text-white ${gstr3b.netGstPayable >= 0 ? "bg-rose-600" : "bg-green-600"}`}>
                    <h3 className="text-sm font-semibold mb-3">Net GST {gstr3b.netGstPayable >= 0 ? "Payable" : "Credit"}</h3>
                    <div className="text-3xl font-bold">{fmt(Math.abs(gstr3b.netGstPayable))}</div>
                    <p className="text-xs opacity-80 mt-2">Output tax − Input credit</p>
                  </div>
                  <p className="text-xs text-gray-400 md:col-span-3">{gstr3b.note}</p>
                </div>
              )}

              {/* HSN/SAC */}
              {tab === "hsn" && hsn && (
                <div className="p-4 space-y-6">
                  {/* HSN Summary Section */}
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                      <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs font-bold">HSN</span>
                      Product Summary ({(hsn.hsnRows || hsn.rows || []).length} codes)
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">HSN Code</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">GST %</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Qty</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Taxable Value</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">CGST</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">SGST</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Total Tax</th>
                            <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Total Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {(hsn.hsnRows || hsn.rows || []).map((r, i) => (
                            <tr key={i} className="hover:bg-blue-50/40">
                              <td className="px-3 py-2 font-mono text-gray-600">{r.hsnCode}</td>
                              <td className="px-3 py-2 text-right">{r.gstRate}%</td>
                              <td className="px-3 py-2 text-right">{r.quantity}</td>
                              <td className="px-3 py-2 text-right">{fmt(r.taxableValue)}</td>
                              <td className="px-3 py-2 text-right">{fmt(r.cgst)}</td>
                              <td className="px-3 py-2 text-right">{fmt(r.sgst)}</td>
                              <td className="px-3 py-2 text-right">{fmt(r.totalTax)}</td>
                              <td className="px-3 py-2 text-right">{fmt(r.totalValue)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-blue-50 font-semibold">
                            <td className="px-3 py-2" colSpan={2}>HSN Total</td>
                            <td className="px-3 py-2 text-right">{(hsn.hsnTotals || hsn.totals).quantity}</td>
                            <td className="px-3 py-2 text-right">{fmt((hsn.hsnTotals || hsn.totals).taxableValue)}</td>
                            <td className="px-3 py-2 text-right">{fmt((hsn.hsnTotals || hsn.totals).cgst)}</td>
                            <td className="px-3 py-2 text-right">{fmt((hsn.hsnTotals || hsn.totals).sgst)}</td>
                            <td className="px-3 py-2 text-right">{fmt((hsn.hsnTotals || hsn.totals).totalTax)}</td>
                            <td className="px-3 py-2 text-right">{fmt((hsn.hsnTotals || hsn.totals).totalValue)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>

                  {/* SAC Summary Section */}
                  {hsn.sacRows && hsn.sacRows.length > 0 && (
                    <div>
                      <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                        <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded text-xs font-bold">SAC</span>
                        Service Charge Summary ({hsn.sacRows.length} codes)
                      </h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-3 py-2 text-left text-xs font-semibold text-gray-500">SAC Code</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">GST %</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Taxable Value</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">CGST</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">SGST</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Total Tax</th>
                              <th className="px-3 py-2 text-right text-xs font-semibold text-gray-500">Total Value</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {hsn.sacRows.map((r, i) => (
                              <tr key={i} className="hover:bg-purple-50/40">
                                <td className="px-3 py-2 font-mono text-gray-600">{r.sacCode}</td>
                                <td className="px-3 py-2 text-right">{r.gstRate}%</td>
                                <td className="px-3 py-2 text-right">{fmt(r.taxableValue)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.cgst)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.sgst)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.totalTax)}</td>
                                <td className="px-3 py-2 text-right">{fmt(r.totalValue)}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-purple-50 font-semibold">
                              <td className="px-3 py-2" colSpan={2}>SAC Total</td>
                              <td className="px-3 py-2 text-right">{fmt(hsn.sacTotals.taxableValue)}</td>
                              <td className="px-3 py-2 text-right">{fmt(hsn.sacTotals.cgst)}</td>
                              <td className="px-3 py-2 text-right">{fmt(hsn.sacTotals.sgst)}</td>
                              <td className="px-3 py-2 text-right">{fmt(hsn.sacTotals.totalTax)}</td>
                              <td className="px-3 py-2 text-right">{fmt(hsn.sacTotals.totalValue)}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Combined Total */}
                  {hsn.sacRows && hsn.sacRows.length > 0 && (
                    <div className="bg-rose-50 border-2 border-rose-200 rounded-lg p-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <div className="text-xs text-gray-500 mb-1">Combined Taxable Value</div>
                          <div className="text-lg font-bold text-gray-900">{fmt((hsn.hsnTotals || hsn.totals).taxableValue + hsn.sacTotals.taxableValue)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500 mb-1">Combined CGST</div>
                          <div className="text-lg font-bold text-gray-900">{fmt((hsn.hsnTotals || hsn.totals).cgst + hsn.sacTotals.cgst)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500 mb-1">Combined SGST</div>
                          <div className="text-lg font-bold text-gray-900">{fmt((hsn.hsnTotals || hsn.totals).sgst + hsn.sacTotals.sgst)}</div>
                        </div>
                        <div>
                          <div className="text-xs text-gray-500 mb-1">Combined Total</div>
                          <div className="text-xl font-bold text-rose-700">{fmt((hsn.hsnTotals || hsn.totals).totalValue + hsn.sacTotals.totalValue)}</div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default GSTReports;
