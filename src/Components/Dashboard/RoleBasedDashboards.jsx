import { useState, useEffect, useRef, useCallback, createElement } from "react";
import { useAuth } from "../../Context/AuthContext";
import {
  Users, Activity, AlertTriangle, CheckCircle, Clock, TrendingUp,
  ShoppingCart, Package, DollarSign, Loader, RefreshCw, FileText,
  Truck, BarChart3, UserPlus, Database, CreditCard,
  Warehouse, Receipt, Building2, Shield, ArrowRight,
  IndianRupee, TrendingDown, Bell, Star
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import apiService from "../../services/api.js";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n || 0);
const fmtNum = (n) => Number(n || 0).toLocaleString("en-IN");
const fmtShort = (n) => {
  n = Number(n || 0);
  if (!Number.isFinite(n)) return "₹0";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(1)}Cr`;
  if (abs >= 100000)   return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000)     return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};
const toLocalDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};
const readableDate = (value) => value
  ? new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
  : "";
const getAnalyticalPeriod = (preset, customStart, customEnd) => {
  const today = new Date();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let start = null;
  let label = "All Time";

  if (preset === "thisMonth") {
    start = new Date(today.getFullYear(), today.getMonth(), 1);
    label = "This Month";
  } else if (preset === "last30Days") {
    start = new Date(end);
    start.setDate(start.getDate() - 29);
    label = "Last 30 Days";
  } else if (preset === "thisQuarter") {
    start = new Date(today.getFullYear(), Math.floor(today.getMonth() / 3) * 3, 1);
    label = "This Quarter";
  } else if (preset === "financialYear") {
    const startYear = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
    start = new Date(startYear, 3, 1);
    label = `Financial Year ${startYear}-${String(startYear + 1).slice(-2)}`;
  } else if (preset === "thisYear") {
    start = new Date(today.getFullYear(), 0, 1);
    label = "This Year";
  } else if (preset === "custom") {
    return {
      startDate: customStart,
      endDate: customEnd,
      label: customStart && customEnd
        ? `Custom · ${readableDate(customStart)} – ${readableDate(customEnd)}`
        : "Custom Range",
      valid: Boolean(customStart && customEnd && customStart <= customEnd)
    };
  } else {
    return { startDate: "", endDate: "", label, valid: true };
  }

  const startDate = toLocalDate(start);
  const endDate = toLocalDate(end);
  return {
    startDate,
    endDate,
    label: `${label} · ${readableDate(startDate)} – ${readableDate(endDate)}`,
    valid: true
  };
};

// ─── KPI Card ─────────────────────────────────────────────────────────────────
const KPI = ({ label, value, sub, icon: Icon, gradient, loading: l, onClick }) => (
  <div
    onClick={onClick}
    className={`relative overflow-hidden rounded-2xl p-5 text-white shadow-lg ${gradient} ${onClick ? "cursor-pointer hover:scale-[1.02] transition-transform" : ""}`}
  >
    <div className="flex items-start justify-between">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium opacity-80 uppercase tracking-wider">{label}</p>
        {l ? (
          <div className="mt-2 flex items-center gap-2"><Loader className="h-4 w-4 animate-spin opacity-60" /><span className="opacity-60 text-sm">—</span></div>
        ) : (
          <p className="text-2xl font-bold mt-1 truncate">{value}</p>
        )}
        {sub && !l && <p className="text-xs opacity-70 mt-1 truncate">{sub}</p>}
      </div>
      <div className="bg-white/20 rounded-xl p-2.5 ml-3 flex-shrink-0">
        {createElement(Icon, { size: 20, className: "text-white" })}
      </div>
    </div>
    {/* decorative circle */}
    <div className="absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-white/10" />
  </div>
);

// ─── Approval Badge ───────────────────────────────────────────────────────────
const ApprovalItem = ({ icon: Icon, title, count, desc, color, onClick }) => {
  if (!count) return null;
  const colors = {
    red:    "border-red-200    bg-red-50    text-red-700    [&_.badge]:bg-red-600",
    orange: "border-orange-200 bg-orange-50 text-orange-700 [&_.badge]:bg-orange-500",
    yellow: "border-yellow-200 bg-yellow-50 text-yellow-700 [&_.badge]:bg-yellow-500",
    purple: "border-purple-200 bg-purple-50 text-purple-700 [&_.badge]:bg-purple-600",
    blue:   "border-blue-200   bg-blue-50   text-blue-700   [&_.badge]:bg-blue-600",
  };
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left hover:shadow-sm transition-all ${colors[color]}`}
    >
      <div className="flex-shrink-0 p-2 rounded-lg bg-white/60">
        {createElement(Icon, { size: 16 })}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">{title}</p>
        <p className="text-xs opacity-70 truncate">{desc}</p>
      </div>
      <span className="badge flex-shrink-0 text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-[24px] text-center">
        {count}
      </span>
      <ArrowRight size={14} className="flex-shrink-0 opacity-50" />
    </button>
  );
};

// ─── Mini Table Row ───────────────────────────────────────────────────────────
const statusPill = (s) => {
  const m = {
    Confirmed:  "bg-blue-100   text-blue-700",
    Delivered:  "bg-green-100  text-green-700",
    Pending:    "bg-yellow-100 text-yellow-700",
    Cancelled:  "bg-red-100    text-red-700",
    Processing: "bg-purple-100 text-purple-700",
    Approved:   "bg-green-100  text-green-700",
    Paid:       "bg-green-100  text-green-700",
    Partial:    "bg-blue-100   text-blue-700",
    Draft:      "bg-gray-100   text-gray-500",
  };
  return m[s] || "bg-gray-100 text-gray-500";
};

// ─── Super Admin Dashboard ────────────────────────────────────────────────────
export const SuperAdminDashboard = () => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading]   = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [loadErrors, setLoadErrors] = useState([]);
  const loadRequestRef = useRef(0);

  const [salesStats,    setSalesStats]    = useState({});
  const [invoiceStats,  setInvoiceStats]  = useState({});
  const [dealerStats,   setDealerStats]   = useState({});
  const [productStats,  setProductStats]  = useState({});
  const [expenseStats,  setExpenseStats]  = useState({});
  const [purchaseStats, setPurchaseStats] = useState({});
  const [grnStats,      setGrnStats]      = useState({});
  const [userStats,     setUserStats]     = useState({ total: 0, active: 0, roles: {} });
  const [recentOrders,  setRecentOrders]  = useState([]);
  const [recentInvoices,setRecentInvoices]= useState([]);
  const [stockAlerts,   setStockAlerts]   = useState([]);

  const todayDate = toLocalDate(new Date());
  const monthStartDate = toLocalDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [periodPreset, setPeriodPreset] = useState("thisMonth");
  const [customStartDate, setCustomStartDate] = useState(monthStartDate);
  const [customEndDate, setCustomEndDate] = useState(todayDate);
  const selectedPeriod = getAnalyticalPeriod(periodPreset, customStartDate, customEndDate);
  const { startDate, endDate, valid: isPeriodValid } = selectedPeriod;
  const selectedPeriodLabel = isPeriodValid ? selectedPeriod.label : "—";
  const inventoryAsOfDate = endDate || todayDate;

  const [periodSalesStats, setPeriodSalesStats] = useState({});
  const [periodInvoiceStats, setPeriodInvoiceStats] = useState({});
  const [periodExpenseStats, setPeriodExpenseStats] = useState({ overall: {}, byType: [] });
  const [bookProfitLoss, setBookProfitLoss] = useState({});
  const [currentReceivablesAging, setCurrentReceivablesAging] = useState({ parties: [], totals: {} });
  const [inventoryRisk, setInventoryRisk] = useState({ summary: {}, agingBuckets: [], topRiskItems: [] });
  const [turnoverTargets, setTurnoverTargets] = useState([]);

  // Pending approvals (only real super-admin-gated items)
  const [pendingCredit,    setPendingCredit]    = useState(0); // Sales orders: credit limit exceeded
  const [pendingPO,        setPendingPO]        = useState(0); // Purchase orders: awaiting approval
  const [pendingDiscounts, setPendingDiscounts] = useState(0); // Discount mappings: Pending Approval
  const [pendingDraftInv,  setPendingDraftInv]  = useState(0); // Draft dealer invoices to approve
  const [pendingPurchDisc, setPendingPurchDisc] = useState(0); // Purchase discounts pending

  const load = useCallback(async (refresh = false) => {
    if (!isPeriodValid) return;
    const requestId = ++loadRequestRef.current;
    if (refresh) setSpinning(true); else setLoading(true);
    setLoadErrors([]);
    // Never relabel a prior period's values while a new period request is in flight
    // or when one of the period-specific requests fails.
    setPeriodSalesStats({});
    setPeriodInvoiceStats({});
    setPeriodExpenseStats({ overall: {}, byType: [] });
    setBookProfitLoss({});
    setInventoryRisk({ summary: {}, agingBuckets: [], topRiskItems: [] });

    const requests = [
      ["Sales statistics", apiService.getSalesOrderStats()],
      ["Invoice statistics", apiService.getInvoiceStats()],
      ["Dealer statistics", apiService.getDealerStats()],
      ["Product statistics", apiService.getProductStats()],
      ["Expense statistics", apiService.getExpenseStats()],
      ["Purchase Order statistics", apiService.getPurchaseOrderStats()],
      ["GRN statistics", apiService.getGRNStats()],
      ["Team statistics", apiService.getUsers({ limit: 1, includeStats: true })],
      ["Recent Sales Orders", apiService.getSalesOrders({ limit: 5, sortBy: "createdAt", sortOrder: "desc" })],
      ["Recent invoices", apiService.getDealerInvoices({ limit: 5, isDraft: false, sortBy: "createdAt", sortOrder: "desc" })],
      ["Stock alerts", apiService.getStockAlerts({ limit: 8 })],
      ["Draft Purchase Orders", apiService.getPurchaseOrders({ status: "Draft", limit: 1 })],
      ["Pending discount mappings", apiService.getDiscountMappings({ status: "Pending Approval", limit: 1 })],
      ["Draft invoices", apiService.getDealerInvoices({ status: "Draft", limit: 1 })],
      ["Pending purchase discounts", apiService.getPurchaseDiscounts({ status: "Pending Approval", limit: 1 })],
      ["Period sales", startDate && endDate ? apiService.getSalesOrderStats({ startDate, endDate }) : Promise.resolve({ skipped: true })],
      ["Period invoices", startDate && endDate ? apiService.getInvoiceStats({ startDate, endDate }) : Promise.resolve({ skipped: true })],
      ["Period expenses", startDate && endDate ? apiService.getExpenseStats({ startDate, endDate }) : Promise.resolve({ skipped: true })],
      ["Book P&L", apiService.getProfitLoss({ ...(startDate ? { fromDate: startDate } : {}), ...(endDate ? { toDate: endDate } : {}) })],
      ["Current receivables", apiService.getReceivablesAging()],
      ["Inventory risk", apiService.getInventoryRiskSummary({ asOfDate: inventoryAsOfDate, nonMovingDays: 90, deadStockDays: 180, limit: 8 })],
      ["All-dealer targets", apiService.getDealerTurnoverDiscounts({ targetType: "all", isActive: true })],
    ];

    try {
      const settled = await Promise.allSettled(requests.map(([, request]) => request));
      if (requestId !== loadRequestRef.current) return;

      const ok = (index) => {
        const result = settled[index];
        return result?.status === "fulfilled" && result.value?.success ? result.value : null;
      };
      const failed = settled.flatMap((result, index) => (
        result.status === "rejected" || (!result.value?.success && !result.value?.skipped) ? [requests[index][0]] : []
      ));
      setLoadErrors(failed);

      const so = ok(0);
      if (so) {
        const summary = so.stats || so.data || so.salesStats || {};
        setSalesStats({
          ...summary,
          statusStats: so.statusStats || [],
          monthlyTrends: so.monthlyTrends || [],
          topDealers: so.topDealers || [],
          topProducts: so.topProducts || []
        });
        setPendingCredit(Number(summary.pendingCreditApprovals || 0));
      }

      const inv = ok(1);
      if (inv) setInvoiceStats(inv.stats || inv.data || inv.invoiceStats || {});
      const dealers = ok(2);
      if (dealers) setDealerStats(dealers.data || dealers.stats || dealers.dealerStats || {});
      const products = ok(3);
      if (products) setProductStats(products.data || products.stats || products.productStats || {});
      const expenses = ok(4);
      if (expenses) setExpenseStats(expenses.data?.overall || expenses.data || expenses.stats || expenses.expenseStats || {});
      const purchaseOrders = ok(5);
      if (purchaseOrders) setPurchaseStats(
        purchaseOrders.data?.totalStats || purchaseOrders.data || purchaseOrders.stats || purchaseOrders.purchaseStats || {}
      );
      const grn = ok(6);
      if (grn) {
        const grnData = grn.data || grn.stats || grn.grnStats || {};
        setGrnStats({ ...grnData, pendingGRN: Number(grnData.pendingGRN || 0) });
      }
      const users = ok(7);
      if (users) {
        const summary = users.stats || { total: users.total || 0, active: 0, inactive: 0, roles: {} };
        setUserStats(summary);
      }
      const recentSalesOrders = ok(8);
      if (recentSalesOrders) setRecentOrders(recentSalesOrders.salesOrders || recentSalesOrders.data || []);
      const recentDealerInvoices = ok(9);
      if (recentDealerInvoices) setRecentInvoices(recentDealerInvoices.invoices || recentDealerInvoices.data || []);
      const alerts = ok(10);
      if (alerts) setStockAlerts(alerts.alerts || alerts.data || []);

      const totalFrom = (response, listKeys = []) => {
        if (!response) return null;
        const paginationTotal = response.pagination?.totalItems
          ?? response.pagination?.totalRecords
          ?? response.total;
        if (paginationTotal !== undefined && paginationTotal !== null) return Number(paginationTotal || 0);
        for (const key of listKeys) {
          if (Array.isArray(response[key])) return response[key].length;
        }
        if (Array.isArray(response.data)) return response.data.length;
        return 0;
      };

      const draftPOs = ok(11);
      if (draftPOs) setPendingPO(totalFrom(draftPOs, ["purchaseOrders"]));
      const discountMappings = ok(12);
      if (discountMappings) setPendingDiscounts(totalFrom(discountMappings, ["discountMappings", "mappings"]));
      const draftInvoices = ok(13);
      if (draftInvoices) setPendingDraftInv(totalFrom(draftInvoices, ["invoices"]));
      const purchaseDiscounts = ok(14);
      if (purchaseDiscounts) setPendingPurchDisc(totalFrom(purchaseDiscounts, ["discounts"]));

      const periodSales = ok(15) || ok(0);
      if (periodSales) {
        setPeriodSalesStats({
          ...(periodSales.stats || {}),
          statusStats: periodSales.statusStats || [],
          monthlyTrends: periodSales.monthlyTrends || [],
          topDealers: periodSales.topDealers || [],
          topProducts: periodSales.topProducts || []
        });
      }
      const periodInvoices = ok(16) || ok(1);
      if (periodInvoices) setPeriodInvoiceStats(periodInvoices.stats || {});
      const periodExpenses = ok(17) || ok(4);
      if (periodExpenses) setPeriodExpenseStats({
        overall: periodExpenses.data?.overall || {},
        byType: periodExpenses.data?.byType || []
      });
      const profitLoss = ok(18);
      if (profitLoss) setBookProfitLoss(profitLoss.data || {});
      const receivables = ok(19);
      if (receivables) setCurrentReceivablesAging({
        parties: receivables.data?.parties || [],
        totals: receivables.data?.totals || {},
        asOfDate: receivables.data?.asOfDate
      });
      const risk = ok(20);
      if (risk) setInventoryRisk(risk.data || { summary: {}, agingBuckets: [], topRiskItems: [] });
      const targets = ok(21);
      if (targets) {
        const currentDate = toLocalDate(new Date());
        const dateKey = (value) => {
          if (!value) return null;
          const parsed = new Date(value);
          return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
        };
        const activeTargets = Array.isArray(targets.data) ? targets.data : [];
        setTurnoverTargets(activeTargets.filter((target) => {
          const validFrom = dateKey(target.validFrom);
          const validTo = dateKey(target.validTo);
          const validFromOk = !target.validFrom || (validFrom !== null && validFrom <= currentDate);
          const validToOk = !target.validTo || (validTo !== null && validTo >= currentDate);
          return validFromOk && validToOk;
        }));
      }
    } catch (error) {
      if (requestId === loadRequestRef.current) {
        console.error("Dashboard error:", error);
        setLoadErrors(["Dashboard data"]);
      }
    } finally {
      if (requestId === loadRequestRef.current) {
        setLoading(false);
        setSpinning(false);
      }
    }
  }, [endDate, inventoryAsOfDate, isPeriodValid, startDate]);

  useEffect(() => {
    if (user && token && isPeriodValid) load();
    if (!isPeriodValid) {
      loadRequestRef.current += 1;
      setLoading(false);
      setSpinning(false);
      setPeriodSalesStats({});
      setPeriodInvoiceStats({});
      setPeriodExpenseStats({ overall: {}, byType: [] });
      setBookProfitLoss({});
      setInventoryRisk({ summary: {}, agingBuckets: [], topRiskItems: [] });
    }
    return () => { loadRequestRef.current += 1; };
  }, [user, token, isPeriodValid, periodPreset, load]);

  const totalPending = pendingCredit + pendingPO + pendingDiscounts + pendingDraftInv + pendingPurchDisc;
  const collectedAmount = Number(invoiceStats.paidAmount ?? 0);
  const outstandingAmount = Number(invoiceStats.outstandingAmount ?? 0);
  const billedAmount = Number(invoiceStats.totalAmount ?? 0);
  const periodBilledAmount = Number(periodInvoiceStats.totalAmount ?? 0);
  const periodPaidAmount = Number(periodInvoiceStats.paidAmount ?? 0);
  const periodExpenseOverall = periodExpenseStats.overall || {};
  const finalizedOrderCount = Number(salesStats.confirmedOrders || 0)
    + Number(salesStats.deliveredOrders || 0);
  const activeProductCount = Number(productStats.activeProducts || 0);
  const lowStockCount = Number(productStats.lowStockItems ?? productStats.lowStock ?? 0);
  const percentage = (part, total) => total > 0
    ? Math.min(100, Math.max(0, Number(((part / total) * 100).toFixed(1))))
    : 0;
  const collectionRate = percentage(collectedAmount, billedAmount);
  const deliveryRate = percentage(Number(salesStats.deliveredOrders || 0), finalizedOrderCount);
  const stockHealthRate = percentage(Math.max(0, activeProductCount - lowStockCount), activeProductCount);
  const monthlySalesData = (periodSalesStats.monthlyTrends || []).map((entry) => ({
    name: new Date(entry._id.year, entry._id.month - 1, 1).toLocaleDateString("en-IN", {
      month: "short",
      year: "2-digit"
    }),
    sales: Number(entry.totalValue || 0),
    orders: Number(entry.orderCount || 0)
  }));
  const statusColors = {
    Pending: "#f59e0b",
    Confirmed: "#6366f1",
    Processing: "#8b5cf6",
    "In Transit": "#06b6d4",
    Delivered: "#10b981",
    Cancelled: "#ef4444",
    Rejected: "#f43f5e",
    Expired: "#64748b"
  };
  const orderStatusData = (periodSalesStats.statusStats || []).map((entry) => ({
    name: entry._id || "Unknown",
    count: Number(entry.count || 0),
    fill: statusColors[entry._id] || "#94a3b8"
  }));
  const financeData = [
    { name: "Collected", value: collectedAmount, color: "#10b981" },
    { name: "Outstanding", value: outstandingAmount, color: "#f97316" }
  ].filter((entry) => entry.value > 0);
  const agingTotals = currentReceivablesAging.totals || {};
  const agingChartData = [
    { name: "Not Due", value: Number(agingTotals.notDue || 0), fill: "#3b82f6" },
    { name: "0-30", value: Number(agingTotals.d0_30 || 0), fill: "#10b981" },
    { name: "31-60", value: Number(agingTotals.d31_60 || 0), fill: "#f59e0b" },
    { name: "61-90", value: Number(agingTotals.d61_90 || 0), fill: "#f97316" },
    { name: "90+", value: Number(agingTotals.d90plus || 0), fill: "#ef4444" }
  ];
  const topDealerRisks = [...(currentReceivablesAging.parties || [])]
    .sort((left, right) => (
      Number(right.d90plus || 0) - Number(left.d90plus || 0)
      || Number(right.d61_90 || 0) - Number(left.d61_90 || 0)
      || Number(right.total || 0) - Number(left.total || 0)
    ))
    .slice(0, 3);
  const profitSummary = bookProfitLoss.summary || {};
  const grossMargin = Number(profitSummary.income || 0) !== 0
    ? (Number(profitSummary.grossProfit || 0) / Number(profitSummary.income || 0)) * 100
    : 0;
  const profitabilityData = [
    { name: "Income", value: Number(profitSummary.income || 0), fill: "#10b981" },
    { name: "Direct Costs", value: Number(profitSummary.directCosts || 0), fill: "#f59e0b" },
    { name: "Gross Profit", value: Number(profitSummary.grossProfit || 0), fill: "#3b82f6" },
    { name: "Indirect Exp.", value: Number(profitSummary.indirectExpenses || 0), fill: "#f97316" },
    { name: "Net Profit", value: Number(profitSummary.netProfit || 0), fill: "#8b5cf6" }
  ];
  const inventorySummary = inventoryRisk.summary || {};
  const inventoryAgingData = inventoryRisk.agingBuckets || [];
  const turnoverProgressRows = turnoverTargets.flatMap((target) =>
    (target.progress || []).map((progress) => ({
      ...progress,
      id: `${target._id}-${progress.periodType}-${progress.periodLabel}`,
      targetName: target.targetName || "All Dealers",
      actualProgressPct: Number(progress.targetAmount || 0) > 0
        ? (Number(progress.achievedAmount || 0) / Number(progress.targetAmount)) * 100
        : Number(progress.progressPct || 0)
    }))
  );
  const chartTooltipStyle = {
    borderRadius: 12,
    border: "1px solid #e5e7eb",
    boxShadow: "0 10px 30px rgba(15, 23, 42, 0.08)",
    fontSize: 12
  };

  return (
    <div className="p-5 bg-gray-50 min-h-screen">

      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">
            Welcome back, <span className="font-medium text-gray-700">{user?.name || user?.username}</span>
            {" · "}{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={loading || spinning || !isPeriodValid}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 text-sm shadow-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading || spinning ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Analytical Period</p>
            <p className="mt-1 truncate text-sm font-semibold text-gray-800">{selectedPeriodLabel}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              ["thisMonth", "This Month"],
              ["last30Days", "Last 30 Days"],
              ["thisQuarter", "This Quarter"],
              ["financialYear", "Financial Year (Apr-Mar)"],
              ["thisYear", "This Year"],
              ["allTime", "All Time"],
              ["custom", "Custom"]
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setPeriodPreset(value)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${periodPreset === value ? "bg-indigo-600 text-white shadow-sm" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {periodPreset === "custom" && (
          <div className="mt-4 flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-end">
            <label className="flex-1 text-xs font-medium text-gray-600">
              Start date
              <input
                type="date"
                value={customStartDate}
                onChange={(event) => setCustomStartDate(event.target.value)}
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 ${!isPeriodValid ? "border-red-400 bg-red-50 focus:ring-red-100" : "border-gray-200 focus:border-indigo-400 focus:ring-indigo-100"}`}
              />
            </label>
            <label className="flex-1 text-xs font-medium text-gray-600">
              End date
              <input
                type="date"
                value={customEndDate}
                onChange={(event) => setCustomEndDate(event.target.value)}
                className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 ${!isPeriodValid ? "border-red-400 bg-red-50 focus:ring-red-100" : "border-gray-200 focus:border-indigo-400 focus:ring-indigo-100"}`}
              />
            </label>
            {!isPeriodValid && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 sm:max-w-xs">
                Select both dates and ensure the start date is not after the end date. No request will be sent for this range.
              </p>
            )}
          </div>
        )}
      </div>

      {loadErrors.length > 0 && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
          <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">Some dashboard data could not be refreshed</p>
            <p className="mt-0.5 text-xs text-amber-700">
              Showing the latest available values. Failed: {loadErrors.join(", ")}.
            </p>
          </div>
        </div>
      )}

      {/* ── Pending Approvals Banner ── */}
      {(
        <div className="mb-6 bg-white rounded-2xl border border-orange-200 shadow-sm overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-3 bg-gradient-to-r from-orange-500 to-red-500">
            <Shield size={18} className="text-white" />
            <h2 className="text-sm font-bold text-white">Pending Super Admin Approvals</h2>
            {totalPending > 0 && (
              <span className="ml-auto bg-white text-orange-600 text-xs font-bold px-2.5 py-0.5 rounded-full">
                {totalPending} pending
              </span>
            )}
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {loading ? (
              <div className="col-span-3 flex justify-center py-4">
                <Loader className="h-5 w-5 animate-spin text-gray-300" />
              </div>
            ) : (
              <>
                <ApprovalItem icon={CreditCard}    title="Credit Limit Exceeded Orders" count={pendingCredit}   desc="Sales orders over dealer credit limit — must approve to confirm"  color="red"    onClick={() => navigate("/sales-purchase/sales-order-dashboard")} />
                <ApprovalItem icon={Truck}         title="Purchase Orders (Draft)"       count={pendingPO}       desc="POs in draft awaiting Super Admin approval to proceed"            color="blue"   onClick={() => navigate("/sales-purchase/po-management")} />
                <ApprovalItem icon={BarChart3}     title="Discount Mappings"             count={pendingDiscounts} desc="Dealer discount mappings pending Super Admin approval"            color="purple" onClick={() => navigate("/sales-purchase/dealer-discounts")} />
                <ApprovalItem icon={FileText}      title="Draft Invoices"                count={pendingDraftInv} desc="Dealer invoices in draft — approve to generate invoice number"     color="orange" onClick={() => navigate("/sales-purchase/invoicing-dispatch")} />
                <ApprovalItem icon={Database}      title="Purchase Discounts"            count={pendingPurchDisc} desc="Supplier purchase discount mappings awaiting approval"            color="yellow" onClick={() => navigate("/sales-purchase/dealer-discounts?type=purchase")} />
                {totalPending === 0 && (
                  <div className="col-span-3 flex items-center gap-3 py-2 text-green-600">
                    <CheckCircle size={18} />
                    <span className="text-sm font-medium">All caught up — no pending approvals</span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ── KPI Row 1: Sales ── */}
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Sales Overview</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <KPI label="Total Orders"     value={fmtNum(salesStats.totalOrders)} sub="All time" gradient="bg-gradient-to-br from-blue-500 to-blue-700" loading={loading} onClick={() => navigate("/sales-purchase/sales-order-dashboard")} icon={ShoppingCart} />
        <KPI label="Sales Value"      value={isPeriodValid ? fmtShort(periodSalesStats.confirmedDeliveredValue ?? periodSalesStats.totalValue) : "—"} sub={isPeriodValid ? selectedPeriodLabel : "Select a valid range"} gradient="bg-gradient-to-br from-emerald-500 to-green-700" loading={loading} icon={TrendingUp} />
        <KPI label="Pending Orders"   value={fmtNum(salesStats.pendingOrders)} sub="Awaiting confirmation" gradient="bg-gradient-to-br from-amber-400 to-orange-500" loading={loading} onClick={() => navigate("/sales-purchase/sales-order-dashboard")} icon={Clock} />
        <KPI label="Delivered"        value={fmtNum(salesStats.deliveredOrders)} sub="Successfully delivered" gradient="bg-gradient-to-br from-teal-500 to-cyan-600" loading={loading} icon={CheckCircle} />
        <KPI label="Confirmed"        value={fmtNum(salesStats.confirmedOrders)} sub="Ready to invoice" gradient="bg-gradient-to-br from-violet-500 to-purple-700" loading={loading} icon={Activity} />
      </div>

      {/* ── KPI Row 2: Finance ── */}
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Finance & Collections</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <KPI label="Total Invoices" value={isPeriodValid ? fmtNum(periodInvoiceStats.totalInvoices) : "—"} sub={isPeriodValid ? selectedPeriodLabel : "Select a valid range"} gradient="bg-gradient-to-br from-blue-600 to-indigo-700" loading={loading} onClick={() => navigate("/sales-purchase/invoicing-dispatch")} icon={FileText} />
        <KPI label="Invoice Value" value={isPeriodValid ? fmtShort(periodBilledAmount) : "—"} sub={isPeriodValid ? selectedPeriodLabel : "Select a valid range"} gradient="bg-gradient-to-br from-green-500 to-emerald-700" loading={loading} icon={IndianRupee} />
        <KPI label="Paid Amount" value={isPeriodValid ? fmtShort(periodPaidAmount) : "—"} sub={isPeriodValid ? "Paid against period invoices" : "Select a valid range"} gradient="bg-gradient-to-br from-teal-500 to-green-600" loading={loading} icon={CreditCard} />
        <KPI label="Outstanding" value={fmtShort(outstandingAmount)} sub="Pending collection" gradient="bg-gradient-to-br from-orange-500 to-red-500" loading={loading} onClick={() => navigate("/sales-purchase/invoicing-dispatch")} icon={AlertTriangle} />
        <KPI label="Overdue" value={fmtNum(invoiceStats.overdueInvoices)} sub="Past credit days" gradient="bg-gradient-to-br from-red-500 to-rose-700" loading={loading} icon={TrendingDown} />
      </div>

      {/* ── KPI Row 3: Inventory ── */}
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-widest mb-3">Inventory & Procurement</p>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        <KPI label="Products" value={fmtNum(activeProductCount)} sub="Active products" gradient="bg-gradient-to-br from-sky-500 to-blue-600" loading={loading} onClick={() => navigate("/masters/products")} icon={Package} />
        <KPI label="Low Stock" value={fmtNum(lowStockCount)} sub="Canonical stock balance" gradient="bg-gradient-to-br from-red-400 to-rose-600" loading={loading} onClick={() => navigate("/inventory/stock")} icon={AlertTriangle} />
        <KPI label="Purchase Orders" value={fmtNum(purchaseStats.totalOrders ?? purchaseStats.total ?? purchaseStats.totalStats?.totalOrders)} sub="All POs" gradient="bg-gradient-to-br from-purple-500 to-violet-700" loading={loading} onClick={() => navigate("/sales-purchase/po-management")} icon={Truck} />
        <KPI label="Pending GRN" value={fmtNum(grnStats.pendingGRN ?? 0)} sub="PO quantity still pending" gradient="bg-gradient-to-br from-amber-500 to-orange-600" loading={loading} onClick={() => navigate("/sales-purchase/grn-entry")} icon={Warehouse} />
        <KPI label="Expenses" value={isPeriodValid ? fmtShort(periodExpenseOverall.approvedAmount ?? 0) : "—"} sub={isPeriodValid ? selectedPeriodLabel : "Select a valid range"} gradient="bg-gradient-to-br from-pink-500 to-rose-600" loading={loading} onClick={() => navigate("/expense-management/claim-approval-flow")} icon={Receipt} />
      </div>

      {/* ── Bottom 3-col ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">

        {/* Recent Sales Orders */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-800">Recent Sales Orders</h3>
            <button onClick={() => navigate("/sales-purchase/sales-order-dashboard")} className="text-xs text-blue-600 hover:underline font-medium">View all →</button>
          </div>
          <div className="p-4">
            {loading ? <div className="flex justify-center py-8"><Loader className="h-5 w-5 animate-spin text-gray-200" /></div> :
              recentOrders.length === 0 ? <p className="text-xs text-gray-400 text-center py-6">No orders found</p> :
              <div className="space-y-3">
                {recentOrders.slice(0, 5).map((o) => (
                  <div key={o._id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-gray-800 truncate">{o.orderNumber}</p>
                      <p className="text-xs text-gray-400 truncate">{o.dealer?.name || "—"}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs font-bold text-gray-700">{fmtShort(o.totalAmount)}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusPill(o.status)}`}>{o.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            }
          </div>
        </div>

        {/* Recent Invoices */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-800">Recent Invoices</h3>
            <button onClick={() => navigate("/sales-purchase/invoicing-dispatch")} className="text-xs text-blue-600 hover:underline font-medium">View all →</button>
          </div>
          <div className="p-4">
            {loading ? <div className="flex justify-center py-8"><Loader className="h-5 w-5 animate-spin text-gray-200" /></div> :
              recentInvoices.length === 0 ? <p className="text-xs text-gray-400 text-center py-6">No invoices found</p> :
              <div className="space-y-3">
                {recentInvoices.slice(0, 5).map((inv) => (
                  <div key={inv._id} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-gray-800 truncate">{inv.invoiceNumber}</p>
                      <p className="text-xs text-gray-400 truncate">{inv.dealer?.name || inv.dealerName || "—"}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs font-bold text-gray-700">{fmtShort(inv.totalAmount)}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusPill(inv.paymentStatus === "Paid" ? "Paid" : inv.status)}`}>
                        {inv.paymentStatus === "Paid" ? "Paid" : inv.paymentStatus || inv.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            }
          </div>
        </div>

        {/* Stock Alerts */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-800">Stock Alerts</h3>
            <button onClick={() => navigate("/inventory/stock")} className="text-xs text-blue-600 hover:underline font-medium">View stock →</button>
          </div>
          <div className="p-4">
            {loading ? <div className="flex justify-center py-8"><Loader className="h-5 w-5 animate-spin text-gray-200" /></div> :
              stockAlerts.length === 0 ? (
                <div className="text-center py-6">
                  <CheckCircle className="h-8 w-8 text-green-400 mx-auto mb-2" />
                  <p className="text-xs text-gray-400">All stock levels healthy</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {stockAlerts.slice(0, 5).map((a, i) => (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-800 truncate">{a.productName || a.itemName || "—"}</p>
                        <p className="text-xs text-gray-400 truncate">{a.warehouseName || a.warehouse || "—"}</p>
                      </div>
                      <div className="flex-shrink-0 text-right">
                        <p className="text-xs font-bold text-red-600">{fmtNum(a.currentStock ?? a.netStock ?? a.balance ?? 0)}</p>
                        <p className="text-xs text-gray-400">min {fmtNum(a.minStockLevel ?? a.minStock ?? a.reorderLevel ?? 0)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )
            }
          </div>
        </div>
      </div>

      {/* ── Selected-period analytics ── */}
      <div className="mb-3 mt-7 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Period Analytics</p>
          <p className="mt-1 text-sm text-gray-500">Finalized sales and order flow for the selected period</p>
        </div>
        <span className="text-xs text-gray-400">{selectedPeriodLabel}</span>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-gray-800">Monthly Finalized Sales</h3>
              <p className="mt-1 text-xs text-gray-500">Confirmed and delivered order value for the latest 12 active months</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              {isPeriodValid ? fmtShort(periodSalesStats.confirmedDeliveredValue ?? periodSalesStats.totalValue ?? 0) : "—"}
            </span>
          </div>
          <div className="h-72">
            {!isPeriodValid ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-red-500">
                <AlertTriangle size={28} className="mb-2" />
                <p className="text-sm font-medium">Select a valid custom range</p>
              </div>
            ) : loading ? (
              <div className="flex h-full items-center justify-center"><Loader className="h-6 w-6 animate-spin text-gray-300" /></div>
            ) : monthlySalesData.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-gray-400">
                <BarChart3 size={30} className="mb-2 text-gray-300" />
                <p className="text-sm font-medium">No finalized sales trend yet</p>
                <p className="mt-1 text-xs">Confirmed and delivered orders will appear here.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlySalesData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesAreaGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(value) => fmtShort(value).replace("₹", "")} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip
                    contentStyle={chartTooltipStyle}
                    formatter={(value, name) => name === "Sales value" ? [fmt(value), name] : [fmtNum(value), name]}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="sales" name="Sales value" stroke="#059669" strokeWidth={2.5} fill="url(#salesAreaGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-gray-800">Order Status Mix</h3>
            <p className="mt-1 text-xs text-gray-500">Selected-period distribution across every order status</p>
          </div>
          <div className="h-72">
            {!isPeriodValid ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-red-500">
                <AlertTriangle size={28} className="mb-2" />
                <p className="text-sm font-medium">Select a valid custom range</p>
              </div>
            ) : loading ? (
              <div className="flex h-full items-center justify-center"><Loader className="h-6 w-6 animate-spin text-gray-300" /></div>
            ) : orderStatusData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">No order data available</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orderStatusData} margin={{ top: 10, right: 5, left: -20, bottom: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                  <XAxis dataKey="name" angle={-30} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => [fmtNum(value), "Orders"]} />
                  <Bar dataKey="count" name="Orders" radius={[7, 7, 0, 0]} maxBarSize={38}>
                    {orderStatusData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="mb-3 mt-7 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Live Operational Health</p>
          <p className="mt-1 text-sm text-gray-500">Current collections, all-time fulfilment, stock health and approvals</p>
        </div>
        <span className="text-xs text-gray-400">Current / all time</span>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-gray-800">Collection Position</h3>
            <p className="mt-1 text-xs text-gray-500">Current allocations and outstanding across all finalized invoices</p>
          </div>
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-56">
              {loading ? (
                <div className="flex h-full items-center justify-center"><Loader className="h-6 w-6 animate-spin text-gray-300" /></div>
              ) : financeData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-gray-400">No invoice value available</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={financeData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={82} paddingAngle={3}>
                      {financeData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                    </Pie>
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => fmt(value)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="space-y-3">
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs font-medium text-emerald-700">Collected</p>
                <p className="mt-1 text-lg font-bold text-emerald-900">{fmtShort(collectedAmount)}</p>
              </div>
              <div className="rounded-xl bg-orange-50 p-3">
                <p className="text-xs font-medium text-orange-700">Outstanding</p>
                <p className="mt-1 text-lg font-bold text-orange-900">{fmtShort(outstandingAmount)}</p>
              </div>
              <div className="rounded-xl bg-blue-50 p-3">
                <p className="text-xs font-medium text-blue-700">Collection rate</p>
                <p className="mt-1 text-lg font-bold text-blue-900">{collectionRate.toFixed(1)}%</p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h3 className="text-sm font-semibold text-gray-800">Operational Health</h3>
            <p className="mt-1 text-xs text-gray-500">Current approvals and stock with all-time collection and fulfilment</p>
          </div>
          <div className="space-y-5">
            {[
              { label: "Collection completion", value: collectionRate, detail: `${fmtShort(collectedAmount)} allocated`, color: "bg-emerald-500" },
              { label: "Delivered finalized orders", value: deliveryRate, detail: `${fmtNum(salesStats.deliveredOrders)} delivered`, color: "bg-cyan-500" },
              { label: "Healthy active products", value: stockHealthRate, detail: `${fmtNum(lowStockCount)} need attention`, color: "bg-blue-500" },
            ].map((metric) => (
              <div key={metric.label}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-gray-700">{metric.label}</span>
                  <span className="font-bold text-gray-900">{metric.value.toFixed(1)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                  <div className={`h-full rounded-full ${metric.color}`} style={{ width: `${metric.value}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-gray-400">{metric.detail}</p>
              </div>
            ))}
            <button
              type="button"
              onClick={() => navigate("/sales-purchase/sales-order-dashboard")}
              className="flex w-full items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-left text-indigo-800 transition-colors hover:bg-indigo-100"
            >
              <span>
                <span className="block text-xs font-semibold">Approval workload</span>
                <span className="mt-0.5 block text-[11px] text-indigo-600">Items requiring Super Admin action</span>
              </span>
              <span className="flex items-center gap-2 text-lg font-bold">{fmtNum(totalPending)} <ArrowRight size={16} /></span>
            </button>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Avg. finalized order (all time)", value: fmtShort(salesStats.averageFinalizedOrderValue || 0), icon: TrendingUp, tone: "bg-emerald-50 text-emerald-700" },
          { label: "Active dealers", value: fmtNum(dealerStats.activeDealers || 0), icon: Building2, tone: "bg-blue-50 text-blue-700" },
          { label: "Partial receipts", value: fmtNum(grnStats.partialGRNs || 0), icon: Warehouse, tone: "bg-amber-50 text-amber-700" },
          { label: "Pending expenses", value: fmtNum(expenseStats.pendingCount || 0), icon: Receipt, tone: "bg-rose-50 text-rose-700" },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className={`rounded-2xl border border-white p-4 shadow-sm ${tone}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{label}</p>
                <p className="mt-1 text-xl font-bold">{loading ? "—" : value}</p>
              </div>
              {createElement(Icon, { size: 18, className: "opacity-70" })}
            </div>
          </div>
        ))}
      </div>

      {/* ── Management Insights ── */}
      <div className="mb-3 mt-7">
        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">Management Insights</p>
        <p className="mt-1 text-sm text-gray-500">Receivables, book profitability, inventory risk and configured all-dealer targets</p>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Current Receivables Aging */}
        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-800">Current Receivables Aging</h3>
              <p className="mt-1 text-xs font-medium text-blue-600">Current as of today</p>
            </div>
            <button type="button" onClick={() => navigate("/reports-logs/aging-report")} className="text-left text-xs font-semibold text-blue-600 hover:underline">Open aging report →</button>
          </div>
          {loading ? (
            <div className="flex h-80 items-center justify-center"><Loader className="h-6 w-6 animate-spin text-gray-300" /></div>
          ) : loadErrors.includes("Current receivables") && Number(agingTotals.total || 0) === 0 && topDealerRisks.length === 0 ? (
            <div className="flex h-80 flex-col items-center justify-center text-center text-amber-600">
              <AlertTriangle size={30} className="mb-2" />
              <p className="text-sm font-medium">Receivables aging is temporarily unavailable</p>
              <p className="mt-1 text-xs">Refresh to try loading the current balances again.</p>
            </div>
          ) : Number(agingTotals.total || 0) === 0 && topDealerRisks.length === 0 ? (
            <div className="flex h-80 flex-col items-center justify-center text-center text-gray-400">
              <CheckCircle size={30} className="mb-2 text-emerald-400" />
              <p className="text-sm font-medium">No current receivables outstanding</p>
            </div>
          ) : (
            <>
              <div className="mt-4 rounded-xl bg-slate-900 p-4 text-white">
                <p className="text-xs font-medium text-slate-300">Total receivables</p>
                <p className="mt-1 text-2xl font-bold">{fmt(agingTotals.total)}</p>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {agingChartData.map((bucket) => (
                  <div key={bucket.name} className="rounded-xl bg-gray-50 p-3">
                    <p className="text-[11px] font-medium text-gray-500">{bucket.name}</p>
                    <p className="mt-1 text-sm font-bold text-gray-800">{fmtShort(bucket.value)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={agingChartData} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(value) => fmtShort(value).replace("₹", "")} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => [fmt(value), "Outstanding"]} />
                    <Bar dataKey="value" name="Outstanding" radius={[6, 6, 0, 0]} maxBarSize={42}>
                      {agingChartData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 border-t border-gray-100 pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-700">Top dealer risks</p>
                  <button type="button" onClick={() => navigate("/finance-accounts/payment-allocation")} className="text-xs font-semibold text-indigo-600 hover:underline">Allocate payment →</button>
                </div>
                <div className="space-y-2">
                  {topDealerRisks.map((party) => (
                    <div key={party.partyId} className="flex items-center justify-between gap-3 rounded-xl bg-red-50 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-gray-800">{party.partyName}</p>
                        <p className="mt-0.5 text-[11px] text-red-600">61+ days: {fmtShort(Number(party.d61_90 || 0) + Number(party.d90plus || 0))}</p>
                      </div>
                      <p className="flex-shrink-0 text-sm font-bold text-red-700">{fmtShort(party.total)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Book Profitability */}
        <div className="min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-gray-800">Book Profitability</h3>
              <p className="mt-1 text-xs text-gray-500">Posted journal vouchers / Book P&amp;L</p>
              <p className="mt-1 text-xs font-medium text-indigo-600">{selectedPeriodLabel}</p>
            </div>
            <button type="button" onClick={() => navigate("/reports-logs/profit-loss")} className="text-left text-xs font-semibold text-blue-600 hover:underline">Open Profit &amp; Loss →</button>
          </div>
          {!isPeriodValid ? (
            <div className="flex h-80 flex-col items-center justify-center text-center text-red-500">
              <AlertTriangle size={30} className="mb-2" />
              <p className="text-sm font-medium">Select a valid custom range</p>
            </div>
          ) : loading ? (
            <div className="flex h-80 items-center justify-center"><Loader className="h-6 w-6 animate-spin text-gray-300" /></div>
          ) : loadErrors.includes("Book P&L") && !bookProfitLoss.summary ? (
            <div className="flex h-80 flex-col items-center justify-center text-center text-amber-600">
              <AlertTriangle size={30} className="mb-2" />
              <p className="text-sm font-medium">Book profitability is temporarily unavailable</p>
              <p className="mt-1 text-xs">Refresh to retry the posted-journal summary.</p>
            </div>
          ) : !bookProfitLoss.summary ? (
            <div className="flex h-80 flex-col items-center justify-center text-center text-gray-400">
              <BarChart3 size={30} className="mb-2 text-gray-300" />
              <p className="text-sm font-medium">No posted book entries for this period</p>
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  ["Income", profitSummary.income, "bg-emerald-50 text-emerald-800"],
                  ["Direct costs", profitSummary.directCosts, "bg-amber-50 text-amber-800"],
                  ["Gross profit", profitSummary.grossProfit, Number(profitSummary.grossProfit || 0) < 0 ? "bg-red-50 text-red-800" : "bg-blue-50 text-blue-800"],
                  ["Indirect expenses", profitSummary.indirectExpenses, "bg-orange-50 text-orange-800"],
                  ["Net profit", profitSummary.netProfit, Number(profitSummary.netProfit || 0) < 0 ? "bg-red-50 text-red-800" : "bg-violet-50 text-violet-800"],
                  ["Gross margin", `${grossMargin.toFixed(1)}%`, grossMargin < 0 ? "bg-red-50 text-red-800" : "bg-slate-100 text-slate-800"]
                ].map(([label, value, tone]) => (
                  <div key={label} className={`rounded-xl p-3 ${tone}`}>
                    <p className="text-[11px] font-medium opacity-70">{label}</p>
                    <p className="mt-1 break-words text-sm font-bold">{typeof value === "string" ? value : fmt(value)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={profitabilityData} margin={{ top: 10, right: 5, left: -10, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                    <XAxis dataKey="name" angle={-20} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(value) => fmtShort(Math.abs(value)).replace("₹", value < 0 ? "-" : "")} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={chartTooltipStyle} formatter={(value) => [fmt(value), "Book value"]} />
                    <Bar dataKey="value" name="Book value" radius={[6, 6, 0, 0]} maxBarSize={42}>
                      {profitabilityData.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Inventory Aging & Risk */}
      <div className="mb-5 min-w-0 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">Inventory Aging &amp; Risk</h3>
            <p className="mt-1 text-xs font-medium text-indigo-600">As of {readableDate(inventoryAsOfDate)}</p>
            <p className="mt-1 text-[11px] text-gray-500">Policy: 90 days non-moving / 180 days dead stock</p>
          </div>
          <button type="button" onClick={() => navigate("/inventory/stock")} className="text-left text-xs font-semibold text-blue-600 hover:underline">Open stock management →</button>
        </div>
        {!isPeriodValid ? (
          <div className="flex h-64 flex-col items-center justify-center text-center text-red-500">
            <AlertTriangle size={30} className="mb-2" />
            <p className="text-sm font-medium">Select a valid custom range</p>
          </div>
        ) : loading ? (
          <div className="flex h-80 items-center justify-center"><Loader className="h-6 w-6 animate-spin text-gray-300" /></div>
        ) : loadErrors.includes("Inventory risk") && inventoryAgingData.length === 0 && (inventoryRisk.topRiskItems || []).length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-center text-amber-600">
            <AlertTriangle size={30} className="mb-2" />
            <p className="text-sm font-medium">Inventory risk is temporarily unavailable</p>
            <p className="mt-1 text-xs">Refresh to retry the canonical stock snapshot.</p>
          </div>
        ) : inventoryAgingData.length === 0 && (inventoryRisk.topRiskItems || []).length === 0 ? (
          <div className="flex h-64 flex-col items-center justify-center text-center text-gray-400">
            <Package size={30} className="mb-2 text-gray-300" />
            <p className="text-sm font-medium">No active inventory data available</p>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {[
                ["Stock value", fmtShort(inventorySummary.totalStockValue), "text-slate-800"],
                ["Out of stock", fmtNum(inventorySummary.outOfStockCount), "text-red-700"],
                ["Low stock", fmtNum(inventorySummary.lowStockCount), "text-orange-700"],
                ["Non-moving", `${fmtNum(inventorySummary.nonMovingCount)} · ${fmtShort(inventorySummary.nonMovingValue)}`, "text-amber-700"],
                ["Dead stock", `${fmtNum(inventorySummary.deadStockCount)} · ${fmtShort(inventorySummary.deadStockValue)}`, "text-rose-700"],
                ["Negative balances", fmtNum(inventorySummary.negativeBalanceCount), "text-purple-700"]
              ].map(([label, value, tone]) => (
                <div key={label} className="rounded-xl bg-gray-50 p-3">
                  <p className="text-[11px] font-medium text-gray-500">{label}</p>
                  <p className={`mt-1 text-sm font-bold ${tone}`}>{value}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-5">
              <div className="min-w-0 xl:col-span-3">
                <p className="mb-2 text-xs font-semibold text-gray-700">Aging buckets: product counts and stock values</p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={inventoryAgingData} margin={{ top: 10, right: 5, left: -15, bottom: 25 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" vertical={false} />
                      <XAxis dataKey="label" angle={-15} textAnchor="end" interval={0} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="count" allowDecimals={false} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis yAxisId="value" orientation="right" tickFormatter={(value) => fmtShort(value).replace("₹", "")} tick={{ fontSize: 10, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={chartTooltipStyle} formatter={(value, name) => name === "Stock value" ? [fmt(value), name] : [fmtNum(value), name]} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar yAxisId="count" dataKey="count" name="Products" fill="#6366f1" radius={[5, 5, 0, 0]} maxBarSize={34} />
                      <Bar yAxisId="value" dataKey="value" name="Stock value" fill="#f59e0b" radius={[5, 5, 0, 0]} maxBarSize={34} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="min-w-0 xl:col-span-2">
                <p className="mb-2 text-xs font-semibold text-gray-700">Top risk items</p>
                <div className="space-y-2">
                  {(inventoryRisk.topRiskItems || []).map((item) => {
                    const riskLabel = item.movementStatus === "DEAD" ? "Dead stock" : item.movementStatus === "NON_MOVING" ? "Non-moving" : item.movementStatus === "NO_STOCK" ? "Out of stock" : item.hasNegativeWarehouseBalance ? "Negative balance" : "Low stock";
                    return (
                      <div key={item.productId} className="rounded-xl border border-gray-100 bg-gray-50 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-gray-800">{item.itemName}</p>
                            <p className="mt-0.5 text-[11px] text-gray-500">{item.productCode || "No code"} · Qty {fmtNum(item.companyNetStock)}</p>
                          </div>
                          <span className="flex-shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">{riskLabel}</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-[11px]">
                          <span className="text-gray-500">{item.daysSinceDemand == null ? "No demand history" : `${fmtNum(item.daysSinceDemand)} days`}</span>
                          <span className="font-bold text-gray-800">{fmtShort(item.stockValue)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* All-Dealer Turnover Targets */}
      <div className="mb-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-gray-800">All-Dealer Turnover Targets</h3>
            <p className="mt-1 text-xs text-gray-500">Active configured all-dealer turnover targets only; individual and SE targets are not combined.</p>
          </div>
          <button type="button" onClick={() => navigate("/sales-purchase/purchasing-points")} className="text-left text-xs font-semibold text-blue-600 hover:underline">Manage targets →</button>
        </div>
        {loading ? (
          <div className="flex h-48 items-center justify-center"><Loader className="h-6 w-6 animate-spin text-gray-300" /></div>
        ) : loadErrors.includes("All-dealer targets") && turnoverProgressRows.length === 0 ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-8 text-center text-amber-700">
            <AlertTriangle size={28} className="mx-auto mb-2" />
            <p className="text-sm font-semibold">Turnover targets are temporarily unavailable</p>
            <p className="mt-1 text-xs">Refresh to retry the active all-dealer targets.</p>
          </div>
        ) : turnoverProgressRows.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center">
            <Star size={28} className="mx-auto mb-2 text-gray-300" />
            <p className="text-sm font-semibold text-gray-700">No company quota exists</p>
            <p className="mt-1 text-xs text-gray-500">These insights show only configured all-dealer turnover targets. Create one in Purchasing Points to track company-wide dealer achievement.</p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {turnoverProgressRows.map((target) => {
              const progressPct = Number(target.actualProgressPct || 0);
              return (
                <div key={target.id} className="rounded-xl border border-gray-100 bg-gray-50 p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-800">{target.targetName}</p>
                      <p className="mt-0.5 text-xs text-gray-500">{target.periodLabel}</p>
                    </div>
                    <span className={`w-fit rounded-full px-2 py-1 text-[10px] font-semibold ${target.achieved ? "bg-emerald-100 text-emerald-700" : "bg-indigo-100 text-indigo-700"}`}>{target.achieved ? "Achieved" : "In progress"}</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div><p className="text-[10px] text-gray-400">Target</p><p className="mt-0.5 font-bold text-gray-800">{fmtShort(target.targetAmount)}</p></div>
                    <div><p className="text-[10px] text-gray-400">Achieved</p><p className="mt-0.5 font-bold text-emerald-700">{fmtShort(target.achievedAmount)}</p></div>
                    <div><p className="text-[10px] text-gray-400">Remaining</p><p className="mt-0.5 font-bold text-orange-700">{fmtShort(target.remainingAmount)}</p></div>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="font-medium text-gray-500">Progress</span>
                    <span className="font-bold text-gray-800">{progressPct.toFixed(1)}%</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200">
                    <div className={`h-full rounded-full ${target.achieved ? "bg-emerald-500" : "bg-indigo-500"}`} style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Bottom: Users + Quick Actions ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">

        {/* User Role Distribution */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">Team Overview</h3>
          <div className="grid grid-cols-3 gap-3 mb-4">
            {[
              { label: "Total Users",  val: userStats.total,  color: "bg-blue-50 text-blue-700" },
              { label: "Active",       val: userStats.active, color: "bg-green-50 text-green-700" },
              { label: "Inactive",     val: userStats.total - userStats.active, color: "bg-red-50 text-red-700" },
            ].map(({ label, val, color }) => (
              <div key={label} className={`text-center p-3 rounded-xl ${color}`}>
                <div className="text-xl font-bold">{loading ? "—" : val}</div>
                <div className="text-xs mt-0.5 opacity-80">{label}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Super Admins",      key: "super_admin",      color: "bg-blue-50   text-blue-700" },
              { label: "Admins",            key: "admin",            color: "bg-green-50  text-green-700" },
              { label: "Sub Admins",        key: "sub_admin",        color: "bg-orange-50 text-orange-700" },
              { label: "HR Managers",       key: "hr_manager",       color: "bg-purple-50 text-purple-700" },
              { label: "Purchase Managers", key: "purchase_manager", color: "bg-indigo-50 text-indigo-700" },
            ].map(({ label, key, color }) => (
              <div key={key} className={`flex items-center justify-between px-3 py-2 rounded-lg ${color}`}>
                <span className="text-xs font-medium">{label}</span>
                <span className="text-sm font-bold">{loading ? "—" : (userStats.roles[key] || 0)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "New Sales Order",  icon: ShoppingCart, path: "/sales-purchase/sales-order-dashboard",  g: "from-blue-500 to-blue-600" },
              { label: "Create Invoice",   icon: FileText,     path: "/sales-purchase/invoicing-dispatch",       g: "from-green-500 to-emerald-600" },
              { label: "Record Payment",   icon: CreditCard,   path: "/sales-purchase/dealer-payments",          g: "from-teal-500 to-cyan-600" },
              { label: "Add Product",      icon: Package,      path: "/masters/products",                        g: "from-purple-500 to-violet-600" },
              { label: "Add Dealer",       icon: Building2,    path: "/masters/dealers",                         g: "from-orange-500 to-amber-600" },
              { label: "User Management",  icon: UserPlus,     path: "/system/users",                            g: "from-indigo-500 to-blue-600" },
            ].map(({ label, icon: Icon, path, g }) => (
              <button
                key={label}
                onClick={() => navigate(path)}
                className={`flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r ${g} text-white hover:opacity-90 transition-opacity shadow-sm`}
              >
                {createElement(Icon, { size: 16, className: "flex-shrink-0" })}
                <span className="text-xs font-semibold">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Admin Dashboard ──────────────────────────────────────────────────────────
export const AdminDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [salesStats, setSalesStats]     = useState({});
  const [invoiceStats, setInvoiceStats] = useState({});
  const [dealerStats, setDealerStats]   = useState({});
  const [productStats, setProductStats] = useState({});
  const [recentOrders, setRecentOrders] = useState([]);

  useEffect(() => { load(); }, []);
  const load = async () => {
    setLoading(true);
    try {
      const [r0,r1,r2,r3,r4] = await Promise.allSettled([
        apiService.getSalesOrderStats(), apiService.getInvoiceStats(),
        apiService.getDealerStats(), apiService.getProductStats(),
        apiService.getSalesOrders({ limit: 5, sortBy: "createdAt", sortOrder: "desc" }),
      ]);
      const ok = (r) => r.status === "fulfilled" && r.value?.success ? r.value : null;
      const s=ok(r0); setSalesStats(s?.data||s?.stats||{});
      const i=ok(r1); setInvoiceStats(i?.data||i?.stats||{});
      const d=ok(r2); setDealerStats(d?.data||d?.stats||{});
      const p=ok(r3); setProductStats(p?.data||p?.stats||{});
      const o=ok(r4); setRecentOrders(o?.salesOrders||o?.data||[]);
    } catch(e){console.error(e);} finally{setLoading(false);}
  };
  return (
    <div className="p-5 bg-gray-50 min-h-screen">
      <div className="flex items-center justify-between mb-6">
        <div><h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1><p className="text-sm text-gray-500">Business operations overview</p></div>
        <button onClick={load} disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 text-sm shadow-sm font-medium"><RefreshCw className={`h-4 w-4 ${loading?"animate-spin":""}`} />Refresh</button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KPI label="Total Orders"   value={fmtNum(salesStats.totalOrders)}   sub="All time"           gradient="bg-gradient-to-br from-blue-500 to-blue-700"    loading={loading} onClick={() => navigate("/sales-purchase/sales-order-dashboard")} icon={ShoppingCart} />
        <KPI label="Sales Value"    value={fmtShort(salesStats.totalValue)}  sub="Confirmed+Delivered" gradient="bg-gradient-to-br from-green-500 to-emerald-700" loading={loading} icon={TrendingUp} />
        <KPI label="Active Dealers" value={fmtNum(dealerStats.activeDealers)} sub="Currently active"  gradient="bg-gradient-to-br from-orange-500 to-amber-600"  loading={loading} onClick={() => navigate("/masters/dealers")} icon={Users} />
        <KPI label="Outstanding"    value={fmtShort(invoiceStats.pendingAmount||invoiceStats.outstandingAmount)} sub="Pending collection" gradient="bg-gradient-to-br from-red-500 to-rose-600" loading={loading} icon={AlertTriangle} />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KPI label="Total Invoices" value={fmtNum(invoiceStats.totalInvoices)} sub="Finalized invoices" gradient="bg-gradient-to-br from-indigo-500 to-violet-600"  loading={loading} onClick={() => navigate("/sales-purchase/invoicing-dispatch")} icon={FileText} />
        <KPI label="Low Stock"      value={fmtNum(productStats.lowStockItems ?? productStats.lowStock ?? 0)} sub="Need restocking" gradient="bg-gradient-to-br from-red-400 to-rose-500" loading={loading} icon={Package} />
        <KPI label="Active Products" value={fmtNum(productStats.activeProducts ?? 0)} sub="Currently active"  gradient="bg-gradient-to-br from-teal-500 to-cyan-600"      loading={loading} onClick={() => navigate("/masters/products")} icon={Package} />
        <KPI label="Pending Orders" value={fmtNum(salesStats.pendingOrders)}  sub="Awaiting confirm" gradient="bg-gradient-to-br from-amber-400 to-orange-500"   loading={loading} icon={Clock} />
      </div>
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-gray-800">Recent Sales Orders</h3>
          <button onClick={() => navigate("/sales-purchase/sales-order-dashboard")} className="text-xs text-blue-600 hover:underline font-medium">View all →</button>
        </div>
        <div className="p-4">
          {loading ? <div className="flex justify-center py-8"><Loader className="h-5 w-5 animate-spin text-gray-200" /></div> :
            recentOrders.length === 0 ? <p className="text-xs text-gray-400 text-center py-6">No orders found</p> :
            <div className="space-y-3">
              {recentOrders.map((o) => (
                <div key={o._id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><p className="text-xs font-semibold text-gray-800 truncate">{o.orderNumber}</p><p className="text-xs text-gray-400 truncate">{o.dealer?.name||"—"}</p></div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="text-xs font-bold text-gray-700">{fmtShort(o.totalAmount)}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusPill(o.status)}`}>{o.status}</span>
                  </div>
                </div>
              ))}
            </div>
          }
        </div>
      </div>
    </div>
  );
};

// ─── Sub Admin Dashboard ──────────────────────────────────────────────────────
export const SubAdminDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [salesStats, setSalesStats] = useState({});
  const [dealerStats, setDealerStats] = useState({});
  useEffect(() => { (async () => {
    setLoading(true);
    try {
      const [s,d] = await Promise.allSettled([apiService.getSalesOrderStats(), apiService.getDealerStats()]);
      const ok = (r) => r.status==="fulfilled"&&r.value?.success?r.value:null;
      const sv=ok(s); setSalesStats(sv?.data||sv?.stats||{});
      const dv=ok(d); setDealerStats(dv?.data||dv?.stats||{});
    } catch (error) {
      console.error("Sub Admin dashboard error:", error);
    } finally{setLoading(false);}
  })(); }, []);
  return (
    <div className="p-5 bg-gray-50 min-h-screen">
      <div className="mb-6"><h1 className="text-2xl font-bold text-gray-900">Sub Admin Dashboard</h1><p className="text-sm text-gray-500">Territory management and dealer tracking</p></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPI label="Total Dealers"  value={fmtNum(dealerStats.totalDealers)}  sub="Registered"        gradient="bg-gradient-to-br from-blue-500 to-blue-700"    loading={loading} onClick={() => navigate("/masters/dealers")} icon={Users} />
        <KPI label="Active Dealers" value={fmtNum(dealerStats.activeDealers)} sub="Currently active"  gradient="bg-gradient-to-br from-green-500 to-emerald-700" loading={loading} icon={CheckCircle} />
        <KPI label="Total Orders"   value={fmtNum(salesStats.totalOrders)}    sub="All time"          gradient="bg-gradient-to-br from-orange-500 to-amber-600"  loading={loading} onClick={() => navigate("/sales-purchase/sales-order-dashboard")} icon={ShoppingCart} />
        <KPI label="Sales Value"    value={fmtShort(salesStats.confirmedDeliveredValue ?? salesStats.totalValue)} sub="Confirmed + Delivered" gradient="bg-gradient-to-br from-purple-500 to-violet-700" loading={loading} icon={TrendingUp} />
      </div>
    </div>
  );
};

// ─── HR Manager Dashboard ─────────────────────────────────────────────────────
export const HRManagerDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [empStats, setEmpStats] = useState({});
  const [attStats, setAttStats] = useState({});
  useEffect(() => { (async () => {
    setLoading(true);
    try {
      const [e,a] = await Promise.allSettled([apiService.getEmployeeStats(), apiService.getAttendanceStats()]);
      const ok = (r) => r.status==="fulfilled"&&r.value?.success?r.value:null;
      const ev=ok(e); setEmpStats(ev?.data||ev?.stats||{});
      const av=ok(a); setAttStats(av?.data||av?.stats||{});
    } catch (error) {
      console.error("HR Manager dashboard error:", error);
    } finally{setLoading(false);}
  })(); }, []);
  return (
    <div className="p-5 bg-gray-50 min-h-screen">
      <div className="mb-6"><h1 className="text-2xl font-bold text-gray-900">HR Manager Dashboard</h1><p className="text-sm text-gray-500">Employee and attendance overview</p></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPI label="Total Employees"  value={fmtNum(empStats.totalEmployees||empStats.total)}   sub="Registered"     gradient="bg-gradient-to-br from-blue-500 to-blue-700"    loading={loading} onClick={() => navigate("/masters/employees")} icon={Users} />
        <KPI label="Active Employees" value={fmtNum(empStats.activeEmployees||empStats.active)} sub="Currently active" gradient="bg-gradient-to-br from-green-500 to-emerald-700" loading={loading} icon={CheckCircle} />
        <KPI label="Present Today"    value={fmtNum(attStats.presentToday||attStats.present)}   sub="Attendance today" gradient="bg-gradient-to-br from-teal-500 to-cyan-600"     loading={loading} onClick={() => navigate("/hrms-admin/geo-attendance")} icon={Activity} />
        <KPI label="On Leave"         value={fmtNum(attStats.onLeave||attStats.leave)}          sub="Today"           gradient="bg-gradient-to-br from-orange-500 to-amber-600"  loading={loading} icon={Clock} />
      </div>
    </div>
  );
};

// ─── Purchase Manager Dashboard ───────────────────────────────────────────────
const PurchaseManagerDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [poStats, setPoStats]   = useState({});
  const [grnStats, setGrnStats] = useState({});
  const [supStats, setSupStats] = useState({});
  useEffect(() => { (async () => {
    setLoading(true);
    try {
      const [p,g,s] = await Promise.allSettled([apiService.getPurchaseOrderStats(), apiService.getGRNStats(), apiService.getSupplierStats()]);
      const ok = (r) => r.status==="fulfilled"&&r.value?.success?r.value:null;
      const pv=ok(p); setPoStats(pv?.data||pv?.stats||{});
      const gv=ok(g); setGrnStats(gv?.data||gv?.stats||{});
      const sv=ok(s); setSupStats(sv?.data||sv?.stats||{});
    } catch (error) {
      console.error("Purchase Manager dashboard error:", error);
    } finally{setLoading(false);}
  })(); }, []);
  return (
    <div className="p-5 bg-gray-50 min-h-screen">
      <div className="mb-6"><h1 className="text-2xl font-bold text-gray-900">Purchase Manager Dashboard</h1><p className="text-sm text-gray-500">Procurement and supplier overview</p></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPI label="Purchase Orders" value={fmtNum(poStats.totalOrders||poStats.total)}   sub="All POs"           gradient="bg-gradient-to-br from-blue-500 to-blue-700"    loading={loading} onClick={() => navigate("/sales-purchase/po-management")} icon={Truck} />
        <KPI label="Pending GRN"     value={fmtNum(grnStats.pendingGRN||grnStats.pending)} sub="Goods receipt"   gradient="bg-gradient-to-br from-orange-500 to-amber-600"  loading={loading} onClick={() => navigate("/sales-purchase/grn-entry")} icon={Warehouse} />
        <KPI label="Total Suppliers" value={fmtNum(supStats.totalSuppliers||supStats.total)} sub="Registered"    gradient="bg-gradient-to-br from-purple-500 to-violet-700" loading={loading} onClick={() => navigate("/masters/suppliers")} icon={Building2} />
        <KPI label="PO Value"        value={fmtShort(poStats.totalValue||poStats.value)}  sub="Total procurement" gradient="bg-gradient-to-br from-green-500 to-emerald-700" loading={loading} icon={DollarSign} />
      </div>
    </div>
  );
};

export default PurchaseManagerDashboard;
