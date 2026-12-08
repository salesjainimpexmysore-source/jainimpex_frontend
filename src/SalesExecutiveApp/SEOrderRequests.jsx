"use client"

import { useState, useEffect, useCallback } from "react"
import { useNavigate } from "react-router-dom"
import { useAuth } from "../Context/AuthContext"
import {
  UserCheck, CheckCircle, XCircle, Clock, Search,
  RefreshCw, ChevronDown, X, Eye, EyeOff, Filter, Calendar,
  ShoppingCart, ArrowRight, Link2, BadgeCheck,
  ReceiptText, Package, AlertCircle, User,
  ExternalLink,
} from "lucide-react"
import apiService from "../services/api"

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (d) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"

const fmtAmt = (n) =>
  `₹${(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`

// ── Status config ─────────────────────────────────────────────────────────────
const STATUS_CFG = {
  Pending:  { color: "text-amber-700",   bg: "bg-amber-50",   border: "border-amber-200",   dot: "bg-amber-400",   icon: Clock       },
  Approved: { color: "text-emerald-700", bg: "bg-emerald-50", border: "border-emerald-200", dot: "bg-emerald-500", icon: CheckCircle },
  Rejected: { color: "text-red-700",     bg: "bg-red-50",     border: "border-red-200",     dot: "bg-red-500",     icon: XCircle     },
}

const StatusBadge = ({ status }) => {
  const cfg = STATUS_CFG[status] || STATUS_CFG.Pending
  const Icon = cfg.icon
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {status}
    </span>
  )
}

// ── SO status pill ────────────────────────────────────────────────────────────
const SOStatusPill = ({ status }) => {
  const map = {
    Pending:      "bg-slate-100 text-slate-600",
    Confirmed:    "bg-blue-100 text-blue-700",
    Processing:   "bg-violet-100 text-violet-700",
    "In Transit": "bg-orange-100 text-orange-700",
    Delivered:    "bg-emerald-100 text-emerald-700",
    Cancelled:    "bg-red-100 text-red-600",
    Rejected:     "bg-red-100 text-red-600",
  }
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${map[status] || "bg-gray-100 text-gray-600"}`}>
      {status}
    </span>
  )
}

// ── Request Row ───────────────────────────────────────────────────────────────
const RequestRow = ({ request, company, onAction, onCreateSO, onAutoLink }) => {
  const [expanded, setExpanded] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState("")
  const [linking, setLinking] = useState(false)
  const [linkMsg, setLinkMsg] = useState("")

  const soCreated = request.soCreated || (request.linkedSalesOrders?.length > 0)

  const handleAutoLink = async (e) => {
    e.stopPropagation()
    setLinking(true)
    setLinkMsg("")
    try {
      const result = await onAutoLink(request._id)
      setLinkMsg(
        result.linked > 0
          ? `✓ Linked ${result.linked} SO(s) automatically`
          : "No matching SOs found in 7-day window"
      )
    } catch {
      setLinkMsg("Auto-link failed. Try manual link.")
    } finally {
      setLinking(false)
    }
  }

  return (
    <div
      className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all duration-200 hover:shadow-md ${
        soCreated ? "border-emerald-200" : "border-gray-200"
      }`}
    >
      {/* ── Row header ── */}
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50/70 transition-colors"
        onClick={() => setExpanded((e) => !e)}
      >
        {/* Left: icon + info */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              soCreated ? "bg-emerald-50" : "bg-indigo-50"
            }`}
          >
            {soCreated ? (
              <BadgeCheck size={18} className="text-emerald-600" />
            ) : (
              <UserCheck size={18} className="text-indigo-600" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-bold text-gray-900 text-sm">{request.requestNumber}</p>
              {/* SE source badge */}
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 bg-violet-50 border border-violet-200 px-2 py-0.5 rounded-full">
                <UserCheck size={10} /> SE
              </span>
              {soCreated && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  <Link2 size={10} /> SO Created
                </span>
              )}
            </div>
            {/* Dealer info */}
            <p className="text-xs text-gray-500 mt-0.5 truncate">
              {request.dealerName}
              {request.dealerCode && (
                <> · <span className="font-mono">{request.dealerCode}</span></>
              )}
            </p>
            {/* SE name */}
            {request.salesExecutiveName && (
              <p className="text-xs text-violet-600 mt-0.5 flex items-center gap-1">
                <User size={10} />
                {request.salesExecutiveName}
              </p>
            )}
          </div>
        </div>

        {/* Right: amount + date + status + chevron */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-bold text-gray-900">{fmtAmt(request.totalAmount)}</p>
            <p className="text-xs text-gray-400">{fmt(request.requestDate)}</p>
          </div>
          <StatusBadge status={request.status} />
          <div className={`transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}>
            <ChevronDown size={16} className="text-gray-400" />
          </div>
        </div>
      </div>

      {/* ── Expanded panel ── */}
      {expanded && (
        <div className="border-t border-gray-100 bg-gray-50/40">
          <div className="px-5 py-4 space-y-4">

            {/* Products table */}
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <ShoppingCart size={12} /> Requested Products
              </p>
              <div className="rounded-xl border border-gray-200 overflow-hidden bg-white">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="text-left px-4 py-2.5 text-xs font-bold text-gray-500">Product</th>
                      <th className="text-center px-3 py-2.5 text-xs font-bold text-gray-500">Qty</th>
                      <th className="text-right px-3 py-2.5 text-xs font-bold text-gray-500">Price/Unit</th>
                      <th className="text-right px-3 py-2.5 text-xs font-bold text-gray-500">Discount</th>
                      <th className="text-right px-4 py-2.5 text-xs font-bold text-gray-500">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {request.products?.map((p, i) => (
                      <tr key={i} className="hover:bg-gray-50/50">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-gray-900 text-sm">{p.productName}</p>
                          {p.productCode && (
                            <p className="text-xs text-gray-400 font-mono">#{p.productCode}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 font-bold text-sm">
                            {p.quantity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right text-gray-600 text-sm">
                          {fmtAmt(p.dealerPrice ?? p.price)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {(p.totalDiscountPct || 0) > 0 || p.selectedDiscountLevels?.length > 0 ? (
                            <div className="text-right space-y-0.5">
                              {/* Total discount */}
                              {(p.totalDiscountPct || 0) > 0 && (
                                <div>
                                  <span className="text-xs font-bold text-emerald-600">
                                    {Number(p.totalDiscountPct).toFixed(1)}% total
                                  </span>
                                  {p.discountAmount > 0 && (
                                    <p className="text-xs text-emerald-500">-{fmtAmt(p.discountAmount)}</p>
                                  )}
                                </div>
                              )}
                              {/* Breakdown */}
                              <div className="text-xs text-gray-400 space-y-0.5">
                                {(p.directDiscountPct || 0) > 0 && (
                                  <p className="text-gray-400">Direct: {p.directDiscountPct}% <span className="text-gray-300">(auto)</span></p>
                                )}
                                {/* Level discounts — show each level with its manual value */}
                                {p.selectedDiscountLevels?.length > 0 && (
                                  <div>
                                    {p.selectedDiscountLevels.map(lvl => {
                                      const manualPct = p.manualDiscountLevels?.[lvl]
                                      return (
                                        <p key={lvl} className="text-indigo-600 font-semibold">
                                          {lvl}: {manualPct !== undefined ? `${manualPct}%` : '—'}
                                          <span className="text-indigo-400 font-normal ml-1">(SE)</span>
                                        </p>
                                      )
                                    })}
                                  </div>
                                )}
                                {(p.dealerExtraDiscountPct || 0) > 0 && (
                                  <p className="text-gray-400">Extra: {p.dealerExtraDiscountPct}% <span className="text-gray-300">(auto)</span></p>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-400 text-xs">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-gray-900">
                          {fmtAmt(p.lineTotal || p.totalPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-gray-50 border-t border-gray-200">
                      <td colSpan={3} className="px-4 py-2.5 text-right text-xs font-bold text-gray-500">
                        Subtotal (before discount)
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {request.totalDiscount > 0 && (
                          <span className="text-xs font-bold text-emerald-600">
                            -{fmtAmt(request.totalDiscount)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-gray-900">
                        {fmtAmt(request.totalAmount)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Notes */}
            {request.notes && (
              <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-xl p-3">
                <AlertCircle size={14} className="text-amber-500 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-amber-800">{request.notes}</p>
              </div>
            )}

            {/* Rejection reason */}
            {request.status === "Rejected" && request.rejectionReason && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-xl p-3">
                <XCircle size={14} className="text-red-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-xs font-bold text-red-600 mb-0.5">Rejection Reason</p>
                  <p className="text-sm text-red-700">{request.rejectionReason}</p>
                </div>
              </div>
            )}

            {/* Linked Sales Orders */}
            {request.linkedSalesOrders?.length > 0 && (
              <div>
                <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ReceiptText size={12} /> Linked Sales Orders
                </p>
                <div className="space-y-2">
                  {request.linkedSalesOrders.map((so) => (
                    <div
                      key={so._id}
                      className="flex items-center justify-between bg-white border border-emerald-200 rounded-xl px-4 py-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
                          <ReceiptText size={14} className="text-emerald-600" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-gray-900">{so.orderNumber || "—"}</p>
                          {so.orderDate && (
                            <p className="text-xs text-gray-400">{fmt(so.orderDate)}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {so.totalAmount && (
                          <span className="text-sm font-bold text-gray-700">{fmtAmt(so.totalAmount)}</span>
                        )}
                        {so.status && <SOStatusPill status={so.status} />}
                        <button
                          onClick={() => window.open(`/sales-purchase/sales-order-dashboard`, "_blank")}
                          className="text-xs text-indigo-600 hover:text-indigo-800 flex items-center gap-1 font-semibold"
                        >
                          <ExternalLink size={12} /> View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── Action buttons ── */}
            {request.status === "Pending" && (
              <div className="flex flex-wrap gap-3 pt-3 border-t border-gray-100">
                <button
                  onClick={(e) => { e.stopPropagation(); onAction(request._id, "approve") }}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
                >
                  <CheckCircle size={15} /> Approve
                </button>
                {!rejecting ? (
                  <button
                    onClick={(e) => { e.stopPropagation(); setRejecting(true) }}
                    className="flex items-center gap-2 px-4 py-2 bg-white hover:bg-red-50 text-red-600 text-sm font-bold rounded-xl border border-red-200 transition-colors"
                  >
                    <XCircle size={15} /> Reject
                  </button>
                ) : (
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <input
                      type="text"
                      placeholder="Rejection reason (optional)"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="flex-1 min-w-0 px-3 py-2 text-sm border border-red-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-300"
                      autoFocus
                    />
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onAction(request._id, "reject", reason)
                        setRejecting(false)
                        setReason("")
                      }}
                      className="px-3 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-xl transition-colors"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); setRejecting(false); setReason("") }}
                      className="px-3 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm rounded-xl transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            )}

            {request.status === "Approved" && (
              <div className="pt-3 border-t border-gray-100">
                {soCreated ? (
                  /* SO already created — show info banner, no button */
                  <div className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
                    <BadgeCheck size={18} className="text-emerald-600 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-emerald-800">Sales Order Already Created</p>
                      <p className="text-xs text-emerald-600 mt-0.5">
                        {request.linkedSalesOrders?.length} SO
                        {request.linkedSalesOrders?.length !== 1 ? "s" : ""} linked to this request
                      </p>
                    </div>
                  </div>
                ) : (
                  /* No SO yet — show create button + auto-link option */
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <button
                        onClick={(e) => { e.stopPropagation(); onCreateSO(request) }}
                        className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm"
                      >
                        <ArrowRight size={15} /> Create Sales Order
                      </button>
                      <button
                        onClick={handleAutoLink}
                        disabled={linking}
                        className="flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-amber-50 text-amber-700 text-sm font-bold rounded-xl border border-amber-300 transition-colors disabled:opacity-60"
                        title="Auto-detect and link SOs created for this dealer after approval"
                      >
                        {linking ? (
                          <>
                            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            Searching...
                          </>
                        ) : (
                          <><Link2 size={14} /> Auto-link existing SO</>
                        )}
                      </button>
                    </div>
                    {linkMsg && (
                      <p className={`text-xs font-semibold px-1 ${linkMsg.startsWith("✓") ? "text-emerald-600" : "text-amber-600"}`}>
                        {linkMsg}
                      </p>
                    )}
                    <p className="text-xs text-gray-400">
                      Opens SO dashboard with dealer &amp; products pre-filled, or auto-link if SO was already created.
                    </p>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function SEOrderRequests() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const company  = localStorage.getItem("selectedCompany") || "jain-impex"

  const [requests,      setRequests]      = useState([])
  const [loading,       setLoading]       = useState(false)
  const [search,        setSearch]        = useState("")
  const [statusFilter,  setStatusFilter]  = useState("All")
  const [hideFulfilled, setHideFulfilled] = useState(true)   // ON by default
  const [dateFrom,      setDateFrom]      = useState("")
  const [dateTo,        setDateTo]        = useState("")
  const [showFilters,   setShowFilters]   = useState(false)

  const STATUS_FILTERS = ["All", "Pending", "Approved", "Rejected"]

  const COMPANY_NAMES = {
    "jain-impex":       "Jain Impex",
    "ridhi":            "Ridhi Build Mart",
    "shree-jain-impex": "Shree Jain Impex",
  }
  const companyName = COMPANY_NAMES[company] || company

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchRequests = useCallback(async () => {
    setLoading(true)
    try {
      const params = { company, source: "SE", hideFulfilled: hideFulfilled ? "true" : "false" }
      if (statusFilter !== "All") params.status   = statusFilter
      if (search.trim())          params.search   = search.trim()
      if (dateFrom)               params.dateFrom = dateFrom
      if (dateTo)                 params.dateTo   = dateTo
      const res = await apiService.axios.get("/dealer-order-requests", { params })
      if (res.success) setRequests(res.requests || [])
    } catch (e) {
      console.error("fetchRequests error:", e)
    } finally {
      setLoading(false)
    }
  }, [company, statusFilter, search, hideFulfilled, dateFrom, dateTo])

  useEffect(() => { fetchRequests() }, [fetchRequests])

  // ── Actions ────────────────────────────────────────────────────────────────
  const handleAction = async (requestId, action, reason = "") => {
    try {
      const body = action === "reject" ? { reason } : {}
      await apiService.axios.patch(
        `/dealer-order-requests/${requestId}/${action}?company=${company}`,
        body
      )
      fetchRequests()
    } catch (e) {
      console.error(`handleAction ${action} error:`, e)
      alert(`Failed to ${action} request: ${e.message}`)
    }
  }

  const handleCreateSO = (request) => {
    navigate(`/sales-purchase/sales-order-dashboard?requestId=${request._id}&company=${company}`)
  }

  const handleAutoLink = async (requestId) => {
    const res = await apiService.axios.post(
      `/dealer-order-requests/${requestId}/auto-link?company=${company}`
    )
    fetchRequests()
    return res
  }

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("All")
    setDateFrom("")
    setDateTo("")
  }

  const hasActiveFilters = search || statusFilter !== "All" || dateFrom || dateTo

  // ── Stats ──────────────────────────────────────────────────────────────────
  const pending   = requests.filter((r) => r.status === "Pending").length
  const approved  = requests.filter((r) => r.status === "Approved").length
  const rejected  = requests.filter((r) => r.status === "Rejected").length
  const fulfilled = requests.filter((r) => r.soCreated || r.linkedSalesOrders?.length > 0).length

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50">

      {/* ── Page header ── */}
      <div className="bg-white border-b border-gray-200 px-6 py-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-violet-600 flex items-center justify-center shadow-sm">
              <UserCheck size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-gray-900 leading-tight">SE Order Requests</h1>
              <p className="text-sm text-gray-500">
                {companyName} — Review orders submitted by Sales Executives
              </p>
            </div>
          </div>

          {/* Hide fulfilled toggle */}
          <button
            onClick={() => setHideFulfilled((v) => !v)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold transition-all ${
              hideFulfilled
                ? "bg-violet-600 text-white border-violet-600 shadow-sm"
                : "bg-white text-gray-600 border-gray-200 hover:border-violet-300"
            }`}
            title={hideFulfilled ? "Showing: SO not yet created" : "Showing: all requests"}
          >
            {hideFulfilled ? <EyeOff size={15} /> : <Eye size={15} />}
            {hideFulfilled ? "Hiding fulfilled" : "Show all"}
          </button>
        </div>
      </div>

      <div className="px-6 py-5 space-y-5">

        {/* ── Stats row ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Pending Review", value: pending,   color: "text-amber-600",   bg: "bg-amber-50",   border: "border-amber-200",   icon: Clock       },
            { label: "Approved",       value: approved,  color: "text-emerald-600", bg: "bg-emerald-50", border: "border-emerald-200", icon: CheckCircle },
            { label: "Rejected",       value: rejected,  color: "text-red-600",     bg: "bg-red-50",     border: "border-red-200",     icon: XCircle     },
            { label: "SO Created",     value: fulfilled, color: "text-indigo-600",  bg: "bg-indigo-50",  border: "border-indigo-200",  icon: BadgeCheck  },
          ].map((s) => {
            const Icon = s.icon
            return (
              <div key={s.label} className={`rounded-2xl border ${s.border} ${s.bg} p-4 flex items-center gap-3`}>
                <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-sm flex-shrink-0">
                  <Icon size={16} className={s.color} />
                </div>
                <div>
                  <p className={`text-2xl font-extrabold ${s.color} leading-none`}>{s.value}</p>
                  <p className="text-xs text-gray-500 mt-0.5 font-medium">{s.label}</p>
                </div>
              </div>
            )
          })}
        </div>

        {/* ── Toolbar ── */}
        <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
          {/* Top row: status tabs + search + filter toggle + refresh */}
          <div className="flex flex-wrap gap-3 items-center">

            {/* Status filter pills */}
            <div className="flex gap-1.5 flex-wrap">
              {STATUS_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-full border transition-all ${
                    statusFilter === f
                      ? "bg-violet-600 text-white border-violet-600 shadow-sm"
                      : "bg-white text-gray-600 border-gray-200 hover:border-violet-300 hover:text-violet-600"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="flex items-center gap-2 flex-1 min-w-[200px] bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100 transition-all">
              <Search size={14} className="text-gray-400 flex-shrink-0" />
              <input
                type="text"
                placeholder="Search by request #, dealer name, SE name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 bg-transparent text-sm focus:outline-none text-gray-700 placeholder-gray-400"
              />
              {search && (
                <button onClick={() => setSearch("")} className="text-gray-400 hover:text-gray-600">
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filter toggle */}
            <button
              onClick={() => setShowFilters((v) => !v)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm font-semibold transition-all ${
                showFilters || dateFrom || dateTo
                  ? "bg-violet-50 text-violet-700 border-violet-300"
                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
              }`}
            >
              <Filter size={14} />
              Filters
              {(dateFrom || dateTo) && (
                <span className="w-2 h-2 rounded-full bg-violet-500" />
              )}
            </button>

            {/* Refresh */}
            <button
              onClick={fetchRequests}
              disabled={loading}
              className="p-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors"
              title="Refresh"
            >
              <RefreshCw size={15} className={`text-gray-500 ${loading ? "animate-spin" : ""}`} />
            </button>

            {/* Clear filters */}
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl border border-red-200 transition-colors"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>

          {/* Date filter row (collapsible) */}
          {showFilters && (
            <div className="flex flex-wrap gap-3 items-center pt-3 border-t border-gray-100">
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-gray-400" />
                <span className="text-xs font-semibold text-gray-500">Date Range:</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400"
                />
                <span className="text-gray-400 text-sm">to</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400"
                />
                {(dateFrom || dateTo) && (
                  <button
                    onClick={() => { setDateFrom(""); setDateTo("") }}
                    className="text-xs text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── Results info ── */}
        {!loading && requests.length > 0 && (
          <div className="flex items-center justify-between text-xs text-gray-500 px-1">
            <span>
              Showing <span className="font-bold text-gray-700">{requests.length}</span> request
              {requests.length !== 1 ? "s" : ""}
              {hideFulfilled && (
                <span className="ml-1 text-violet-600 font-semibold">(fulfilled hidden)</span>
              )}
            </span>
            {hideFulfilled && (
              <button
                onClick={() => setHideFulfilled(false)}
                className="text-violet-600 hover:text-violet-800 font-semibold underline underline-offset-2"
              >
                Show fulfilled
              </button>
            )}
          </div>
        )}

        {/* ── List ── */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-50 flex items-center justify-center">
              <RefreshCw size={22} className="text-violet-400 animate-spin" />
            </div>
            <p className="text-sm text-gray-500 font-medium">Loading SE order requests...</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mb-4">
              <Package size={28} className="text-gray-400" />
            </div>
            <p className="text-lg font-bold text-gray-700 mb-1">No SE order requests found</p>
            <p className="text-sm text-gray-400 mb-4">
              {hideFulfilled
                ? "All approved requests have Sales Orders created, or no requests match your filters."
                : `No SE order requests yet for ${companyName}`}
            </p>
            {hideFulfilled && (
              <button
                onClick={() => setHideFulfilled(false)}
                className="flex items-center gap-2 px-4 py-2 bg-violet-50 hover:bg-violet-100 text-violet-700 text-sm font-bold rounded-xl border border-violet-200 transition-colors"
              >
                <Eye size={14} /> Show all including fulfilled
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <RequestRow
                key={r._id}
                request={r}
                company={company}
                onAction={handleAction}
                onCreateSO={handleCreateSO}
                onAutoLink={handleAutoLink}
              />
            ))}
          </div>
        )}

      </div>
    </div>
  )
}
