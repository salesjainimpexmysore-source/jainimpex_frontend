import React, { useState, useEffect, useCallback } from 'react';
import { ChevronRight, ChevronDown, ArrowLeft, RefreshCw, Download, Printer, TrendingUp, TrendingDown, Building2, Wallet, Package, CreditCard } from 'lucide-react';
import balanceSheetService from '../services/balanceSheetService';
import { downloadExcelWithLogging } from '../utils/downloadLogger';

// The sign is preserved — rendering a negative balance as a positive number hides
// the direction of the balance, which matters on a balance sheet.
const fmt = (val) => val != null
  ? `${val < 0 ? '-' : ''}₹${Math.abs(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  : '—';
const fmtShort = (val) => val != null
  ? `${val < 0 ? '-' : ''}₹${Math.abs(val).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
  : '—';

// Ratios arrive pre-computed from the backend; render 'N/A' rather than a
// misleading 0 or Infinity when the denominator was zero.
const ratioText = (value, suffix = '') => (value == null ? 'N/A' : `${value}${suffix}`);

const BalanceSheetV2 = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [drillPath, setDrillPath] = useState([]); // breadcrumb path
  const [drillData, setDrillData] = useState(null);
  const [drillLoading, setDrillLoading] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState({});

  const fetchBalanceSheet = useCallback(async () => {
    try {
      setLoading(true);
      const response = await balanceSheetService.getBalanceSheetV2({ date: reportDate });
      if (response.success) {
        setData(response);
        setDrillPath([]);
        setDrillData(null);
      }
    } catch (error) {
      console.error('Error fetching balance sheet:', error);
    } finally {
      setLoading(false);
    }
  }, [reportDate]);

  useEffect(() => { fetchBalanceSheet(); }, [fetchBalanceSheet]);

  // Loads a drill-down level without touching the breadcrumb, so navigating back
  // doesn't append to the path (which previously caused a double-add then slice).
  const loadDrill = useCallback(async (params) => {
    try {
      setDrillLoading(true);
      const response = await balanceSheetService.getBalanceSheetV2({ date: reportDate, ...params });
      if (response.success && response.drillData) {
        setDrillData(response.drillData);
        return true;
      }
    } catch (error) {
      console.error('Error loading drill-down:', error);
    } finally {
      setDrillLoading(false);
    }
    return false;
  }, [reportDate]);

  // Each breadcrumb stores the params needed to restore that exact level.
  const handleDrill = async (key, label, parentLabel = null) => {
    if (await loadDrill({ drill: key })) {
      setDrillPath(prev => [
        ...prev,
        { label: parentLabel ? `${parentLabel} > ${label}` : label, params: { drill: key } }
      ]);
    }
  };

  const handleDrillId = async (drill, id, name) => {
    if (await loadDrill({ drill, drillId: id })) {
      setDrillPath(prev => [...prev, { label: name, params: { drill, drillId: id } }]);
    }
  };

  const handleBack = () => {
    if (drillPath.length <= 1) {
      // Already at the first drill level — return to the top-level balance sheet
      setDrillPath([]);
      setDrillData(null);
      return;
    }
    const parentCrumb = drillPath[drillPath.length - 2];
    setDrillPath(prev => prev.slice(0, -1));
    void loadDrill(parentCrumb.params);
  };

  const toggleGroup = (key) => {
    setExpandedGroups(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // ── Export ────────────────────────────────────────────────────────────────
  // One flat description of the report, reused by both the Excel and print paths
  // so the two can never drift apart.
  const buildReportLines = () => {
    const r = data.ratios || {};
    const lines = [];
    const head = (label) => lines.push({ label, value: '', head: true });
    const row = (label, value) => lines.push({ label, value, head: false });

    head('Equity & Liabilities');
    (data.equityAndLiabilities?.groups || []).forEach((g) => {
      row(g.name, Number(g.amount) || 0);
      (g.children || []).forEach((c) => row(`    ${c.name}`, Number(c.amount) || 0));
    });
    row('Retained Earnings (P&L Balance)', Number(data.profitAndLoss?.netProfit) || 0);
    row('Total Equity & Liabilities', Number(data.equityAndLiabilities?.total) || 0);

    head('Assets');
    (data.assets?.groups || []).forEach((g) => {
      row(g.name, Number(g.amount) || 0);
      (g.children || []).forEach((c) => row(`    ${c.name}`, Number(c.amount) || 0));
    });
    row('Total Assets', Number(data.assets?.total) || 0);

    head('Profit & Loss Summary');
    row('Net Sales', Number(data.profitAndLoss?.netSales) || 0);
    row('Cost of Goods', Number(data.profitAndLoss?.costOfGoods) || 0);
    row('Gross Profit', Number(data.profitAndLoss?.grossProfit) || 0);
    row('Expenses', Number(data.profitAndLoss?.expenses) || 0);
    row('Net Profit', Number(data.profitAndLoss?.netProfit) || 0);

    head('Key Financial Ratios');
    row('Current Ratio', r.currentRatio ?? 'N/A');
    row('Quick Ratio', r.quickRatio ?? 'N/A');
    row('Debt/Equity Ratio', r.debtEquityRatio ?? 'N/A');
    row('Working Capital', r.workingCapital ?? 'N/A');
    row('Gross Margin %', r.grossMarginPct ?? 'N/A');
    row('Net Margin %', r.netMarginPct ?? 'N/A');
    row('Equity Ratio %', r.equityRatioPct ?? 'N/A');

    return lines;
  };

  const handleExportExcel = async () => {
    const lines = buildReportLines();
    // downloadExcelWithLogging expects an array of row objects
    const rows = [
      { Particulars: 'Balance Sheet', 'Amount (₹)': '' },
      { Particulars: `As on ${reportDate} | FY ${data.financialYear}`, 'Amount (₹)': '' },
      ...lines.map((l) => ({ Particulars: l.label, 'Amount (₹)': l.value }))
    ];
    await downloadExcelWithLogging(
      rows,
      `BalanceSheet_${reportDate}.xlsx`,
      'Reports',
      'Balance Sheet',
      'EXCEL',
      { reportDate }
    );
  };

  const handlePrint = () => {
    const lines = buildReportLines();
    const body = lines.map((l) => l.head
      ? `<tr class="head"><td colspan="2">${l.label}</td></tr>`
      : `<tr><td>${l.label}</td><td class="num">${typeof l.value === 'number' ? fmt(l.value) : l.value}</td></tr>`
    ).join('');

    const html = `<!DOCTYPE html><html><head><title>Balance Sheet ${reportDate}</title>
      <style>
        body{font-family:Arial,Helvetica,sans-serif;padding:24px;color:#111}
        h1{font-size:20px;margin:0 0 4px}
        .sub{color:#555;font-size:12px;margin-bottom:18px}
        table{border-collapse:collapse;width:100%;font-size:13px}
        td{padding:5px 8px;border-bottom:1px solid #e5e7eb}
        td.num{text-align:right;white-space:nowrap}
        tr.head td{font-weight:700;background:#f3f4f6;text-transform:uppercase;font-size:11px;letter-spacing:.04em}
      </style></head><body>
      <h1>Balance Sheet</h1>
      <div class="sub">As on ${reportDate} &nbsp;|&nbsp; FY ${data.financialYear}</div>
      <table>${body}</table>
      </body></html>`;

    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Loading Balance Sheet...</span>
      </div>
    );
  }

  if (!data) return <div className="p-6 text-red-600">Failed to load balance sheet data.</div>;

  return (
    <div className="w-full p-4">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-800 to-slate-700 rounded-xl p-6 mb-6 text-white shadow-lg">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">Balance Sheet</h1>
            <p className="text-slate-300 text-sm mt-1">As on {new Date(reportDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })} | FY {data.financialYear}</p>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="bg-slate-600 border border-slate-500 rounded-lg px-3 py-2 text-sm text-white focus:ring-2 focus:ring-blue-400"
            />
            <button onClick={fetchBalanceSheet} className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-lg text-sm flex items-center gap-2">
              <RefreshCw size={14} /> Refresh
            </button>
            <button
              onClick={handleExportExcel}
              disabled={!!drillData}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2 rounded-lg text-sm flex items-center gap-2"
            >
              <Download size={14} /> Excel
            </button>
            <button
              onClick={handlePrint}
              disabled={!!drillData}
              className="bg-slate-600 hover:bg-slate-500 disabled:opacity-40 disabled:cursor-not-allowed px-4 py-2 rounded-lg text-sm flex items-center gap-2"
            >
              <Printer size={14} /> Print
            </button>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <SummaryCard label="Total Assets" value={data.summary.totalAssets} icon={<TrendingUp size={20} />} color="blue" />
        <SummaryCard label="Total Liabilities" value={data.summary.totalLiabilities} icon={<TrendingDown size={20} />} color="red" />
        <SummaryCard label="Capital / Equity" value={data.summary.totalEquity} icon={<Building2 size={20} />} color="green" />
        <SummaryCard label="Net Profit/Loss" value={data.profitAndLoss.netProfit} icon={<Wallet size={20} />} color={data.profitAndLoss.netProfit >= 0 ? 'emerald' : 'red'} />
      </div>

      {/* Drill-down View */}
      {drillData ? (
        <DrillDownView
          drillData={drillData}
          drillPath={drillPath}
          onBack={handleBack}
          onDrillId={handleDrillId}
          loading={drillLoading}
        />
      ) : (
        /* Main Balance Sheet - Full Width Vertical Layout (Tally-style) */
        <div className="space-y-4">
          {/* Equity & Liabilities Section */}
          <div className="bg-white rounded-xl shadow-sm border">
            <div className="bg-red-50 px-5 py-3 rounded-t-xl border-b border-red-100 flex justify-between items-center">
              <h2 className="text-base font-bold text-red-800 flex items-center gap-2">
                <CreditCard size={18} />
                Equity & Liabilities
              </h2>
              <p className="text-red-700 font-bold text-lg">{fmtShort(data.equityAndLiabilities.total)}</p>
            </div>
            <div className="p-4 space-y-1">
              {data.equityAndLiabilities.groups.map(group => (
                <GroupRow
                  key={group.key}
                  group={group}
                  expanded={expandedGroups[group.key]}
                  onToggle={() => toggleGroup(group.key)}
                  onDrill={handleDrill}
                />
              ))}
              {/* Retained Earnings / Net Profit */}
              <div className="flex justify-between items-center px-3 py-2 bg-green-50 rounded-lg mt-2">
                <span className="text-sm font-medium text-green-800">Retained Earnings (P&L Balance)</span>
                <span className={`font-bold text-sm ${data.profitAndLoss.netProfit >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                  {fmtShort(data.profitAndLoss.netProfit)}
                </span>
              </div>
            </div>
          </div>

          {/* Assets Section */}
          <div className="bg-white rounded-xl shadow-sm border">
            <div className="bg-blue-50 px-5 py-3 rounded-t-xl border-b border-blue-100 flex justify-between items-center">
              <h2 className="text-base font-bold text-blue-800 flex items-center gap-2">
                <Package size={18} />
                Assets
              </h2>
              <p className="text-blue-700 font-bold text-lg">{fmtShort(data.assets.total)}</p>
            </div>
            <div className="p-4 space-y-1">
              {data.assets.groups.map(group => (
                <GroupRow
                  key={group.key}
                  group={group}
                  expanded={expandedGroups[group.key]}
                  onToggle={() => toggleGroup(group.key)}
                  onDrill={handleDrill}
                />
              ))}
            </div>
          </div>

          {/* Balance Check */}
          <div className={`rounded-xl border p-4 flex justify-between items-center ${Math.abs(data.equityAndLiabilities.total - data.assets.total) < 1 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-700">Balance Check:</span>
              <span className="text-sm">Liabilities + Equity = <strong>{fmtShort(data.equityAndLiabilities.total)}</strong></span>
              <span className="text-gray-400">|</span>
              <span className="text-sm">Assets = <strong>{fmtShort(data.assets.total)}</strong></span>
            </div>
            <span className={`text-sm font-bold px-3 py-1 rounded-full ${Math.abs(data.equityAndLiabilities.total - data.assets.total) < 1 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {Math.abs(data.equityAndLiabilities.total - data.assets.total) < 1 ? '✓ Balanced' : `Difference: ${fmtShort(data.equityAndLiabilities.total - data.assets.total)}`}
            </span>
          </div>

          {/* Key Financial Ratios */}
          <div className="bg-white rounded-xl shadow-sm border p-5">
            <h3 className="text-base font-bold text-gray-800 mb-3">Key Financial Ratios</h3>
            {(() => {
              const r = data.ratios || {};
              return (
                <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-3">
                  <RatioCard label="Current Ratio" value={ratioText(r.currentRatio)} subtitle="Current Assets / Current Liabilities" good={r.currentRatio != null && r.currentRatio >= 1} />
                  <RatioCard label="Quick Ratio" value={ratioText(r.quickRatio)} subtitle="(Current Assets − Stock) / Current Liabilities" good={r.quickRatio != null && r.quickRatio >= 1} />
                  <RatioCard label="Debt/Equity" value={ratioText(r.debtEquityRatio)} subtitle="Total Liabilities / Equity" good={r.debtEquityRatio != null && r.debtEquityRatio < 2} />
                  <RatioCard label="Working Capital" value={r.workingCapital == null ? 'N/A' : fmtShort(r.workingCapital)} subtitle="Current Assets − Current Liabilities" good={(r.workingCapital ?? 0) >= 0} />
                  <RatioCard label="Gross Margin" value={ratioText(r.grossMarginPct, '%')} subtitle="Gross Profit / Net Sales" good={(r.grossMarginPct ?? 0) > 0} />
                  <RatioCard label="Net Margin" value={ratioText(r.netMarginPct, '%')} subtitle="Net Profit / Net Sales" good={(r.netMarginPct ?? 0) > 0} />
                  <RatioCard label="Equity Ratio" value={ratioText(r.equityRatioPct, '%')} subtitle="Equity / Total Assets" good={(r.equityRatioPct ?? 0) > 0} />
                </div>
              );
            })()}
          </div>

          {/* P&L Summary */}
          <div className="bg-white rounded-xl shadow-sm border p-5">
            <h3 className="text-base font-bold text-gray-800 mb-3">Profit & Loss Summary</h3>
            <div className="grid grid-cols-5 gap-3">
              <PLCard label="Net Sales" value={data.profitAndLoss.netSales} />
              <PLCard label="Cost of Goods" value={data.profitAndLoss.costOfGoods} negative />
              <PLCard label="Gross Profit" value={data.profitAndLoss.grossProfit} highlight />
              <PLCard label="Expenses" value={data.profitAndLoss.expenses} negative />
              <PLCard label="Net Profit" value={data.profitAndLoss.netProfit} highlight />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Sub-Components ──────────────────────────────────────────────────────────

const SummaryCard = ({ label, value, icon, color }) => {
  const colors = {
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
    red: 'bg-red-50 border-red-200 text-red-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700'
  };
  return (
    <div className={`rounded-xl border p-4 ${colors[color]}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium opacity-80">{label}</span>
        {icon}
      </div>
      <p className="text-xl font-bold">{fmtShort(value)}</p>
    </div>
  );
};

const PLCard = ({ label, value, negative, highlight }) => (
  <div className={`text-center p-3 rounded-lg ${highlight ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50'}`}>
    <p className="text-xs text-gray-500 mb-1">{label}</p>
    <p className={`text-sm font-bold ${negative ? 'text-red-600' : value < 0 ? 'text-red-600' : 'text-green-700'}`}>
      {negative && value > 0 ? '-' : ''}{fmtShort(value)}
    </p>
  </div>
);

const RatioCard = ({ label, value, subtitle, good }) => (
  <div className={`text-center p-3 rounded-lg border ${good ? 'bg-green-50 border-green-200' : 'bg-amber-50 border-amber-200'}`}>
    <p className="text-xs text-gray-500 mb-1">{label}</p>
    <p className={`text-base font-bold ${good ? 'text-green-700' : 'text-amber-700'}`}>{value}</p>
    <p className="text-[10px] text-gray-400 mt-0.5">{subtitle}</p>
  </div>
);

const GroupRow = ({ group, expanded, onToggle, onDrill }) => {
  const hasChildren = group.children && group.children.length > 0;

  return (
    <div>
      {/* Group Header */}
      <div
        className={`flex justify-between items-center px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${expanded ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
        onClick={() => hasChildren ? onToggle() : (group.drillable && onDrill(group.key, group.name))}
      >
        <div className="flex items-center gap-2">
          {hasChildren ? (
            expanded ? <ChevronDown size={16} className="text-gray-500" /> : <ChevronRight size={16} className="text-gray-500" />
          ) : (
            <span className="w-4" />
          )}
          <span className="text-sm font-semibold text-gray-800">{group.name}</span>
          {group.drillable && !hasChildren && <span className="text-[10px] text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded">drill</span>}
        </div>
        <span className="text-sm font-bold text-gray-900">{fmtShort(group.amount)}</span>
      </div>

      {/* Children */}
      {expanded && hasChildren && (
        <div className="ml-6 mt-1 space-y-0.5 border-l-2 border-gray-200 pl-3">
          {group.children.map(child => (
            <div
              key={child.key}
              className={`flex justify-between items-center px-3 py-2 rounded-lg transition-colors ${child.drillable ? 'cursor-pointer hover:bg-blue-50' : ''}`}
              onClick={() => child.drillable && onDrill(child.key, child.name, group.name)}
            >
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-700">{child.name}</span>
                {child.drillable && <ChevronRight size={12} className="text-blue-400" />}
              </div>
              <span className={`text-sm font-medium ${child.amount > 0 ? 'text-gray-900' : 'text-gray-400'}`}>
                {fmtShort(child.amount)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const DrillDownView = ({ drillData, drillPath, onBack, onDrillId, loading }) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border p-8 text-center">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
        <p className="text-gray-500 mt-2 text-sm">Loading breakdown...</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border">
      {/* Breadcrumb */}
      <div className="px-5 py-3 bg-gray-50 rounded-t-xl border-b flex items-center gap-2">
        <button onClick={onBack} className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm font-medium">
          <ArrowLeft size={16} /> Back
        </button>
        <span className="text-gray-400">|</span>
        {drillPath.map((crumb, i) => (
          <span key={i} className="text-sm text-gray-600">
            {i > 0 && <ChevronRight size={12} className="inline mx-1 text-gray-400" />}
            <span className={i === drillPath.length - 1 ? 'font-semibold text-gray-900' : ''}>{crumb.label}</span>
          </span>
        ))}
      </div>

      {/* Drill Content */}
      <div className="p-5">
        <h3 className="text-lg font-bold text-gray-800 mb-4">{drillData.label}</h3>

        {/* If items are a list (ledger breakdown) */}
        {drillData.items && (
          <div className="space-y-1">
            {drillData.items.length === 0 ? (
              <p className="text-gray-400 text-sm py-4 text-center">No records found</p>
            ) : (
              drillData.items.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className={`flex justify-between items-center px-4 py-3 rounded-lg border transition-colors ${item.drillable ? 'cursor-pointer hover:bg-blue-50 hover:border-blue-200' : 'bg-gray-50'}`}
                  onClick={() => item.drillable && onDrillId(drillData.drill, item.id, item.name)}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-xs font-bold">
                      {idx + 1}
                    </div>
                    <div>
                      <span className="text-sm font-medium text-gray-900">{item.name}</span>
                      {item.subtitle && <p className="text-xs text-gray-500">{item.subtitle}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-900">{fmt(item.amount)}</span>
                    {item.drillable && <ChevronRight size={14} className="text-blue-400" />}
                  </div>
                </div>
              ))
            )}
            {/* Total */}
            {drillData.items.length > 0 && (
              <div className="flex justify-between items-center px-4 py-3 bg-gray-100 rounded-lg border-t-2 border-gray-300 mt-3 font-bold">
                <span className="text-sm text-gray-800">Total ({drillData.items.length} items)</span>
                <span className="text-sm text-gray-900">
                  {fmt(drillData.items.reduce((s, i) => s + (i.amount || 0), 0))}
                </span>
              </div>
            )}
          </div>
        )}

        {/* If transactions (entity detail) */}
        {drillData.transactions && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 py-2 text-left font-medium text-gray-600">Date</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-600">Type</th>
                  <th className="px-3 py-2 text-left font-medium text-gray-600">Reference</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">Debit</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">Credit</th>
                  <th className="px-3 py-2 text-right font-medium text-gray-600">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {drillData.transactions.map((txn, idx) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="px-3 py-2 text-gray-700">{new Date(txn.date).toLocaleDateString('en-IN')}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${txn.type === 'Invoice' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                        {txn.type}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-700 font-medium">{txn.reference}</td>
                    <td className="px-3 py-2 text-right text-red-600 font-medium">{txn.debit > 0 ? fmt(txn.debit) : ''}</td>
                    <td className="px-3 py-2 text-right text-green-600 font-medium">{txn.credit > 0 ? fmt(txn.credit) : ''}</td>
                    <td className="px-3 py-2 text-right font-bold text-gray-900">{fmt(txn.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default BalanceSheetV2;
