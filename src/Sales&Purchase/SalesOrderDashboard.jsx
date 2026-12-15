"use client"

import { useState, useEffect, useCallback, useMemo, useRef, Fragment } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import { useAuth } from "../Context/AuthContext"
import Lottie from "lottie-react"
import editLoaderAnimation from "../assets/loading/Loader 4.json"
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  Download,
  Filter,
  RefreshCw,
  Eye,
  Truck,
  AlertTriangle,
  CheckCircle,
  X,
  ShoppingCart,
  DollarSign,
  IndianRupee,
  Clock,
  TrendingUp,
  Calendar,
  Award,
  Gift
} from "lucide-react"
import apiService from "../services/api"
import DealerInfoPanel from "./components/DealerInfoPanel"
import AppliedSchemesPanel from "./components/AppliedSchemesPanel"
import { cachedFetch, fetchCompleteStockSummary, TTL } from "../utils/masterDataCache"
import { matchesProductSearch } from "../utils/productSearch.js"

const DEALER_FAMILY_HISTORY_TTL_MS = 60 * 1000
const DEALER_FAMILY_HISTORY_ERROR_TTL_MS = 10 * 1000

const isTerminalSalesOrder = (order = {}) => (
  order.isExpired === true
  || ['Delivered', 'Cancelled', 'Rejected', 'Expired'].includes(order.status)
)

const SALES_ORDER_STATUS_TRANSITIONS = Object.freeze({
  Pending: ['Confirmed', 'Cancelled', 'Rejected'],
  Confirmed: ['Processing', 'Delivered', 'Cancelled', 'Rejected'],
  Processing: ['In Transit', 'Delivered', 'Cancelled', 'Rejected'],
  'In Transit': ['Delivered', 'Cancelled', 'Rejected']
})

const needsCreditDecision = (order = {}) => (
  order.status === 'Pending'
  && order.creditOverlimit?.isOverlimit === true
  && order.creditOverlimit?.requiresApproval === true
  && !order.creditOverlimit?.approvedBy
  && !order.creditOverlimit?.rejectedBy
)

const getActorLabel = (actor) => {
  if (!actor) return ''
  if (typeof actor === 'string') return actor
  const primary = actor.name || actor.email || actor.role || ''
  const details = [actor.email !== primary ? actor.email : null, actor.role !== primary ? actor.role : null].filter(Boolean)
  return details.length ? `${primary} (${details.join(' · ')})` : primary
}

const getAllowedSalesOrderStatusTransitions = (status, hasActiveInvoice = false) => (
  (SALES_ORDER_STATUS_TRANSITIONS[status] || []).filter(
    (nextStatus) => !hasActiveInvoice || !['Cancelled', 'Rejected'].includes(nextStatus)
  )
)

const getSalesOrderLineSalesType = (line = {}, order = {}) => (
  order.salesType
  || line.salesType
  || line.product?.salesType
  || 'Regular Sale'
)

const formatPercent = (value) => {
  const number = Number(value)
  return Number.isFinite(number) ? `${number.toFixed(2)}%` : null
}

// Helper: compute effective stock status from order data
const computeEffectiveStockStatus = (order) => {
  const products = order.products || [];
  const total = products.length;

  // Fulfilled or closed orders no longer need actionable stock tracking.
  if (isTerminalSalesOrder(order)) {
    return { status: 'na', available: 0, total };
  }

  // If orderStockStatus exists and is not 'unknown', trust it
  if (order.orderStockStatus?.overallStatus && order.orderStockStatus.overallStatus !== 'unknown') {
    return {
      status: order.orderStockStatus.overallStatus,
      available: order.orderStockStatus.availableProducts || 0,
      total: order.orderStockStatus.totalProducts || total
    };
  }

  // Compute from product-level stockStatus
  if (products.length > 0) {
    const availableCount = products.filter(p => p.stockStatus === 'available').length;
    const waitingCount = products.filter(p => p.stockStatus === 'waiting').length;
    const partialCount = products.filter(p => p.stockStatus === 'partial').length;
    const unknownCount = products.filter(p => !p.stockStatus || p.stockStatus === 'unknown').length;

    // All products have unknown status — infer from order-level flags
    if (unknownCount === total) {
      if (order.isOutOfStock) return { status: 'waiting', available: 0, total };
      // Confirmed/Processing/In Transit orders without explicit stock tracking = stock was available
      if (['Confirmed', 'Processing', 'In Transit'].includes(order.status)) {
        return { status: 'ready', available: total, total };
      }
      return { status: 'unknown', available: 0, total };
    }

    if (availableCount === total) return { status: 'ready', available: total, total };
    if (waitingCount === total) return { status: 'waiting', available: 0, total };
    if (availableCount > 0 || partialCount > 0) return { status: 'partial', available: availableCount, total };
    return { status: 'waiting', available: 0, total };
  }

  // Fallback: infer from order status
  if (order.isOutOfStock) return { status: 'waiting', available: 0, total };
  if (['Confirmed', 'Processing', 'In Transit'].includes(order.status)) {
    return { status: 'ready', available: total, total };
  }
  return { status: 'unknown', available: 0, total };
};

// Stock Status Badge Component
const StockStatusBadge = ({ order }) => {
  const { status, available, total } = computeEffectiveStockStatus(order);

  const statusConfig = {
    ready: {
      icon: '🟢',
      text: 'Ready',
      bgColor: 'bg-green-100',
      textColor: 'text-green-800',
      borderColor: 'border-green-300'
    },
    partial: {
      icon: '🟡',
      text: 'Partial',
      bgColor: 'bg-yellow-100',
      textColor: 'text-yellow-800',
      borderColor: 'border-yellow-300'
    },
    waiting: {
      icon: '🔴',
      text: 'Awaiting Stock',
      bgColor: 'bg-red-100',
      textColor: 'text-red-800',
      borderColor: 'border-red-300'
    },
    na: {
      icon: '—',
      text: 'N/A',
      bgColor: 'bg-gray-50',
      textColor: 'text-gray-400',
      borderColor: 'border-gray-200'
    },
    unknown: {
      icon: '⚪',
      text: 'Unknown',
      bgColor: 'bg-gray-100',
      textColor: 'text-gray-500',
      borderColor: 'border-gray-300'
    }
  };

  const config = statusConfig[status] || statusConfig.unknown;

  return (
    <div className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border ${config.bgColor} ${config.textColor} ${config.borderColor} text-xs font-medium`}>
      <span>{config.icon}</span>
      <span>{config.text}</span>
      {status === 'partial' && (
        <span className="ml-1">({available}/{total})</span>
      )}
    </div>
  );
};
// Keyboard Shortcut Helper Component
const KeyboardShortcut = ({ keys, className = "" }) => {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {keys.map((key, index) => (
        <Fragment key={index}>
          {index > 0 && <span className="text-gray-400">+</span>}
          <kbd className="px-2 py-1 text-xs font-semibold text-gray-800 bg-gray-100 border border-gray-300 rounded shadow-sm">
            {key}
          </kbd>
        </Fragment>
      ))}
    </span>
  );
};

const PROMISE_INPUT_AUTO_COMMIT_MS = 600

// Keep partially typed decimals local (for example "10." or ".5"). A short
// pause updates the shared promise automatically without replacing the active
// draft; blur, Tab and Enter still commit immediately.
const DeferredNumericInput = ({
  value,
  onCommit,
  min = 0,
  max,
  disabled = false,
  ...inputProps
}) => {
  const committedText = value === null || value === undefined ? '' : String(value)
  const [draft, setDraft] = useState(committedText)
  const [isEditing, setIsEditing] = useState(false)
  const commitTimerRef = useRef(null)
  const latestDraftRef = useRef(committedText)
  const lastCommittedDraftRef = useRef(committedText)
  const onCommitRef = useRef(onCommit)

  useEffect(() => {
    onCommitRef.current = onCommit
  }, [onCommit])

  useEffect(() => {
    if (!isEditing) {
      latestDraftRef.current = committedText
      lastCommittedDraftRef.current = committedText
      setDraft(committedText)
    }
  }, [committedText, isEditing])

  useEffect(() => () => {
    if (commitTimerRef.current) clearTimeout(commitTimerRef.current)
  }, [])

  const clearCommitTimer = () => {
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current)
      commitTimerRef.current = null
    }
  }

  const commitDraft = (rawValue, endEditing = false) => {
    clearCommitTimer()
    if (endEditing) setIsEditing(false)

    const normalizedDraft = rawValue.trim()
    if (normalizedDraft === lastCommittedDraftRef.current) return
    lastCommittedDraftRef.current = normalizedDraft
    onCommitRef.current(normalizedDraft)
  }

  return (
    <input
      {...inputProps}
      type="text"
      inputMode="decimal"
      value={isEditing ? draft : committedText}
      disabled={disabled}
      aria-valuemin={min}
      aria-valuemax={max}
      onFocus={() => {
        clearCommitTimer()
        latestDraftRef.current = committedText
        lastCommittedDraftRef.current = committedText
        setDraft(committedText)
        setIsEditing(true)
      }}
      onChange={(event) => {
        const nextValue = event.target.value
        if (nextValue === '' || /^\d*(?:\.\d*)?$/.test(nextValue)) {
          setDraft(nextValue)
          latestDraftRef.current = nextValue
          clearCommitTimer()
          commitTimerRef.current = setTimeout(() => {
            commitDraft(nextValue)
          }, PROMISE_INPUT_AUTO_COMMIT_MS)
        }
      }}
      onBlur={() => commitDraft(latestDraftRef.current, true)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
    />
  )
}
const toDiscountRate = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 ? parsed : fallback
}

const toNullableDiscountRate = (value) => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 ? parsed : null
}

// Promise-editor fields use step=0.01. Keep their controlled values on the
// same two-decimal grid so native form validation cannot block submission.
// Actual executable discount calculations retain their existing precision.
const toTwoDecimalDiscountRate = (value) => {
  const normalized = toNullableDiscountRate(value)
  return normalized === null
    ? null
    : Math.round((normalized + Number.EPSILON) * 100) / 100
}

// Promised unit price is a display/input counterpart of the persisted promised
// percentage. It never participates in actual Sales Order financial totals.
const calculatePromisedUnitPrice = (mrp, promisedPercentage) => {
  const normalizedMrp = Number(mrp)
  const normalizedPercentage = toNullableDiscountRate(promisedPercentage)
  if (!Number.isFinite(normalizedMrp) || normalizedMrp < 0 || normalizedPercentage === null) return null
  return Math.round((normalizedMrp * (1 - normalizedPercentage / 100) + Number.EPSILON) * 100) / 100
}

const calculatePromisedDiscountPercentage = (mrp, promisedUnitPrice) => {
  const normalizedMrp = Number(mrp)
  const normalizedPrice = Number(promisedUnitPrice)
  if (!Number.isFinite(normalizedMrp) || normalizedMrp <= 0
      || !Number.isFinite(normalizedPrice) || normalizedPrice < 0 || normalizedPrice > normalizedMrp) {
    return null
  }
  return toTwoDecimalDiscountRate((1 - normalizedPrice / normalizedMrp) * 100)
}

// Product family is deliberately based only on Product.subcategory (the base subcategory).
const getBaseSubcategoryId = (product = {}) => {
  const productSubcategory = product.product?.subcategory?._id
    || product.product?.subcategory
    || product.subcategory?._id
    || product.subcategory
  const familyValue = String(product.discountFamilyKey || product.discountPolicySnapshot?.discountFamilyKey || '')
    .startsWith('subcategory:')
    ? String(product.discountFamilyKey || product.discountPolicySnapshot?.discountFamilyKey)
      .slice('subcategory:'.length)
    : null
  const legacyAlias = product.product?.baseSubcategoryId
    || product.product?.subcategoryId
    || product.baseSubcategoryId
    || product.subcategoryId
  // The populated Product relationship is authoritative. Persisted canonical
  // family keys beat legacy aliases when Product.subcategory is unavailable.
  const value = productSubcategory || familyValue || legacyAlias
  return value?._id?.toString?.() || value?.toString?.() || null
}

const getDiscountFamilyKey = (product = {}) => {
  const baseSubcategoryId = getBaseSubcategoryId(product)
  if (baseSubcategoryId) return `subcategory:${baseSubcategoryId}`
  return product.discountFamilyKey || product.discountPolicySnapshot?.discountFamilyKey || null
}

const getDealerExtraDiscountRate = (product = {}, extraDiscounts = []) => {
  const entityId = value => String(value?._id || value || '')
  const nestedProduct = product.product && typeof product.product === 'object'
    ? product.product
    : null
  const hierarchyTargets = [
    {
      targetType: 'product',
      targetId: entityId(
        product.productId
        || nestedProduct?._id
        || (typeof product.product !== 'object' ? product.product : null)
        || product._id
      )
    },
    ...[5, 4, 3, 2, 1].map(level => ({
      targetType: 'extendedSubcategory',
      targetId: entityId(
        product[`subcategory${level}`]
        || product[`subcategory${level}Id`]
        || nestedProduct?.[`subcategory${level}`]
      )
    })),
    { targetType: 'subcategory', targetId: entityId(getBaseSubcategoryId(product)) },
    {
      targetType: 'brand',
      targetId: entityId(product.brandId || product.brand || nestedProduct?.brand)
    },
    {
      targetType: 'category',
      targetId: entityId(product.categoryId || product.category || nestedProduct?.category)
    }
  ].filter(target => target.targetId)

  for (const target of hierarchyTargets) {
    const matches = extraDiscounts
      .filter(extra => (
        extra?.isActive !== false
        && extra.targetType === target.targetType
        && entityId(extra.targetId) === target.targetId
      ))
      .sort((left, right) => {
        const rateDifference = Number(right?.discountPercentage || 0)
          - Number(left?.discountPercentage || 0)
        if (rateDifference !== 0) return rateDifference
        return entityId(left?._id).localeCompare(entityId(right?._id))
      })
    if (matches.length > 0) return toDiscountRate(matches[0].discountPercentage, 0)
  }
  return 0
}

const getDiscountDefinition = (product = {}) => product.applicableDiscount || product.appliedDiscount || null

const getDiscountLevels = (product = {}) => {
  const discount = getDiscountDefinition(product)
  return discount?.levels || product.availableLevels || product.discountPolicySnapshot?.levels || []
}

const getDirectDiscountRate = (product = {}) => {
  const discount = getDiscountDefinition(product)
  const type = discount?.discountType || product.discountType || product.discountPolicySnapshot?.discountType
  if (type !== 'direct' && type !== 'both') return 0
  return toDiscountRate(
    discount?.directDiscountPercentage
      ?? product.discountPolicySnapshot?.directDiscountPercentage
      ?? product.directDiscountPercentage,
    0
  )
}

const getSelectedLevelRates = (product = {}) => {
  const definitions = getDiscountLevels(product)
  const manualRates = product.manualDiscountLevels || {}
  return (product.selectedDiscountLevels || []).map(String).map(levelName => {
    const definition = definitions.find(level => level.levelName === levelName)
    if (!definition) return { levelName, rate: 0, unavailable: true }
    const hasManualRate = Object.prototype.hasOwnProperty.call(manualRates, levelName)
    const rate = hasManualRate
      ? toDiscountRate(manualRates[levelName], 0)
      : toDiscountRate(definition.discountPercentage, 0)
    return { levelName, rate, unavailable: false }
  })
}

// Effective discount is sequential: direct -> each selected level -> dealer extra.
const calculateSequentialEffectiveDiscount = (rates = []) => {
  const remaining = rates.reduce(
    (amount, rate) => amount * (1 - toDiscountRate(rate, 0) / 100),
    100
  )
  return Number((100 - remaining).toFixed(6))
}

const calculateRequiredNextStageRate = (promised, current) => {
  const promisedRate = toNullableDiscountRate(promised)
  const currentRate = toDiscountRate(current, 0)
  if (promisedRate === null || promisedRate <= currentRate) return 0
  if (currentRate >= 100) return null
  return toTwoDecimalDiscountRate(
    100 * (promisedRate - currentRate) / (100 - currentRate)
  )
}

const getMasterDiscountCap = (product = {}) => toNullableDiscountRate(
  getDiscountDefinition(product)?.masterDiscountCap
    ?? product.discountPolicySnapshot?.masterDiscountCap
)

const getCombinedLevelDiscountCap = (product = {}) => toNullableDiscountRate(
  getDiscountDefinition(product)?.combinedLevelDiscountCap
    ?? product.discountPolicySnapshot?.combinedLevelDiscountCap
    ?? getDiscountDefinition(product)?.maxDiscountPercentage
)

const getSelectedLevelRateTotal = (product = {}) => Number(
  getSelectedLevelRates(product)
    .reduce((sum, level) => sum + toDiscountRate(level.rate, 0), 0)
    .toFixed(6)
)

const hasConfiguredDiscountPolicy = (product = {}) => Boolean(
  getDiscountDefinition(product) || product.discountPolicySnapshot
)

const hasMappingDrivenDiscount = (product = {}, effectiveDiscountPercentage = 0) => (
  hasConfiguredDiscountPolicy(product)
  && Number(effectiveDiscountPercentage || 0) > 0.000001
)

const hasLegacyExecutableLevelSnapshot = (product = {}) => (
  product.discountPolicySnapshot?.flowVersion !== 'sales-order-base-v2'
  && (product.discountPolicySnapshot?.orderedStages || [])
    .some((stage) => stage.kind === 'level' && Number(stage.ratePercentage || 0) > 0)
)

const recalculateProductDiscount = (product = {}) => {
  const directRate = getDirectDiscountRate(product)
  const legacyLevelSnapshot = hasLegacyExecutableLevelSnapshot(product)
  const levelRates = legacyLevelSnapshot ? getSelectedLevelRates(product) : []
  const dealerExtraRate = toDiscountRate(product.dealerExtraDiscount ?? product.dealerExtraDiscountPct, 0)
  const stageRates = [
    ...(directRate > 0 ? [directRate] : []),
    ...levelRates.map(level => level.rate).filter(rate => rate > 0),
    ...(dealerExtraRate > 0 ? [dealerExtraRate] : [])
  ]
  const hasCanonicalStages = stageRates.length > 0
  const hasKnownPolicy = Boolean(
    getDiscountDefinition(product)
    || product.discountPolicySnapshot
    || product.discountType
    || getDiscountLevels(product).length > 0
  )
  const fallbackEffective = toNullableDiscountRate(product.effectiveDiscountPercentage)
    ?? toDiscountRate(product.discountPercentage, 0)
  const effectiveDiscountPercentage = hasCanonicalStages
    ? calculateSequentialEffectiveDiscount(stageRates)
    : hasKnownPolicy ? 0 : fallbackEffective
  const promisedEffectiveDiscountPercentage = toTwoDecimalDiscountRate(
    product.promisedEffectiveDiscountPercentage
  )
  const requiredSequentialStageRatePercentage = calculateRequiredNextStageRate(
    promisedEffectiveDiscountPercentage,
    effectiveDiscountPercentage
  )
  const quantity = Number(product.quantity) || 0
  const unitPrice = Number(product.unitPrice) || 0
  const grossAmount = quantity * unitPrice
  const discountAmount = grossAmount * effectiveDiscountPercentage / 100
  const totalPrice = grossAmount - discountAmount
  const gstRate = toDiscountRate(product.gst, 0)
  const gstAmount = gstRate > 0
    ? Number((totalPrice - totalPrice / (1 + gstRate / 100)).toFixed(2))
    : 0
  const baseSubcategoryId = getBaseSubcategoryId(product)

  return {
    ...product,
    baseSubcategoryId,
    subcategoryId: baseSubcategoryId,
    discountFamilyKey: getDiscountFamilyKey({ ...product, baseSubcategoryId, subcategoryId: baseSubcategoryId }),
    selectedDiscountLevels: legacyLevelSnapshot
      ? (product.selectedDiscountLevels || []).map(String)
      : [],
    manualDiscountLevels: legacyLevelSnapshot
      ? { ...(product.manualDiscountLevels || {}) }
      : {},
    dealerExtraDiscount: dealerExtraRate,
    discountPercentage: directRate + levelRates.reduce((sum, level) => sum + level.rate, 0),
    discountAmount: Number(discountAmount.toFixed(2)),
    gstAmount,
    totalPrice: Number(totalPrice.toFixed(2)),
    effectiveDiscountPercentage,
    promisedEffectiveDiscountPercentage,
    requiredSequentialStageRatePercentage,
    masterDiscountCapApplied: getMasterDiscountCap(product) !== null,
    combinedLevelDiscountCapApplied: getCombinedLevelDiscountCap(product) !== null,
    levelDiscountTotalPercentage: Number(levelRates.reduce((sum, level) => sum + level.rate, 0).toFixed(6)),
    discountPolicySnapshot: product.discountPolicySnapshot || null,
    discountPermissionSnapshot: product.discountPermissionSnapshot || null
  }
}

const getHistoryLineForProduct = (history, product) => {
  if (!history?.lines?.length) return null
  const productId = String(product.productId?._id || product.productId || product.product?._id || product.product || '')
  const productCode = String(product.productCode || '')
  return history.lines.find(line => (
    (productId && String(line.product?._id || line.product || '') === productId)
    || (productCode && String(line.productCode || '') === productCode)
  )) || null
}

const normalizeComparableDiscountLevels = (levels = []) => JSON.stringify(
  [...levels].map(String).sort()
)

const normalizeComparableDiscountRates = (rates = {}) => {
  const entries = rates instanceof Map ? [...rates.entries()] : Object.entries(rates || {})
  return JSON.stringify(entries
    .map(([key, value]) => [key, Number(value) || 0])
    .sort(([left], [right]) => left.localeCompare(right)))
}

const shouldRepriceSalesOrderDiscounts = (selectedOrder, updateData) => {
  if (!selectedOrder || !Array.isArray(updateData?.products)) return false
  const selectedDealerId = String(selectedOrder.dealer?._id || selectedOrder.dealer || '')
  const submittedDealerId = String(updateData.dealer?._id || updateData.dealer || selectedDealerId)
  if (selectedDealerId !== submittedDealerId) return true

  const storedProducts = selectedOrder.products || []
  if (storedProducts.length !== updateData.products.length) return true
  return updateData.products.some((submitted, index) => {
    const stored = storedProducts[index] || {}
    const submittedProductId = String(submitted.product?._id || submitted.product || submitted.productId || '')
    const storedProductId = String(stored.product?._id || stored.product || stored.productId || '')
    return submittedProductId !== storedProductId
      || Number(submitted.gst ?? 0) !== Number(stored.gst ?? 0)
      || normalizeComparableDiscountLevels(submitted.selectedDiscountLevels)
        !== normalizeComparableDiscountLevels(stored.selectedDiscountLevels)
      || normalizeComparableDiscountRates(submitted.manualDiscountLevels)
        !== normalizeComparableDiscountRates(stored.manualDiscountLevels)
  })
}

const getSalesOrderLineId = (line = {}) => String(
  line.sourceSalesOrderLineId || line.salesOrderLineId || line._id || ''
)

const getPartialDispatchLineKey = (line = {}, index = 0) => {
  const sourceLineId = getSalesOrderLineId(line)
  if (sourceLineId) return `line:${sourceLineId}`
  const productId = String(line.product?._id || line.product || line.productId || '')
  return `product:${productId}:${index}`
}


const getDashboardAlertPresentation = (value) => {
  const text = String(value ?? '').trim()
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  const isValidation = /validation errors?/i.test(lines[0] || '')
  const body = isValidation ? lines.slice(1).join('\n') : text

  if (isValidation || /\berror\b|failed|cannot|not found/i.test(text)) {
    return { tone: 'error', title: isValidation ? 'Validation Errors' : 'Action Failed', body }
  }
  if (/⚠|approval|exceed|overdue|required|invalid|no stock/i.test(text)) {
    return { tone: 'warning', title: 'Attention Required', body }
  }
  if (/✅|success|created|updated|approved|refreshed|saved/i.test(text)) {
    return { tone: 'success', title: 'Success', body }
  }
  return { tone: 'info', title: 'Sales Order', body }
}

const SalesOrderDashboard = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, authLoading, isAuthenticated, hasPermission } = useAuth()
  const normalizedUserRole = String(user?.role || '').trim().toLowerCase().replace(/[\s-]+/g, '_')
  const canViewSalesOrders = hasPermission('sales.orders.view')
  const canCreateSalesOrders = hasPermission('sales.orders.create')
  const canUpdateSalesOrders = hasPermission('sales.orders.update')
  const canDeleteSalesOrders = hasPermission('sales.orders.delete')
  const canApproveSalesOrders = hasPermission('sales.orders.approve')
  const canManageCreditOverlimit = normalizedUserRole === 'super_admin' && hasPermission('super.admin')
  const allowedDiscountLevels = user?.allowedDiscountLevels || []
  const [salesOrders, setSalesOrders] = useState([])
  const [products, setProducts] = useState([])
  const [availableProducts, setAvailableProducts] = useState([])
  const [dealers, setDealers] = useState([])
  const [dealerTypes, setDealerTypes] = useState([])
  const [regions, setRegions] = useState([])
  const [warehouses, setWarehouses] = useState([])
  const [allStockData, setAllStockData] = useState([])
  const [dealerPricing, setDealerPricing] = useState({}) // Map of productId -> { sellingPrice, purchasePrice }
  const [pricingError, setPricingError] = useState(false) // Track if pricing failed to load
  const [loading, setLoading] = useState(false)
  const [editLoading, setEditLoading] = useState(false)
  const [error, setError] = useState(null)
  const [refreshing, setRefreshing] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Modal states
  const [showModal, setShowModal] = useState(false)
  const [showViewModal, setShowViewModal] = useState(false)

  // ---- Scheme eligibility (the opt-in panel) -----------------------------
  // `eligibleSchemes` holds every scheme that is RELEVANT to this order — not
  // just the ones already qualified. A cumulative offer (buy 10 get 1 free)
  // only completes across several orders, so a scheme that is still short must
  // appear too, or the salesman could never opt into it on the earlier orders.
  const [eligibleSchemes, setEligibleSchemes] = useState([])
  const [selectedSchemeIds, setSelectedSchemeIds] = useState([])
  const [freeItemChoices, setFreeItemChoices] = useState({}) // { [schemeId]: 'now' | 'later' }
  const [schemePreviewLoading, setSchemePreviewLoading] = useState(false)
  const [schemePreviewError, setSchemePreviewError] = useState("")
  // True only once a preview has SUCCEEDED for the current basket.
  //
  // Safety interlock. The selection is sent as an array, and the backend reads
  // an array as "gate on" — an empty array means "give nothing". So sending the
  // payload while we do NOT yet know the answer (still loading, or the call
  // failed) would silently wipe the dealer's scheme credit for this order. Until
  // this flag is true the payload omits the field entirely, which the backend
  // treats as "no gate" — the safe, pre-existing behaviour.
  const [schemePreviewReady, setSchemePreviewReady] = useState(false)
  const [createOrderConfirmation, setCreateOrderConfirmation] = useState(null)
  const createOrderConfirmationResolverRef = useRef(null)
  const requestCreateOrderConfirmation = useCallback((details) => new Promise((resolve) => {
    createOrderConfirmationResolverRef.current = resolve
    setCreateOrderConfirmation(details)
  }), [])
  const resolveCreateOrderConfirmation = useCallback((confirmed) => {
    const resolve = createOrderConfirmationResolverRef.current
    createOrderConfirmationResolverRef.current = null
    setCreateOrderConfirmation(null)
    resolve?.(confirmed)
  }, [])
  const [dashboardAlert, setDashboardAlert] = useState(null)
  const showDashboardAlert = useCallback((message) => {
    setDashboardAlert(getDashboardAlertPresentation(message))
  }, [])
  const closeDashboardAlert = useCallback(() => setDashboardAlert(null), [])
  const [modalOpening, setModalOpening] = useState(false) // true while loadModalData is running
  const [modalDataReady, setModalDataReady] = useState(false)
  const [modalDataError, setModalDataError] = useState('')
  // Prefill loading — shown while SE order request data is being loaded
  const [prefillLoading, setPrefillLoading] = useState(() => {
    // Start as true immediately if URL has ?requestId= so user sees loader right away
    const params = new URLSearchParams(window.location.search)
    return !!params.get('requestId')
  })
  const [prefillStep, setPrefillStep] = useState('')

  // Keyboard shortcuts states
  const [selectedOrderIndex, setSelectedOrderIndex] = useState(-1)
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false)
  const searchInputRef = useRef(null)
  const [modalType, setModalType] = useState("add") // "add" or "edit"
  const modalTypeRef = useRef("add")
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [viewStatusTarget, setViewStatusTarget] = useState('')
  const [viewStatusRemarks, setViewStatusRemarks] = useState('')
  const [viewStatusUpdating, setViewStatusUpdating] = useState(false)

  // Delivery assignment states
  const [deliveryExecutives, setDeliveryExecutives] = useState([])
  const [selectedExecutive, setSelectedExecutive] = useState("")
  const [deliveryDate, setDeliveryDate] = useState(new Date().toISOString().split('T')[0])
  const [assigning, setAssigning] = useState(false)

  // Form states
  const [selectedDealerType, setSelectedDealerType] = useState("")
  const [selectedWarehouse, setSelectedWarehouse] = useState("")
  const [selectedProduct, setSelectedProduct] = useState("")

  // Filter states
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedDealerFilter, setSelectedDealerFilter] = useState("")
  const [selectedProductFilter, setSelectedProductFilter] = useState("")
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("All")
  const [hideDelivered, setHideDelivered] = useState(true) // Hide delivered orders by default

  // Advanced Filter states
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [dateRangeFilter, setDateRangeFilter] = useState("all") // all, 1day, 7days, 30days, 6months, 1year, custom
  const [customDateRange, setCustomDateRange] = useState({
    startDate: "",
    endDate: ""
  })
  const [expiredFilter, setExpiredFilter] = useState("all") // all, expired, notExpired
  const [orderTypeFilter, setOrderTypeFilter] = useState("all") // all, cd, regular
  const [warehouseFilter, setWarehouseFilter] = useState("")
  const [regionFilter, setRegionFilter] = useState("")
  const [dealerTypeFilter, setDealerTypeFilter] = useState("")
  const [creditDaysFilter, setcreditDaysFilter] = useState("all") // all, 0, 1-7, 8-15, 16-30, 30+
  const [amountRangeFilter, setAmountRangeFilter] = useState({
    min: "",
    max: ""
  })

  // Search states for dropdowns
  const [dealerTypeSearch, setDealerTypeSearch] = useState('')
  const [dealerSearch, setDealerSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')

  // Filter search states
  const [dealerFilterSearch, setDealerFilterSearch] = useState('')
  const [productFilterSearch, setProductFilterSearch] = useState('')

  // Advanced filter search states
  const [warehouseFilterSearch, setWarehouseFilterSearch] = useState('')
  const [regionFilterSearch, setRegionFilterSearch] = useState('')
  const [dealerTypeFilterSearch, setDealerTypeFilterSearch] = useState('')

  // Filter dropdown visibility states
  const [showDealerFilterDropdown, setShowDealerFilterDropdown] = useState(false)
  const [showProductFilterDropdown, setShowProductFilterDropdown] = useState(false)

  // Advanced filter dropdown visibility states
  const [showWarehouseFilterDropdown, setShowWarehouseFilterDropdown] = useState(false)
  const [showRegionFilterDropdown, setShowRegionFilterDropdown] = useState(false)
  const [showDealerTypeFilterDropdown, setShowDealerTypeFilterDropdown] = useState(false)

  // Dropdown visibility states
  const [showDealerTypeDropdown, setShowDealerTypeDropdown] = useState(false)
  const [showDealerDropdown, setShowDealerDropdown] = useState(false)
  const [showProductDropdown, setShowProductDropdown] = useState(false)

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [totalPages, setTotalPages] = useState(1)
  const [totalItems, setTotalItems] = useState(0)
  const [stockArrivedCount, setStockArrivedCount] = useState(0)

  // Dealer Info Panel state
  const [paymentStatus, setPaymentStatus] = useState(null)
  const paymentStatusRef = useRef(null)
  const activeDealerIdRef = useRef('')
  const creditHistoryRequestRef = useRef(0)
  const creditPreviewRequestRef = useRef(0)
  // Idempotency token for order creation. Kept across a TIMEOUT retry (the order
  // may already exist server-side) and cleared on success or on any definite
  // failure, so a genuinely new order always gets a fresh token.
  const clientRequestIdRef = useRef(null)
  const [creditApprovalHistory, setCreditApprovalHistory] = useState(null)
  const [creditPreview, setCreditPreview] = useState({
    loading: false,
    error: '',
    creditStatus: null,
    lines: []
  })
  const [creditDecision, setCreditDecision] = useState(null)
  const [creditDecisionText, setCreditDecisionText] = useState('')
  const [creditDecisionSubmitting, setCreditDecisionSubmitting] = useState(false)

  const invalidateCreditPreview = useCallback(() => {
    creditPreviewRequestRef.current += 1
    setCreditPreview({ loading: false, error: '', creditStatus: null, lines: [] })
  }, [])

  useEffect(() => () => {
    creditHistoryRequestRef.current += 1
    creditPreviewRequestRef.current += 1
  }, [])

  // Enhanced Product Selection Modal states
  const [showProductSelectionModal, setShowProductSelectionModal] = useState(false)
  const [productModalSearch, setProductModalSearch] = useState('')
  const [productBrandFilter, setProductBrandFilter] = useState(null)
  const [productCategoryFilter, setProductCategoryFilter] = useState(null)
  const [productSubcategoryFilter, setProductSubcategoryFilter] = useState(null)
  const [productLevel1Filter, setProductLevel1Filter] = useState(null)
  const [productModalPage, setProductModalPage] = useState(1)
  const productModalPageSize = 12 // Products per page in modal

  // Product Selection Modal states (for new enhanced modal)
  const [showProductModal, setShowProductModal] = useState(false)
  const [productModalFilters, setProductModalFilters] = useState({
    brand: '',
    category: '',
    subcategory: '',
    level1: ''
  })
  // Server-side paginated modal products
  const [modalProducts, setModalProducts] = useState([])
  const [modalPage, setModalPage] = useState(1)
  const [modalHasMore, setModalHasMore] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalTotalCount, setModalTotalCount] = useState(0)
  const modalSearchTimerRef = useRef(null)
  const modalSearchInputRef = useRef(null)
  const [modalKeyboardIndex, setModalKeyboardIndex] = useState(-1)

  // Partial Dispatch States
  const [partialDispatchMode, setPartialDispatchMode] = useState(false)
  const [partialDispatchQtys, setPartialDispatchQtys] = useState({}) // stable line key -> newQty
  const [partialDispatchReasons, setPartialDispatchReasons] = useState({}) // stable line key -> reason
  const [showPartialDispatchModal, setShowPartialDispatchModal] = useState(false)
  const [showDeviationReportModal, setShowDeviationReportModal] = useState(false)
  const [deviationReportData, setDeviationReportData] = useState(null)
  const [partialDispatchSubmitting, setPartialDispatchSubmitting] = useState(false)

  // Expiry Management States
  const [expiringOrders, setExpiringOrders] = useState([])
  const [showExpiringModal, setShowExpiringModal] = useState(false)
  const [showSetExpiryModal, setShowSetExpiryModal] = useState(false)
  const [showExtendExpiryModal, setShowExtendExpiryModal] = useState(false)
  const [selectedOrderForExpiry, setSelectedOrderForExpiry] = useState(null)
  const [expiryDate, setExpiryDate] = useState('')
  const [expiryReason, setExpiryReason] = useState('')
  const [showExpiryMenu, setShowExpiryMenu] = useState(null)

  // Form data
  const [formData, setFormData] = useState({
    dealer: "",
    region: "",
    pinCode: "",
    products: [],
    orderDate: new Date().toISOString().split('T')[0],
    deliveryDate: "",
    creditDays: 0, // Will be set when dealer is selected
    dueDate: "",
    type: "",
    remarks: "",
    status: "Pending",
    isCDSalesOrder: false, // NEW: Flag for CD Sales orders
    isOutOfStock: false, // NEW: Flag for out-of-stock orders
    stockValidation: [] // NEW: Stock validation results
  })

  // Order types mapping based on dealer types
  const orderTypeMapping = {
    "Retailer": "Retail Sales Order",
    "Wholeseller": "Wholesale Sales Order",
    "Distributor": "Enterprise Sales Order",
    "Resellers": "Reseller Sales Order",
    "Independent": "Independent Sales Order",
    "Independent Dealer": "Independent Sales Order" // Keep both for compatibility
  }

  // Ref to track products being added (prevents race condition on rapid clicks)
  const addingProductsRef = useRef(new Set())

  // Cache successful dealer + base-subcategory history separately from in-flight requests.
  const discountHistoryCacheRef = useRef(new Map())
  const discountHistoryRequestsRef = useRef(new Map())
  const [discountHistoryByKey, setDiscountHistoryByKey] = useState({})
  const discountHistoryTargetKey = useMemo(() => [...new Set(
    formData.products.map(product => getBaseSubcategoryId(product)).filter(Boolean)
  )].sort().join('|'), [formData.products])

  // Flag to track if modal master data (products/stock/pricing) has been loaded
  const modalDataLoadedRef = useRef(false)
  const modalDataLoadingPromiseRef = useRef(null)
  // Only the newest list request may update state. This prevents a slow response
  // for an old page/filter from replacing newer results.
  const salesOrdersRequestIdRef = useRef(0)

  // Load sales orders only - called when filters change
  const loadSalesOrders = useCallback(async (page = 1) => {
    const requestId = ++salesOrdersRequestIdRef.current
    try {
      setRefreshing(true)
      setError(null)

      // Build pagination and filter parameters
      const salesOrderParams = {
        page: page,
        limit: itemsPerPage,
        search: searchTerm,
        status: selectedStatusFilter !== "All" && selectedStatusFilter !== "StockArrived" ? selectedStatusFilter : undefined,
        dealer: selectedDealerFilter,
        product: selectedProductFilter,
        stockArrived: selectedStatusFilter === "StockArrived" ? true : undefined,
        // Hide delivered: exclude Delivered unless explicitly viewing that tab
        hideDelivered: hideDelivered && selectedStatusFilter !== "Delivered" ? true : undefined,
        // Advanced filters
        dateRange: dateRangeFilter !== "all" ? dateRangeFilter : undefined,
        startDate: dateRangeFilter === "custom" && customDateRange.startDate ? customDateRange.startDate : undefined,
        endDate: dateRangeFilter === "custom" && customDateRange.endDate ? customDateRange.endDate : undefined,
        expired: expiredFilter !== "all" ? expiredFilter : undefined,
        orderType: orderTypeFilter !== "all" ? orderTypeFilter : undefined,
        warehouse: warehouseFilter || undefined,
        region: regionFilter || undefined,
        dealerType: dealerTypeFilter || undefined,
        creditDaysRange: creditDaysFilter !== "all" ? creditDaysFilter : undefined,
        minAmount: amountRangeFilter.min || undefined,
        maxAmount: amountRangeFilter.max || undefined
      }

      const salesOrdersRes = await apiService.getSalesOrders(salesOrderParams)

      if (requestId !== salesOrdersRequestIdRef.current) return

      if (!salesOrdersRes.success) {
        throw new Error(salesOrdersRes.message || 'Unable to load sales orders')
      }

      setSalesOrders(salesOrdersRes.salesOrders || [])
      setStockArrivedCount(salesOrdersRes.stockArrivedCount || 0)

      // Update pagination state
      if (salesOrdersRes.pagination) {
        setCurrentPage(salesOrdersRes.pagination.currentPage || 1)
        setTotalPages(salesOrdersRes.pagination.totalPages || 1)
        setTotalItems(salesOrdersRes.pagination.totalItems || 0)
      }

    } catch (error) {
      if (requestId !== salesOrdersRequestIdRef.current) return
      console.error("Error loading sales orders:", error)
      setError("Error loading sales orders: " + error.message)
    } finally {
      if (requestId === salesOrdersRequestIdRef.current) setRefreshing(false)
    }
  }, [itemsPerPage, searchTerm, selectedStatusFilter, selectedDealerFilter, selectedProductFilter, hideDelivered,
      dateRangeFilter, customDateRange, expiredFilter, orderTypeFilter, warehouseFilter,
      regionFilter, dealerTypeFilter, creditDaysFilter, amountRangeFilter])

  // Load lightweight master data on mount (dealers, regions, warehouses only)
  const loadMasterData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const [dealersRes, dealerTypesRes, regionsRes, warehousesRes] = await Promise.all([
        cachedFetch('dealers_order_forms_v1', TTL.DEALERS, () => apiService.getDealers({
          limit: 2000,
          compact: true,
          isActive: true
        })),
        cachedFetch('dealerTypes', TTL.STATIC, () => apiService.getDealerTypes()),
        cachedFetch('regions', TTL.STATIC, () => apiService.getRegions()),
        cachedFetch('warehouses', TTL.STATIC, () => apiService.getWarehouses()),
      ])

      if (dealersRes.success) {
        const refreshedDealers = (dealersRes.dealers || []).filter(d => d.isActive !== false)
        setDealers(refreshedDealers)
        const activeDealerId = activeDealerIdRef.current
        if (activeDealerId && !refreshedDealers.some(dealer => String(dealer._id) === activeDealerId)) {
          activeDealerIdRef.current = ''
          paymentStatusRef.current = null
          creditHistoryRequestRef.current += 1
          creditPreviewRequestRef.current += 1
          setPaymentStatus(null)
          setCreditApprovalHistory(null)
          setCreditPreview({ loading: false, error: '', creditStatus: null, lines: [] })
          setSelectedProduct('')
          setProductSearch('')
          setAvailableProducts([])
          setFormData(previous => ({
            ...previous,
            dealer: '',
            region: '',
            pinCode: '',
            creditDays: 0,
            dueDate: '',
            products: []
          }))
        }
      }
      if (dealerTypesRes.dealerTypes) setDealerTypes(dealerTypesRes.dealerTypes || [])
      if (regionsRes.success) setRegions(regionsRes.regions || [])
      if (warehousesRes.data) setWarehouses(warehousesRes.data || [])

    } catch (error) {
      console.error("Error loading master data:", error)
      setError("Error loading master data: " + error.message)
    } finally {
      setLoading(false)
    }
  }, [])

  // Load heavy modal data (products, stock, pricing) - only when modal is first opened
  const loadModalData = useCallback(() => {
    if (modalDataLoadedRef.current) {
      setModalDataReady(true)
      setModalDataError('')
      // Refresh live stock in the background whenever the modal reopens so cached stock is never stale
      fetchCompleteStockSummary(params => apiService.getStock(params))
        .then(stockRes => {
          if (stockRes?.success) setAllStockData(stockRes.data || [])
        })
        .catch(() => {})
      return Promise.resolve(true)
    }
    if (modalDataLoadingPromiseRef.current) {
      return modalDataLoadingPromiseRef.current
    }

    setModalDataReady(false)
    setModalDataError('')

    const request = (async () => {
      try {
        // Products, live stock and pricing are independent. Start them together.
        // Edit no longer blocks on this global data; only stock-dependent tools do.
        const [productsRes, stockRes, pricingRes] = await Promise.all([
          cachedFetch('products_order_form_compact_no_stock_10000_v2', TTL.PRODUCTS, () => apiService.getProducts({
            limit: 10000,
            includeStock: false,
            compact: true
          })),
          fetchCompleteStockSummary(params => apiService.getStock(params)).catch(err => {
            console.error("Stock API Error:", err)
            return { success: false, error: err.message }
          }),
          cachedFetch('dealerPricing_order_form_compact_v1', TTL.PRICING, () => apiService.getDealerPricing({
            limit: 1000,
            compact: true
          })).catch(err => {
            console.error("Dealer Pricing API Error:", err)
            return { success: false, error: err.message }
          })
        ])

        if (productsRes.success) {
          setProducts(productsRes.products || [])
          setAvailableProducts(productsRes.products || [])
        }

        if (pricingRes.success && pricingRes.data) {
          const pricingMap = {}
          pricingRes.data.forEach(pricing => {
            const key = pricing.product?._id || pricing.product
            if (key) {
              pricingMap[key] = {
                sellingPrice: pricing.sellingPrice || 0,
                purchasePrice: pricing.purchasePrice || 0,
                mrp: pricing.mrp || 0
              }
            }
          })
          setDealerPricing(pricingMap)
          setPricingError(false)
        } else {
          setDealerPricing({})
          setPricingError(true)
        }

        if (stockRes.success) {
          setAllStockData(stockRes.data || [])
        } else {
          setAllStockData([])
        }

        // Product and live-stock data are safety-critical for warehouse and
        // quantity validation. Pricing can fall back to product values.
        const criticalDataReady = Boolean(productsRes.success && stockRes.success)
        modalDataLoadedRef.current = criticalDataReady
        setModalDataReady(criticalDataReady)
        if (!criticalDataReady) {
          setModalDataError('Live product or stock data could not be loaded. Retry before changing warehouses or saving.')
        }
        return criticalDataReady
      } catch (error) {
        console.error("Error loading modal data:", error)
        modalDataLoadedRef.current = false
        setModalDataReady(false)
        setModalDataError(error.message || 'Unable to load live product and stock data.')
        return false
      }
    })()

    modalDataLoadingPromiseRef.current = request
    request.finally(() => {
      if (modalDataLoadingPromiseRef.current === request) {
        modalDataLoadingPromiseRef.current = null
      }
    })
    return request
  }, [])

  // Keep latest cart products in a ref for live stock alerts without re-subscribing SSE
  const latestFormProductsRef = useRef([])
  useEffect(() => {
    latestFormProductsRef.current = formData.products || []
  }, [formData.products])

  // Real-time stock subscription (SSE) while the Create/Edit Sales Order modal is open
  useEffect(() => {
    if (!showModal) return
    const streamUrl = apiService.getStockStreamUrl()
    if (!streamUrl || typeof EventSource === 'undefined') return

    const es = new EventSource(streamUrl)
    const pendingIds = new Set()
    let debounceTimer = null

    const flushStockRefresh = async () => {
      if (pendingIds.size === 0) return
      const idsToFetch = [...pendingIds]
      pendingIds.clear()
      try {
        const res = await apiService.getStockByProducts(idsToFetch)
        if (!res?.success) return
        const refreshedSet = new Set((res.productIds || idsToFetch).map(String))
        const freshRows = res.data || []

        setAllStockData(prev => {
          const kept = prev.filter(s => {
            const sid = (s.productId?._id || s.productId || s.product?._id || s.product || s._id)?.toString()
            return !sid || !refreshedSet.has(sid)
          })
          return [...kept, ...freshRows]
        })

        // Warn immediately if an item currently in the user's cart dropped below entered quantity
        const currentCart = latestFormProductsRef.current || []
        const shortages = []
        for (const item of currentCart) {
          const pid = (typeof item.productId === 'object' ? item.productId?._id : item.productId)?.toString()
          if (!pid || !refreshedSet.has(pid)) continue
          const totalFresh = freshRows
            .filter(r => r.productId?.toString() === pid)
            .reduce((sum, r) => sum + Math.max(0, Number(r.netStock ?? 0)), 0)
          const reqQty = Number(item.quantity || 0)
          if (reqQty > 0 && totalFresh < reqQty) {
            shortages.push(`${item.productName || item.name || 'Product'} (now ${totalFresh} available, you entered ${reqQty})`)
          }
        }
        if (shortages.length > 0) {
          showDashboardAlert(`Live stock updated by another order/transaction: ${shortages.join(', ')}`)
        }
      } catch (err) {
        console.error('Live stock refresh error:', err)
      }
    }

    es.addEventListener('stock-updated', (event) => {
      try {
        const payload = JSON.parse(event.data || '{}')
        const ids = Array.isArray(payload.productIds) ? payload.productIds : []
        ids.forEach(id => {
          if (id) pendingIds.add(String(id))
        })
        if (pendingIds.size > 0) {
          clearTimeout(debounceTimer)
          debounceTimer = setTimeout(flushStockRefresh, 150)
        }
      } catch {
        // Ignore malformed SSE payload
      }
    })

    return () => {
      clearTimeout(debounceTimer)
      es.close()
    }
  }, [showModal, showDashboardAlert])

  // Legacy function for backward compatibility
  const loadInitialData = useCallback(async (page = 1) => {
    await loadSalesOrders(page)
  }, [loadSalesOrders])

  // Load lightweight master data on mount. The query effect below owns the
  // Sales Order request, preventing a duplicate initial list fetch.
  useEffect(() => {
    if (isAuthenticated) {
      loadMasterData()
    }
  }, [isAuthenticated])

  // ── Dealer Order Request prefill ──────────────────────────────────────────
  // When navigated from DealerOrderRequests with ?requestId=xxx, auto-open
  // the add modal with the dealer and products pre-filled.
  useEffect(() => {
    if (!isAuthenticated) return
    const params = new URLSearchParams(location.search)
    const requestId = params.get('requestId')
    const company   = params.get('company') || localStorage.getItem('selectedCompany') || 'jain-impex'
    if (!requestId) return

    const prefill = async () => {
      try {
        setPrefillLoading(true)
        setPrefillStep('Loading order request…')

        const res = await apiService.axios.get(
          `/dealer-order-requests/${requestId}/prefill?company=${company}`
        )
        if (!res.success || !res.prefill) {
          setPrefillLoading(false)
          return
        }

        const { dealer: dealerObj, products: reqProducts, notes } = res.prefill

        // Wait for master data to be ready (dealers list must be loaded first)
        setPrefillStep('Loading master data…')
        await loadMasterData()
        setPrefillStep('Loading pricing & discounts…')
        await loadModalData()

        // Use the same handleDealerChange that the normal form uses —
        // it sets region, type, creditDays, fetches dealer products, credit history etc.
        if (dealerObj?._id) {
          setPrefillStep(`Loading dealer: ${dealerObj.name}…`)
          await handleDealerChange(dealerObj._id)
          // Also set the search inputs so the dealer name shows in the dropdown
          setDealerSearch(dealerObj.name || '')
          setSelectedDealerType(dealerObj.dealerType || '')
          setDealerTypeSearch(dealerObj.dealerType || '')
        }

        // Set products and notes on top of what handleDealerChange set.
        // Fetch each product's full data to get correct salesType, then build
        // the products array in one shot (avoids duplicate-check race condition).
        setFormData(prev => ({ ...prev, remarks: notes || '' }))

        // Fetch full product details for each item in the request
        const enrichedProducts = []
        const totalProducts = (reqProducts || []).length
        for (let pi = 0; pi < totalProducts; pi++) {
          const p = reqProducts[pi]
          setPrefillStep(`Loading product ${pi + 1} of ${totalProducts}…`)
          try {
            const productRes = await apiService.getProduct(p.productId)
            const fullProduct = productRes.success ? productRes.product : null

            // Get pricing — use MRP (GST inclusive)
            const pricing = dealerPricing[p.productId]
            const unitPrice = fullProduct?.mrp || fullProduct?.totalAmount || pricing?.mrp || ((pricing?.sellingPrice || p.dealerPrice || fullProduct?.rateSlabs?.[0]?.rate || 0) * (1 + (fullProduct?.gst || 0) / 100))

            // Get discounts — apply SE's level choices if this is an SE request
            let discountPercentage = 0
            let applicableDiscount = null
            let discountType = null
            let availableLevels = []
            // SE-chosen level discounts (from the order request)
            const seSelectedLevels  = p.selectedDiscountLevels || []
            const seManualLevels    = p.manualDiscountLevels   || {}
            try {
              const dealerType = dealers.find(d => d._id === dealerObj?._id)?.dealerType
              const discountRes = await apiService.getApplicableDiscounts(p.productId, 'sales', dealerType)
              if (discountRes.success && discountRes.applicableDiscounts?.length > 0) {
                const discount = discountRes.applicableDiscounts[0]
                applicableDiscount = discount
                discountType = discount.discountType
                if (discount.discountType === 'direct') discountPercentage = discount.directDiscountPercentage || 0
                else if (discount.discountType === 'level_based') availableLevels = discount.levels || []
                else if (discount.discountType === 'both') {
                  discountPercentage = discount.directDiscountPercentage || 0
                  availableLevels = discount.levels || []
                }
              }
            } catch { /* non-fatal */ }

            // Build manual level rates; sequential previewing is handled by the shared helper.
            const mergedManualLevels = {}
            seSelectedLevels.forEach(levelName => {
              const manualVal = seManualLevels[levelName]
              if (manualVal !== undefined) {
                mergedManualLevels[levelName] = manualVal
              } else {
                const levelDef = availableLevels.find(l => l.levelName === levelName)
                if (levelDef) mergedManualLevels[levelName] = levelDef.discountPercentage || 0
              }
            })

            const gstRate = fullProduct?.gst ?? p.gst ?? 0
            const baseSubcategoryId = getBaseSubcategoryId(fullProduct || p)
            const dealerExtraDiscount = toDiscountRate(
              p.dealerExtraDiscount ?? p.dealerExtraDiscountPct,
              getDealerExtraDiscountRate(fullProduct || p, paymentStatus?.extraDiscounts || [])
            )

            enrichedProducts.push(recalculateProductDiscount({
              productId:            p.productId,
              productName:          p.productName,
              productCode:          p.productCode,
              HSNCode:              fullProduct?.HSNCode || '',
              brandId:              fullProduct?.brand?._id || fullProduct?.brand || null,
              categoryId:           fullProduct?.category?._id || fullProduct?.category || null,
              subcategory1Id:       fullProduct?.subcategory1?._id || fullProduct?.subcategory1 || null,
              subcategory2Id:       fullProduct?.subcategory2?._id || fullProduct?.subcategory2 || null,
              subcategory3Id:       fullProduct?.subcategory3?._id || fullProduct?.subcategory3 || null,
              subcategory4Id:       fullProduct?.subcategory4?._id || fullProduct?.subcategory4 || null,
              subcategory5Id:       fullProduct?.subcategory5?._id || fullProduct?.subcategory5 || null,
              salesType:            fullProduct?.salesType || 'Regular Sale',
              productType:          fullProduct?.productType || 'Regular Product',
              unit:                 fullProduct?.unit || '',
              alternateUnit:        fullProduct?.alternateUnit || '',
              alternateUnitQuantity:fullProduct?.alternateUnitQuantity || null,
              quantity:             p.quantity,
              unitPrice,
              gst:                  gstRate,
              warehouse:            '',
              warehouseName:        '',
              applicableDiscount,
              discountType,
              discountPercentage,
              availableLevels,
              baseSubcategoryId,
              subcategoryId:         baseSubcategoryId,
              discountFamilyKey:     baseSubcategoryId ? `subcategory:${baseSubcategoryId}` : null,
              selectedDiscountLevels: seSelectedLevels,
              selectedDiscountLevel: (() => {
                if (!seSelectedLevels[0] || !availableLevels.length) return null
                const idx = availableLevels.findIndex(l => l.levelName === seSelectedLevels[0])
                return idx >= 0 ? idx : null
              })(),
              manualDiscountLevels: mergedManualLevels,
              dealerExtraDiscount,
              promisedEffectiveDiscountPercentage: p.promisedEffectiveDiscountPercentage ?? null,
              requiredSequentialStageRatePercentage: p.requiredSequentialStageRatePercentage ?? null,
              effectiveDiscountPercentage: p.effectiveDiscountPercentage ?? null,
              masterDiscountCapApplied: p.masterDiscountCapApplied ?? false,
              discountPolicySnapshot: p.discountPolicySnapshot || null,
              discountPermissionSnapshot: p.discountPermissionSnapshot || null
            }))
          } catch (err) {
            console.error('Error enriching product:', p.productId, err)
          }
        }

        // Set all products at once and recalculate credit days
        // Use dealerObj directly from closure — don't rely on prev.dealer which may not be flushed yet
        const dealerForCreditDays = dealers.find(d => String(d._id) === String(dealerObj?._id))

        setFormData(prev => {
          const hasRegular = enrichedProducts.some(p => p.salesType === 'Regular Sale')
          const hasCD      = enrichedProducts.some(p => p.salesType === 'CD Sales')

          let newCreditDays = prev.creditDays
          if (dealerForCreditDays) {
            if (hasCD && !hasRegular)      newCreditDays = dealerForCreditDays.creditDaysCD      || dealerForCreditDays.creditDays || 0
            else if (hasRegular && !hasCD) newCreditDays = dealerForCreditDays.creditDaysRegular || dealerForCreditDays.creditDays || 0
            else                           newCreditDays = dealerForCreditDays.creditDaysRegular || dealerForCreditDays.creditDays || 0
          }

          return {
            ...prev,
            products:       enrichedProducts,
            isCDSalesOrder: hasCD,
            creditDays:     newCreditDays,
            dueDate:        prev.orderDate ? calculateDueDate(prev.orderDate, newCreditDays) : prev.dueDate,
          }
        })

        modalTypeRef.current = 'add'
        setModalType('add')
        setPrefillLoading(false)
        setPrefillStep('')
        setShowModal(true)

        // Force credit days correction AFTER all state from handleDealerChange has flushed.
        // handleDealerChange sets creditDays=Regular; we need to override with CD days if applicable.
        const hasCD      = enrichedProducts.some(p => p.salesType === 'CD Sales')
        const hasRegular = enrichedProducts.some(p => p.salesType === 'Regular Sale')
        if (dealerForCreditDays) {
          let finalCreditDays
          if (hasCD && !hasRegular)      finalCreditDays = dealerForCreditDays.creditDaysCD      || dealerForCreditDays.creditDays || 0
          else if (hasRegular && !hasCD) finalCreditDays = dealerForCreditDays.creditDaysRegular || dealerForCreditDays.creditDays || 0
          else                           finalCreditDays = dealerForCreditDays.creditDaysRegular || dealerForCreditDays.creditDays || 0

          // Use setTimeout to run after React flushes all pending state updates
          setTimeout(() => {
            setFormData(prev => ({
              ...prev,
              creditDays: finalCreditDays,
              dueDate: prev.orderDate ? calculateDueDate(prev.orderDate, finalCreditDays) : prev.dueDate,
            }))
          }, 0)
        }

        // Store requestId in sessionStorage so it survives the URL cleanup
        // and can be used to link the SO back after creation
        sessionStorage.setItem('pendingRequestId', requestId)

        // Clean up URL so refreshing doesn't re-trigger
        navigate('/sales-purchase/sales-order-dashboard', { replace: true })
      } catch (err) {
        console.error('Prefill from dealer order request failed:', err)
        setPrefillLoading(false)
        setPrefillStep('')
      }
    }

    prefill()
  }, [isAuthenticated, location.search])

  const invalidateDealerFamilyHistory = useCallback((dealer) => {
    const dealerId = dealer && typeof dealer === 'object' ? dealer._id : dealer
    if (!dealerId) return

    const keyPrefix = `${dealerId}:`
    for (const key of discountHistoryCacheRef.current.keys()) {
      if (key.startsWith(keyPrefix)) discountHistoryCacheRef.current.delete(key)
    }
    for (const key of discountHistoryRequestsRef.current.keys()) {
      if (key.startsWith(keyPrefix)) discountHistoryRequestsRef.current.delete(key)
    }
    setDiscountHistoryByKey(previous => {
      const matchingKeys = Object.keys(previous).filter(key => key.startsWith(keyPrefix))
      if (matchingKeys.length === 0) return previous
      const next = { ...previous }
      matchingKeys.forEach(key => delete next[key])
      return next
    })
  }, [])

  const getCachedDealerFamilyHistory = useCallback((dealerId, subcategoryId) => {
    const cacheKey = `${dealerId}:${subcategoryId}`
    const cachedEntry = discountHistoryCacheRef.current.get(cacheKey)
    const cacheTtl = cachedEntry?.success === false
      ? DEALER_FAMILY_HISTORY_ERROR_TTL_MS
      : DEALER_FAMILY_HISTORY_TTL_MS
    if (cachedEntry && Date.now() - cachedEntry.fetchedAt < cacheTtl) {
      return Promise.resolve(cachedEntry)
    }
    if (cachedEntry) discountHistoryCacheRef.current.delete(cacheKey)

    const existingRequest = discountHistoryRequestsRef.current.get(cacheKey)
    if (existingRequest) return existingRequest.promise

    const token = Symbol(cacheKey)
    const promise = apiService.getLastFinalizedSalesOrderFamilyInvoiceDiscount(dealerId, subcategoryId)
      .then(response => {
        if (discountHistoryRequestsRef.current.get(cacheKey)?.token !== token) return null
        if (!response.success) {
          throw new Error(response.message || 'Unable to load dealer-family discount history')
        }
        const entry = { ...response, loading: false, error: null, fetchedAt: Date.now() }
        discountHistoryCacheRef.current.set(cacheKey, entry)
        return entry
      })
      .catch(error => {
        if (discountHistoryRequestsRef.current.get(cacheKey)?.token !== token) return null
        const entry = {
          success: false,
          loading: false,
          history: null,
          error: error.response?.data?.message || error.message || 'Unable to load dealer-family discount history',
          fetchedAt: Date.now()
        }
        discountHistoryCacheRef.current.set(cacheKey, entry)
        console.error('Error loading dealer-family discount history:', error)
        return entry
      })
      .finally(() => {
        if (discountHistoryRequestsRef.current.get(cacheKey)?.token === token) {
          discountHistoryRequestsRef.current.delete(cacheKey)
        }
      })

    discountHistoryRequestsRef.current.set(cacheKey, { promise, token })
    return promise
  }, [])

  const refreshDealerFamilyHistory = useCallback(async (dealerId, subcategoryId) => {
    if (!dealerId || !subcategoryId) return
    const cacheKey = `${dealerId}:${subcategoryId}`
    discountHistoryCacheRef.current.delete(cacheKey)
    discountHistoryRequestsRef.current.delete(cacheKey)
    setDiscountHistoryByKey(previous => ({
      ...previous,
      [cacheKey]: { success: null, loading: true, history: null, error: null }
    }))
    const result = await getCachedDealerFamilyHistory(dealerId, subcategoryId)
    if (result) {
      setDiscountHistoryByKey(previous => ({ ...previous, [cacheKey]: result }))
    }
  }, [getCachedDealerFamilyHistory])

  // Load each stable dealer/base-subcategory target once, regardless of line edits.
  useEffect(() => {
    if (!showModal || !formData.dealer || !discountHistoryTargetKey) return
    let cancelled = false
    const subcategoryIds = discountHistoryTargetKey.split('|').filter(Boolean)

    setDiscountHistoryByKey(previous => {
      const next = { ...previous }
      subcategoryIds.forEach(subcategoryId => {
        const cacheKey = `${formData.dealer}:${subcategoryId}`
        if (!next[cacheKey]) {
          next[cacheKey] = { success: null, loading: true, history: null, error: null }
        }
      })
      return next
    })

    Promise.all(subcategoryIds.map(async subcategoryId => {
      const cacheKey = `${formData.dealer}:${subcategoryId}`
      const result = await getCachedDealerFamilyHistory(formData.dealer, subcategoryId)
      return result ? [cacheKey, result] : null
    })).then(entries => {
      const validEntries = entries.filter(Boolean)
      if (cancelled || validEntries.length === 0) return
      setDiscountHistoryByKey(previous => {
        const next = { ...previous }
        validEntries.forEach(([key, result]) => { next[key] = result })
        return next
      })
    })

    return () => { cancelled = true }
  }, [showModal, formData.dealer, discountHistoryTargetKey, getCachedDealerFamilyHistory])

  // One effect owns list fetching. A short search debounce also lets the
  // page-reset effect cancel stale old-page requests before they start.
  useEffect(() => {
    if (!isAuthenticated) return
    const timer = setTimeout(
      () => loadSalesOrders(currentPage),
      searchTerm ? 300 : 0
    )
    return () => clearTimeout(timer)
  }, [isAuthenticated, currentPage, loadSalesOrders, searchTerm])

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown')) {
        setShowDealerTypeDropdown(false)
        setShowDealerDropdown(false)
        setShowProductDropdown(false)
        setShowDealerFilterDropdown(false)
        setShowProductFilterDropdown(false)
        setShowWarehouseFilterDropdown(false)
        setShowRegionFilterDropdown(false)
        setShowDealerTypeFilterDropdown(false)
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Keyboard shortcuts handler
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Check if user is typing in input/textarea/select
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(
        document.activeElement.tagName
      );

      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const modKey = isMac ? e.metaKey : e.ctrlKey;

      // Alt + N - Add New Order (avoiding Ctrl+N browser conflict)
      if (e.altKey && e.key === 'n' && !isTyping) {
        e.preventDefault();
        handleAdd();
        return;
      }

      // Ctrl/Cmd + R - Refresh
      if (modKey && e.key === 'r') {
        e.preventDefault();
        loadSalesOrders(currentPage);
        return;
      }

      // Ctrl/Cmd + S - Save Order (when modal is open)
      if (modKey && e.key === 's' && showModal) {
        e.preventDefault();
        // Trigger form submission
        const form = document.querySelector('form[data-order-form]');
        if (form) {
          form.requestSubmit();
        }
        return;
      }

      // Ctrl/Cmd + F - Focus Search
      if (modKey && e.key === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      // Escape - Close Modal
      if (e.key === 'Escape') {
        if (dashboardAlert) {
          closeDashboardAlert();
        } else if (createOrderConfirmation) {
          resolveCreateOrderConfirmation(false);
        } else if (showModal) {
          creditHistoryRequestRef.current += 1;
          invalidateCreditPreview();
          setCreditApprovalHistory(null);
          setShowModal(false);
        } else if (showViewModal) {
          setShowViewModal(false);
        } else if (showShortcutsHelp) {
          setShowShortcutsHelp(false);
        } else if (showExpiringModal) {
          setShowExpiringModal(false);
        } else if (showSetExpiryModal) {
          setShowSetExpiryModal(false);
        } else if (showExtendExpiryModal) {
          setShowExtendExpiryModal(false);
        }
        return;
      }

      // ? - Show Shortcuts Help
      if (e.key === '?' && !isTyping) {
        e.preventDefault();
        setShowShortcutsHelp(true);
        return;
      }

      // Alt + Number - Quick Filter
      if (e.altKey && !isTyping) {
        const num = parseInt(e.key);
        if (num >= 1 && num <= 9) {
          e.preventDefault();
          const filters = ['All', 'Pending', 'StockArrived', 'Confirmed', 'In Transit', 'Processing', 'Delivered', 'Cancelled', 'Expired'];
          const filterName = filters[num - 1];
          if (filterName) {
            setSelectedStatusFilter(filterName);
          }
          return;
        }
      }

      // Arrow Keys - Navigate Orders (only when not typing)
      if (!isTyping && !showModal && !showViewModal) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedOrderIndex(prev =>
            prev < salesOrders.length - 1 ? prev + 1 : prev
          );
          return;
        }

        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedOrderIndex(prev => prev > 0 ? prev - 1 : 0);
          return;
        }

        // Enter - View Selected Order (only when not focused on a button or link)
        if (e.key === 'Enter' && selectedOrderIndex >= 0) {
          // Don't trigger if focus is on a button, link, or interactive element
          const activeElement = document.activeElement;
          const isInteractiveElement = activeElement && (
            activeElement.tagName === 'BUTTON' ||
            activeElement.tagName === 'A' ||
            activeElement.tagName === 'INPUT' ||
            activeElement.tagName === 'SELECT' ||
            activeElement.tagName === 'TEXTAREA' ||
            activeElement.getAttribute('role') === 'button'
          );

          if (isInteractiveElement) {
            // Let the button/link handle the Enter key
            return;
          }

          e.preventDefault();
          document.getElementById(`order-row-${selectedOrderIndex}`)?.click();
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dashboardAlert, closeDashboardAlert, createOrderConfirmation, resolveCreateOrderConfirmation, showModal, showViewModal, showShortcutsHelp, showExpiringModal, showSetExpiryModal, showExtendExpiryModal, selectedOrderIndex, salesOrders, currentPage, loadSalesOrders]);

  // Auto-scroll to selected order
  useEffect(() => {
    if (selectedOrderIndex >= 0) {
      const element = document.getElementById(`order-row-${selectedOrderIndex}`);
      element?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedOrderIndex]);

  // Reset to page 1 when filters change
  useEffect(() => {
    if (isAuthenticated) {
      setCurrentPage(1)
    }
  }, [searchTerm, selectedDealerFilter, selectedProductFilter, selectedStatusFilter, hideDelivered, itemsPerPage,
      dateRangeFilter, customDateRange, expiredFilter, orderTypeFilter, warehouseFilter,
      regionFilter, dealerTypeFilter, creditDaysFilter, amountRangeFilter])

  // Expiration is handled once by the backend scheduler. The dashboard only
  // refreshes the lightweight warning list, avoiding per-browser global writes.
  useEffect(() => {
    if (!isAuthenticated) return
    loadExpiringOrders()
    const interval = setInterval(loadExpiringOrders, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [isAuthenticated])

  // Stock status already has a backend three-hour scheduler; do not duplicate
  // the global refresh once per open dashboard.

  // Fetch modal products when modal opens or search/filters change (debounced)
  useEffect(() => {
    if (!showProductModal) return
    if (modalSearchTimerRef.current) clearTimeout(modalSearchTimerRef.current)
    modalSearchTimerRef.current = setTimeout(() => {
      fetchModalProducts(1, false)
    }, productModalSearch ? 350 : 0)
    return () => clearTimeout(modalSearchTimerRef.current)
  }, [showProductModal, productModalSearch, productModalFilters.brand, productModalFilters.category, productModalFilters.subcategory])

  // Remove automatic page change useEffect to prevent auto-switching

  // Pagination handlers
  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalPages && page !== currentPage) {
      setCurrentPage(page)
    }
  }

  const handleItemsPerPageChange = (newItemsPerPage) => {
    setItemsPerPage(newItemsPerPage)
    setCurrentPage(1)
  }

  // Calculate due date
  const calculateDueDate = (orderDate, creditDays) => {
    if (orderDate && creditDays) {
      const date = new Date(orderDate)
      date.setDate(date.getDate() + parseInt(creditDays))
      return date.toISOString().split('T')[0]
    }
    return ""
  }

  // Searchable dropdown component - memoized to prevent focus loss
  const SearchableDropdown = useCallback(({
    options,
    value,
    onChange,
    placeholder,
    searchValue,
    onSearchChange,
    disabled = false,
    required = false,
    showDropdown,
    setShowDropdown
  }) => {
    const filteredOptions = useMemo(() => {
      const filtered = options.filter(option =>
        (option.name?.toLowerCase().includes(searchValue.toLowerCase()) ||
         option.itemName?.toLowerCase().includes(searchValue.toLowerCase()) ||
         option.productCode?.toLowerCase().includes(searchValue.toLowerCase()))
      )
      return filtered
    }, [options, searchValue]);

    const handleInputChange = useCallback((e) => {
      onSearchChange(e.target.value);
      setShowDropdown(true);
    }, [onSearchChange, setShowDropdown]);

    const handleFocus = useCallback(() => {
      setShowDropdown(true);
    }, [setShowDropdown]);

    const handleOptionClick = useCallback((option) => {
      const optionId = option._id || option.id;
      if (onChange && typeof onChange === 'function') onChange(optionId);
      if (onSearchChange && typeof onSearchChange === 'function') onSearchChange(option.name || option.itemName);
      if (setShowDropdown && typeof setShowDropdown === 'function') setShowDropdown(false);
    }, [onChange, onSearchChange, setShowDropdown]);

    const handleClear = useCallback(() => {
      onChange('');
      onSearchChange('');
    }, [onChange, onSearchChange]);

    return (
      <div className="relative searchable-dropdown">
        <div className="relative">
          <input
            type="text"
            placeholder={placeholder}
            value={searchValue}
            onChange={handleInputChange}
            onFocus={handleFocus}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            disabled={disabled}
          />
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
            <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Show dropdown when focused or when there are options */}
        {showDropdown && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {filteredOptions.length > 0 ? (
              filteredOptions.map(option => (
                <button
                  key={option._id || option.id}
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleOptionClick(option);
                  }}
                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{option.name || option.itemName}</div>
                      {option.description && (
                        <div className="text-sm text-gray-500">{option.description}</div>
                      )}
                      {option.contactPerson && (
                        <div className="text-sm text-gray-500">{option.contactPerson}</div>
                      )}
                      {option.productCode && (
                        <div className="text-sm text-gray-500">{option.productCode}</div>
                      )}
                    </div>
                    {(option.code || option.productCode) && (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {option.code || option.productCode}
                      </span>
                    )}
                  </div>
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-gray-500 text-center">No options found</div>
            )}
          </div>
        )}

        {/* Show selected value below the input */}
        {value && (
          <div className="mt-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
              {options.find(opt => (opt._id || opt.id) === value)?.name || options.find(opt => (opt._id || opt.id) === value)?.itemName}
              <button
                type="button"
                onClick={handleClear}
                className="ml-2 text-blue-600 hover:text-blue-800"
              >
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          </div>
        )}
      </div>
    );
  }, []);

  // Enhanced Product Selection Modal - Filter Options
  // Extract unique brands from available products
  const productBrandOptions = useMemo(() => {
    const brands = new Map()
    availableProducts.forEach(p => {
      const brandName = p.brand?.name || p.brandName
      const brandId = p.brand?._id || p.brand
      if (brandName && brandId) {
        brands.set(brandId, brandName)
      }
    })
    const result = Array.from(brands.entries()).map(([id, name]) => ({ value: id, label: name })).sort((a, b) => a.label.localeCompare(b.label))
    return result
  }, [availableProducts])

  // Extract categories (filtered by selected brand if any)
  const productCategoryOptions = useMemo(() => {
    let products = availableProducts
    if (productModalFilters.brand) {
      products = products.filter(p => (p.brand?._id || p.brand) === productModalFilters.brand)
    }
    const categories = new Map()
    products.forEach(p => {
      const categoryName = p.category?.name || p.categoryName
      const categoryId = p.category?._id || p.category
      if (categoryName && categoryId) {
        categories.set(categoryId, categoryName)
      }
    })
    return Array.from(categories.entries()).map(([id, name]) => ({ value: id, label: name })).sort((a, b) => a.label.localeCompare(b.label))
  }, [availableProducts, productModalFilters.brand])

  // Extract subcategories (filtered by brand and category)
  const productSubcategoryOptions = useMemo(() => {
    let products = availableProducts
    if (productModalFilters.brand) {
      products = products.filter(p => (p.brand?._id || p.brand) === productModalFilters.brand)
    }
    if (productModalFilters.category) {
      products = products.filter(p => (p.category?._id || p.category) === productModalFilters.category)
    }
    const subcategories = new Map()
    products.forEach(p => {
      const subcategoryName = p.subcategory?.name || p.subcategoryName
      const subcategoryId = p.subcategory?._id || p.subcategory
      if (subcategoryName && subcategoryId) {
        subcategories.set(subcategoryId, subcategoryName)
      }
    })
    return Array.from(subcategories.entries()).map(([id, name]) => ({ value: id, label: name })).sort((a, b) => a.label.localeCompare(b.label))
  }, [availableProducts, productModalFilters.brand, productModalFilters.category])

  // Extract level 1 options (filtered by brand, category, subcategory)
  const productLevel1Options = useMemo(() => {
    let products = availableProducts
    if (productModalFilters.brand) {
      products = products.filter(p => (p.brand?._id || p.brand) === productModalFilters.brand)
    }
    if (productModalFilters.category) {
      products = products.filter(p => (p.category?._id || p.category) === productModalFilters.category)
    }
    if (productModalFilters.subcategory) {
      products = products.filter(p => (p.subcategory?._id || p.subcategory) === productModalFilters.subcategory)
    }
    const level1s = new Map()
    products.forEach(p => {
      const level1Name = p.subcategory1?.name || p.level1Name
      const level1Id = p.subcategory1?._id || p.subcategory1
      if (level1Name && level1Id) {
        level1s.set(level1Id, level1Name)
      }
    })
    return Array.from(level1s.entries()).map(([id, name]) => ({ value: id, label: name })).sort((a, b) => a.label.localeCompare(b.label))
  }, [availableProducts, productModalFilters.brand, productModalFilters.category, productModalFilters.subcategory])

  // Filter products based on search and filters
  const filteredModalProducts = useMemo(() => {
    let products = availableProducts

    // Apply search
    if (productModalSearch) {
      products = products.filter(p => matchesProductSearch(p, productModalSearch, {
        extraFields: ['brand.name', 'brandName', 'category.name', 'categoryName']
      }))
    }

    // Apply hierarchy filters
    if (productModalFilters.brand) {
      products = products.filter(p => (p.brand?._id || p.brand) === productModalFilters.brand)
    }
    if (productModalFilters.category) {
      products = products.filter(p => (p.category?._id || p.category) === productModalFilters.category)
    }
    if (productModalFilters.subcategory) {
      products = products.filter(p => (p.subcategory?._id || p.subcategory) === productModalFilters.subcategory)
    }
    if (productModalFilters.level1) {
      products = products.filter(p => (p.subcategory1?._id || p.subcategory1) === productModalFilters.level1)
    }

    return products
  }, [availableProducts, productModalSearch, productModalFilters])

  // Paginate filtered products
  const paginatedModalProducts = useMemo(() => {
    const start = (productModalPage - 1) * productModalPageSize
    const end = start + productModalPageSize
    return filteredModalProducts.slice(start, end)
  }, [filteredModalProducts, productModalPage, productModalPageSize])

  // Calculate selected product types from the persisted line first; fall back
  // to local master data only for legacy lines.
  const selectedProductTypes = useMemo(() => {
    const types = new Set();
    formData.products.forEach(sp => {
      if (sp.salesType) {
        types.add(sp.salesType)
        return
      }
      const productId = typeof sp.productId === 'object' ? sp.productId._id : sp.productId
      const product = availableProducts.find(p => p._id === productId)
      if (product?.salesType) types.add(product.salesType)
    });
    return Array.from(types);
  }, [formData.products, availableProducts]);

  // Get selected dealer from dealers array
  const selectedDealer = useMemo(() => {
    if (!formData.dealer) return null;
    return dealers.find(d => d._id === formData.dealer);
  }, [formData.dealer, dealers]);

  // Dynamic credit days display based on selected products
  const creditDaysDisplay = useMemo(() => {
    if (!selectedDealer) return '';

    const hasRegular = selectedProductTypes.includes('Regular Sale');
    const hasCD = selectedProductTypes.includes('CD Sales');

    if (hasRegular && hasCD) {
      return `Regular: ${selectedDealer.creditDaysRegular || 0} days | CD: ${selectedDealer.creditDaysCD || 0} days`;
    } else if (hasRegular) {
      return `${selectedDealer.creditDaysRegular || 0} days (Regular Sales)`;
    } else if (hasCD) {
      return `${selectedDealer.creditDaysCD || 0} days (CD Sales)`;
    }
    return `${selectedDealer.creditDaysRegular || selectedDealer.creditDays || 0} days`;
  }, [selectedDealer, selectedProductTypes]);

  // Handle dealer type change
  const handleDealerTypeChange = (dealerType) => {
    const mappedType = orderTypeMapping[dealerType] || "Retail Sales Order"
    activeDealerIdRef.current = ''
    paymentStatusRef.current = null
    creditHistoryRequestRef.current += 1
    invalidateCreditPreview()
    setPaymentStatus(null)
    setCreditApprovalHistory(null)
    setSelectedDealerType(dealerType)
    setFormData(prev => ({
      ...prev,
      dealer: "",
      type: mappedType
    }))

    // Reset available products to all products when dealer type changes
    setAvailableProducts(products)
    setSelectedProduct("")
    setProductSearch("")
  }

  // Handle dealer change
  const handleDealerChange = async (dealerId) => {
    // Never let the previous dealer's async pricing or history response leak
    // into a new selection. The matching responses will repopulate state.
    activeDealerIdRef.current = String(dealerId || '')
    paymentStatusRef.current = null
    creditHistoryRequestRef.current += 1
    invalidateCreditPreview()
    setPaymentStatus(null)
    setCreditApprovalHistory(null)
    if (!dealerId) {
      setFormData(prev => ({
        ...prev,
        dealer: "",
        region: "",
        pinCode: "",
        type: "",
        creditDays: 0,
        dueDate: ""
      }))
      setAvailableProducts([])
      setSelectedProduct("")
      setProductSearch("")
      return;
    }

    const dealer = dealers.find(d => d._id === dealerId)

    if (dealer) {
      const mappedType = orderTypeMapping[dealer.dealerType] || "Retail Sales Order"
      const dealerCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;

      setFormData(prev => ({
        ...prev,
        dealer: dealerId,
        region: dealer.regionId,
        pinCode: dealer.address,
        type: mappedType,
        creditDays: dealerCreditDays,
        dueDate: prev.orderDate ? calculateDueDate(prev.orderDate, dealerCreditDays) : ""
      }))

      // The active product picker is server-paginated and enforces this dealer's
      // hierarchy. Do not download every accessible product here; keep local
      // master data only for lookup/filter labels and fetch picker pages on demand.
      setAvailableProducts(products)
      setSelectedProduct("")
      setProductSearch("")
    } else {
      activeDealerIdRef.current = ''
      setFormData(prev => ({
        ...prev,
        dealer: "",
        region: "",
        pinCode: "",
        type: "",
        creditDays: 0,
        dueDate: ""
      }))
      setAvailableProducts([])
      setSelectedProduct("")
      setProductSearch("")
    }
  }

  // Handle credit status change from DealerInfoPanel
  const handleCreditStatusChange = async (status) => {
    const responseDealerId = String(status?.dealerInfo?.dealerId || '')
    const liveDealerId = activeDealerIdRef.current
    // Callbacks are captured by the render that launched the request, so use
    // live refs rather than render-scoped formData/modalType values.
    if (!responseDealerId || !liveDealerId || responseDealerId !== liveDealerId) return

    // Every accepted dealer-status generation invalidates earlier history work,
    // including same-dealer refreshes and warning-to-good transitions.
    const historyRequest = ++creditHistoryRequestRef.current
    setCreditApprovalHistory(null)
    paymentStatusRef.current = status
    setPaymentStatus(status)

    // Dealer information can arrive after a product was selected. Re-resolve
    // only add-mode previews; edit mode must retain its persisted policy snapshot
    // until the user explicitly requests repricing.
    if (modalTypeRef.current !== 'edit' && Array.isArray(status?.extraDiscounts)) {
      setFormData(prev => {
        if (activeDealerIdRef.current !== responseDealerId
          || String(prev.dealer || '') !== responseDealerId
          || modalTypeRef.current === 'edit') return prev
        return {
          ...prev,
          products: prev.products.map(product => recalculateProductDiscount({
            ...product,
            dealerExtraDiscount: getDealerExtraDiscountRate(product, status.extraDiscounts)
          }))
        }
      })
    }

    // Historical approvals are informational and expensive. Load them only
    // when the current dealer is already near or above the credit limit.
    if (['warning', 'exceeded'].includes(status?.creditStatus?.status)) {
      try {
        const historyResponse = await apiService.getDealerCreditApprovalHistory(responseDealerId)
        if (creditHistoryRequestRef.current !== historyRequest
          || activeDealerIdRef.current !== responseDealerId) return
        setCreditApprovalHistory(historyResponse.success ? historyResponse : null)
      } catch (error) {
        if (creditHistoryRequestRef.current !== historyRequest
          || activeDealerIdRef.current !== responseDealerId) return
        console.error('Error fetching credit approval history:', error)
        setCreditApprovalHistory(null)
      }
    }
  }

  // Get filtered dealers based on selected dealer type
  const getFilteredDealers = () => {
    if (!selectedDealerType) {
      return dealers;
    }

    const normalizeType = (type) => {
      const mapping = {
        'Retailer': 'Retail',
        'Retail': 'Retail',
        'Wholesale': 'Wholesale',
        'Distributor': 'Distributor'
      };
      return mapping[type] || type;
    };

    const normalizedSelectedType = normalizeType(selectedDealerType);
    return dealers.filter(dealer => normalizeType(dealer.dealerType) === normalizedSelectedType);
  }

  // Map a line to the API contract. Preview amounts are recalculated, but the server
  // remains authoritative and canonicalizes mapping, policy, permissions and amounts.
  const mapProductForApi = (sourceProduct) => {
    const p = recalculateProductDiscount(sourceProduct)
    const storedDiscount = getDiscountDefinition(p)
    const snapshot = p.discountPolicySnapshot
    const discount = storedDiscount || (snapshot ? {
      discountId: snapshot.discountMappingId,
      discountName: snapshot.discountMappingName,
      discountType: snapshot.discountType,
      targetType: snapshot.targetType,
      directDiscountPercentage: snapshot.directDiscountPercentage,
      levels: snapshot.levels,
      masterDiscountCap: snapshot.masterDiscountCap,
      combinedLevelDiscountCap: snapshot.combinedLevelDiscountCap
    } : null)
    const levels = discount?.levels || p.availableLevels || snapshot?.levels || []
    let resolvedLevel = null
    const rawLevel = p.selectedDiscountLevel

    if (rawLevel !== null && rawLevel !== undefined) {
      if (typeof rawLevel === 'number') {
        resolvedLevel = rawLevel
      } else if (typeof rawLevel === 'string') {
        const idx = levels.findIndex(level => level.levelName === rawLevel)
        resolvedLevel = idx >= 0 ? idx : null
      }
    } else if (p.selectedDiscountLevels?.length > 0) {
      const idx = levels.findIndex(level => level.levelName === p.selectedDiscountLevels[0])
      resolvedLevel = idx >= 0 ? idx : null
    } else if (typeof discount?.selectedLevel === 'number') {
      resolvedLevel = discount.selectedLevel
    }

    const appliedDiscount = discount ? {
      discountId: discount._id || discount.discountId || p.discountPolicySnapshot?.discountMappingId,
      discountName: discount.discountName || p.discountPolicySnapshot?.discountMappingName,
      discountType: discount.discountType || p.discountType || p.discountPolicySnapshot?.discountType,
      targetType: discount.targetType,
      directDiscountPercentage: toDiscountRate(
        discount.directDiscountPercentage ?? p.discountPolicySnapshot?.directDiscountPercentage,
        0
      ),
      levels: levels.map(level => ({
        levelName: level.levelName,
        discountPercentage: toDiscountRate(level.discountPercentage, 0),
        description: level.description || ''
      })),
      masterDiscountCap: discount.masterDiscountCap
        ?? p.discountPolicySnapshot?.masterDiscountCap
        ?? null,
      combinedLevelDiscountCap: discount.combinedLevelDiscountCap
        ?? p.discountPolicySnapshot?.combinedLevelDiscountCap
        ?? discount.maxDiscountPercentage
        ?? null,
      selectedLevel: resolvedLevel
    } : null

    return {
      product: p.productId,
      quantity: parseInt(p.quantity),
      unitPrice: parseFloat(p.unitPrice),
      gst: parseFloat(p.gst),
      gstAmount: p.gstAmount,
      discountPercentage: p.discountPercentage || 0,
      discountAmount: p.discountAmount || 0,
      appliedDiscount,
      selectedDiscountLevel: resolvedLevel,
      selectedDiscountLevels: p.selectedDiscountLevels || [],
      manualDiscountLevels: p.manualDiscountLevels || {},
      // Dealer extra is server-owned and resolved from the authoritative Product
      // hierarchy; omitting it prevents stale client previews from blocking saves.
      promisedEffectiveDiscountPercentage: p.promisedEffectiveDiscountPercentage ?? null,
      requiredSequentialStageRatePercentage: p.requiredSequentialStageRatePercentage ?? null,
      effectiveDiscountPercentage: p.effectiveDiscountPercentage ?? 0,
      masterDiscountCapApplied: p.masterDiscountCapApplied === true,
      combinedLevelDiscountCapApplied: p.combinedLevelDiscountCapApplied === true,
      levelDiscountTotalPercentage: p.levelDiscountTotalPercentage ?? getSelectedLevelRateTotal(p),
      discountFamilyKey: p.discountFamilyKey || null,
      discountPolicySnapshot: p.discountPolicySnapshot || null,
      discountPermissionSnapshot: p.discountPermissionSnapshot || null,
      baseSubcategoryId: p.baseSubcategoryId || null,
      subcategoryId: p.subcategoryId || null,
      totalPrice: p.totalPrice,
      productCode: p.productCode,
      productName: p.productName,
      HSNCode: p.HSNCode,
      internalRate: p.internalRate || null,
      salesType: p.salesType,
      productType: p.productType,
      unit: p.unit || '',
      alternateUnit: p.alternateUnit || '',
      alternateUnitQuantity: p.alternateUnitQuantity || null,
      warehouse: p.warehouse,
      warehouseName: p.warehouseName,
      isSchemeFreeItem: Boolean(p.isSchemeFreeItem),
      schemeCode: p.schemeCode || null
    }
  }

  /**
   * Does this slab reward actually give the dealer anything?
   *
   * The engine's `eligible` flag only means "a slab matched". The recommended
   * scheme layout starts the first rung at 0 with a zero reward (so a small
   * order earns nothing), which makes `eligible` true the moment the scope
   * matches — so judging the badge on `eligible` would label every scheme
   * "Eligible" even when it pays nothing. Judge on the reward instead.
   *
   * Declared ABOVE its first use: `const` is not hoisted, so calling this from
   * a useMemo or a useEffect dependency array defined earlier in the body throws
   * a TDZ ReferenceError ("Cannot access before initialization") — a crash the
   * linter does not catch by default.
   */
  const rewardPays = (reward) => Boolean(reward) && (
    Number(reward.points) > 0 ||
    Number(reward.freeItemQuantity) > 0 ||
    Number(reward.percentage) > 0 ||
    Number(reward.amount) > 0 ||
    Boolean(reward.giftName)
  )

  /**
   * The ticked schemes, shaped for the API. An empty array is meaningful: it
   * tells the backend the salesman looked and chose to give nothing, which is
   * different from never having been asked.
   *
   * Declared here (above the credit-preview effect) because that effect lists it
   * in its dependency array, which React evaluates DURING render — before this
   * point in the body.
   */
  const appliedSchemesPayload = useMemo(
    () => eligibleSchemes
      .filter((s) => selectedSchemeIds.includes(s.schemeId))
      .map((s) => ({
        schemeId: s.schemeId,
        schemeCode: s.schemeCode || "",
        schemeName: s.schemeName || "",
        eligibleAtOrder: rewardPays(s.achievedSlab?.reward),
        freeItemAction: freeItemChoices[s.schemeId] || 'later'
      })),
    [eligibleSchemes, selectedSchemeIds, freeItemChoices]
  )

  // Debounced server-authoritative preview for the complete form. This is also
  // used for mixed Regular/CD forms; the server decides line eligibility.
  useEffect(() => {
    const hasFormPermission = modalType === 'add' ? canCreateSalesOrders : canUpdateSalesOrders
    if (!hasFormPermission || !showModal || !formData.dealer || formData.products.length === 0) {
      invalidateCreditPreview()
      return
    }

    const hasValidLines = formData.products.every(product => {
      const productId = product.productId?._id || product.productId
      return Boolean(productId) && Number(product.quantity) > 0 && Number(product.unitPrice) >= 0
    })
    if (!hasValidLines) {
      invalidateCreditPreview()
      return
    }

    const requestGeneration = ++creditPreviewRequestRef.current
    setCreditPreview({ loading: true, error: '', creditStatus: null, lines: [] })
    const timer = setTimeout(async () => {
      try {
        const payload = {
          dealer: formData.dealer,
          products: formData.products.map(mapProductForApi),
          // Products covered by an applied scheme lose the dealer-extra discount,
          // so the preview must know the same gate the save will use — otherwise
          // the previewed credit amount would exceed the saved one.
          ...(schemePreviewReady ? { appliedSchemes: appliedSchemesPayload } : {})
        }
        if (modalType === 'edit' && selectedOrder?._id) {
          payload.excludeSalesOrderId = selectedOrder._id
        }
        const response = await apiService.previewSalesOrderCredit(payload)
        if (creditPreviewRequestRef.current !== requestGeneration) return
        if (!response.success || !response.creditStatus) {
          throw new Error(response.message || 'Credit preview did not return a valid result')
        }
        const previewError = response.creditStatus.limitConfigured === false
          ? 'Dealer credit limit is not configured. Update Dealer Master before saving this order.'
          : ''
        setCreditPreview({
          loading: false,
          error: previewError,
          creditStatus: response.creditStatus,
          lines: response.lines || []
        })
      } catch (previewError) {
        if (creditPreviewRequestRef.current !== requestGeneration) return
        setCreditPreview({
          loading: false,
          error: previewError.data?.message || previewError.message || 'Unable to calculate the server credit preview.',
          creditStatus: null,
          lines: []
        })
      }
    }, 400)

    return () => {
      clearTimeout(timer)
      if (creditPreviewRequestRef.current === requestGeneration) {
        creditPreviewRequestRef.current += 1
      }
    }
  }, [showModal, formData.dealer, formData.products, modalType, selectedOrder?._id, canCreateSalesOrders, canUpdateSalesOrders, invalidateCreditPreview, appliedSchemesPayload, schemePreviewReady])

  // Calculate order totals — unitPrice IS MRP (GST inclusive)
  const calculateOrderTotals = () => {
    const grossAmount = formData.products.reduce((sum, product) =>
      sum + (product.quantity * product.unitPrice), 0
    )
    const totalDiscount = formData.products.reduce((sum, product) =>
      sum + (product.discountAmount || 0), 0
    )
    // GST is reverse-calculated for display (already included in MRP)
    const totalGst = formData.products.reduce((sum, product) => sum + (product.gstAmount || 0), 0)
    // totalAmount = grossAmount - discount (GST already in MRP, don't add)
    const totalAmount = grossAmount - totalDiscount

    return { grossAmount, totalDiscount, totalGst, totalAmount }
  }

  // Handle refresh - only reload sales orders, not master data
  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await loadSalesOrders(currentPage)
    } catch (error) {
      console.error("Error refreshing data:", error)
      setError("Error refreshing data: " + error.message)
    } finally {
      setRefreshing(false)
    }
  }

  // Handle reset all filters
  const handleResetFilters = () => {
    setSearchTerm("")
    setSelectedDealerFilter("")
    setSelectedProductFilter("")
    setSelectedStatusFilter("All")
    setDealerFilterSearch("")
    setProductFilterSearch("")
    setShowDealerFilterDropdown(false)
    setShowProductFilterDropdown(false)
    // Reset advanced filters
    setDateRangeFilter("all")
    setCustomDateRange({ startDate: "", endDate: "" })
    setExpiredFilter("all")
    setOrderTypeFilter("all")
    setWarehouseFilter("")
    setRegionFilter("")
    setDealerTypeFilter("")
    setcreditDaysFilter("all")
    setAmountRangeFilter({ min: "", max: "" })
    // Reset advanced filter searches
    setWarehouseFilterSearch("")
    setRegionFilterSearch("")
    setDealerTypeFilterSearch("")
    setShowWarehouseFilterDropdown(false)
    setShowRegionFilterDropdown(false)
    setShowDealerTypeFilterDropdown(false)
    setCurrentPage(1)
    // Filters will trigger loadSalesOrders automatically via useEffect
  }

  /**
   * Lines sent to the scheme preview.
   *
   * Mirrors the shape the backend builds from a saved order. The scope matcher
   * compares `brandId` / `categoryId` / `subcategoryId`, so those are resolved
   * here from whichever form the product row carries (populated object, id
   * string, or a flat field) — otherwise every scoped scheme would look like a
   * non-match and the panel would come back empty.
   */
  const buildSchemePreviewLines = useCallback((products = []) =>
    products
      .filter((p) => !p.isSchemeFreeItem)
      .map((p) => ({
        productId: p.productId || p.product?._id || p.product || p._id,
        brandId: p.brand?._id || p.brandId || (typeof p.brand === "string" ? p.brand : null),
        categoryId: p.category?._id || p.categoryId || (typeof p.category === "string" ? p.category : null),
        subcategoryId: p.subcategory?._id || p.subcategoryId || (typeof p.subcategory === "string" ? p.subcategory : null),
        productCode: p.productCode || p.code || "",
        productName: p.productName || p.name || p.itemName || "",
        salesType: p.salesType || formData.salesType || "",
        quantity: Number(p.quantity) || 0,
        unitPrice: Number(p.unitPrice) || 0
      })), [formData.salesType])

  // Identity of the current basket. Quantity edits change this, so the preview
  // re-runs when the order actually changes and not on unrelated re-renders.
  const schemePreviewKey = useMemo(
    () => (formData.products || [])
      .filter((p) => !p.isSchemeFreeItem)
      .map((p) => `${p.productId || p.product?._id || p.product || p._id}:${Number(p.quantity) || 0}`)
      .join("|"),
    [formData.products]
  )

  /**
   * Fetch the schemes relevant to the current basket.
   *
   * Returns every scheme the order touches — qualified or still in progress —
   * so the salesman can opt into a cumulative offer before it completes.
   */
  useEffect(() => {
    const dealerId = typeof formData.dealer === "object" ? formData.dealer?._id : formData.dealer

    if (!showModal || !dealerId || !schemePreviewKey) {
      setEligibleSchemes([])
      setSelectedSchemeIds([])
      setFreeItemChoices({})
      setSchemePreviewError("")
      setSchemePreviewReady(false)
      return undefined
    }

    // The basket changed, so the previous answer no longer applies. Drop the
    // ready flag until the new preview lands — otherwise a save during the
    // debounce window would submit a stale selection.
    setSchemePreviewReady(false)

    let cancelled = false
    // Debounced: quantity edits fire this on every keystroke.
    const timer = setTimeout(async () => {
      setSchemePreviewLoading(true)
      setSchemePreviewError("")
      try {
        const res = await apiService.previewSchemes({
          dealerId,
          lines: buildSchemePreviewLines(formData.products)
        })
        if (cancelled) return
        // The shared axios instance already unwraps `response.data`, so `res` IS
        // the payload. Read tolerantly rather than reaching past it.
        const root = res?.data ?? res ?? {}
        const payload = root?.data ?? root
        const schemes = Array.isArray(payload?.schemes) ? payload.schemes : []
        setEligibleSchemes(schemes)
        // Keep ticks that are still on offer, drop the ones that fell away.
        setSelectedSchemeIds((prev) => prev.filter((id) => schemes.some((s) => s.schemeId === id)))
        setSchemePreviewReady(true)
      } catch (err) {
        if (cancelled) return
        console.error("Scheme preview failed:", err)
        setEligibleSchemes([])
        // Leave `schemePreviewReady` false: the order will be saved WITHOUT a
        // gate, so the dealer keeps the scheme credit they would have had
        // before this feature existed. A failed lookup must never cost them.
        setSchemePreviewError("Could not check schemes — this order will still count normally.")
      } finally {
        if (!cancelled) setSchemePreviewLoading(false)
      }
    }, 450)

    return () => { cancelled = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showModal, formData.dealer, schemePreviewKey, buildSchemePreviewLines])

  /** Toggle one scheme on/off for this order. */
  const toggleSchemeSelection = (schemeId) => {
    setSelectedSchemeIds((prev) => {
      const willBeSelected = !prev.includes(schemeId);
      if (!willBeSelected) {
        const scheme = eligibleSchemes.find((s) => s.schemeId === schemeId);
        if (scheme) {
          setFormData((fPrev) => ({
            ...fPrev,
            products: fPrev.products.filter((p) => !(p.isSchemeFreeItem && p.schemeCode === scheme.schemeCode))
          }));
        }
        setFreeItemChoices((cPrev) => ({ ...cPrev, [schemeId]: 'later' }));
        return prev.filter((id) => id !== schemeId);
      }
      return [...prev, schemeId];
    });
  };

  /** Handle user selecting to add free item now or later */
  const handleFreeItemChoice = (scheme, choice) => {
    if (choice === 'now') {
      const freeItemInfo = scheme.achievedSlab?.freeItem
        || (scheme.productSlabs || []).find((p) => p.achievedSlab?.reward?.type === 'freeItem')?.achievedSlab?.freeItem
        || {};
      const reward = scheme.achievedSlab?.reward
        || (scheme.productSlabs || []).find((p) => p.achievedSlab?.reward?.type === 'freeItem')?.achievedSlab?.reward
        || {};
      const freeQty = Number(reward.freeItemQuantity || 1);

      // The inserted line must reference a REAL product id. Posting a placeholder
      // string would fail ObjectId casting on save and take the whole order down
      // with a cryptic error, so prefer the engine's resolved product, then any
      // qualifying product, then whatever is already in the basket.
      const resolvedFreeProductId = freeItemInfo.productId
        || scheme.matchingProductIds?.[0]
        || formData.products.find((p) => !p.isSchemeFreeItem)?.productId
        || null;
      if (!resolvedFreeProductId) {
        setError("Could not resolve the free product for this scheme. Please add a product to the order first.");
        return;
      }

      // Only commit the choice once the line can actually be added. Recording
      // 'now' with no free item would make invoice approval mark the reward as
      // Given without anything having been given.
      setFreeItemChoices((prev) => ({ ...prev, [scheme.schemeId]: choice }));

      // Default warehouse from existing products or first warehouse
      const existingWh = formData.products.find((p) => p.warehouse)?.warehouse;
      const existingWhName = formData.products.find((p) => p.warehouse)?.warehouseName;
      const defaultWh = warehouses.find((w) => w.isDefault) || warehouses[0];
      const fallbackWh = defaultWh?._id;
      const fallbackWhName = defaultWh?.name || '';

      const wh = existingWh || fallbackWh || '';
      const whName = existingWhName || fallbackWhName;

      setFormData((prev) => {
        const existingIdx = prev.products.findIndex((p) => p.isSchemeFreeItem && p.schemeCode === scheme.schemeCode);
        if (existingIdx >= 0) {
          return {
            ...prev,
            products: prev.products.map((p, idx) => idx === existingIdx ? { ...p, quantity: freeQty } : p)
          };
        }

        const freeLine = recalculateProductDiscount({
          productId: resolvedFreeProductId,
          productName: freeItemInfo.productName || `${scheme.schemeCode} Free Item`,
          productCode: freeItemInfo.productCode || '',
          quantity: freeQty,
          unitPrice: 0,
          mrp: 0,
          gst: 0,
          gstAmount: 0,
          discountPercentage: 0,
          discountAmount: 0,
          totalPrice: 0,
          salesType: formData.salesType || 'Regular Sale',
          productType: 'Regular Product',
          warehouse: wh,
          warehouseName: whName,
          isSchemeFreeItem: true,
          schemeCode: scheme.schemeCode
        });

        return {
          ...prev,
          products: [...prev.products, freeLine]
        };
      });
    } else {
      // 'later' -> remove free item line from order
      setFreeItemChoices((prev) => ({ ...prev, [scheme.schemeId]: choice }));
      setFormData((prev) => ({
        ...prev,
        products: prev.products.filter((p) => !(p.isSchemeFreeItem && p.schemeCode === scheme.schemeCode))
      }));
    }
  };

  /** One-line description of a slab reward, for the panel. */
  const describeSlabReward = (reward) => {
    if (!reward) return ""
    const parts = []
    if (Number(reward.points) > 0) parts.push(`${reward.points} points`)
    if (Number(reward.freeItemQuantity) > 0) parts.push(`${reward.freeItemQuantity} free item(s)`)
    if (Number(reward.percentage) > 0) parts.push(`${reward.percentage}%`)
    if (Number(reward.amount) > 0) parts.push(`₹${Number(reward.amount).toLocaleString("en-IN")}`)
    if (reward.giftName) parts.push(reward.giftName)
    return parts.join(" + ")
  }

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault()

    const hasOperationPermission = modalType === 'add' ? canCreateSalesOrders : canUpdateSalesOrders
    if (!hasOperationPermission) {
      showDashboardAlert(`You do not have permission to ${modalType === 'add' ? 'create' : 'update'} Sales Orders.`)
      return
    }

    if (!modalDataReady) {
      showDashboardAlert(modalDataError || 'Live product and stock data is still loading. Please wait before saving the order.')
      return
    }

    const withExplicitDiscountRepricing = (updateData) => (
      modalType === 'edit' && shouldRepriceSalesOrderDiscounts(selectedOrder, updateData)
        ? { ...updateData, repriceDiscounts: true }
        : updateData
    )
    const getEditableFormData = () => {
      const editableFormData = { ...formData }
      delete editableFormData.status
      delete editableFormData.creditAmount
      return editableFormData
    }

    // Prevent multiple submissions
    if (submitting) {
      return
    }

    try {
      setSubmitting(true)

      if (!formData.dealer) {
        showDashboardAlert("Please select a dealer")
        setSubmitting(false)
        return
      }

      // The debounced server preview below is the only frontend credit decision.
      // The backend rechecks the same rules during save and remains authoritative.
      // Additional validation for edit mode - ensure selectedOrder is properly loaded
      if (modalType === 'edit' && !selectedOrder) {
        console.error('❌ Edit mode but selectedOrder is not available')
        showDashboardAlert('Error: Order data not properly loaded. Please close and try again.')
        setSubmitting(false)
        return
      }

      if (formData.products.length === 0) {
        showDashboardAlert("Please add at least one product")
        setSubmitting(false)
        return
      }

      if (creditPreview.loading) {
        showDashboardAlert('The server credit preview is still loading. Please wait before saving.')
        setSubmitting(false)
        return
      }
      if (creditPreview.error || !creditPreview.creditStatus) {
        showDashboardAlert(creditPreview.error || 'A valid server credit preview is required before saving this order.')
        setSubmitting(false)
        return
      }
      if (creditPreview.creditStatus.limitConfigured === false) {
        showDashboardAlert('Dealer credit limit is not configured. Update Dealer Master before saving this order.')
        setSubmitting(false)
        return
      }
      if (creditPreview.creditStatus.canCreateOrder === false || Number(creditPreview.creditStatus.overdueAmount || 0) > 0) {
        showDashboardAlert(creditPreview.creditStatus.blockReason || 'Cannot save this order while dealer payments are overdue.')
        setSubmitting(false)
        return
      }

      // Comprehensive input validation
      const validationErrors = []

      // Validate order date
      if (!formData.orderDate) {
        validationErrors.push("Order date is required")
      }

      // Validate products
      for (let i = 0; i < formData.products.length; i++) {
        const product = formData.products[i]
        const productNum = i + 1

        // Validate quantity
        if (!product.quantity || product.quantity <= 0) {
          validationErrors.push(`Product ${productNum} (${product.productName}): Quantity must be greater than 0`)
        }

        if (product.quantity > 999999) {
          validationErrors.push(`Product ${productNum} (${product.productName}): Quantity cannot exceed 999,999`)
        }

        // Validate unit price
        if (product.unitPrice < 0) {
          validationErrors.push(`Product ${productNum} (${product.productName}): Unit price cannot be negative`)
        }

        // Validate GST
        if (product.gst < 0 || product.gst > 100) {
          validationErrors.push(`Product ${productNum} (${product.productName}): GST must be between 0 and 100`)
        }

        // Validate warehouse
        if (!product.warehouse) {
          validationErrors.push(`Product ${productNum} (${product.productName}): Warehouse is required`)
        }

        const discountPreview = recalculateProductDiscount(product)
        const masterCap = getMasterDiscountCap(product)
        if (hasMappingDrivenDiscount(product, discountPreview.effectiveDiscountPercentage)) {
          if (masterCap === null) {
            validationErrors.push(
              `Product ${productNum} (${product.productName}): Mapping-driven discount requires a Master Effective Discount Cap`
            )
          } else if (discountPreview.effectiveDiscountPercentage > masterCap + 0.000001) {
            validationErrors.push(
              `Product ${productNum} (${product.productName}): Effective discount ${discountPreview.effectiveDiscountPercentage.toFixed(2)}% exceeds Mapping Master Cap ${masterCap}%`
            )
          }
        }

      }

      // Validate dates for edit mode
      if (modalType === 'edit') {
        const orderDate = new Date(formData.orderDate)

        if (formData.deliveryDate) {
          const deliveryDate = new Date(formData.deliveryDate)
          if (deliveryDate < orderDate) {
            validationErrors.push("Delivery date cannot be before order date")
          }
        }

        if (formData.dueDate) {
          const dueDate = new Date(formData.dueDate)
          if (dueDate < orderDate) {
            validationErrors.push("Due date cannot be before order date")
          }
        }

        if (formData.expiryDate) {
          const expiryDate = new Date(formData.expiryDate)
          const now = new Date()
          if (expiryDate < now) {
            validationErrors.push("Expiry date cannot be in the past")
          }
        }
      }

      // Show validation errors
      if (validationErrors.length > 0) {
        showDashboardAlert("⚠️ Validation Errors:\n\n" + validationErrors.join("\n"))
        setSubmitting(false)
        return
      }

      // Skip stock validation if cancelling or rejecting order
      const isCancellingOrRejecting = modalType === 'edit' &&
                                       formData.status &&
                                       (formData.status === 'Cancelled' || formData.status === 'Rejected');

      if (isCancellingOrRejecting) {
        // Skip all stock validation and go directly to update
        const orderData = {
          ...getEditableFormData(),
          region: formData.region && formData.region !== '' ? formData.region : undefined,
          type: formData.type || 'Independent Sales Order',
          creditDays: parseInt(formData.creditDays) || 0,
          products: formData.products.map(p => mapProductForApi(p))
        };

        const response = await apiService.updateSalesOrder(selectedOrder._id, withExplicitDiscountRepricing(orderData));

        if (response.success || response.data?.success) {
          invalidateDealerFamilyHistory(formData.dealer)
          showDashboardAlert(`Order ${formData.status.toLowerCase()} successfully!`);
          await loadSalesOrders();
          setShowModal(false);
          resetForm();
        } else {
          showDashboardAlert(response.message || response.data?.message || `Failed to ${formData.status.toLowerCase()} order`);
        }

        setSubmitting(false);
        return;
      }

      // Validate that all products have warehouse selected
      // Skip for out-of-stock orders — their products intentionally have no warehouse yet
      // Detect out-of-stock: either the flag is set OR any product has no real warehouse
      const hasNoStockProducts = formData.products.some(p => !p.warehouse || p.warehouseName === 'No Stock' || p.warehouse === 'No Stock')
      const isOutOfStockEdit = modalType === "edit" && (selectedOrder?.isOutOfStock || hasNoStockProducts);
      if (!isOutOfStockEdit) {
        for (const product of formData.products) {
          if (!product.warehouse) {
            showDashboardAlert(`Please select warehouse for ${product.productName}`)
            setSubmitting(false)
            return
          }
        }
      }

      // Validate stock availability and categorize products
      // Skip entirely for out-of-stock order edits — stock is not expected
      const productsWithStock = []
      const productsWithPartialStock = []
      const productsWithoutStock = []

      if (isOutOfStockEdit) {
        // Out-of-stock order edit: treat all products as "with stock" to skip the 3-option prompt
        formData.products.forEach(p => productsWithStock.push({ ...p }))
      } else {
      for (const product of formData.products) {
        const availableWarehouses = getAvailableWarehouses(
          typeof product.productId === 'object'
            ? (product.productId._id || product.productId)?.toString()
            : product.productId?.toString() || String(product.productId),
          product.warehouse
        );

        const selectedWarehouse = availableWarehouses.find(w =>
          w._id?.toString() === product.warehouse?.toString()
        );

        if (!selectedWarehouse) {
          showDashboardAlert(`Warehouse not found for ${product.productName}`)
          setSubmitting(false)
          return
        }

        const availableStock = selectedWarehouse.stock || 0;
        const requestedQuantity = product.quantity;

        if (availableStock === 0) {
          productsWithoutStock.push({
            ...product,
            availableStock: 0,
            requestedQuantity: requestedQuantity,
            shortfall: requestedQuantity
          })
        } else if (availableStock < requestedQuantity) {
          productsWithPartialStock.push({
            product: product,
            availableStock: availableStock,
            requestedQuantity: requestedQuantity,
            shortfall: requestedQuantity - availableStock
          })
        } else {
          productsWithStock.push({
            ...product,
            availableStock: availableStock,
            requestedQuantity: requestedQuantity
          })
        }
      }
      } // end !isOutOfStockEdit stock check

      // Determine order splitting strategy
      // ONLY split for NEW orders, NOT for editing existing orders
      const needsStockSplit = modalType === "add" && (productsWithoutStock.length > 0 || productsWithPartialStock.length > 0)

      // For EDIT mode: Check if there's insufficient stock and give user options
      if (modalType === "edit" && (productsWithoutStock.length > 0 || productsWithPartialStock.length > 0)) {
        // Build warning message
        let warningMessage = '⚠️ INSUFFICIENT STOCK DETECTED\n\n'
        warningMessage += 'You are trying to increase quantities beyond available stock:\n\n'

        if (productsWithPartialStock.length > 0) {
          warningMessage += '⚠️ Products with partial stock:\n'
          productsWithPartialStock.forEach(item => {
            warningMessage += `   • ${item.product.productName}: Need ${item.requestedQuantity}, Available ${item.availableStock}, Short ${item.shortfall}\n`
          })
        }

        if (productsWithoutStock.length > 0) {
          warningMessage += '\n❌ Products with no stock:\n'
          productsWithoutStock.forEach(product => {
            warningMessage += `   • ${product.productName}: Need ${product.quantity}, Available 0\n`
          })
        }

        warningMessage += '\n\nWhat would you like to do?\n\n'
        warningMessage += '1️⃣ CANCEL - Cancel this edit and keep original order\n'
        warningMessage += '2️⃣ UPDATE WITH AVAILABLE STOCK - Update order with only available quantities\n'
        warningMessage += '3️⃣ SPLIT ORDER - Update with available stock + Create new out-of-stock order for shortage\n\n'
        warningMessage += 'Enter 1, 2, or 3:'

        const userChoice = prompt(warningMessage)

        if (userChoice === '1' || userChoice === null) {
          // Option 1: Cancel
          setSubmitting(false)
          return
        } else if (userChoice === '2') {
          // Option 2: Update with available stock only

          // Update formData.products to use only available quantities
          const updatedProducts = formData.products.map(p => {
            const pId = (p.productId?._id || p.productId)?.toString()
            // Find if this product has stock issues
            const partialStockItem = productsWithPartialStock.find(item => {
              const itemId = (item.product?.productId?._id || item.product?.productId)?.toString()
              return itemId === pId
            })
            const noStockItem = productsWithoutStock.find(item => {
              const itemId = (item.productId?._id || item.productId)?.toString()
              return itemId === pId
            })

            if (partialStockItem) {
              // Use available stock quantity
              return {
                ...p,
                quantity: partialStockItem.availableStock
              }
            } else if (noStockItem) {
              // Remove products with no stock
              return null
            }
            return p
          }).filter(p => p !== null) // Remove null entries

          // Guard: if all products were removed, nothing to update
          if (updatedProducts.length === 0) {
            showDashboardAlert('❌ No products have available stock. Cannot update order with zero products.\n\nUse option 3 to create an out-of-stock order instead.')
            setSubmitting(false)
            return
          }

          // Create updated formData object (no direct mutation)
          const updatedFormData = {
            ...formData,
            products: updatedProducts
          }

          // Recalculate totals using updated products (including discounts)
          // unitPrice IS MRP (GST inclusive) — reverse-calculate GST, never add on top
          const recalculatedTotals = updatedProducts.reduce((totals, p) => {
            const baseAmount = p.quantity * p.unitPrice
            const discountAmt = p.discountAmount || 0
            const discountedBase = baseAmount - discountAmt
            const gstAmount = (p.gst || 0) > 0
              ? (discountedBase - discountedBase / (1 + (p.gst || 0) / 100))
              : 0
            const totalPrice = discountedBase

            return {
              grossAmount: totals.grossAmount + baseAmount,
              totalDiscount: totals.totalDiscount + discountAmt,
              totalGst: totals.totalGst + gstAmount,
              totalAmount: totals.totalAmount + totalPrice
            }
          }, { grossAmount: 0, totalDiscount: 0, totalGst: 0, totalAmount: 0 })


          const orderData = {
            ...updatedFormData,
            // Strip empty region to avoid ObjectId cast error
            region: updatedFormData.region && updatedFormData.region !== '' ? updatedFormData.region : undefined,
            type: updatedFormData.type || 'Independent Sales Order',
            creditDays: parseInt(updatedFormData.creditDays) || 0,
            grossAmount: recalculatedTotals.grossAmount,
            totalGst: recalculatedTotals.totalGst,
            totalAmount: recalculatedTotals.totalAmount, // already net of discounts
            products: updatedProducts.map(p => mapProductForApi(p))
          }

          // Update the order
          const response = await apiService.updateSalesOrder(selectedOrder._id, withExplicitDiscountRepricing(orderData))

          if (response.success || response.data?.success) {
            invalidateDealerFamilyHistory(formData.dealer)
            const updatedOrder = response.salesOrder || response.data?.salesOrder
            // Check if approval was reset (amount increased after previous approval)
            const approvalWasReset = selectedOrder?.creditOverlimit?.approvedBy && !updatedOrder?.creditOverlimit?.approvedBy
            if (approvalWasReset) {
              showDashboardAlert(`⚠️ APPROVAL RESET — NEW APPROVAL REQUIRED\n\nThe order amount increased. The previous Super Admin approval is no longer valid.\n\nOrder status has been reset to "Pending" and requires NEW Super Admin approval before it can be confirmed.`)
            } else if (updatedOrder?.creditOverlimit?.isOverlimit && updatedOrder?.status === 'Pending') {
              showDashboardAlert(`⚠️ Credit Limit Exceeded!\n\nThe updated order amount exceeds the dealer's credit limit by ₹${(updatedOrder.creditOverlimit.overlimitAmount || 0).toLocaleString()}.\n\nOrder status has been reset to "Pending" and requires Super Admin approval before it can be confirmed.`)
            } else {
              showDashboardAlert('✅ Order updated with available stock quantities!')
            }
            setShowModal(false)
            resetForm()
            await loadSalesOrders(currentPage)
          } else {
            showDashboardAlert('Error: ' + (response.message || 'Failed to update order'))
          }

          setSubmitting(false)
          return

        } else if (userChoice === '3') {
          // Option 3: Split - Update with available stock + Create out-of-stock order

          // Prepare products for updated order (with available stock)
          const inStockProducts = []
          const outOfStockProducts = []

          formData.products.forEach(p => {
            const pId = (p.productId?._id || p.productId)?.toString()
            const partialStockItem = productsWithPartialStock.find(item => {
              const itemId = (item.product?.productId?._id || item.product?.productId)?.toString()
              return itemId === pId
            })
            const noStockItem = productsWithoutStock.find(item => {
              const itemId = (item.productId?._id || item.productId)?.toString()
              return itemId === pId
            })

            if (partialStockItem) {
              // Add available quantity to in-stock order
              inStockProducts.push({
                ...p,
                quantity: partialStockItem.availableStock
              })
              // Add shortage to out-of-stock order
              outOfStockProducts.push({
                ...p,
                quantity: partialStockItem.shortfall
              })
            } else if (noStockItem) {
              // Add entire quantity to out-of-stock order
              outOfStockProducts.push(p)
            } else {
              // Full stock available
              inStockProducts.push(p)
            }
          })

          // Update existing order with available stock
          if (inStockProducts.length > 0) {
            const inStockTotals = calculateOrderTotalsForProducts(inStockProducts)

            const updateOrderData = {
              ...formData,
              creditDays: parseInt(formData.creditDays) || 0,
              grossAmount: inStockTotals.grossAmount,
              totalGst: inStockTotals.totalGst,
              totalAmount: inStockTotals.totalAmount,
              products: inStockProducts.map(p => mapProductForApi(p))
            }

            const updateResponse = await apiService.updateSalesOrder(selectedOrder._id, withExplicitDiscountRepricing(updateOrderData))

            if (!updateResponse.success && !updateResponse.data?.success) {
              showDashboardAlert('Error updating order: ' + (updateResponse.message || 'Failed to update'))
              setSubmitting(false)
              return
            }

            invalidateDealerFamilyHistory(formData.dealer)

            // Check if status was reset to Pending due to credit limit
            const updatedOrder = updateResponse.salesOrder || updateResponse.data?.salesOrder
            if (updatedOrder?.creditOverlimit?.isOverlimit && updatedOrder?.status === 'Pending') {
              showDashboardAlert(`⚠️ Credit Limit Exceeded!\n\nThe updated order amount exceeds the dealer's credit limit by ₹${(updatedOrder.creditOverlimit.overlimitAmount || 0).toLocaleString()}.\n\nOrder status has been reset to "Pending" and requires Super Admin approval before it can be confirmed.`)
            }
          }

          // Create new out-of-stock order for shortage
          if (outOfStockProducts.length > 0) {
            const outOfStockTotals = calculateOrderTotalsForProducts(outOfStockProducts)

            const newOrderData = {
              dealer: formData.dealer,
              region: typeof formData.region === 'object' ? formData.region._id : formData.region,
              pinCode: formData.pinCode,
              orderDate: formData.orderDate,
              deliveryDate: formData.deliveryDate,
              creditDays: parseInt(formData.creditDays) || 0,
              dueDate: formData.orderDate ? calculateDueDate(formData.orderDate, parseInt(formData.creditDays) || 0) : "",
              type: formData.type,
              salesType: formData.salesType || 'Regular Sale',
              remarks: `${formData.remarks || ''} [OUT-OF-STOCK - Split from ${selectedOrder.orderNumber}]`.trim(),
              status: 'Pending',
              isOutOfStock: true,
              grossAmount: outOfStockTotals.grossAmount,
              totalGst: outOfStockTotals.totalGst,
              totalAmount: outOfStockTotals.totalAmount,
              products: outOfStockProducts.map(p => {
                const defaultWh = warehouses.find((w) => w.isDefault) || (warehouses.length === 1 ? warehouses[0] : null);
                const mapped = mapProductForApi(p);
                return {
                  ...mapped,
                  warehouse: mapped.warehouse || defaultWh?._id || null,
                  warehouseName: mapped.warehouseName || defaultWh?.name || 'No Stock'
                };
              }),
              // Only sent once the preview actually answered. An empty array
              // means "give nothing", so sending it while the check is still
              // running (or failed) would silently strip the order's schemes.
              ...(schemePreviewReady ? { appliedSchemes: appliedSchemesPayload } : {})
            }

            const createResponse = await apiService.createSalesOrder(newOrderData)

            if (!createResponse.success && !createResponse.data?.success) {
              showDashboardAlert('Error creating out-of-stock order: ' + (createResponse.message || 'Failed to create'))
              setSubmitting(false)
              return
            }

            const newOrderNumber = createResponse.data?.salesOrder?.orderNumber || createResponse.salesOrder?.orderNumber

            setShowModal(false)
            resetForm()
            await loadSalesOrders(currentPage)
            showDashboardAlert(`✅ Orders split successfully!\n\n📦 Updated: ${selectedOrder.orderNumber} (with available stock)\n⏳ Created: ${newOrderNumber} (out-of-stock)`)
          } else {
            setShowModal(false)
            resetForm()
            await loadSalesOrders(currentPage)
            showDashboardAlert(`✅ Order ${selectedOrder.orderNumber} updated with available stock!`)
          }

          setSubmitting(false)
          return

        } else {
          // Invalid choice
          showDashboardAlert('Invalid choice. Please enter 1, 2, or 3.')
          setSubmitting(false)
          return
        }
      }

      if (needsStockSplit) {
        const confirmed = await requestCreateOrderConfirmation({
          kind: 'stockSplit',
          fullStockCount: productsWithStock.length,
          partialStockProducts: productsWithPartialStock.map(item => ({
            productName: item.product.productName,
            availableStock: item.availableStock,
            requestedQuantity: item.requestedQuantity
          })),
          noStockProducts: productsWithoutStock.map(item => ({
            productName: item.productName,
            requestedQuantity: item.requestedQuantity
          }))
        })

        if (!confirmed) {
          setSubmitting(false)
          return
        }

        // Prepare orders for splitting
        const ordersToCreate = []

        // Separate products by stock AND salesType
        const inStockRegular = []
        const inStockCD = []
        const outOfStockRegular = []
        const outOfStockCD = []

        // Process products with full stock
        productsWithStock.forEach(product => {
          if ((product.salesType || 'Regular Sale') === 'CD Sales') {
            inStockCD.push(product)
          } else {
            inStockRegular.push(product)
          }
        })

        // Process available quantities from partial stock products
        productsWithPartialStock.forEach(item => {
          const productWithAvailableQty = {
            ...item.product,
            quantity: item.availableStock,
            originalQuantity: item.requestedQuantity
          }

          if ((item.product.salesType || 'Regular Sale') === 'CD Sales') {
            inStockCD.push(productWithAvailableQty)
          } else {
            inStockRegular.push(productWithAvailableQty)
          }
        })

        // Process products with no stock
        productsWithoutStock.forEach(product => {
          if ((product.salesType || 'Regular Sale') === 'CD Sales') {
            outOfStockCD.push(product)
          } else {
            outOfStockRegular.push(product)
          }
        })

        // Process pending quantities from partial stock products
        productsWithPartialStock.forEach(item => {
          const productWithPendingQty = {
            ...item.product,
            quantity: item.shortfall,
            originalQuantity: item.requestedQuantity
          }

          if ((item.product.salesType || 'Regular Sale') === 'CD Sales') {
            outOfStockCD.push(productWithPendingQty)
          } else {
            outOfStockRegular.push(productWithPendingQty)
          }
        })

        // Create order configs for each combination
        if (inStockRegular.length > 0) {
          ordersToCreate.push({
            type: 'in-stock-regular',
            products: inStockRegular,
            status: 'Pending',
            isOutOfStock: false,
            salesType: 'Regular Sale'
          })
        }

        if (inStockCD.length > 0) {
          ordersToCreate.push({
            type: 'in-stock-cd',
            products: inStockCD,
            status: 'Pending',
            isOutOfStock: false,
            salesType: 'CD Sales'
          })
        }

        if (outOfStockRegular.length > 0) {
          ordersToCreate.push({
            type: 'out-of-stock-regular',
            products: outOfStockRegular,
            status: 'Pending',
            isOutOfStock: true,
            salesType: 'Regular Sale'
          })
        }

        if (outOfStockCD.length > 0) {
          ordersToCreate.push({
            type: 'out-of-stock-cd',
            products: outOfStockCD,
            status: 'Pending',
            isOutOfStock: true,
            salesType: 'CD Sales'
          })
        }

        // Create multiple orders
        const createdOrders = []

        for (const orderConfig of ordersToCreate) {
          const orderTotals = calculateOrderTotalsForProducts(orderConfig.products)

          const appropriateCreditDays = orderConfig.salesType === 'CD Sales'
            ? (selectedDealer?.creditDaysCD || selectedDealer?.creditDays || 0)
            : (selectedDealer?.creditDaysRegular || selectedDealer?.creditDays || 0);

          const orderData = {
            dealer: formData.dealer,
            ...(formData.region && formData.region !== '' && { region: typeof formData.region === 'object' ? formData.region._id : formData.region }),
            pinCode: formData.pinCode,
            orderDate: formData.orderDate,
            deliveryDate: formData.deliveryDate,
            creditDays: appropriateCreditDays,
            dueDate: formData.orderDate ? calculateDueDate(formData.orderDate, appropriateCreditDays) : "",
            type: formData.type || 'Independent Sales Order',
            salesType: orderConfig.salesType,
            remarks: `${formData.remarks || ''} [${orderConfig.isOutOfStock ? 'PENDING/NO-STOCK' : 'IN-STOCK'} - ${orderConfig.salesType === 'CD Sales' ? 'CD SALES' : 'REGULAR SALES'}]`.trim(),
            status: 'Pending',
            isOutOfStock: orderConfig.isOutOfStock,
            isCDSalesOrder: formData.isCDSalesOrder,
            grossAmount: orderTotals.grossAmount,
            totalGst: orderTotals.totalGst,
            totalAmount: orderTotals.totalAmount,
            products: orderConfig.products.map(p => mapProductForApi(p)),
            // Scheme opt-in, applied to every order the split produces. Omitted
            // unless the preview answered (see the safety note on
            // `schemePreviewReady`).
            ...(schemePreviewReady ? { appliedSchemes: appliedSchemesPayload } : {})
          }

          try {
            const response = await apiService.createSalesOrder(orderData)

            if (response.success || response.data?.success) {
              createdOrders.push({
                type: orderConfig.type,
                orderNumber: response.data?.salesOrder?.orderNumber || response.salesOrder?.orderNumber,
                response: response
              })
            } else {
              console.error('❌ Order creation failed:', response)
              throw new Error(`Failed to create ${orderConfig.type} order: ${response.message}`)
            }
          } catch (apiError) {
            console.error('❌ API Error Details:', {
              message: apiError.message,
              response: apiError.response?.data,
              status: apiError.response?.status,
              fullError: apiError,
              orderData: orderData
            })

            // Extract detailed error message
            let errorMsg = apiError.message;
            if (apiError.response?.data?.details) {
              errorMsg = 'Validation errors:\n' + apiError.response.data.details.map(d =>
                `${d.field}: ${d.message} (got: ${JSON.stringify(d.value)})`
              ).join('\n');
            } else if (apiError.response?.data?.errors) {
              errorMsg = apiError.response.data.errors.join(', ');
            } else if (apiError.response?.data?.message) {
              errorMsg = apiError.response.data.message;
            }

            throw new Error(`Failed to create ${orderConfig.type} order: ${errorMsg}`)
          }
        }

        invalidateDealerFamilyHistory(formData.dealer)

        // Close modal and reload
        // Capture requestId BEFORE resetForm() clears sessionStorage
        const multiPendingRequestId = sessionStorage.getItem('pendingRequestId')
        const multiPendingCompany   = localStorage.getItem('selectedCompany') || 'jain-impex'
        setShowModal(false)
        resetForm()
        if (currentPage === 1) {
          await loadSalesOrders(1)
        } else {
          setCurrentPage(1)
        }

        // ── Link all created SOs back to the Dealer Order Request ──────────
        try {
          const requestId = multiPendingRequestId
          const company   = multiPendingCompany
          if (requestId && createdOrders.length > 0) {
            for (const order of createdOrders) {
              const soId = order.response?.data?.salesOrder?._id || order.response?.salesOrder?._id
              if (soId) {
                await apiService.axios.patch(
                  `/dealer-order-requests/${requestId}/link-so?company=${company}`,
                  { salesOrderId: soId }
                )
              }
            }
            sessionStorage.removeItem('pendingRequestId')
          }
        } catch (linkErr) {
          console.warn('Could not link SOs to dealer order request (multi-order):', linkErr.message)
        }

        // Show success message with detailed breakdown
        let successMessage = '✅ ORDERS CREATED SUCCESSFULLY!\n\n'

        const orderTypeLabels = {
          'in-stock-regular': '📦 In-Stock Regular Sales',
          'in-stock-cd': '📦 In-Stock CD Sales',
          'out-of-stock-regular': '⏳ Pending Regular Sales (No Stock)',
          'out-of-stock-cd': '⏳ Pending CD Sales (No Stock)'
        }

        createdOrders.forEach(order => {
          const label = orderTypeLabels[order.type] || order.type
          successMessage += `${label}: ${order.orderNumber}\n`
        })

        successMessage += '\n📋 Orders have been automatically split based on:\n'
        successMessage += '• Stock availability (In-stock vs Out-of-stock)\n'
        successMessage += '• Sales type (Regular Sales vs CD Sales)'

        showDashboardAlert(successMessage)

      } else {
        // No stock issues - proceed with normal order creation
        const orderTotals = calculateOrderTotals()

        const orderData = {
          ...formData,
          // Strip empty region to avoid ObjectId cast error
          region: formData.region && formData.region !== '' ? formData.region : undefined,
          // Ensure type is always set
          type: formData.type || 'Independent Sales Order',
          creditDays: parseInt(formData.creditDays) || 0,
          grossAmount: orderTotals.grossAmount,
          totalGst: orderTotals.totalGst,
          totalAmount: orderTotals.totalAmount,
          isOutOfStock: modalType === "edit" ? isOutOfStockEdit : false,
          stockValidation: [],
          products: formData.products.map(p => mapProductForApi(p)),
          // Scheme opt-in from the eligibility panel. Sent only for NEW orders
          // (editing does not re-run the panel, so the original choice stays),
          // and only once the preview answered — otherwise the field is omitted
          // and the backend counts every matching scheme, as it always did.
          ...(modalType === "add" && schemePreviewReady ? { appliedSchemes: appliedSchemesPayload } : {})
        }

        // Every new Sales Order requires the same in-app confirmation.
        if (modalType === "add") {
          const hasRegular = selectedProductTypes.includes('Regular Sale')
          const hasCD = selectedProductTypes.includes('CD Sales')
          const confirmed = await requestCreateOrderConfirmation({
            kind: hasRegular && hasCD ? 'mixed' : 'single',
            hasRegular: hasRegular || !hasCD,
            hasCD,
            regularCreditDays: selectedDealer?.creditDaysRegular || selectedDealer?.creditDays || 0,
            cdCreditDays: selectedDealer?.creditDaysCD || selectedDealer?.creditDays || 0
          })

          if (!confirmed) {
            setSubmitting(false)
            return
          }
        }

        // One idempotency token per save attempt. It is reused if the previous
        // attempt ended in a TIMEOUT (the order may already exist), so a retry
        // cannot create a duplicate.
        if (!clientRequestIdRef.current) {
          clientRequestIdRef.current = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
            ? crypto.randomUUID()
            : `so-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
        }
        // Sent on create only — an update is already identified by its id.
        if (modalType === "add") {
          orderData.clientRequestId = clientRequestIdRef.current
        }

        let response
        if (modalType === "add") {
          // Use auto-split endpoint for new orders
          response = await apiService.createSalesOrderWithAutoSplit(orderData)
        } else {
          // Check if this is an out-of-stock order that needs warehouse assignment
          // Only use warehouse assignment endpoint if warehouses are NOT yet assigned
          const needsWarehouseAssignment = selectedOrder.isOutOfStock &&
            selectedOrder.products.some(p => !p.warehouse);

          if (needsWarehouseAssignment) {
            const warehouseAssignments = formData.products.map((p, index) => ({
              productIndex: index,
              warehouse: p.warehouse,
              warehouseName: p.warehouseName
            }))

            // Call the dedicated warehouse assignment endpoint
            response = await apiService.assignWarehouseToOutOfStockOrder(selectedOrder._id, {
              products: warehouseAssignments
            })
          } else {
            response = await apiService.updateSalesOrder(selectedOrder._id, withExplicitDiscountRepricing(orderData))
          }
        }

        if (response.success || response.data?.success) {
          // Save confirmed — the next order must get a fresh idempotency token.
          clientRequestIdRef.current = null
          invalidateDealerFamilyHistory(formData.dealer)
          const responseData = response.data || response;

          if (modalType === "edit") {
            const updatedOrder = response.salesOrder || response.data?.salesOrder
            const approvalWasReset = selectedOrder?.creditOverlimit?.approvedBy && !updatedOrder?.creditOverlimit?.approvedBy
            if (approvalWasReset) {
              showDashboardAlert(`⚠️ APPROVAL RESET — NEW APPROVAL REQUIRED\n\nThe order amount increased. The previous Super Admin approval is no longer valid.\n\nOrder status has been reset to "Pending" and requires NEW Super Admin approval before it can be confirmed.`)
            } else if (updatedOrder?.creditOverlimit?.isOverlimit && updatedOrder?.status === 'Pending') {
              showDashboardAlert(`⚠️ Credit Limit Exceeded!\n\nThe updated order amount exceeds the dealer's credit limit by ₹${(updatedOrder.creditOverlimit.overlimitAmount || 0).toLocaleString()}.\n\nOrder status has been reset to "Pending" and requires Super Admin approval before it can be confirmed.`)
            }
          }

          setShowModal(false)

          // ── Capture requestId BEFORE resetForm() clears sessionStorage ──
          const pendingRequestId = sessionStorage.getItem('pendingRequestId')
          const pendingCompany   = localStorage.getItem('selectedCompany') || 'jain-impex'

          resetForm()

          const pageToLoad = modalType === "add" ? 1 : currentPage
          await loadSalesOrders(pageToLoad)

          if (modalType === "add") {
            setCurrentPage(1)

            // ── Link SO back to Dealer Order Request (if created from one) ──
            try {
              const requestId = pendingRequestId
              const company   = pendingCompany
              if (requestId) {
                // Collect ALL created SO IDs from all possible response shapes
                const soIdsToLink = new Set()
                // Single order
                if (responseData.salesOrder?._id)    soIdsToLink.add(String(responseData.salesOrder._id))
                // Split orders
                if (responseData.regularOrder?._id)  soIdsToLink.add(String(responseData.regularOrder._id))
                if (responseData.cdOrder?._id)        soIdsToLink.add(String(responseData.cdOrder._id))
                // Out-of-stock order
                if (responseData.outOfStockOrder?._id) soIdsToLink.add(String(responseData.outOfStockOrder._id))
                // Array of orders
                if (Array.isArray(responseData.orders)) {
                  responseData.orders.forEach(o => { if (o?._id) soIdsToLink.add(String(o._id)) })
                }

                for (const soId of soIdsToLink) {
                  await apiService.axios.patch(
                    `/dealer-order-requests/${requestId}/link-so?company=${company}`,
                    { salesOrderId: soId }
                  )
                }
                sessionStorage.removeItem('pendingRequestId')
              }
            } catch (linkErr) {
              console.warn('Could not link SO to dealer order request:', linkErr.message)
              // Non-fatal — order was still created successfully
            }
          }

          if (responseData.isSplit) {
            // Check if either split order has credit overlimit
            const splitOrders = [responseData.regularOrder, responseData.cdOrder].filter(Boolean);
            const overlimitOrders = splitOrders.filter(o => o?.creditOverlimit?.isOverlimit && o?.status === 'Pending');
            if (overlimitOrders.length > 0) {
              const overlimitMsg = overlimitOrders.map(o =>
                `• ${o.orderNumber}: Exceeded by ₹${(o.creditOverlimit.overlimitAmount || 0).toLocaleString()}`
              ).join('\n');
              showDashboardAlert(
                `⚠️ ORDERS CREATED - PENDING APPROVAL\n\n` +
                `Regular Sales Order: ${responseData.regularOrder?.orderNumber || 'N/A'}\n` +
                `CD Sales Order: ${responseData.cdOrder?.orderNumber || 'N/A'}\n\n` +
                `The following orders require Super Admin approval (credit limit exceeded):\n${overlimitMsg}`
              );
            } else {
              showDashboardAlert(
                '✅ ORDERS CREATED SUCCESSFULLY!\n\n' +
                `Regular Sales Order: ${responseData.regularOrder?.orderNumber || 'N/A'}\n` +
                `CD Sales Order: ${responseData.cdOrder?.orderNumber || 'N/A'}\n\n` +
                'Both orders have been created with their respective credit days.'
              );
            }
          } else {
            // Check if order was forced to Pending due to credit limit
            const createdOrder = responseData.salesOrder
            if (createdOrder?.creditOverlimit?.isOverlimit && createdOrder?.status === 'Pending') {
              showDashboardAlert(
                `⚠️ ORDER CREATED - PENDING APPROVAL\n\n` +
                `Order ${createdOrder.orderNumber} was created but set to "Pending" because the dealer's credit limit is exceeded.\n\n` +
                `Credit Limit: ₹${(createdOrder.creditOverlimit.creditLimit || 0).toLocaleString()}\n` +
                `Current Outstanding: ₹${(createdOrder.creditOverlimit.currentOutstanding || 0).toLocaleString()}\n` +
                `Order Amount: ₹${(createdOrder.creditOverlimit.orderAmount || 0).toLocaleString()}\n` +
                `Exceeded By: ₹${(createdOrder.creditOverlimit.overlimitAmount || 0).toLocaleString()}\n\n` +
                `Super Admin approval is required before this order can be confirmed.`
              )
            } else {
              showDashboardAlert(modalType === "add" ? "Order created successfully!" : "Order updated successfully!")
            }
          }
        } else {
          const errorMessage = response.errors ?
            `Validation errors: ${response.errors.join(', ')}` :
            (response.message || "Failed to save order")
          showDashboardAlert("Error: " + errorMessage)
        }
      }
    } catch (error) {
      console.error("Error saving order:", error)

      // A TIMEOUT or gateway drop (!error.response / ERR_NETWORK / CORS-stripped 504)
      // is ambiguous: the backend saves the order BEFORE post-processing, so the
      // order may well exist. Keep the idempotency token so a retry cannot create
      // a duplicate, and refresh the list so the user sees it immediately.
      const isTimeout =
        error?.code === 'ECONNABORTED' ||
        error?.code === 'ERR_NETWORK' ||
        !error?.response ||
        /timeout|no response from server|network error/i.test(error?.message || '')

      if (isTimeout && modalType === "add") {
        try {
          await loadSalesOrders(1)
        } catch (refreshError) {
          console.error("Could not refresh orders after timeout:", refreshError)
        }

        showDashboardAlert(
          "⚠️ The request timed out.\n\n" +
          "Your order may already have been saved — the server saves the order before it finishes processing.\n\n" +
          "The list has been refreshed. Please CLOSE this window and check whether the order is already there.\n\n" +
          "If you press Save again, it is now safe: the same request will not create a duplicate."
        )
        return
      }

      // Any other outcome is a definite rejection — the order was NOT created,
      // so the next attempt must use a fresh token.
      clientRequestIdRef.current = null

      let errorMessage = "Error saving order: ";

      if (error.response?.data?.details) {
        errorMessage += "\n\nValidation Errors:\n";
        error.response.data.details.forEach(detail => {
          errorMessage += `• ${detail.field}: ${detail.message} (received: ${JSON.stringify(detail.value)})\n`;
        });
      } else if (error.response?.data?.errors) {
        errorMessage += error.response.data.errors.join(', ');
      } else if (error.response?.data?.message) {
        errorMessage += error.response.data.message;
      } else if (error.message) {
        errorMessage += error.message;
      } else {
        errorMessage += "Unknown error occurred";
      }

      showDashboardAlert(errorMessage)
    } finally {
      setSubmitting(false)
    }
  }

  // Helper function to calculate totals for a specific set of products
  const calculateOrderTotalsForProducts = (products) => {
    let grossAmount = 0
    let totalGst = 0
    let totalAmount = 0

    products.forEach(sourceProduct => {
      const product = recalculateProductDiscount(sourceProduct)
      const quantity = parseFloat(product.quantity) || 0
      const unitPrice = parseFloat(product.unitPrice) || 0
      const gst = parseFloat(product.gst) || 0

      // unitPrice from rateSlabs is already MRP (GST inclusive) — don't add GST again
      const baseAmount = quantity * unitPrice
      // Discount is already calculated sequentially and stored as discountAmount
      const discountAmount = parseFloat(product.discountAmount) || 0
      const productTotal = baseAmount - discountAmount
      // Reverse-calculate GST from final amount (since MRP includes GST)
      const gstAmount = gst > 0 ? productTotal - productTotal / (1 + gst / 100) : 0

      grossAmount += baseAmount
      totalGst += gstAmount
      totalAmount += productTotal
    })

    return {
      grossAmount: parseFloat(grossAmount.toFixed(2)),
      totalGst: parseFloat(totalGst.toFixed(2)),
      totalAmount: parseFloat(totalAmount.toFixed(2))
    }
  }

  const resetForm = () => {
    // Clear any pending dealer order request link
    sessionStorage.removeItem('pendingRequestId')
    // Abandoning the modal means the next save is a genuinely new order.
    clientRequestIdRef.current = null
    activeDealerIdRef.current = ''
    paymentStatusRef.current = null
    creditHistoryRequestRef.current += 1
    invalidateCreditPreview()
    setPaymentStatus(null)
    setCreditApprovalHistory(null)
    setFormData({
      dealer: "",
      region: "",
      pinCode: "",
      products: [],
      orderDate: new Date().toISOString().split('T')[0],
      deliveryDate: "",
      creditDays: 0, // Will be set when dealer is selected
      dueDate: "",
      type: "",
      remarks: "",
      status: "Pending",
      isOutOfStock: false,
      stockValidation: []
    })
    setSelectedDealerType("")
    setSelectedWarehouse("")
    setAvailableProducts([])
    setSelectedProduct("")
    setSelectedOrder(null)
    // Clear search states
    setDealerTypeSearch('')
    setDealerSearch('')
    setProductSearch('')
    // Clear dropdown visibility states
    setShowDealerTypeDropdown(false)
    setShowDealerDropdown(false)
    setShowProductDropdown(false)
    setPartialDispatchMode(false)
    setPartialDispatchQtys({})
    setPartialDispatchReasons({})
    setModalOpening(false)
  }

  const handleView = async (order) => {
    if (!canViewSalesOrders) {
      showDashboardAlert('You do not have permission to view Sales Orders.')
      return
    }
    setViewStatusTarget('')
    setViewStatusRemarks('')
    try {
      const response = await apiService.getSalesOrder(order._id)
      if (response.success && response.salesOrder) {
        setSelectedOrder(response.salesOrder)
      } else {
        setSelectedOrder(order)
      }
    } catch (error) {
      console.error("Error fetching order details:", error)
      setSelectedOrder(order)
      showDashboardAlert('Could not refresh complete order details. Showing the latest dashboard data instead.')
    }
    setShowViewModal(true)
  }

  const handleViewStatusUpdate = async () => {
    if (!canApproveSalesOrders) {
      showDashboardAlert('You do not have permission to change Sales Order status.')
      return
    }
    if (!selectedOrder || !viewStatusTarget) {
      showDashboardAlert('Please select the new Sales Order status.')
      return
    }

    const allowedStatuses = getAllowedSalesOrderStatusTransitions(selectedOrder.status, selectedOrder.hasInvoice)
    if (!allowedStatuses.includes(viewStatusTarget)) {
      showDashboardAlert(`Cannot change status from ${selectedOrder.status} to ${viewStatusTarget}.`)
      return
    }

    const normalizedRemarks = viewStatusRemarks.trim()
    if (['Cancelled', 'Rejected'].includes(viewStatusTarget) && !normalizedRemarks) {
      showDashboardAlert(`Remarks are required when marking an order as ${viewStatusTarget}.`)
      return
    }

    const destructiveStatus = ['Delivered', 'Cancelled', 'Rejected'].includes(viewStatusTarget)
    const confirmationMessage = destructiveStatus
      ? `Change order ${selectedOrder.orderNumber} from ${selectedOrder.status} to ${viewStatusTarget}? This action affects stock and cannot be undone from the dashboard.`
      : `Change order ${selectedOrder.orderNumber} from ${selectedOrder.status} to ${viewStatusTarget}?`
    if (!window.confirm(confirmationMessage)) return

    try {
      setViewStatusUpdating(true)
      const response = await apiService.updateSalesOrderStatus(selectedOrder._id, {
        status: viewStatusTarget,
        remarks: normalizedRemarks || undefined
      })

      if (!response.success || !response.salesOrder) {
        throw new Error(response.message || 'Failed to update Sales Order status')
      }

      let refreshedOrder = response.salesOrder
      try {
        const detailResponse = await apiService.getSalesOrder(selectedOrder._id)
        if (detailResponse.success && detailResponse.salesOrder) {
          refreshedOrder = detailResponse.salesOrder
        }
      } catch (refreshError) {
        console.warn('Status updated, but complete order details could not be refreshed:', refreshError)
      }

      setSelectedOrder(refreshedOrder)
      setViewStatusTarget('')
      setViewStatusRemarks('')
      await loadSalesOrders(currentPage)
      showDashboardAlert(`Order status changed to ${refreshedOrder.status} successfully.`)
    } catch (error) {
      console.error('Error updating Sales Order status:', error)
      showDashboardAlert(error.response?.data?.message || error.message || 'Failed to update Sales Order status')
    } finally {
      setViewStatusUpdating(false)
    }
  }

  const openCreditDecision = (decision) => {
    if (!canManageCreditOverlimit) {
      showDashboardAlert('Only a Super Admin with super.admin permission can make credit decisions.')
      return
    }
    if (!selectedOrder || !needsCreditDecision(selectedOrder)) {
      showDashboardAlert('This credit-overlimit request is no longer awaiting a decision.')
      return
    }
    setCreditDecisionText('')
    setCreditDecision(decision)
  }

  const closeCreditDecision = () => {
    if (creditDecisionSubmitting) return
    setCreditDecision(null)
    setCreditDecisionText('')
  }

  const handleCreditDecisionSubmit = async () => {
    if (creditDecisionSubmitting) return
    if (!canManageCreditOverlimit) {
      showDashboardAlert('Only a Super Admin with super.admin permission can make credit decisions.')
      return
    }
    if (!selectedOrder || !needsCreditDecision(selectedOrder)) {
      showDashboardAlert('This credit-overlimit request is no longer awaiting a decision.')
      return
    }
    const decisionText = creditDecisionText.trim()
    if (creditDecision === 'reject' && !decisionText) {
      showDashboardAlert('A rejection reason is required.')
      return
    }

    try {
      setCreditDecisionSubmitting(true)
      const response = creditDecision === 'reject'
        ? await apiService.rejectCreditOverlimit(selectedOrder._id, { rejectionReason: decisionText })
        : await apiService.approveCreditOverlimit(selectedOrder._id, { approvalNotes: decisionText || 'Credit overlimit approved' })
      if (!response.success) {
        throw new Error(response.message || 'Credit decision failed')
      }
      const detailResponse = await apiService.getSalesOrder(selectedOrder._id)
      if (detailResponse.success && detailResponse.salesOrder) {
        setSelectedOrder(detailResponse.salesOrder)
      }
      await loadSalesOrders(currentPage)
      setCreditDecision(null)
      setCreditDecisionText('')
      showDashboardAlert(response.message || (creditDecision === 'reject'
        ? 'Credit-overlimit request rejected.'
        : 'Credit-overlimit approved. Order remains Pending and must be confirmed manually.'))
    } catch (decisionError) {
      console.error('Credit decision failed:', decisionError)
      showDashboardAlert(decisionError.data?.message || decisionError.message || 'Credit decision failed')
    } finally {
      setCreditDecisionSubmitting(false)
    }
  }

  // Handle edit order - only allow editing for Pending, Confirmed, and Processing orders
  const handleEdit = async (order) => {
    if (!canUpdateSalesOrders) {
      showDashboardAlert('You do not have permission to update Sales Orders.')
      return
    }
    const getEditBlockMessage = (candidate) => {
      if (candidate.creditOverlimit?.isOverlimit && !candidate.creditOverlimit.approvedBy) {
        return `Cannot edit this order - Credit limit exceeded by ₹${(candidate.creditOverlimit.overlimitAmount || 0).toLocaleString()}. Super Admin approval required before this order can be modified.`
      }

      const editableStatuses = ['Pending', 'Confirmed', 'Processing']
      if (!editableStatuses.includes(candidate.status)) {
        return `Cannot edit order with status "${candidate.status}". Only orders with status "Pending", "Confirmed", or "Processing" can be edited.`
      }
      return ''
    }

    const listRowBlockMessage = getEditBlockMessage(order)
    if (listRowBlockMessage) {
      showDashboardAlert(listRowBlockMessage)
      return
    }

    setEditLoading(true)

    try {
      // The authoritative single-order request is the only blocking Edit load.
      // Large global product/stock/pricing data starts after the modal is ready.
      const detailResponse = await apiService.getSalesOrder(order._id)
      const detailedOrder = detailResponse?.salesOrder
      if (!detailResponse?.success || !detailedOrder) {
        throw new Error(detailResponse?.message || 'Sales Order details could not be loaded.')
      }

      // Recheck mutable server state in case status, invoice or approval changed
      // after the dashboard row was loaded.
      const freshBlockMessage = getEditBlockMessage(detailedOrder)
      if (freshBlockMessage) {
        showDashboardAlert(freshBlockMessage)
        return
      }

      // Detect partial dispatch mode from fresh invoice/status data.
      const isPartialDispatch = detailedOrder.status === 'Confirmed' && !detailedOrder.hasInvoice
      setPartialDispatchMode(isPartialDispatch)
      if (isPartialDispatch) {
        const qtys = {}
        const reasons = {}
        ;(detailedOrder.products || []).forEach((product, index) => {
          const lineKey = getPartialDispatchLineKey(product, index)
          qtys[lineKey] = product.quantity
          reasons[lineKey] = ''
        })
        setPartialDispatchQtys(qtys)
        setPartialDispatchReasons(reasons)
      } else {
        setPartialDispatchQtys({})
        setPartialDispatchReasons({})
      }

      const dealerId = typeof detailedOrder.dealer === 'object'
        ? (detailedOrder.dealer._id || detailedOrder.dealer)
        : detailedOrder.dealer
      const dealerIdString = dealerId?.toString?.() || String(dealerId)

      setSelectedOrder(detailedOrder)
      modalTypeRef.current = "edit"
      activeDealerIdRef.current = dealerIdString
      paymentStatusRef.current = null
      creditHistoryRequestRef.current += 1
      setPaymentStatus(null)
      setCreditApprovalHistory(null)
      setModalType("edit")
      setFormData({
        dealer: dealerIdString,
        region: detailedOrder.region,
        pinCode: detailedOrder.pinCode,
        products: [],
        orderDate: detailedOrder.orderDate ? new Date(detailedOrder.orderDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        deliveryDate: detailedOrder.deliveryDate ? new Date(detailedOrder.deliveryDate).toISOString().split('T')[0] : "",
        creditDays: detailedOrder.creditDays || 0,
        dueDate: detailedOrder.dueDate ? new Date(detailedOrder.dueDate).toISOString().split('T')[0] : "",
        type: detailedOrder.type || "",
        salesType: detailedOrder.salesType || 'Regular Sale',
        remarks: detailedOrder.remarks || "",
        status: detailedOrder.status || "Pending",
        isOutOfStock: detailedOrder.isOutOfStock || false,
        isCDSalesOrder: detailedOrder.isCDSalesOrder || detailedOrder.salesType === 'CD Sales'
      })

      const dealer = dealers.find(candidate => {
        const candidateId = candidate._id?.toString() || String(candidate._id)
        return candidateId === dealerIdString
      }) || (typeof detailedOrder.dealer === 'object' ? detailedOrder.dealer : null)

      if (dealer) {
        setSelectedDealerType(dealer.dealerType)
        setDealerTypeSearch(dealer.dealerType || '')
        setDealerSearch(dealer.name || '')
        setProductSearch('')

        // Hydrate canonical discount and invoice-handoff fields from the fresh
        // Sales Order snapshot. The detail endpoint provides complete Product data.
        const orderProducts = (detailedOrder.products || []).map(productLine => {
          const populatedProduct = productLine.product && typeof productLine.product === 'object'
            ? productLine.product
            : null
          let productId = populatedProduct?._id || productLine.product || productLine.productId
          productId = productId?.toString?.() || String(productId)
          const masterProduct = products.find(product => String(product._id) === productId)
          const hierarchySource = populatedProduct || masterProduct || productLine
          const resolvedSalesType = detailedOrder.salesType
            || productLine.salesType
            || populatedProduct?.salesType
            || masterProduct?.salesType
            || 'Regular Sale'

          let warehouseId = productLine.warehouse
          if (warehouseId && typeof warehouseId === 'object') warehouseId = warehouseId._id || warehouseId
          warehouseId = warehouseId?.toString?.() || String(warehouseId || '')

          const savedDiscount = productLine.applicableDiscount || productLine.appliedDiscount || null
          const savedDiscountType = productLine.discountType
            || savedDiscount?.discountType
            || productLine.discountPolicySnapshot?.discountType
            || null
          const legacyDirectRate = (savedDiscountType === 'direct' || savedDiscountType === 'both')
            ? toDiscountRate(
              savedDiscount?.directDiscountPercentage
                ?? productLine.discountPolicySnapshot?.directDiscountPercentage
                ?? productLine.directDiscountPercentage
                ?? productLine.discountPercentage,
              0
            )
            : 0
          const appliedDiscount = savedDiscount ? {
            ...savedDiscount,
            directDiscountPercentage: legacyDirectRate,
            levels: savedDiscount.levels || productLine.discountPolicySnapshot?.levels || productLine.availableLevels || [],
            masterDiscountCap: savedDiscount.masterDiscountCap ?? productLine.discountPolicySnapshot?.masterDiscountCap ?? null
          } : null
          const availableLevels = productLine.availableLevels
            || appliedDiscount?.levels
            || productLine.discountPolicySnapshot?.levels
            || []
          let selectedDiscountLevels = [...(productLine.selectedDiscountLevels || [])]
          const savedLevel = productLine.selectedDiscountLevel ?? appliedDiscount?.selectedLevel ?? null
          if (selectedDiscountLevels.length === 0 && savedLevel !== null) {
            const levelName = typeof savedLevel === 'number'
              ? availableLevels[savedLevel]?.levelName
              : savedLevel
            if (levelName) selectedDiscountLevels = [String(levelName)]
          }
          const baseSubcategoryId = getBaseSubcategoryId({ ...hierarchySource, ...productLine })

          return recalculateProductDiscount({
            ...productLine,
            productId,
            productName: productLine.productName || hierarchySource.itemName,
            productCode: productLine.productCode || hierarchySource.productCode,
            HSNCode: productLine.HSNCode || hierarchySource.HSNCode,
            internalRate: productLine.internalRate || hierarchySource.internalRate || null,
            brandId: productLine.brandId || hierarchySource.brand?._id || hierarchySource.brand || null,
            categoryId: productLine.categoryId || hierarchySource.category?._id || hierarchySource.category || null,
            baseSubcategoryId,
            subcategoryId: baseSubcategoryId,
            discountFamilyKey: getDiscountFamilyKey({ ...productLine, baseSubcategoryId, subcategoryId: baseSubcategoryId }),
            salesType: resolvedSalesType,
            unit: productLine.unit || hierarchySource.unit || '',
            alternateUnit: productLine.alternateUnit || hierarchySource.alternateUnit || '',
            alternateUnitQuantity: productLine.alternateUnitQuantity || hierarchySource.alternateUnitQuantity || null,
            productType: productLine.productType || hierarchySource.productType || 'Regular Product',
            warehouse: warehouseId || '',
            warehouseName: productLine.warehouseName || '',
            applicableDiscount: appliedDiscount,
            appliedDiscount: productLine.appliedDiscount || appliedDiscount,
            discountType: productLine.discountType || appliedDiscount?.discountType || productLine.discountPolicySnapshot?.discountType || null,
            selectedDiscountLevel: savedLevel,
            selectedDiscountLevels,
            manualDiscountLevels: { ...(productLine.manualDiscountLevels || {}) },
            availableLevels,
            dealerExtraDiscount: productLine.dealerExtraDiscount ?? 0,
            promisedEffectiveDiscountPercentage: productLine.promisedEffectiveDiscountPercentage ?? null,
            requiredSequentialStageRatePercentage: productLine.requiredSequentialStageRatePercentage ?? null,
            effectiveDiscountPercentage: productLine.effectiveDiscountPercentage ?? null,
            masterDiscountCapApplied: productLine.masterDiscountCapApplied ?? false,
            discountPolicySnapshot: productLine.discountPolicySnapshot || null,
            discountPermissionSnapshot: productLine.discountPermissionSnapshot || null
          })
        })

        setFormData(previous => ({ ...previous, products: orderProducts }))
        setAvailableProducts(products)
      }

      setShowModal(true)

      // Do not hold the full-page overlay for global datasets. Warehouse,
      // product-picker and save controls remain gated until this completes.
      if (!modalDataLoadedRef.current) {
        setModalOpening(true)
        loadModalData().finally(() => setModalOpening(false))
      } else {
        setModalDataReady(true)
      }
    } catch (error) {
      console.error("Error opening edit modal:", error)
      showDashboardAlert(error.message || 'Unable to open Sales Order for editing.')
    } finally {
      setEditLoading(false)
    }
  }

  // Handle delete order
  const handleDelete = async (order) => {
    if (!canDeleteSalesOrders) {
      showDashboardAlert('You do not have permission to delete Sales Orders.')
      return
    }
    if (window.confirm(`Are you sure you want to delete order ${order.orderNumber}?`)) {
      try {
        setLoading(true)
        const response = await apiService.deleteSalesOrder(order._id)
        if (response.success) {
          invalidateDealerFamilyHistory(order.dealer)
          // If we're on the last page and it becomes empty after deletion, go to previous page
          const ordersOnCurrentPage = salesOrders.length
          let pageToLoad = currentPage
          if (ordersOnCurrentPage === 1 && currentPage > 1) {
            pageToLoad = currentPage - 1
            setCurrentPage(pageToLoad)
          }
          await loadInitialData(pageToLoad)
          showDashboardAlert("Order deleted successfully")
        } else {
          showDashboardAlert("Failed to delete order: " + (response.message || "Unknown error"))
        }
      } catch (error) {
        console.error("Error deleting order:", error)
        showDashboardAlert("Error deleting order: " + error.message)
      } finally {
        setLoading(false)
      }
    }
  }

  // Handle partial dispatch save — called after user picks action in modal
  const handlePartialDispatchSave = async (action) => {
    if (!selectedOrder) return
    setPartialDispatchSubmitting(true)
    try {
      const products = (selectedOrder.products || []).map((p, index) => {
        const productId = String(p.product?._id || p.product || p.productId || '')
        const sourceSalesOrderLineId = getSalesOrderLineId(p) || null
        const lineKey = getPartialDispatchLineKey(p, index)
        const newQty = parseInt(partialDispatchQtys[lineKey] ?? p.quantity)
        return {
          originalQty: Number(p.quantity) || 0,
          payload: {
            sourceSalesOrderLineId,
            productId,
            newQty,
            reason: partialDispatchReasons[lineKey] || ''
          }
        }
      }).filter(entry => entry.payload.newQty < entry.originalQty)
        .map(entry => entry.payload)

      if (products.length === 0) {
        showDashboardAlert('No quantities were reduced. Please decrease at least one product quantity.')
        setPartialDispatchSubmitting(false)
        return
      }

      const response = await apiService.partialDispatch(selectedOrder._id, { products, action })
      if (response.success) {
        invalidateDealerFamilyHistory(selectedOrder.dealer || formData.dealer)
        setShowPartialDispatchModal(false)
        setShowModal(false)
        resetForm()
        await loadSalesOrders(currentPage)
        // Show deviation report
        setDeviationReportData({
          orderNumber: selectedOrder.orderNumber,
          deviations: response.deviations,
          newOrder: response.newOrder
        })
        setShowDeviationReportModal(true)
      } else {
        showDashboardAlert('Error: ' + (response.message || 'Failed to save partial dispatch'))
      }
    } catch (err) {
      console.error('Partial dispatch error:', err)
      showDashboardAlert('Error: ' + (err.message || 'Failed to save partial dispatch'))
    } finally {
      setPartialDispatchSubmitting(false)
    }
  }

  const handleRefreshStockStatus = async (order) => {
    try {
      setLoading(true)
      const response = await apiService.refreshOrderStockStatus(order._id)

      if (response.success) {
        await loadInitialData(currentPage)
        // `refreshOrderStockStatus` spreads the service result onto the payload
        // root ({ success, message, ...result }), and the axios interceptor has
        // already unwrapped `response.data` — so the status is at the TOP level.
        // Reading `response.data?.orderStockStatus` always fell through to the
        // generic message below.
        const status = response.orderStockStatus?.overallStatus
        if (status === 'ready') {
          showDashboardAlert(`✅ All products are now available for order ${order.orderNumber}!`)
        } else if (status === 'partial') {
          const available = response.orderStockStatus?.availableProducts || 0
          const total = response.orderStockStatus?.totalProducts || 0
          showDashboardAlert(`🟡 Stock status updated: ${available}/${total} products available for order ${order.orderNumber}`)
        } else {
          showDashboardAlert(`Stock status refreshed for order ${order.orderNumber}`)
        }
      } else {
        showDashboardAlert("Failed to refresh stock status: " + (response.message || "Unknown error"))
      }
    } catch (error) {
      console.error("Error refreshing stock status:", error)
      showDashboardAlert("Error refreshing stock status: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleMigrateStockStatus = async () => {
    if (!window.confirm("This will fix stock status for all orders showing 'Unknown'. Continue?")) return;
    try {
      setLoading(true)
      const response = await apiService.migrateOrderStockStatus()
      if (response.success) {
        showDashboardAlert(`✅ ${response.message}`)
        await loadInitialData(currentPage)
      } else {
        showDashboardAlert("Migration failed: " + (response.message || "Unknown error"))
      }
    } catch (error) {
      console.error("Error migrating stock status:", error)
      showDashboardAlert("Error: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleMigrateDiscounts = async () => {
    if (!window.confirm("This will recalculate discount-aware totals for ALL existing orders. Old orders with discounts will be corrected. Continue?")) return;
    try {
      setLoading(true)
      const response = await apiService.migrateDiscountTotals()
      if (response.success) {
        showDashboardAlert(`✅ ${response.message}`)
        await loadSalesOrders(currentPage)
      } else {
        showDashboardAlert("Migration failed: " + (response.message || "Unknown error"))
      }
    } catch (error) {
      console.error("Error migrating discounts:", error)
      showDashboardAlert("Error: " + error.message)
    } finally {
      setLoading(false)
    }
  }

  // Expiry Management Functions
  const loadExpiringOrders = async () => {
    try {
      const response = await apiService.getOrdersExpiringSoon(1)
      if (response.success) {
        setExpiringOrders(response.orders || [])
      }
    } catch (error) {
      console.error('Error loading expiring orders:', error)
    }
  }

  const handleSetExpiry = async () => {
    if (!expiryDate) {
      showDashboardAlert('Please select an expiry date')
      return
    }

    try {
      setLoading(true)
      const response = await apiService.setOrderExpiry(selectedOrderForExpiry._id, {
        expiryDate,
        reason: expiryReason
      })

      if (response.success) {
        showDashboardAlert('Expiry date set successfully!')
        setShowSetExpiryModal(false)
        setExpiryDate('')
        setExpiryReason('')
        setSelectedOrderForExpiry(null)
        await loadSalesOrders(currentPage)
        await loadExpiringOrders()
      } else {
        showDashboardAlert('Failed to set expiry date: ' + response.message)
      }
    } catch (error) {
      console.error('Error setting expiry:', error)
      showDashboardAlert('Error setting expiry date: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleExtendExpiry = async () => {
    if (!expiryDate) {
      showDashboardAlert('Please select a new expiry date')
      return
    }

    try {
      setLoading(true)
      const response = await apiService.extendOrderExpiry(selectedOrderForExpiry._id, {
        newExpiryDate: expiryDate,
        reason: expiryReason
      })

      if (response.success) {
        showDashboardAlert('Expiry date extended successfully!')
        setShowExtendExpiryModal(false)
        setExpiryDate('')
        setExpiryReason('')
        setSelectedOrderForExpiry(null)
        await loadSalesOrders(currentPage)
        await loadExpiringOrders()
      } else {
        showDashboardAlert('Failed to extend expiry date: ' + response.message)
      }
    } catch (error) {
      console.error('Error extending expiry:', error)
      showDashboardAlert('Error extending expiry date: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleExpireNow = async (order) => {
    if (!window.confirm(`Are you sure you want to expire order ${order.orderNumber} immediately? This will cancel the order.`)) {
      return
    }

    const reason = prompt('Reason for expiring:')
    if (!reason) return

    try {
      setLoading(true)
      const response = await apiService.expireOrderNow(order._id, { reason })

      if (response.success) {
        showDashboardAlert('Order expired successfully!')
        await loadSalesOrders(currentPage)
        await loadExpiringOrders()
      } else {
        showDashboardAlert('Failed to expire order: ' + response.message)
      }
    } catch (error) {
      console.error('Error expiring order:', error)
      showDashboardAlert('Error expiring order: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCancelExpiry = async (order) => {
    if (!window.confirm(`Are you sure you want to cancel the expiry for order ${order.orderNumber}?`)) {
      return
    }

    const reason = prompt('Reason for cancelling expiry:')

    try {
      setLoading(true)
      const response = await apiService.cancelOrderExpiry(order._id, { reason: reason || 'Expiry cancelled' })

      if (response.success) {
        showDashboardAlert('Expiry cancelled successfully!')
        await loadSalesOrders(currentPage)
        await loadExpiringOrders()
      } else {
        showDashboardAlert('Failed to cancel expiry: ' + response.message)
      }
    } catch (error) {
      console.error('Error cancelling expiry:', error)
      showDashboardAlert('Error cancelling expiry: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const openSetExpiryModal = (order) => {
    setSelectedOrderForExpiry(order)
    setExpiryDate('')
    setExpiryReason('')
    setShowSetExpiryModal(true)
  }

  const openExtendExpiryModal = (order) => {
    setSelectedOrderForExpiry(order)
    setExpiryDate('')
    setExpiryReason('')
    setShowExtendExpiryModal(true)
  }

  const isExpiringSoon = (order) => {
    if (!order.expiryDate) return false
    const now = new Date()
    const expiry = new Date(order.expiryDate)
    const hoursLeft = (expiry - now) / (1000 * 60 * 60)
    return hoursLeft <= 24 && hoursLeft > 0
  }

  const formatExpiryDate = (dateString) => {
    if (!dateString) return ''
    const date = new Date(dateString)
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getTimeUntilExpiry = (expiryDate) => {
    const now = new Date()
    const expiry = new Date(expiryDate)
    const diff = expiry - now

    if (diff <= 0) return 'Expired'

    const hours = Math.floor(diff / (1000 * 60 * 60))
    const days = Math.floor(hours / 24)

    if (days > 0) return `${days} day${days > 1 ? 's' : ''} left`
    return `${hours} hour${hours > 1 ? 's' : ''} left`
  }

  const handleAdd = async () => {
    if (!canCreateSalesOrders) {
      showDashboardAlert('You do not have permission to create Sales Orders.')
      return
    }
    modalTypeRef.current = "add"
    setModalType("add")
    resetForm()
    // Open the modal immediately for a snappy UX; load the heavy master data
    // (products picker source, stock, pricing) in the background. The product
    // picker stays disabled via `modalOpening` until that finishes.
    setShowModal(true)
    if (!modalDataLoadedRef.current) {
      setModalOpening(true)
      loadModalData().finally(() => setModalOpening(false))
    }
  }

  // Enhanced Product Selection Modal Handlers
  // Handle product selection from modal
  const handleSelectProductFromModal = async (product) => {
    const productId = product._id

    // Check if product is already added - if so, remove it (deselect)
    const isAlreadyAdded = formData.products.some(p =>
      (typeof p.productId === 'object' ? p.productId._id : p.productId) === productId
    )

    if (isAlreadyAdded) {
      handleRemoveProductFromModal(productId)
      return
    }

    if (addingProductsRef.current.has(productId)) {
      return
    }

    addingProductsRef.current.add(productId)

    try {
      // Get pricing — use MRP (GST inclusive) as the price
      const productPricing = dealerPricing[productId]
      const unitPrice = product.mrp || product.totalAmount || productPricing?.mrp || ((productPricing?.sellingPrice || product.rateSlabs?.[0]?.rate || 0) * (1 + (product.gst || 0) / 100))

      // Create product entry
      const availWh = getAvailableWarehouses(product._id);
    const defaultWhObj = warehouses.find((w) => w.isDefault) || (warehouses.length === 1 ? warehouses[0] : null);
    const autoWh =
      (defaultWhObj && availWh.find((w) => w._id?.toString() === defaultWhObj._id?.toString())) ||
      (availWh.length === 1 ? availWh[0] : defaultWhObj);

    const baseSubcategoryId = getBaseSubcategoryId(product)
      const newProduct = {
        productId: productId,
        productName: product.itemName,
        productCode: product.productCode,
        HSNCode: product.HSNCode,
        internalRate: product.internalRate || '', // internal reference (not printed on invoice)
        brandId: product.brand?._id || product.brand || null,
        categoryId: product.category?._id || product.category || null,
        subcategory1Id: product.subcategory1?._id || product.subcategory1 || null,
        subcategory2Id: product.subcategory2?._id || product.subcategory2 || null,
        subcategory3Id: product.subcategory3?._id || product.subcategory3 || null,
        subcategory4Id: product.subcategory4?._id || product.subcategory4 || null,
        subcategory5Id: product.subcategory5?._id || product.subcategory5 || null,
        baseSubcategoryId,
        subcategoryId: baseSubcategoryId,
        discountFamilyKey: baseSubcategoryId ? `subcategory:${baseSubcategoryId}` : null,
        salesType: product.salesType || 'Regular Sale',
        productType: product.productType || 'Regular Product',
        unit: product.unit || '',
        alternateUnit: product.alternateUnit || '',
        alternateUnitQuantity: product.alternateUnitQuantity || null,
        quantity: 1,
        unitPrice: unitPrice,
        gst: product.gst || 0,
        gstAmount: 0,
        totalPrice: 0,
        warehouse: autoWh?._id?.toString() || "",
        warehouseName: autoWh?.name || "",
        applicableDiscount: null,
        discountType: null,
        discountPercentage: 0,
        discountAmount: 0,
        availableLevels: [],
        selectedDiscountLevel: null,
        selectedDiscountLevels: [],
        manualDiscountLevels: {},
        dealerExtraDiscount: getDealerExtraDiscountRate(
        product,
        String(paymentStatusRef.current?.dealerInfo?.dealerId || '') === activeDealerIdRef.current
          ? (paymentStatusRef.current?.extraDiscounts || [])
          : []
      ),
        promisedEffectiveDiscountPercentage: null,
        requiredSequentialStageRatePercentage: 0,
        effectiveDiscountPercentage: 0,
        masterDiscountCapApplied: false,
        discountPolicySnapshot: null,
        discountPermissionSnapshot: null
      }

      // Fetch discounts
      try {
        const dealerType = dealers.find(d => d._id === formData.dealer)?.dealerType
        const discountResponse = await apiService.getApplicableDiscounts(
          productId,
          'sales',
          dealerType
        )

        if (discountResponse.success && discountResponse.applicableDiscounts?.length > 0) {
          const discount = discountResponse.applicableDiscounts[0]
          newProduct.applicableDiscount = discount
          newProduct.discountType = discount.discountType

          if (discount.discountType === 'direct') {
            newProduct.discountPercentage = discount.directDiscountPercentage || 0
          } else if (discount.discountType === 'level_based') {
            newProduct.availableLevels = discount.levels || []
          } else if (discount.discountType === 'both') {
            newProduct.discountPercentage = discount.directDiscountPercentage || 0
            newProduct.availableLevels = discount.levels || []
          }
        }
      } catch (error) {
        console.error("Error fetching discounts:", error)
      }

      // Calculate a sequential client preview; the backend recalculates authoritatively.
      Object.assign(newProduct, recalculateProductDiscount(newProduct))

      // Add to form and update credit days
      setFormData(prev => {
        const updatedProducts = [...prev.products, newProduct];
        const hasRegular = updatedProducts.some(p => p.salesType === 'Regular Sale');
        const hasCD = updatedProducts.some(p => p.salesType === 'CD Sales');

        let newCreditDays = prev.creditDays;
        const dealer = dealers.find(d => d._id === prev.dealer);

        if (dealer) {
          if (hasRegular && !hasCD) {
            newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
          } else if (hasCD && !hasRegular) {
            newCreditDays = dealer.creditDaysCD || dealer.creditDays || 0;
          } else if (hasRegular && hasCD) {
            newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
          }
        }

        const newDueDate = prev.orderDate ? calculateDueDate(prev.orderDate, newCreditDays) : prev.dueDate;

        return {
          ...prev,
          products: updatedProducts,
          isCDSalesOrder: hasCD,
          creditDays: newCreditDays,
          dueDate: newDueDate
        };
      });

    } catch (error) {
      console.error('Error adding product:', error)
      showDashboardAlert(`Failed to add product: ${error.message}`)
    } finally {
      setTimeout(() => {
        addingProductsRef.current.delete(productId)
      }, 0)
    }
  }

  // Remove product from order (deselect)
  const handleRemoveProductFromModal = (productId) => {
    setFormData(prev => {
      const updatedProducts = prev.products.filter(p =>
        (typeof p.productId === 'object' ? p.productId._id : p.productId) !== productId
      )

      // Check if there are still CD Sales products after removal
      const hasCDSales = updatedProducts.some(p => p.salesType === 'CD Sales')

      // Update credit days based on remaining product types
      const hasRegular = updatedProducts.some(p => p.salesType === 'Regular Sale');
      const hasCD = updatedProducts.some(p => p.salesType === 'CD Sales');

      let newCreditDays = prev.creditDays;
      const dealer = dealers.find(d => d._id === prev.dealer);

      if (dealer) {
        if (hasRegular && !hasCD) {
          // Only Regular Sales products
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        } else if (hasCD && !hasRegular) {
          // Only CD Sales products
          newCreditDays = dealer.creditDaysCD || dealer.creditDays || 0;
        } else if (hasRegular && hasCD) {
          // Mixed - use Regular as default
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        } else {
          // No products - reset to dealer default
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        }
      }

      return {
        ...prev,
        products: updatedProducts,
        isCDSalesOrder: hasCDSales,
        creditDays: newCreditDays,
        dueDate: prev.orderDate ? calculateDueDate(prev.orderDate, newCreditDays) : prev.dueDate
      }
    })
  }

  // Fetch modal products from server (paginated)
  const fetchModalProducts = async (page = 1, append = false) => {
    if (!formData.dealer) return
    setModalLoading(true)
    try {
      const params = {
        page,
        limit: 50,
        search: productModalSearch || undefined,
        brandId: productModalFilters.brand || undefined,
        categoryId: productModalFilters.category || undefined,
        subcategoryId: productModalFilters.subcategory || undefined,
      }
      // Remove undefined keys
      Object.keys(params).forEach(k => params[k] === undefined && delete params[k])
      const res = await apiService.getDealerAccessibleProducts(formData.dealer, params)
      const fetched = res.products || []
      const pagination = res.pagination || {}
      setModalProducts(prev => append ? [...prev, ...fetched] : fetched)
      setModalPage(page)
      setModalHasMore(page < (pagination.totalPages || 1))
      setModalTotalCount(pagination.totalItems || fetched.length)
    } catch (e) {
      console.error('Error fetching modal products:', e)
    } finally {
      setModalLoading(false)
    }
  }

  // Clear all product filters
  const handleClearProductFilters = () => {
    setProductModalSearch('')
    setProductModalFilters({
      brand: '',
      category: '',
      subcategory: '',
      level1: ''
    })
    setProductModalPage(1)
    setModalKeyboardIndex(-1)
    // Auto-focus search after clear
    setTimeout(() => modalSearchInputRef.current?.focus(), 50)
  }

  const handleOpenProductModal = () => {
    handleClearProductFilters()
    setModalProducts([])
    setModalPage(1)
    setModalHasMore(false)
    setModalKeyboardIndex(-1)
    setShowProductModal(true)
    // fetch will be triggered by useEffect watching showProductModal
  }

  const handleCloseProductModal = () => {
    setShowProductModal(false)
    handleClearProductFilters()
  }

  // Product management functions
  const addProductToOrder = async () => {
    if (!selectedProduct) return

    const product = availableProducts.find(p => p._id === selectedProduct)
    if (!product) return

    const existingProduct = formData.products.find(p => p.productId === product._id)
    if (existingProduct) {
      showDashboardAlert("Product already added to order")
      return
    }

    // Get dealer pricing for this product — use MRP (GST inclusive)
    const productPricing = dealerPricing[product._id]
    const unitPrice = product.mrp || product.totalAmount || productPricing?.mrp || ((productPricing?.sellingPrice || product.rateSlabs?.[0]?.rate || 0) * (1 + (product.gst || 0) / 100))

    const availWh = getAvailableWarehouses(product._id);
    const defaultWhObj = warehouses.find((w) => w.isDefault) || (warehouses.length === 1 ? warehouses[0] : null);
    const autoWh =
      (defaultWhObj && availWh.find((w) => w._id?.toString() === defaultWhObj._id?.toString())) ||
      (availWh.length === 1 ? availWh[0] : defaultWhObj);

    const baseSubcategoryId = getBaseSubcategoryId(product)
    const newProduct = {
      productId: product._id,
      productName: product.itemName,
      productCode: product.productCode,
      HSNCode: product.HSNCode,
      internalRate: product.internalRate || '',
      brandId: product.brand?._id || product.brand || null,
      categoryId: product.category?._id || product.category || null,
      subcategory1Id: product.subcategory1?._id || product.subcategory1 || null,
      subcategory2Id: product.subcategory2?._id || product.subcategory2 || null,
      subcategory3Id: product.subcategory3?._id || product.subcategory3 || null,
      subcategory4Id: product.subcategory4?._id || product.subcategory4 || null,
      subcategory5Id: product.subcategory5?._id || product.subcategory5 || null,
      baseSubcategoryId,
      subcategoryId: baseSubcategoryId,
      discountFamilyKey: baseSubcategoryId ? `subcategory:${baseSubcategoryId}` : null,
      salesType: product.salesType || 'Regular Sale',
      productType: product.productType || 'Regular Product',
      unit: product.unit || '',
      alternateUnit: product.alternateUnit || '',
      alternateUnitQuantity: product.alternateUnitQuantity || null,
      quantity: 1,
      unitPrice: unitPrice,
      gst: product.gst || 0,
      gstAmount: 0,
      totalPrice: 0,
      warehouse: autoWh?._id?.toString() || "",
      warehouseName: autoWh?.name || "",
      // Discount fields
      applicableDiscount: null,
      discountType: null,
      discountPercentage: 0,
      discountAmount: 0,
      availableLevels: [],
      selectedDiscountLevel: null,
      selectedDiscountLevels: [],
      manualDiscountLevels: {},
      dealerExtraDiscount: getDealerExtraDiscountRate(
        product,
        String(paymentStatusRef.current?.dealerInfo?.dealerId || '') === activeDealerIdRef.current
          ? (paymentStatusRef.current?.extraDiscounts || [])
          : []
      ),
      promisedEffectiveDiscountPercentage: null,
      requiredSequentialStageRatePercentage: 0,
      effectiveDiscountPercentage: 0,
      masterDiscountCapApplied: false,
      discountPolicySnapshot: null,
      discountPermissionSnapshot: null
    }

    // NEW: Check for applicable discounts
    try {
      const dealerType = dealers.find(d => d._id === formData.dealer)?.dealerType
      const discountResponse = await apiService.getApplicableDiscounts(
        product._id,
        'sales',
        dealerType
      )

      if (discountResponse.success && discountResponse.applicableDiscounts?.length > 0) {
        const discount = discountResponse.applicableDiscounts[0] // Highest priority

        newProduct.applicableDiscount = discount
        newProduct.discountType = discount.discountType

        if (discount.discountType === 'direct') {
          // Apply direct discount automatically
          newProduct.discountPercentage = discount.directDiscountPercentage || 0
          newProduct.selectedDiscountLevel = null
        } else if (discount.discountType === 'level_based') {
          // Level-based: User must select level (in invoice, not here)
          newProduct.availableLevels = discount.levels || []
          newProduct.discountPercentage = 0
          newProduct.selectedDiscountLevel = null
        } else if (discount.discountType === 'both') {
          // Both: Apply direct discount now, level selection in invoice
          newProduct.discountPercentage = discount.directDiscountPercentage || 0
          newProduct.availableLevels = discount.levels || []
          newProduct.selectedDiscountLevel = null
        }
      }
    } catch (error) {
      console.error("Error fetching discounts:", error)
      // Continue without discount
    }

    Object.assign(newProduct, recalculateProductDiscount(newProduct))

    setFormData(prev => {
      const updatedProducts = [...prev.products, newProduct];
      const hasRegular = updatedProducts.some(p => p.salesType === 'Regular Sale');
      const hasCD = updatedProducts.some(p => p.salesType === 'CD Sales');

      let newCreditDays = prev.creditDays;
      const dealer = dealers.find(d => d._id === prev.dealer);

      if (dealer) {
        if (hasRegular && !hasCD) {
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        } else if (hasCD && !hasRegular) {
          newCreditDays = dealer.creditDaysCD || dealer.creditDays || 0;
        } else if (hasRegular && hasCD) {
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        }
      }

      const newDueDate = prev.orderDate ? calculateDueDate(prev.orderDate, newCreditDays) : prev.dueDate;

      return {
        ...prev,
        products: updatedProducts,
        creditDays: newCreditDays,
        dueDate: newDueDate
      };
    });

    setSelectedProduct("");
  }

  const updateProduct = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      products: prev.products.map((product, i) => {
        if (i === index) {
          const updatedProduct = { ...product, [field]: value }

          // Update warehouse name if warehouse is selected
          if (field === 'warehouse') {
            // Try to find warehouse from available warehouses list first (from stock data)
            const availableWarehouses = getAvailableWarehouses(
              typeof updatedProduct.productId === 'object'
                ? (updatedProduct.productId._id || updatedProduct.productId)?.toString()
                : updatedProduct.productId?.toString() || String(updatedProduct.productId),
              value // Pass the new warehouse value to ensure it's included
            );
            const warehouseFromStock = availableWarehouses.find(w =>
              w._id?.toString() === value?.toString()
            );

            // Fallback to warehouses list if not found in stock data
            const warehouse = warehouseFromStock || warehouses.find(w =>
              w._id?.toString() === value?.toString()
            );

            updatedProduct.warehouseName = warehouse ? warehouse.name : ""
          }

          // Recalculate sequential discount, GST and total for any pricing/discount change.
          if (field === 'quantity' || field === 'unitPrice' || field === 'selectedDiscountLevel') {
            return recalculateProductDiscount(updatedProduct)
          }

          return updatedProduct
        }
        return product
      })
    }))
  }

  const updateProductDiscountSetup = (index, updater) => {
    setFormData(prev => ({
      ...prev,
      products: prev.products.map((product, productIndex) => {
        if (productIndex !== index) return product
        const updates = typeof updater === 'function' ? updater(product) : updater
        return recalculateProductDiscount({ ...product, ...updates })
      })
    }))
  }

  const handlePromisedDiscountChange = (index, rawValue) => {
    if (rawValue === '') {
      updateProductDiscountSetup(index, { promisedEffectiveDiscountPercentage: null })
      return
    }
    const value = toTwoDecimalDiscountRate(rawValue)
    if (value !== null) {
      updateProductDiscountSetup(index, { promisedEffectiveDiscountPercentage: value })
    }
  }

  const handlePromisedUnitPriceChange = (index, rawValue) => {
    if (rawValue === '') {
      updateProductDiscountSetup(index, { promisedEffectiveDiscountPercentage: null })
      return
    }
    updateProductDiscountSetup(index, product => {
      const promisedPercentage = calculatePromisedDiscountPercentage(product.unitPrice, rawValue)
      return promisedPercentage === null ? {} : {
        promisedEffectiveDiscountPercentage: promisedPercentage
      }
    })
  }

  const handleAdditionalPromiseStageChange = (index, rawValue) => {
    if (rawValue === '') {
      updateProductDiscountSetup(index, { promisedEffectiveDiscountPercentage: null })
      return
    }
    const stageRate = toTwoDecimalDiscountRate(rawValue)
    if (stageRate === null) return

    updateProductDiscountSetup(index, product => {
      const currentEffectiveRate = recalculateProductDiscount({
        ...product,
        promisedEffectiveDiscountPercentage: null
      }).effectiveDiscountPercentage
      return {
        // Apply the entered promise stage to the remaining value after the
        // actual Direct + configured Dealer Extra stages. Promise-editor
        // values are stored at the same two-decimal precision as the inputs.
        promisedEffectiveDiscountPercentage: toTwoDecimalDiscountRate(
          calculateSequentialEffectiveDiscount([
            currentEffectiveRate,
            stageRate
          ])
        )
      }
    })
  }

  const removeProductFromOrder = (index) => {
    const removedProduct = formData.products[index];
    if (removedProduct?.isSchemeFreeItem && removedProduct.schemeCode) {
      const scheme = eligibleSchemes.find(s => s.schemeCode === removedProduct.schemeCode);
      if (scheme) {
        setFreeItemChoices(prev => ({ ...prev, [scheme.schemeId]: 'later' }));
      }
    }

    setFormData(prev => {
      const updatedProducts = prev.products.filter((_, i) => i !== index)
      // Recalculate if order still has CD Sales products
      const hasCDSales = updatedProducts.some(p => p.salesType === 'CD Sales')

      // Update credit days based on remaining product types
      const hasRegular = updatedProducts.some(p => p.salesType === 'Regular Sale');
      const hasCD = updatedProducts.some(p => p.salesType === 'CD Sales');

      let newCreditDays = prev.creditDays;
      const dealer = dealers.find(d => d._id === prev.dealer);

      if (dealer) {
        if (hasRegular && !hasCD) {
          // Only Regular Sales products
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        } else if (hasCD && !hasRegular) {
          // Only CD Sales products
          newCreditDays = dealer.creditDaysCD || dealer.creditDays || 0;
        } else if (hasRegular && hasCD) {
          // Mixed - use Regular as default
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        } else {
          // No products - reset to dealer default
          newCreditDays = dealer.creditDaysRegular || dealer.creditDays || 0;
        }
      }

      return {
        ...prev,
        products: updatedProducts,
        isCDSalesOrder: hasCDSales,
        creditDays: newCreditDays,
        dueDate: prev.orderDate ? calculateDueDate(prev.orderDate, newCreditDays) : prev.dueDate
      }
    })
  }

  const getAvailableWarehouses = (productId, currentWarehouseId = null) => {
    if (!productId) return []

    const searchProductId = productId.toString()

    // Get stock data for this product - try different field names
    const productStock = allStockData.filter(stock => {
      // Convert both to strings for comparison since productId might be ObjectId
      const stockProductId = stock.productId?.toString() || stock.product?._id?.toString() || stock.product?.toString() || stock._id?.toString()

      return stockProductId === searchProductId
    })

    // If we have stock data, use it
    if (productStock.length > 0) {
      // Get unique warehouses with stock for this product
      const warehouseMap = new Map()

      productStock.forEach(stock => {
        const warehouseId = stock.warehouseId?.toString() || stock.warehouse?._id?.toString() || stock.warehouse?.toString()
        const warehouseName = stock.warehouseName || stock.warehouse?.name || stock.warehouse || 'Unknown Warehouse'
        const netStock = stock.netStock !== undefined ? stock.netStock : (stock.stock || stock.quantity || 0)

        if (warehouseId) {
          // If warehouse already exists, use the one with higher stock or more complete data
          if (!warehouseMap.has(warehouseId) || (warehouseMap.get(warehouseId).stock < netStock)) {
            warehouseMap.set(warehouseId, {
              _id: warehouseId,
              name: warehouseName,
              stock: Math.max(0, netStock) // Ensure non-negative
            })
          }
        }
      })

      // If there's a current warehouse that's not in the stock data, add it to the list
      if (currentWarehouseId) {
        const currentWarehouseIdStr = currentWarehouseId.toString();
        if (!warehouseMap.has(currentWarehouseIdStr)) {
          // Find the warehouse from the warehouses list
          const currentWarehouse = warehouses.find(w =>
            w._id?.toString() === currentWarehouseIdStr
          );
          if (currentWarehouse) {
            warehouseMap.set(currentWarehouseIdStr, {
              _id: currentWarehouseIdStr,
              name: currentWarehouse.name,
              stock: 0 // Unknown stock
            });
          }
        }
      }

      const warehousesWithStock = Array.from(warehouseMap.values())
      return warehousesWithStock
    }

    return warehouses.map(warehouse => ({
      _id: warehouse._id,
      name: warehouse.name,
      stock: 0 // Unknown stock - will show as 0
    }))
  }

  // Since we're using server-side filtering, we don't need client-side filtering anymore
  // The salesOrders state already contains the filtered results from the server

  // Status color mapping
  const getStatusColor = (status) => {
    const colors = {
      "Pending": "bg-yellow-100 text-yellow-800",
      "Confirmed": "bg-blue-100 text-blue-800",
      "Processing": "bg-purple-100 text-purple-800",
      "In Transit": "bg-indigo-100 text-indigo-800",
      "Delivered": "bg-green-100 text-green-800",
      "Cancelled": "bg-red-100 text-red-800",
      "Rejected": "bg-red-100 text-red-800",
      "Rescheduled": "bg-orange-100 text-orange-800",
      "Missing": "bg-red-100 text-red-800",
      "Expired": "bg-gray-100 text-gray-800"
    }
    return colors[status] || "bg-gray-100 text-gray-800"
  }

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Authentication Required</h2>
          <p className="text-gray-600">Please log in to access the Sales Order Dashboard.</p>
        </div>
      </div>
    )
  }

  if (!canViewSalesOrders) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h2>
          <p className="text-gray-600">You do not have permission to view Sales Orders.</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Error</h2>
          <p className="text-gray-600">{error}</p>
          <button
            onClick={() => {
              setError(null)
              loadMasterData()
              loadSalesOrders(currentPage)
            }}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Retry
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="px-2 py-6">
      {/* Edit Loading Overlay */}
      {editLoading && (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-white/70 backdrop-blur-sm">
          <Lottie animationData={editLoaderAnimation} loop style={{ width: 160, height: 160 }} />
          <p className="mt-2 text-gray-600 font-medium text-sm">Loading order details...</p>
        </div>
      )}

      {/* SE Order Request Prefill Loading Overlay */}
      {prefillLoading && (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-gradient-to-br from-indigo-50 to-white">
          <div className="bg-white rounded-3xl shadow-2xl border border-indigo-100 px-12 py-10 flex flex-col items-center gap-5 min-w-[320px] max-w-sm">
            {/* Icon + spinner ring */}
            <div className="relative w-20 h-20">
              <svg className="w-20 h-20 animate-spin text-indigo-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-15" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2.5" />
                <path className="opacity-80" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Text */}
            <div className="text-center">
              <p className="text-lg font-extrabold text-gray-900 tracking-tight">Preparing Sales Order</p>
              <p className="text-sm text-indigo-600 font-semibold mt-1">From SE Order Request</p>
            </div>

            {/* Step message */}
            <div className="w-full bg-indigo-50 rounded-xl px-4 py-3 text-center min-h-[44px] flex items-center justify-center">
              <p className="text-sm text-indigo-700 font-medium">
                {prefillStep || 'Initialising…'}
              </p>
            </div>

            {/* Animated progress bar */}
            <div className="w-full h-1.5 bg-indigo-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full animate-pulse"
                style={{ width: '60%' }}
              />
            </div>

            <p className="text-xs text-gray-400 text-center">
              Loading dealer, products &amp; discounts — please wait
            </p>
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Sales Order Dashboard</h1>
          <p className="text-lg text-gray-600">Manage and track all sales orders with credit management.</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm whitespace-nowrap"
            title="Refresh data (Ctrl+R)"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
          <button
            onClick={handleMigrateStockStatus}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm whitespace-nowrap"
            title="Fix Unknown stock status for all orders"
          >
            <CheckCircle className="w-4 h-4" />
            Fix Stock
          </button>
          <button
            onClick={handleMigrateDiscounts}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm whitespace-nowrap"
            title="Recalculate discount-aware totals for all existing orders"
          >
            <RefreshCw className="w-4 h-4" />
            Fix Discounts
          </button>
        </div>
      </div>

      {/* Pricing Error Warning Banner */}
      {pricingError && (
        <div className="mb-6 bg-red-50 border-l-4 border-red-500 p-4 rounded-lg shadow-md">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0" />
            <div>
              <h3 className="font-semibold text-red-900">
                ⚠️ Dealer Pricing Not Available
              </h3>
              <p className="text-sm text-red-700">
                Failed to load dealer-specific pricing. Using default product prices. Orders may have incorrect prices.
                <button
                  onClick={() => window.location.reload()}
                  className="ml-2 underline hover:no-underline font-medium"
                >
                  Refresh Page
                </button>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Expiry Notification Banner */}
      {expiringOrders.length > 0 && (
        <div className="mb-6 bg-orange-50 border-l-4 border-orange-500 p-4 rounded-lg shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6 text-orange-600 flex-shrink-0" />
              <div>
                <h3 className="font-semibold text-orange-900">
                  {expiringOrders.length} Order{expiringOrders.length > 1 ? 's' : ''} Expiring Soon
                </h3>
                <p className="text-sm text-orange-700">
                  {expiringOrders.filter(o => o.isUrgent).length > 0 && (
                    <span className="font-medium">
                      {expiringOrders.filter(o => o.isUrgent).length} urgent (within 24 hours)
                    </span>
                  )}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowExpiringModal(true)}
              className="px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 transition-colors flex items-center gap-2"
            >
              <Eye size={16} />
              View Details
            </button>
          </div>
        </div>
      )}

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6 px-2">
        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
              <p className="text-sm font-medium text-gray-600">Total Orders</p>
              <p className="text-2xl font-bold text-gray-900">{totalItems}</p>
              </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <ShoppingCart className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
              <p className="text-sm font-medium text-gray-600">Total Value</p>
              <p className="text-2xl font-bold text-gray-900">
                ₹{salesOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0).toLocaleString()}
              </p>
              </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <IndianRupee className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
              <p className="text-sm font-medium text-gray-600">Pending Orders</p>
              <p className="text-2xl font-bold text-gray-900">
                {salesOrders.filter(order => order.status === 'Pending').length}
              </p>
              </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <Clock className="w-6 h-6 text-purple-500" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
              <p className="text-sm font-medium text-gray-600">Avg. Order Value</p>
              <p className="text-2xl font-bold text-gray-900">
                ₹{salesOrders.length > 0 ? Math.round(salesOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0) / salesOrders.length).toLocaleString() : 0}
              </p>
              </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-orange-500" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md p-4 border-l-4 border-teal-500">
            <div className="flex items-center justify-between">
              <div>
              <p className="text-sm font-medium text-gray-600">Avg. Credit Days</p>
              <p className="text-2xl font-bold text-gray-900">
                {salesOrders.length > 0 ? Math.round(salesOrders.reduce((sum, order) => sum + (order.creditDays || 0), 0) / salesOrders.length) : 0} days
              </p>
              </div>
            <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center">
              <Calendar className="w-6 h-6 text-teal-500" />
            </div>
            </div>
          </div>
        </div>

      {/* Filters and Actions Section */}
      <div className="bg-white rounded-lg shadow-md p-4 mb-4 mx-2">
          <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
          {/* Search Bar */}
          <div className="flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search orders, dealers (Ctrl+F)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Filter Dropdowns with Search and Action Buttons */}
            <div className="flex gap-2 items-center flex-wrap">
              {/* Dealer Filter with Search */}
              <div className="relative searchable-dropdown">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Filter by Dealer"
                    value={dealerFilterSearch}
                    onChange={(e) => {
                      setDealerFilterSearch(e.target.value)
                      setShowDealerFilterDropdown(true)
                    }}
                    onFocus={() => setShowDealerFilterDropdown(true)}
                    className="w-48 px-4 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                </div>
                {showDealerFilterDropdown && (
                  <div className="absolute z-20 w-48 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDealerFilter("")
                        setDealerFilterSearch("")
                        setShowDealerFilterDropdown(false)
                      }}
                      className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 ${
                        !selectedDealerFilter ? 'bg-blue-50 font-medium' : ''
                      }`}
                    >
                      All Dealers
                    </button>
                    {dealers
                      .filter(dealer =>
                        dealer.name?.toLowerCase().includes(dealerFilterSearch.toLowerCase()) ||
                        dealer.code?.toLowerCase().includes(dealerFilterSearch.toLowerCase())
                      )
                      .map(dealer => (
                        <button
                          key={dealer._id}
                          type="button"
                          onClick={() => {
                            setSelectedDealerFilter(dealer._id)
                            setDealerFilterSearch(dealer.name)
                            setShowDealerFilterDropdown(false)
                          }}
                          className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0 ${
                            selectedDealerFilter === dealer._id ? 'bg-blue-50 font-medium' : ''
                          }`}
                        >
                          <div className="font-medium text-gray-900">{dealer.name}</div>
                          {dealer.code && (
                            <div className="text-sm text-gray-500">{dealer.code}</div>
                          )}
                        </button>
                      ))}
                    {dealers.filter(dealer =>
                      dealer.name?.toLowerCase().includes(dealerFilterSearch.toLowerCase()) ||
                      dealer.code?.toLowerCase().includes(dealerFilterSearch.toLowerCase())
                    ).length === 0 && (
                      <div className="px-4 py-3 text-gray-500 text-center">No dealers found</div>
                    )}
                  </div>
                )}
                {selectedDealerFilter && (
                  <div className="mt-1">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {dealers.find(d => d._id === selectedDealerFilter)?.name || 'Selected'}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDealerFilter("")
                          setDealerFilterSearch("")
                        }}
                        className="ml-1 text-blue-600 hover:text-blue-800"
                      >
                        ×
                      </button>
                    </span>
                  </div>
                )}
              </div>

              {/* Product Filter with Search */}
              <div className="relative searchable-dropdown">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Filter by Product"
                    value={productFilterSearch}
                    onChange={(e) => {
                      setProductFilterSearch(e.target.value)
                      setShowProductFilterDropdown(true)
                    }}
                    onFocus={() => setShowProductFilterDropdown(true)}
                    className="w-48 px-4 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                    <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                </div>
                {showProductFilterDropdown && (
                  <div className="absolute z-20 w-48 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProductFilter("")
                        setProductFilterSearch("")
                        setShowProductFilterDropdown(false)
                      }}
                      className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 ${
                        !selectedProductFilter ? 'bg-blue-50 font-medium' : ''
                      }`}
                    >
                      All Products
                    </button>
                    {products
                      .filter(product => matchesProductSearch(product, productFilterSearch))
                      .map(product => (
                        <button
                          key={product._id}
                          type="button"
                          onClick={() => {
                            setSelectedProductFilter(product._id)
                            setProductFilterSearch(product.itemName)
                            setShowProductFilterDropdown(false)
                          }}
                          className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0 ${
                            selectedProductFilter === product._id ? 'bg-blue-50 font-medium' : ''
                          }`}
                        >
                          <div className="font-medium text-gray-900">{product.itemName}</div>
                          {product.productCode && (
                            <div className="text-sm text-gray-500">{product.productCode}</div>
                          )}
                        </button>
                      ))}
                    {products.filter(product =>
                      matchesProductSearch(product, productFilterSearch)
                    ).length === 0 && (
                      <div className="px-4 py-3 text-gray-500 text-center">No products found</div>
                    )}
                  </div>
                )}
                {selectedProductFilter && (
                  <div className="mt-1">
                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {products.find(p => p._id === selectedProductFilter)?.itemName || 'Selected'}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProductFilter("")
                          setProductFilterSearch("")
                        }}
                        className="ml-1 text-blue-600 hover:text-blue-800"
                      >
                        ×
                      </button>
                    </span>
                  </div>
                )}
              </div>

              {/* Reset Filters Button - Smaller size */}
              {(selectedDealerFilter || selectedProductFilter || searchTerm || selectedStatusFilter !== "All" ||
                dateRangeFilter !== "all" || expiredFilter !== "all" || orderTypeFilter !== "all" ||
                warehouseFilter || regionFilter || dealerTypeFilter || creditDaysFilter !== "all" ||
                amountRangeFilter.min || amountRangeFilter.max) && (
                <button
                  onClick={handleResetFilters}
                  className="px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center gap-1.5 text-sm whitespace-nowrap"
                  title="Reset all filters"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Reset
                </button>
              )}

              {/* Advanced Filters Button */}
              <button
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 text-sm whitespace-nowrap ${
                  showAdvancedFilters
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
                title="Advanced Filters"
              >
                <Filter className="w-4 h-4" />
                Advanced
                {(dateRangeFilter !== "all" || expiredFilter !== "all" || orderTypeFilter !== "all" ||
                  warehouseFilter || regionFilter || dealerTypeFilter || creditDaysFilter !== "all" ||
                  amountRangeFilter.min || amountRangeFilter.max) && (
                  <span className="ml-1 bg-red-500 text-white px-1.5 py-0.5 rounded-full text-xs">
                    {[dateRangeFilter !== "all", expiredFilter !== "all", orderTypeFilter !== "all",
                      warehouseFilter, regionFilter, dealerTypeFilter, creditDaysFilter !== "all",
                      amountRangeFilter.min, amountRangeFilter.max].filter(Boolean).length}
                  </span>
                )}
              </button>

              {/* Refresh and Add Order Buttons */}

              {/* Fix Stock Status button - moved to page header */}
              {/* Fix Discount Totals button - moved to page header */}
              <button
                onClick={() => setShowShortcutsHelp(true)}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors whitespace-nowrap"
                title="Keyboard Shortcuts (?)"
              >
                <span className="text-lg">⌨️</span>
                Shortcuts
              </button>
              {canCreateSalesOrders && (
              <button
                onClick={handleAdd}
                disabled={modalOpening}
                className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap disabled:opacity-80 disabled:cursor-not-allowed min-w-[140px] justify-center"
                title="Add Order (Alt+N)"
              >
                {modalOpening ? (
                  <>
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Loading...
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5" />
                    Add Order
                    <KeyboardShortcut keys={['Alt', 'N']} className="ml-2 opacity-70" />
                  </>
                )}
              </button>
              )}
            </div>
          </div>

          {/* Status Tabs */}
        <div className="flex gap-2 mt-6">
              <button
            onClick={() => setSelectedStatusFilter("All")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "All"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            All
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Recent")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Recent"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Recent <span className="ml-1 bg-gray-300 text-gray-700 px-2 py-1 rounded-full text-xs">
                    {salesOrders.filter(order => {
                const sevenDaysAgo = new Date()
                sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
                return new Date(order.orderDate) >= sevenDaysAgo
                    }).length}
                  </span>
              </button>
          <button
            onClick={() => setSelectedStatusFilter("Pending")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Pending"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Pending
          </button>
          <button
            onClick={() => setSelectedStatusFilter("StockArrived")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
              selectedStatusFilter === "StockArrived"
                ? "bg-green-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            <CheckCircle size={16} />
            Stock Arrived ({stockArrivedCount})
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Confirmed")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Confirmed"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Confirmed
          </button>
          {/* Quick link to Delivery Assignment when viewing Confirmed orders */}
          {selectedStatusFilter === "Confirmed" && (
            <button
              onClick={() => navigate('/de-app/assignment')}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-orange-600 text-white hover:bg-orange-700 transition-colors flex items-center gap-2"
              title="Go to Delivery Assignment"
            >
              <Truck className="w-4 h-4" />
              Assign Delivery
            </button>
          )}
          <button
            onClick={() => setSelectedStatusFilter("In Transit")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "In Transit"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            In Transit
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Processing")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Processing"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Processing
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Delivered")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Delivered"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Delivered
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Cancelled")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Cancelled"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Cancelled
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Rejected")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Rejected"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Rejected
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Rescheduled")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Rescheduled"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Rescheduled
          </button>
          <button
            onClick={() => setSelectedStatusFilter("Missing")}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedStatusFilter === "Missing"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-700 hover:bg-gray-200"
            }`}
          >
            Missing
          </button>

          {/* Hide/Show Delivered Orders Toggle */}
          <button
            onClick={() => { setHideDelivered(prev => !prev); setCurrentPage(1); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap border ${
              hideDelivered
                ? 'bg-orange-50 text-orange-700 border-orange-300 hover:bg-orange-100'
                : 'bg-green-50 text-green-700 border-green-300 hover:bg-green-100'
            }`}
            title={hideDelivered ? 'Delivered orders are hidden — click to show' : 'Click to hide delivered orders'}
          >
            <Eye className="w-4 h-4" />
            {hideDelivered ? 'Show Delivered' : 'Hide Delivered'}
          </button>
          </div>

          {/* Advanced Filters Panel */}
          {showAdvancedFilters && (
            <div className="mt-6 p-6 bg-gray-50 rounded-lg border border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <Filter className="w-5 h-5" />
                Advanced Filters
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Date Range Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Date Range
                  </label>
                  <select
                    value={dateRangeFilter}
                    onChange={(e) => setDateRangeFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="all">All Time</option>
                    <option value="1day">Last 24 Hours</option>
                    <option value="7days">Last 7 Days</option>
                    <option value="30days">Last 30 Days</option>
                    <option value="6months">Last 6 Months</option>
                    <option value="1year">Last 1 Year</option>
                    <option value="custom">Custom Range</option>
                  </select>
                </div>

                {/* Custom Date Range */}
                {dateRangeFilter === "custom" && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={customDateRange.startDate}
                        onChange={(e) => setCustomDateRange(prev => ({ ...prev, startDate: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        End Date
                      </label>
                      <input
                        type="date"
                        value={customDateRange.endDate}
                        onChange={(e) => setCustomDateRange(prev => ({ ...prev, endDate: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </>
                )}

                {/* Expired Orders Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Expiry Status
                  </label>
                  <select
                    value={expiredFilter}
                    onChange={(e) => setExpiredFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="all">All Orders</option>
                    <option value="expired">Expired Only</option>
                    <option value="notExpired">Not Expired</option>
                    <option value="expiringSoon">Expiring Soon (7 days)</option>
                  </select>
                </div>

                {/* Order Type Filter (CD vs Regular) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Order Type
                  </label>
                  <select
                    value={orderTypeFilter}
                    onChange={(e) => setOrderTypeFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="all">All Types</option>
                    <option value="cd">CD Sales Orders</option>
                    <option value="regular">Regular Sales Orders</option>
                    <option value="outOfStock">Out of Stock Orders</option>
                  </select>
                </div>

                {/* Warehouse Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Warehouse
                  </label>
                  <div className="relative searchable-dropdown">
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search warehouse..."
                        value={warehouseFilterSearch}
                        onChange={(e) => {
                          setWarehouseFilterSearch(e.target.value)
                          setShowWarehouseFilterDropdown(true)
                        }}
                        onFocus={() => setShowWarehouseFilterDropdown(true)}
                        className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                    </div>
                    {showWarehouseFilterDropdown && (
                      <div className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setWarehouseFilter("")
                            setWarehouseFilterSearch("")
                            setShowWarehouseFilterDropdown(false)
                          }}
                          className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 ${
                            !warehouseFilter ? 'bg-blue-50 font-medium' : ''
                          }`}
                        >
                          All Warehouses
                        </button>
                        {warehouses
                          .filter(warehouse =>
                            warehouse.name?.toLowerCase().includes(warehouseFilterSearch.toLowerCase()) ||
                            warehouse.code?.toLowerCase().includes(warehouseFilterSearch.toLowerCase())
                          )
                          .map(warehouse => (
                            <button
                              key={warehouse._id}
                              type="button"
                              onClick={() => {
                                setWarehouseFilter(warehouse._id)
                                setWarehouseFilterSearch(warehouse.name)
                                setShowWarehouseFilterDropdown(false)
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0 ${
                                warehouseFilter === warehouse._id ? 'bg-blue-50 font-medium' : ''
                              }`}
                            >
                              <div className="font-medium text-gray-900">{warehouse.name}</div>
                              {warehouse.code && (
                                <div className="text-sm text-gray-500">{warehouse.code}</div>
                              )}
                            </button>
                          ))}
                        {warehouses.filter(warehouse =>
                          warehouse.name?.toLowerCase().includes(warehouseFilterSearch.toLowerCase()) ||
                          warehouse.code?.toLowerCase().includes(warehouseFilterSearch.toLowerCase())
                        ).length === 0 && (
                          <div className="px-4 py-3 text-gray-500 text-center">No warehouses found</div>
                        )}
                      </div>
                    )}
                    {warehouseFilter && (
                      <div className="mt-1">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {warehouses.find(w => w._id === warehouseFilter)?.name || 'Selected'}
                          <button
                            type="button"
                            onClick={() => {
                              setWarehouseFilter("")
                              setWarehouseFilterSearch("")
                            }}
                            className="ml-1 text-blue-600 hover:text-blue-800"
                          >
                            ×
                          </button>
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Region Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Region
                  </label>
                  <div className="relative searchable-dropdown">
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search region..."
                        value={regionFilterSearch}
                        onChange={(e) => {
                          setRegionFilterSearch(e.target.value)
                          setShowRegionFilterDropdown(true)
                        }}
                        onFocus={() => setShowRegionFilterDropdown(true)}
                        className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                    </div>
                    {showRegionFilterDropdown && (
                      <div className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setRegionFilter("")
                            setRegionFilterSearch("")
                            setShowRegionFilterDropdown(false)
                          }}
                          className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 ${
                            !regionFilter ? 'bg-blue-50 font-medium' : ''
                          }`}
                        >
                          All Regions
                        </button>
                        {regions
                          .filter(region =>
                            region.name?.toLowerCase().includes(regionFilterSearch.toLowerCase()) ||
                            region.code?.toLowerCase().includes(regionFilterSearch.toLowerCase())
                          )
                          .map(region => (
                            <button
                              key={region._id}
                              type="button"
                              onClick={() => {
                                setRegionFilter(region._id)
                                setRegionFilterSearch(region.name)
                                setShowRegionFilterDropdown(false)
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0 ${
                                regionFilter === region._id ? 'bg-blue-50 font-medium' : ''
                              }`}
                            >
                              <div className="font-medium text-gray-900">{region.name}</div>
                              {region.code && (
                                <div className="text-sm text-gray-500">{region.code}</div>
                              )}
                            </button>
                          ))}
                        {regions.filter(region =>
                          region.name?.toLowerCase().includes(regionFilterSearch.toLowerCase()) ||
                          region.code?.toLowerCase().includes(regionFilterSearch.toLowerCase())
                        ).length === 0 && (
                          <div className="px-4 py-3 text-gray-500 text-center">No regions found</div>
                        )}
                      </div>
                    )}
                    {regionFilter && (
                      <div className="mt-1">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {regions.find(r => r._id === regionFilter)?.name || 'Selected'}
                          <button
                            type="button"
                            onClick={() => {
                              setRegionFilter("")
                              setRegionFilterSearch("")
                            }}
                            className="ml-1 text-blue-600 hover:text-blue-800"
                          >
                            ×
                          </button>
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Dealer Type Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Dealer Type
                  </label>
                  <div className="relative searchable-dropdown">
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search dealer type..."
                        value={dealerTypeFilterSearch}
                        onChange={(e) => {
                          setDealerTypeFilterSearch(e.target.value)
                          setShowDealerTypeFilterDropdown(true)
                        }}
                        onFocus={() => setShowDealerTypeFilterDropdown(true)}
                        className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                    </div>
                    {showDealerTypeFilterDropdown && (
                      <div className="absolute z-20 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setDealerTypeFilter("")
                            setDealerTypeFilterSearch("")
                            setShowDealerTypeFilterDropdown(false)
                          }}
                          className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 ${
                            !dealerTypeFilter ? 'bg-blue-50 font-medium' : ''
                          }`}
                        >
                          All Dealer Types
                        </button>
                        {dealerTypes
                          .filter(type =>
                            type.name?.toLowerCase().includes(dealerTypeFilterSearch.toLowerCase()) ||
                            type.code?.toLowerCase().includes(dealerTypeFilterSearch.toLowerCase())
                          )
                          .map(type => (
                            <button
                              key={type._id}
                              type="button"
                              onClick={() => {
                                setDealerTypeFilter(type._id)
                                setDealerTypeFilterSearch(type.name)
                                setShowDealerTypeFilterDropdown(false)
                              }}
                              className={`w-full px-4 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0 ${
                                dealerTypeFilter === type._id ? 'bg-blue-50 font-medium' : ''
                              }`}
                            >
                              <div className="font-medium text-gray-900">{type.name}</div>
                              {type.description && (
                                <div className="text-sm text-gray-500">{type.description}</div>
                              )}
                            </button>
                          ))}
                        {dealerTypes.filter(type =>
                          type.name?.toLowerCase().includes(dealerTypeFilterSearch.toLowerCase()) ||
                          type.code?.toLowerCase().includes(dealerTypeFilterSearch.toLowerCase())
                        ).length === 0 && (
                          <div className="px-4 py-3 text-gray-500 text-center">No dealer types found</div>
                        )}
                      </div>
                    )}
                    {dealerTypeFilter && (
                      <div className="mt-1">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {dealerTypes.find(dt => dt._id === dealerTypeFilter)?.name || 'Selected'}
                          <button
                            type="button"
                            onClick={() => {
                              setDealerTypeFilter("")
                              setDealerTypeFilterSearch("")
                            }}
                            className="ml-1 text-blue-600 hover:text-blue-800"
                          >
                            ×
                          </button>
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Credit Days Range Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Credit Days
                  </label>
                  <select
                    value={creditDaysFilter}
                    onChange={(e) => setcreditDaysFilter(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="all">All Credit Days</option>
                    <option value="0">Cash (0 days)</option>
                    <option value="1-7">1-7 Days</option>
                    <option value="8-15">8-15 Days</option>
                    <option value="16-30">16-30 Days</option>
                    <option value="30+">30+ Days</option>
                  </select>
                </div>

                {/* Amount Range Filter */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Min Amount (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="Min amount"
                    value={amountRangeFilter.min}
                    onChange={(e) => setAmountRangeFilter(prev => ({ ...prev, min: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Max Amount (₹)
                  </label>
                  <input
                    type="number"
                    placeholder="Max amount"
                    value={amountRangeFilter.max}
                    onChange={(e) => setAmountRangeFilter(prev => ({ ...prev, max: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Apply/Clear Buttons */}
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setCurrentPage(1)}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Apply Filters
                </button>
                <button
                  onClick={() => {
                    setDateRangeFilter("all")
                    setCustomDateRange({ startDate: "", endDate: "" })
                    setExpiredFilter("all")
                    setOrderTypeFilter("all")
                    setWarehouseFilter("")
                    setRegionFilter("")
                    setDealerTypeFilter("")
                    setcreditDaysFilter("all")
                    setAmountRangeFilter({ min: "", max: "" })
                    // Reset search states
                    setWarehouseFilterSearch("")
                    setRegionFilterSearch("")
                    setDealerTypeFilterSearch("")
                  }}
                  className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Clear Advanced Filters
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Orders Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden mx-2">
          {/* Filter Results Summary */}
          <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <div className="text-sm text-gray-600">
                Showing {salesOrders.length} of {totalItems} orders
                {(selectedDealerFilter || selectedProductFilter || searchTerm || selectedStatusFilter !== "All" ||
                  dateRangeFilter !== "all" || expiredFilter !== "all" || orderTypeFilter !== "all" ||
                  warehouseFilter || regionFilter || dealerTypeFilter || creditDaysFilter !== "all" ||
                  amountRangeFilter.min || amountRangeFilter.max) && (
                  <span className="ml-2 text-blue-600">(filtered)</span>
                )}
                <span className="ml-2 text-gray-500">
                  Page {currentPage} of {totalPages}
                </span>
              </div>
              <div className="text-sm text-gray-500">
                {salesOrders.length > 0 && (
                  <>Total Value: ₹{salesOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0).toLocaleString()}</>
                )}
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Order Number</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Dealer</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Products</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Total Items</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Total Amount</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Order Date</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Invoice</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Stock Status</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Expiry</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
              {salesOrders.map((order, index) => (
                  <tr
                    key={order._id}
                    id={`order-row-${index}`}
                    className={`hover:bg-gray-50 transition-colors duration-150 cursor-pointer ${
                      ['waiting', 'partial'].includes(computeEffectiveStockStatus(order).status)
                        ? 'bg-orange-50 border-l-4 border-l-orange-500'
                        : ''
                    } ${
                      selectedOrderIndex === index ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''
                    }`}
                    onClick={() => {
                      setSelectedOrderIndex(index)
                      handleView(order)
                    }}
                  >
                    <td className="px-4 py-3 text-sm font-medium text-blue-600">
                      <div className="flex items-center gap-2">
                        {order.orderNumber}

                        {/* Show stock status badges using computed status */}
                        {(() => {
                          const { status: stockSt, available: stockAvail, total: stockTotal } = computeEffectiveStockStatus(order);
                          if (stockSt === 'waiting') return (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-orange-100 text-orange-800 rounded-full" title="Products are out of stock">
                              <AlertTriangle size={12} />
                              Out of Stock
                            </span>
                          );
                          if (stockSt === 'partial') return (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 rounded-full" title={`${stockAvail}/${stockTotal} products available`}>
                              <CheckCircle size={12} />
                              Partial ({stockAvail}/{stockTotal})
                            </span>
                          );
                          if (stockSt === 'ready' && order.status === 'Pending') return (
                            <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full animate-pulse" title="All products available - ready to process">
                              <CheckCircle size={12} />
                              Stock Ready!
                            </span>
                          );
                          return null;
                        })()}

                        {order.creditOverlimit?.isOverlimit && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-orange-100 text-orange-800 rounded-full" title={`Credit limit exceeded by ₹${Number(order.creditOverlimit.overlimitAmount || 0).toLocaleString()}`}>
                            <AlertTriangle size={12} />
                            Overlimit
                          </span>
                        )}
                        {needsCreditDecision(order) && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-red-100 text-red-800 rounded-full animate-pulse" title="Pending Super Admin credit decision">
                            <AlertTriangle size={12} />
                            Needs Approval
                          </span>
                        )}
                        {order.creditOverlimit?.rejectedBy && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-gray-200 text-gray-800 rounded-full" title={`Rejected by ${getActorLabel(order.creditOverlimit.rejectedBy) || 'Super Admin'}`}>
                            <X size={12} />
                            Rejected{getActorLabel(order.creditOverlimit.rejectedBy) ? ` · ${getActorLabel(order.creditOverlimit.rejectedBy)}` : ''}
                          </span>
                        )}
                      </div>
                      {/* Which schemes were given on this order. Written on create and
                          previously never read back, so a scheme order looked identical
                          to a normal one in the list. */}
                      {order.appliedSchemes?.length > 0 && (
                        <div className="mt-1">
                          <AppliedSchemesPanel schemes={order.appliedSchemes} compact />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">{order.dealerName}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                      <div>
                      {order.products && order.products.length > 0 ? (
                        <>
                          {order.products[0]?.productName || order.products[0]?.product?.itemName || 'Unknown Product'}
                        {order.products.length > 1 && (
                            <span className="text-gray-500"> +{order.products.length - 1} more</span>
                          )}
                        </>
                      ) : (
                        <span className="text-gray-500">No products</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                    {order.products ? order.products.reduce((sum, product) => sum + (product.quantity || 0), 0) : 0}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900">
                    ₹{(order.totalAmount || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">
                    {order.orderDate ? new Date(order.orderDate).toLocaleDateString('en-GB') : 'N/A'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                          {order.status}
                        </span>
                        {needsCreditDecision(order) && (
                          <span className="text-xs text-red-600 font-semibold flex items-center gap-1">
                            <AlertTriangle size={10} />
                            Needs Approval
                          </span>
                        )}
                        {order.creditOverlimit?.rejectedBy && (
                          <span className="text-xs text-gray-700 font-semibold">
                            Credit Rejected{getActorLabel(order.creditOverlimit.rejectedBy) ? ` by ${getActorLabel(order.creditOverlimit.rejectedBy)}` : ''}
                          </span>
                        )}
                      </div>
                    </td>
                    {/* Invoice Status Column */}
                    <td className="px-4 py-3">
                      {order.status === 'Confirmed' || order.status === 'Processing' || order.status === 'Delivered' ? (
                        order.hasInvoice ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">
                            <CheckCircle size={11} />
                            Created
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium bg-orange-100 text-orange-800 rounded-full">
                            <AlertTriangle size={11} />
                            Pending
                          </span>
                        )
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </td>
                    {/* Stock Status Column */}
                    <td className="px-4 py-3">
                      <StockStatusBadge order={order} />
                    </td>
                    <td className="px-4 py-3">
                      {order.expiryDate && order.status === 'Pending' ? (
                        <div className="flex flex-col gap-1">
                          <span className={`text-xs font-medium ${
                            order.isExpired ? 'text-red-600' :
                            isExpiringSoon(order) ? 'text-orange-600' : 'text-blue-600'
                          }`}>
                            {order.isExpired ? '❌ Expired' : `⏰ ${formatExpiryDate(order.expiryDate)}`}
                          </span>
                          {!order.isExpired && (
                            <span className={`text-xs ${
                              isExpiringSoon(order) ? 'text-orange-500' : 'text-gray-500'
                            }`}>
                              {getTimeUntilExpiry(order.expiryDate)}
                            </span>
                          )}
                        </div>
                      ) : order.status === 'Pending' && !order.expiryDate ? (
                        <button
                          onClick={() => openSetExpiryModal(order)}
                          className="text-xs text-blue-600 hover:text-blue-800 underline"
                        >
                          Set Expiry
                        </button>
                      ) : (
                        <span className="text-xs text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleView(order);
                          }}
                        className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors duration-200"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {/* Only show edit button for Pending, Confirmed, and Processing orders */}
                        {canUpdateSalesOrders && ['Pending', 'Confirmed', 'Processing'].includes(order.status) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEdit(order);
                            }}
                            className="p-2 text-green-600 hover:bg-green-100 rounded-lg transition-colors duration-200"
                            title="Edit Order"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        {/* Refresh Stock Status button for out-of-stock and partial stock orders */}
                        {order.status === 'Pending' && ['unknown', 'waiting', 'partial'].includes(computeEffectiveStockStatus(order).status) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRefreshStockStatus(order);
                            }}
                            className="p-2 text-purple-600 hover:bg-purple-100 rounded-lg transition-colors duration-200"
                            title="Refresh Stock Status (auto-refreshes every 3 hours)"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                        {/* Expiry Actions Menu */}
                        {order.expiryDate && !order.isExpired && order.status === 'Pending' && (
                          <div className="relative">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setShowExpiryMenu(showExpiryMenu === order._id ? null : order._id)
                              }}
                              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors duration-200"
                              title="Expiry Actions"
                            >
                              <AlertTriangle className="w-4 h-4" />
                            </button>
                            {showExpiryMenu === order._id && (
                              <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-50 border border-gray-200">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setShowExpiryMenu(null)
                                    openExtendExpiryModal(order)
                                  }}
                                  className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                                >
                                  <RefreshCw size={16} />
                                  Extend Expiry
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setShowExpiryMenu(null)
                                    handleExpireNow(order)
                                  }}
                                  className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                                >
                                  <AlertTriangle size={16} />
                                  Expire Now
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setShowExpiryMenu(null)
                                    handleCancelExpiry(order)
                                  }}
                                  className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 flex items-center gap-2"
                                >
                                  <Trash2 size={16} />
                                  Cancel Expiry
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        {/* Show Assign Delivery button for Confirmed orders */}
                        {order.status === 'Confirmed' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate('/de-app/assignment');
                            }}
                            className="p-2 text-orange-600 hover:bg-orange-100 rounded-lg transition-colors duration-200"
                            title="Assign Delivery Executive"
                          >
                            <Truck className="w-4 h-4" />
                          </button>
                        )}
                        {canDeleteSalesOrders && order.status === 'Pending' && (
                          <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(order);
                        }}
                            className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors duration-200"
                            title="Delete Order"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          {salesOrders.length === 0 && (
              <div className="text-center py-8 text-gray-500">
              {totalItems === 0
                ? "No sales orders found. Click \"Add Order\" to create your first order."
                : "No sales orders found matching your filters."
              }
              </div>
            )}
          </div>
        </div>

        {/* Pagination Controls */}
        {totalPages > 1 && (
          <div className="bg-white rounded-lg shadow-md p-6 mt-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              {/* Items per page selector */}
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Show:</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => handleItemsPerPageChange(parseInt(e.target.value))}
                  className="px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value={5}>5 per page</option>
                  <option value={10}>10 per page</option>
                  <option value={25}>25 per page</option>
                  <option value={50}>50 per page</option>
                </select>
              </div>

              {/* Pagination info */}
              <div className="text-sm text-gray-600">
                Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems} orders
              </div>

              {/* Pagination buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>

                {/* Page numbers */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`px-3 py-2 text-sm font-medium rounded-lg ${
                          currentPage === pageNum
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-500 bg-white border border-gray-300 hover:bg-gray-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Add/Edit Order Modal */}
      {showModal && (modalType === 'add' ? canCreateSalesOrders : canUpdateSalesOrders) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-1 sm:p-2">
          <div className="bg-white rounded-lg p-4 sm:p-6 w-full max-w-none h-[calc(100vh-0.5rem)] sm:h-[96vh] overflow-y-auto">
            <h3 className="text-2xl font-bold text-gray-900 mb-6">
              {modalType === "add" ? "Add New Sales Order" : "Edit Sales Order"}
            </h3>
            <form onSubmit={handleSubmit} data-order-form>

              {/* Edit fields render immediately; only live-stock-dependent tools wait. */}
              {!modalDataReady && (
                <div className={`mb-4 flex items-center justify-between gap-3 rounded-lg border p-3 ${
                  modalOpening
                    ? 'border-blue-200 bg-blue-50 text-blue-800'
                    : 'border-amber-300 bg-amber-50 text-amber-900'
                }`}>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {modalOpening
                      ? <RefreshCw className="h-4 w-4 flex-shrink-0 animate-spin" />
                      : <AlertTriangle className="h-4 w-4 flex-shrink-0" />}
                    <span>
                      {modalOpening
                        ? 'Order details are ready. Loading live stock and product tools in the background…'
                        : (modalDataError || 'Live stock and product tools are not ready.')}
                    </span>
                  </div>
                  {!modalOpening && (
                    <button
                      type="button"
                      onClick={() => {
                        setModalOpening(true)
                        loadModalData().finally(() => setModalOpening(false))
                      }}
                      className="flex-shrink-0 rounded-md bg-amber-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-700"
                    >
                      Retry
                    </button>
                  )}
                </div>
              )}

              {/* Partial Dispatch Mode Banner */}
              {partialDispatchMode && (
                <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-3 mb-4 flex items-center gap-2">
                  <AlertTriangle className="text-yellow-600 flex-shrink-0" size={18} />
                  <span className="text-yellow-800 text-sm font-medium">
                    Partial Dispatch Mode — you can only decrease quantities. Invoice not yet created for this order.
                  </span>
                </div>
              )}

              {/* Dealer Type Selection (Optional - for filtering) */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Filter by Dealer Type (Optional)
                </label>
                <SearchableDropdown
                  options={dealerTypes}
                  value={selectedDealerType}
                  onChange={(value) => {
                    const dealerType = dealerTypes.find(dt => (dt._id || dt.id) === value)
                    handleDealerTypeChange(dealerType?.name || '')
                  }}
                  placeholder="All dealer types (or search to filter)..."
                  searchValue={dealerTypeSearch}
                  onSearchChange={setDealerTypeSearch}
                  showDropdown={showDealerTypeDropdown}
                  setShowDropdown={setShowDealerTypeDropdown}
                  disabled={modalType === "edit" && selectedOrder?.status === "Confirmed"}
                />
              </div>

              {/* Dealer Selection - Always visible */}
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Dealer *
                  {modalType === "edit" && selectedOrder?.status === "Confirmed" && (
                    <span className="ml-2 text-xs text-orange-600">(Cannot change after confirmation)</span>
                  )}
                </label>
                <SearchableDropdown
                  options={getFilteredDealers()}
                  value={formData.dealer}
                  onChange={(value) => {
                    handleDealerChange(value);
                  }}
                  placeholder={selectedDealerType ? `Search dealers (${selectedDealerType})...` : "Search all dealers..."}
                  searchValue={dealerSearch}
                  onSearchChange={setDealerSearch}
                  showDropdown={showDealerDropdown}
                  setShowDropdown={setShowDealerDropdown}
                  required
                  disabled={modalType === "edit" && selectedOrder?.status === "Confirmed"}
                />
              </div>

              {/* Dealer Information Panel */}
              {formData.dealer && (
                <DealerInfoPanel
                  key={formData.dealer}
                  dealerId={formData.dealer}
                  onCreditStatusChange={handleCreditStatusChange}
                />
              )}

              {/* Order Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                    <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Order Type</label>
                  <input
                    type="text"
                    value={formData.type || "Select dealer first"}
                    className="w-full p-3 border border-gray-300 rounded-lg bg-gray-100"
                    readOnly
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <input
                    type="text"
                    value={modalType === 'add' ? 'Pending' : (selectedOrder?.status || formData.status || 'Pending')}
                    readOnly
                    disabled
                    className="w-full p-3 border border-gray-300 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed"
                  />
                  <p className="mt-1 text-xs text-blue-700">
                    New orders are saved as Pending. Use the protected status action in Order Details for lifecycle changes.
                  </p>
                </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Order Date *
                        {modalType === "edit" && selectedOrder?.status === "Confirmed" && (
                          <span className="ml-2 text-xs text-orange-600">(Locked)</span>
                        )}
                      </label>
                      <input
                        type="date"
                        value={formData.orderDate}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      orderDate: e.target.value,
                      dueDate: calculateDueDate(e.target.value, formData.creditDays)
                    }))}
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                        required
                        disabled={modalType === "edit" && selectedOrder?.status === "Confirmed"}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Credit Days
                        {selectedProductTypes.length > 0 && (
                          <span className="ml-2 text-xs font-semibold text-blue-600">
                            ({creditDaysDisplay})
                          </span>
                        )}
                        {modalType === "edit" && selectedOrder?.status === "Confirmed" && (
                          <span className="ml-2 text-xs text-orange-600">(Locked)</span>
                        )}
                      </label>
                      <input
                        type="number"
                        value={formData.creditDays || 0}
                        onChange={(e) => {
                          const days = parseInt(e.target.value) || 0;

                          // Get selected dealer to check credit days limits
                          const selectedDealer = dealers.find(d => d._id === formData.dealer);
                          if (selectedDealer) {
                            // Determine max allowed credit days based on product types
                            const hasRegular = selectedProductTypes.includes('Regular Sale');
                            const hasCD = selectedProductTypes.includes('CD Sales');

                            let maxCreditDays = 0;
                            if (hasRegular && !hasCD) {
                              maxCreditDays = selectedDealer.creditDaysRegular || selectedDealer.creditDays || 0;
                            } else if (hasCD && !hasRegular) {
                              maxCreditDays = selectedDealer.creditDaysCD || selectedDealer.creditDays || 0;
                            } else if (hasRegular && hasCD) {
                              // For mixed orders, use the higher limit (will be split anyway)
                              maxCreditDays = Math.max(
                                selectedDealer.creditDaysRegular || 0,
                                selectedDealer.creditDaysCD || 0
                              );
                            }

                            // Validate against max credit days
                            if (days > maxCreditDays && maxCreditDays > 0) {
                              showDashboardAlert(`Credit days cannot exceed ${maxCreditDays} days for this dealer and product type. Please enter a value between 0 and ${maxCreditDays}.`);
                              return; // Don't update if exceeds limit
                            }
                          }

                          setFormData(prev => ({
                            ...prev,
                            creditDays: days,
                            dueDate: calculateDueDate(formData.orderDate, days)
                          }))
                        }}
                        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                        min="0"
                        title="Credit days for this order"
                        disabled={modalType === "edit" && selectedOrder?.status === "Confirmed"}
                      />
                      {selectedProductTypes.length > 1 && (
                        <p className="mt-1 text-xs text-orange-600">
                          ⚠️ Mixed product types selected. Order will be split automatically into separate orders.
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Due Date</label>
                      <input
                        type="date"
                        value={formData.dueDate}
                        readOnly
                    className="w-full p-3 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Date</label>
                  <input
                    type="date"
                    value={formData.deliveryDate}
                    onChange={(e) => setFormData(prev => ({ ...prev, deliveryDate: e.target.value }))}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
                <textarea
                  value={formData.remarks}
                  onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  rows="3"
                  placeholder="Add any special instructions or notes"
                />
                    </div>

              {/* Step 3: Product Selection */}
              {formData.dealer && (
                <div className="mb-6">
                  <h4 className="text-lg font-semibold text-gray-900 mb-3">Step 3: Select Products</h4>

                  {/* Product Selection - Enhanced Modal Button */}
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-2">
                      <label className="block text-sm font-medium text-gray-700">Add Products</label>
                      <div className="text-sm text-gray-600">
                        <span className="text-blue-600">
                          Products load from the selected dealer as you search
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenProductModal}
                      className="w-full px-6 py-4 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={!modalDataReady || (modalType === "edit" && selectedOrder?.status === "Confirmed")}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                      </svg>
                      <span className="font-medium">
                        {modalOpening
                          ? 'Loading product and stock data…'
                          : !modalDataReady
                          ? 'Product and stock data unavailable'
                          : modalType === "edit" && selectedOrder?.status === "Confirmed"
                          ? 'Products locked after confirmation'
                          : 'Browse & Add Products'}
                      </span>
                    </button>
                  </div>

                  {/* Selected Products */}
                  {formData.products.length > 0 && (
                    <div className="mb-4">
                      <h5 className="text-md font-medium text-gray-900 mb-2">
                        Selected Products
                        {formData.isCDSalesOrder && (
                          <span className="ml-2 text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full font-semibold">
                            🔶 CD Sales Order
                          </span>
                        )}
                      </h5>
                      <div className="space-y-3">
                        {formData.products.map((product, index) => (
                          <div key={index} className={`border rounded-lg p-4 ${
                            product.salesType === 'CD Sales'
                              ? 'border-orange-300 bg-orange-50'
                              : 'border-gray-200'
                          }`}>
                            <div className="grid grid-cols-1 md:grid-cols-4 xl:grid-cols-6 gap-4">
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Product</label>
                                <p className="text-sm text-gray-900">{product.productName || product.product?.itemName || 'Unknown Product'}</p>
                                <p className="text-xs text-gray-500">{product.productCode || product.product?.productCode || '-'}</p>
                                {product.internalRate && (
                                  <p className="text-xs text-indigo-600 font-medium mt-0.5">
                                    Internal Rate: {product.internalRate}
                                  </p>
                                )}
                                <div className="flex gap-2 mt-1 flex-wrap">
                                  {product.isSchemeFreeItem && (
                                    <span className="inline-block text-xs bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded font-semibold">
                                      🎁 Free Item ({product.schemeCode})
                                    </span>
                                  )}
                                  {/* Sales Type Badge */}
                                  {product.salesType === 'CD Sales' && (
                                    <span className="inline-block text-xs bg-orange-200 text-orange-800 px-2 py-0.5 rounded font-semibold">
                                      CD Sales
                                    </span>
                                  )}
                                  {product.salesType === 'Regular Sale' && (
                                    <span className="inline-block text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">
                                      Regular Sale
                                    </span>
                                  )}
                                  {/* Product Type Badge */}
                                  {product.productType === 'AO Product' && (
                                    <span className="inline-block text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded font-semibold">
                                      AO Product
                                    </span>
                                  )}
                                  {product.productType === 'Regular Product' && (
                                    <span className="inline-block text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded">
                                      Regular Product
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Warehouse</label>
                          <select
                                  value={product.warehouse?.toString() || ""}
                            onChange={(e) => {
                              const selectedWarehouseId = e.target.value;
                              const availableWarehouses = getAvailableWarehouses(
                                typeof product.productId === 'object'
                                  ? (product.productId._id || product.productId)?.toString()
                                  : product.productId?.toString() || String(product.productId),
                                product.warehouse // Pass current warehouse to ensure it's included
                              );
                              const selectedWarehouse = availableWarehouses.find(w =>
                                w._id?.toString() === selectedWarehouseId
                              );
                              updateProduct(index, 'warehouse', selectedWarehouseId);
                              if (selectedWarehouse) {
                                updateProduct(index, 'warehouseName', selectedWarehouse.name);
                              }
                            }}
                                  className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                                  disabled={!modalDataReady || (modalType === "edit" && selectedOrder?.status === "Confirmed")}
                          >
                            <option value="">Select Warehouse</option>
                                  {getAvailableWarehouses(
                                    typeof product.productId === 'object'
                                      ? (product.productId._id || product.productId)?.toString()
                                      : product.productId?.toString() || String(product.productId),
                                    product.warehouse // Pass current warehouse to ensure it's included
                                  ).map((warehouse) => {
                                    const stockValue = warehouse.stock || 0;
                                    const displayText = stockValue === 0
                                      ? 'No Stock (Stock: 0)'
                                      : `${warehouse.name} (Stock: ${stockValue})`;
                                    return (
                                      <option key={warehouse._id?.toString()} value={warehouse._id?.toString()}>
                                        {displayText}
                                      </option>
                                    );
                                  })}
                          </select>
                          {product.warehouse && product.warehouseName && (
                            <p className="mt-1 text-xs text-gray-500">
                              Current: {(() => {
                                const availableWarehouses = getAvailableWarehouses(
                                  typeof product.productId === 'object'
                                    ? (product.productId._id || product.productId)?.toString()
                                    : product.productId?.toString() || String(product.productId),
                                  product.warehouse
                                );
                                const selectedWarehouse = availableWarehouses.find(w =>
                                  w._id?.toString() === product.warehouse?.toString()
                                );
                                const stockValue = modalDataReady ? (selectedWarehouse?.stock || 0) : null;
                                return (
                                  <span>
                                    {product.warehouseName}
                                    {stockValue === null ? (
                                      <span className="ml-2 font-semibold text-blue-600">
                                        (Stock: loading…)
                                      </span>
                                    ) : (
                                      <span className={`ml-2 font-semibold ${stockValue > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                        (Stock: {stockValue})
                                      </span>
                                    )}
                                  </span>
                                );
                              })()}
                            </p>
                          )}
                        </div>

                        <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Quantity
                                  {modalType === "edit" && selectedOrder?.status === "Confirmed" && !partialDispatchMode && (
                                    <span className="ml-2 text-xs text-orange-600">(Locked)</span>
                                  )}
                                  {partialDispatchMode && (
                                    <span className="ml-2 text-xs text-orange-600">(Can only decrease)</span>
                                  )}
                                </label>
                          {partialDispatchMode ? (() => {
                            const lineKey = getPartialDispatchLineKey(product, index)
                            const origQty = product.quantity || 1
                            return (
                              <div className="space-y-1">
                                <input
                                  type="number"
                                  value={partialDispatchQtys[lineKey] ?? origQty}
                                  onChange={(e) => {
                                    const raw = e.target.value
                                    // Allow empty string while typing so user can clear and retype
                                    if (raw === '' || raw === '-') {
                                      setPartialDispatchQtys(prev => ({ ...prev, [lineKey]: '' }))
                                      return
                                    }
                                    const val = parseInt(raw)
                                    if (!isNaN(val)) {
                                      setPartialDispatchQtys(prev => ({ ...prev, [lineKey]: Math.min(origQty, Math.max(0, val)) }))
                                    }
                                  }}
                                  onBlur={(e) => {
                                    // On blur, clamp to valid range (0 = skip product entirely)
                                    const val = parseInt(e.target.value)
                                    const clamped = isNaN(val) ? origQty : Math.min(origQty, Math.max(0, val))
                                    setPartialDispatchQtys(prev => ({ ...prev, [lineKey]: clamped }))
                                  }}
                                  className="w-full p-2 border border-orange-300 rounded focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                                  min="0"
                                  max={origQty}
                                />
                                <p className="text-xs text-gray-500">
                                  Original: {origQty}
                                  {(partialDispatchQtys[lineKey] === 0 || partialDispatchQtys[lineKey] === '0') && (
                                    <span className="ml-2 text-red-500 font-medium">⚠ Will be moved to new order</span>
                                  )}
                                </p>
                                <input
                                  type="text"
                                  placeholder="Reason for reduction..."
                                  value={partialDispatchReasons[lineKey] || ''}
                                  onChange={(e) => setPartialDispatchReasons(prev => ({ ...prev, [lineKey]: e.target.value }))}
                                  className="w-full p-1.5 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-400"
                                />
                              </div>
                            )
                          })() : (
                          <input
                            type="number"
                                  value={product.quantity || ""}
                                  onChange={(e) => updateProduct(index, 'quantity', parseInt(e.target.value) || 0)}
                                  className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                            min="1"
                            disabled={modalType === "edit" && selectedOrder?.status === "Confirmed"}
                          />
                          )}
                          {product.alternateUnit && product.alternateUnitQuantity && product.quantity > 0 && (
                            <p className="text-xs text-blue-600 mt-1 font-medium">
                              = {(product.quantity / product.alternateUnitQuantity).toFixed(2)} {product.alternateUnit}
                            </p>
                          )}
                            </div>

                        <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  MRP
                                  {product.isSchemeFreeItem && (
                                    <span className="ml-2 text-xs text-emerald-600 font-bold">(₹0 Free Item)</span>
                                  )}
                                  {modalType === "edit" && selectedOrder?.status === "Confirmed" && (
                                    <span className="ml-2 text-xs text-orange-600">(Locked)</span>
                                  )}
                                </label>
                          <input
                            type="number"
                                  value={product.unitPrice || ""}
                                  readOnly
                                  className="w-full p-2 border border-gray-300 rounded bg-gray-100 cursor-not-allowed"
                            min="0"
                            step="0.01"
                          />
                        </div>

                        <div className="md:col-span-4 xl:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">Discount setup</label>
                          {(() => {
                            const levels = getDiscountLevels(product)
                            const referenceLevels = levels.filter(level => (
                              allowedDiscountLevels.includes(level.levelName)
                            ))
                            const directRate = getDirectDiscountRate(product)
                            const dealerExtraRate = toDiscountRate(product.dealerExtraDiscount, 0)
                            const referenceEffectiveRate = calculateSequentialEffectiveDiscount([
                              ...(directRate > 0 ? [directRate] : []),
                              ...referenceLevels
                                .map(level => toDiscountRate(level.discountPercentage, 0))
                                .filter(rate => rate > 0),
                              ...(dealerExtraRate > 0 ? [dealerExtraRate] : [])
                            ])
                            const masterCap = getMasterDiscountCap(product)
                            const hasConfiguredPolicy = hasConfiguredDiscountPolicy(product)
                            const promisedRate = product.promisedEffectiveDiscountPercentage
                            const promisedUnitPrice = calculatePromisedUnitPrice(product.unitPrice, promisedRate)
                            const currentEffectiveRate = toDiscountRate(product.effectiveDiscountPercentage, 0)
                            const additionalPromiseStageRate = promisedRate === null || promisedRate === undefined
                              ? null
                              : calculateRequiredNextStageRate(promisedRate, currentEffectiveRate)
                            const effectivePointHeadroom = masterCap === null
                              ? null
                              : Math.max(0, masterCap - currentEffectiveRate)
                            const remainingSequentialAllowance = masterCap === null
                              ? null
                              : calculateRequiredNextStageRate(masterCap, currentEffectiveRate)
                            const remainingValueAfterActual = Math.max(0, 100 - currentEffectiveRate)
                            const referenceBelowPromise = promisedRate !== null
                              && promisedRate !== undefined
                              && referenceEffectiveRate + 0.000001 < Number(promisedRate)
                            const requiredReferenceRate = calculateRequiredNextStageRate(
                              promisedRate,
                              referenceEffectiveRate
                            )
                            const historySubcategoryId = getBaseSubcategoryId(product)
                            const historyKey = historySubcategoryId
                              ? `${formData.dealer}:${historySubcategoryId}`
                              : null
                            const historyResult = historyKey ? discountHistoryByKey[historyKey] : null
                            const history = historyResult?.success ? historyResult.history : null
                            const historyLine = getHistoryLineForProduct(history, product)
                            const historyDiscountPercentage = historyLine
                              ? toDiscountRate(historyLine.effectiveDiscountPercentage, 0)
                              : null
                            const historyQuantity = Number(historyLine?.quantity || 0)
                            const historyDiscountPerUnit = historyLine && historyQuantity > 0
                              ? Number(historyLine.discountAmount || 0) / historyQuantity
                              : null
                            return (
                              <div className="space-y-3 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                                  <div>
                                    <label className="block text-xs text-gray-600 mb-1">Promised effective discount %</label>
                                    <DeferredNumericInput
                                      min={0}
                                      max={100}
                                      value={promisedRate}
                                      onCommit={(rawValue) => handlePromisedDiscountChange(index, rawValue)}
                                      placeholder="0-100"
                                      className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-gray-600 mb-1">Promised unit price (₹)</label>
                                    <DeferredNumericInput
                                      min={0}
                                      max={Number(product.unitPrice) || 0}
                                      value={promisedUnitPrice}
                                      onCommit={(rawValue) => handlePromisedUnitPriceChange(index, rawValue)}
                                      disabled={!Number.isFinite(Number(product.unitPrice)) || Number(product.unitPrice) <= 0}
                                      placeholder="Price after promise"
                                      className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-xs text-gray-600 mb-1">Additional promise stage %</label>
                                    <DeferredNumericInput
                                      min={0}
                                      max={100}
                                      value={additionalPromiseStageRate}
                                      onCommit={(rawValue) => handleAdditionalPromiseStageChange(index, rawValue)}
                                      placeholder="On remaining value"
                                      className="w-full p-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
                                    />
                                  </div>
                                  <div className={`rounded border p-2 ${referenceBelowPromise ? 'bg-red-50 border-red-300' : 'bg-green-50 border-green-200'}`}>
                                    <span className={referenceBelowPromise ? 'text-red-700' : 'text-gray-600'}>Reference potential</span>
                                    <p className={`font-semibold ${referenceBelowPromise ? 'text-red-700' : 'text-green-700'}`}>{referenceEffectiveRate.toFixed(2)}%</p>
                                  </div>
                                  <div className="rounded bg-blue-50 border border-blue-200 p-2">
                                    <span className="text-gray-600">Additional stage after reference</span>
                                    <p className="font-semibold text-blue-700">
                                      {requiredReferenceRate === null ? 'Not achievable' : `${toDiscountRate(requiredReferenceRate, 0).toFixed(2)}%`}
                                    </p>
                                  </div>
                                </div>
                                {!hasConfiguredPolicy && (
                                  <div className="rounded-lg border border-gray-300 bg-gray-50 p-3 text-gray-700">
                                    <div className="font-semibold text-gray-800">No discount configured for this product</div>
                                    <p className="mt-1 text-xs text-gray-600">
                                      The promise remains informational, but there are no configured discount rates to show as reference.
                                    </p>
                                  </div>
                                )}

                                <div className="rounded border border-gray-200 bg-white p-3 text-gray-700">
                                  <div className="mb-2 font-semibold text-gray-800">Line discount reference</div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                                    <div>Direct %: <span className="font-medium">{directRate.toFixed(2)}%</span></div>
                                    <div>Dealer Extra %: <span className="font-medium">{dealerExtraRate.toFixed(2)}%</span></div>
                                    <div className="sm:col-span-2">
                                      User-assigned level reference: <span className="font-medium">
                                        {referenceLevels.length
                                          ? referenceLevels.map(level => `${level.levelName} ${toDiscountRate(level.discountPercentage, 0).toFixed(2)}%`).join(' → ')
                                          : 'None assigned/configured'}
                                      </span>
                                    </div>
                                    <div>Actual order effective %: <span className="font-medium">{currentEffectiveRate.toFixed(2)}%</span></div>
                                    <div>Reference potential %: <span className="font-medium">{referenceEffectiveRate.toFixed(2)}%</span></div>
                                    <div>Mapping Master Cap %: <span className="font-medium">{masterCap === null ? 'Not configured' : `${masterCap.toFixed(2)}%`}</span></div>
                                    <div>Remaining value after actual stages: <span className="font-medium">{remainingValueAfterActual.toFixed(2)}%</span></div>
                                    <div>Effective cap headroom: <span className="font-medium">{effectivePointHeadroom === null ? 'Unavailable without a master cap' : `${effectivePointHeadroom.toFixed(2)} percentage points`}</span></div>
                                    <div className="sm:col-span-2">
                                      Maximum additional sequential stage to cap: <span className="font-medium">{remainingSequentialAllowance === null ? 'Unavailable without a master cap' : `${remainingSequentialAllowance.toFixed(2)}% of the remaining value`}</span>
                                    </div>
                                  </div>
                                  <div className="mt-2 text-gray-600">
                                    Allowed levels: <span className="font-medium">{allowedDiscountLevels.length ? allowedDiscountLevels.join(', ') : 'None assigned'}</span>
                                  </div>
                                </div>

                                <div className="rounded border border-blue-200 bg-blue-50 p-3">
                                  <div className="font-semibold text-blue-900">All configured discount levels (reference only)</div>
                                  <p className="mt-1 text-blue-700">
                                    Every product level is visible for discussion. Only levels marked Allowed belong to this user; no level is applied to the Sales Order automatically.
                                  </p>
                                  {levels.length > 0 ? (
                                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      {levels.map((level, levelIndex) => {
                                        const isAllowed = allowedDiscountLevels.includes(level.levelName)
                                        return (
                                          <div
                                            key={`${level.levelName}-${levelIndex}`}
                                            className={`rounded border bg-white p-2 ${isAllowed ? 'border-blue-300 text-gray-700' : 'border-gray-300 text-gray-500'}`}
                                          >
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="font-medium">{level.levelName}</span>
                                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isAllowed ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                {isAllowed ? 'Allowed' : 'View only'}
                                              </span>
                                            </div>
                                            <span className="text-gray-500">
                                              {toDiscountRate(level.discountPercentage, 0).toFixed(2)}%
                                            </span>
                                          </div>
                                        )
                                      })}
                                    </div>
                                  ) : (
                                    <p className="mt-2 font-medium text-amber-800">
                                      No discount levels are configured for this product.
                                    </p>
                                  )}
                                </div>
                                {masterCap !== null && promisedRate !== null && promisedRate > masterCap && (
                                  <div className="rounded border border-orange-300 bg-orange-50 p-2 text-orange-800">
                                    Promised effective discount {promisedRate}% exceeds the configured {masterCap}% all-inclusive master cap. The promise is recorded, but actual stages must remain within policy.
                                  </div>
                                )}
                                {referenceBelowPromise && (
                                  <div className="rounded border border-red-300 bg-red-50 p-2 font-semibold text-red-700">
                                    The available reference is {(Number(promisedRate) - referenceEffectiveRate).toFixed(2)} percentage points below the promise. An additional sequential stage of {requiredReferenceRate === null ? 'an unavailable amount' : `${toDiscountRate(requiredReferenceRate, 0).toFixed(2)}%`} on the remaining value would be needed. This does not block saving.
                                  </div>
                                )}
                                {masterCap === null && hasMappingDrivenDiscount(product, currentEffectiveRate) && (
                                  <div className="rounded border border-red-300 bg-red-50 p-2 font-medium text-red-700">
                                    This mapping-driven discounted line has no Master Effective Discount Cap and cannot be submitted until the mapping is updated.
                                  </div>
                                )}
                                {masterCap !== null && product.effectiveDiscountPercentage > masterCap && (
                                  <div className="rounded border border-red-300 bg-red-50 p-2 text-red-700">
                                    Current effective discount exceeds the configured master cap; adjust actual stages before saving.
                                  </div>
                                )}

                                <div className="rounded border border-indigo-200 bg-indigo-50 p-3 text-indigo-900">
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="font-semibold">Last finalized invoice</div>
                                    {historySubcategoryId && (
                                      <button
                                        type="button"
                                        onClick={() => refreshDealerFamilyHistory(formData.dealer, historySubcategoryId)}
                                        disabled={historyResult?.loading}
                                        className="rounded border border-indigo-300 bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                                      >
                                        {historyResult?.error ? 'Retry' : 'Refresh'}
                                      </button>
                                    )}
                                  </div>
                                  {!historySubcategoryId ? (
                                    <div className="mt-1">Base subcategory unavailable; invoice history cannot be loaded.</div>
                                  ) : historyResult?.loading || !historyResult ? (
                                    <div className="mt-1">Loading last invoice discount…</div>
                                  ) : historyResult.error ? (
                                    <div className="mt-1 text-red-700">Invoice history load failed: {historyResult.error}</div>
                                  ) : !history ? (
                                    <div className="mt-1">This dealer has no finalized invoice for this product family.</div>
                                  ) : (
                                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                                      <div className="rounded border border-green-200 bg-green-50 p-2">
                                        <div className="text-[11px] text-green-700">Discount given</div>
                                        {historyLine ? (
                                          <>
                                            <div className="font-bold text-green-800">{historyDiscountPercentage.toFixed(2)}%</div>
                                            <div className="text-[11px] font-semibold text-green-700">
                                              ₹{historyDiscountPerUnit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} per unit
                                            </div>
                                          </>
                                        ) : (
                                          <div className="text-xs font-semibold text-amber-700">Not recorded for this product</div>
                                        )}
                                      </div>
                                      <div className="rounded border border-indigo-200 bg-white p-2">
                                        <div className="text-[11px] text-gray-600">Invoice number</div>
                                        <div className="font-semibold text-indigo-800">{history.reference || 'Not available'}</div>
                                      </div>
                                      <div className="rounded border border-indigo-200 bg-white p-2">
                                        <div className="text-[11px] text-gray-600">Invoice date</div>
                                        <div className="font-semibold text-indigo-800">{history.date ? new Date(history.date).toLocaleDateString() : 'Not available'}</div>
                                      </div>
                                    </div>
                                  )}
                                </div>

                                <div className="text-green-700 font-medium">
                                  Sequential saving preview: ₹{Number(product.discountAmount || 0).toLocaleString()}
                                </div>
                              </div>
                            )
                          })()}
                        </div>
                      </div>

                      <div className="mt-3 flex justify-between items-center">
                        <div className="text-sm text-gray-600">
                          GST: {product.gst}%
                          {product.discountAmount > 0 && (
                            <span className="text-green-600"> | Discount: ₹{product.discountAmount?.toLocaleString() || 0}</span>
                          )}
                          {' | '}Total: ₹{product.totalPrice?.toLocaleString() || 0}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeProductFromOrder(index)}
                          className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                          disabled={modalType === "edit" && selectedOrder?.status === "Confirmed"}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    ))}
                  </div>
                    </div>
                  )}

                  {/* Scheme Eligibility — which offers to actually give on this order */}
                  {formData.products.length > 0 && (
                    <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4">
                      <div className="mb-2 flex items-center justify-between">
                        <h5 className="flex items-center gap-2 text-md font-medium text-gray-900">
                          <Award className="h-4 w-4 text-indigo-600" />
                          Schemes &amp; Rewards
                        </h5>
                        {schemePreviewLoading && (
                          <span className="text-xs text-gray-500">Checking…</span>
                        )}
                      </div>

                      {/* In EDIT mode, show what was ACTUALLY applied when the order was
                          created. The live list below reflects the current basket, which
                          answers a different question. Previously neither was shown, so
                          there was nowhere on the order that said a scheme was applied. */}
                      {modalType === "edit" && (
                        <div className="mb-3">
                          {selectedOrder?.appliedSchemes?.length > 0 ? (
                            <AppliedSchemesPanel
                              schemes={selectedOrder.appliedSchemes}
                              title="Applied on this order"
                              note="Fixed when the order was created — the selection cannot be changed on edit."
                            />
                          ) : (
                            <p className="rounded border border-gray-200 bg-white p-2 text-[11px] text-gray-500">
                              No scheme was applied when this order was created.
                            </p>
                          )}
                        </div>
                      )}

                      {schemePreviewError ? (
                        <p className="text-xs text-rose-600">{schemePreviewError}</p>
                      ) : eligibleSchemes.length === 0 ? (
                        <p className="text-xs text-gray-500">
                          No scheme applies to this order.
                        </p>
                      ) : (
                        <>
                          <p className="mb-3 text-xs text-gray-600">
                            Tick the schemes you want to give. A scheme left unticked will not
                            count for this order.
                          </p>
                          {modalType === "edit" && (
                            <p className="mb-3 rounded border border-amber-300 bg-amber-50 p-2 text-[11px] text-amber-800">
                              This order is being edited, so the scheme selection cannot be
                              changed here — the original choice is kept. To change it, delete
                              this order and create a new one.
                            </p>
                          )}
                          <div className="space-y-2">
                            {eligibleSchemes.map((s) => {
                              const checked = selectedSchemeIds.includes(s.schemeId)
                              const pays = rewardPays(s.achievedSlab?.reward)
                              const rewardText = describeSlabReward(s.achievedSlab?.reward)
                              const remaining = Number(s.nextSlab?.remaining) || 0
                              return (
                                <label
                                  key={s.schemeId}
                                  className={`flex items-start gap-3 rounded border p-3 transition ${
                                    modalType === "edit"
                                      ? "cursor-default border-gray-200 bg-white/40 opacity-70"
                                      : `cursor-pointer ${checked ? "border-indigo-400 bg-white" : "border-gray-200 bg-white/60"}`
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={modalType === "edit"}
                                    onChange={() => toggleSchemeSelection(s.schemeId)}
                                    className="mt-0.5 h-4 w-4 accent-indigo-600"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-xs font-semibold text-indigo-700">
                                        {s.schemeCode}
                                      </span>
                                      <span className="text-sm font-medium text-gray-900">
                                        {s.schemeName}
                                      </span>
                                      {pays ? (
                                        <span className="rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                          Eligible
                                        </span>
                                      ) : (
                                        <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                          In progress
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-1 text-xs text-gray-600">
                                      {pays && rewardText ? (
                                        <>Reward: <span className="font-medium text-gray-800">{rewardText}</span></>
                                      ) : remaining > 0 ? (
                                        <>
                                          {/* Show the running total, not just the shortfall:
                                              "4 more needed" is meaningless without knowing
                                              what has already accumulated. `measuredValue`
                                              already includes the banked progress and this
                                              basket. */}
                                          <span className="font-medium text-gray-800">
                                            {s.basis === "amount"
                                              ? `₹${Number(s.measuredValue || 0).toLocaleString("en-IN")} of ₹${Number(s.nextSlab?.from || 0).toLocaleString("en-IN")}`
                                              : `${Number(s.measuredValue || 0)} of ${Number(s.nextSlab?.from || 0)} qty`}
                                          </span>
                                          {" — "}
                                          {s.basis === "amount"
                                            ? `₹${remaining.toLocaleString("en-IN")}`
                                            : `${remaining} qty`}{" "}
                                          more needed.
                                          {Number(s.bankedValue) > 0 && (
                                            <span className="text-gray-500">
                                              {" "}({s.bankedValue} already accumulated)
                                            </span>
                                          )}
                                        </>
                                      ) : (
                                        <>No reward slab reached yet.</>
                                      )}
                                    </p>

                                    {checked && pays && (() => {
                                      const freeItemObj = s.achievedSlab?.freeItem
                                        || (s.productSlabs || []).find((p) => p.achievedSlab?.reward?.type === 'freeItem')?.achievedSlab?.freeItem;
                                      const reward = s.achievedSlab?.reward
                                        || (s.productSlabs || []).find((p) => p.achievedSlab?.reward?.type === 'freeItem')?.achievedSlab?.reward;
                                      const isFreeItemReward = (reward?.type === 'freeItem')
                                        && Number(reward?.freeItemQuantity || 0) > 0;
                                      if (!isFreeItemReward) return null;

                                      const freeQty = Number(reward?.freeItemQuantity || 1);
                                      const freeProductName = freeItemObj?.productName || 'Free Product';
                                      const currentChoice = freeItemChoices[s.schemeId] || 'later';

                                      return (
                                        <div
                                          className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50/90 p-3 shadow-xs"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                                            <Gift size={15} className="text-emerald-600 shrink-0" />
                                            <span>Free Product Reward: {freeQty}× {freeProductName}</span>
                                          </div>
                                          <p className="mt-1 text-[11px] text-emerald-800">
                                            Dealer qualified for free product under this scheme. Add it now or provide later?
                                          </p>
                                          <div className="mt-2.5 flex flex-wrap items-center gap-3">
                                            <button
                                              type="button"
                                              disabled={modalType === "edit"}
                                              onClick={() => handleFreeItemChoice(s, 'now')}
                                              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                                                currentChoice === 'now'
                                                  ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600 ring-offset-1'
                                                  : 'bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-100/70'
                                              } disabled:opacity-50`}
                                            >
                                              <span>{currentChoice === 'now' ? '✓ ' : ''}Add to Order Now (₹0)</span>
                                            </button>
                                            <button
                                              type="button"
                                              disabled={modalType === "edit"}
                                              onClick={() => handleFreeItemChoice(s, 'later')}
                                              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                                                currentChoice === 'later'
                                                  ? 'bg-gray-700 text-white shadow-sm ring-2 ring-gray-700 ring-offset-1'
                                                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-100'
                                              } disabled:opacity-50`}
                                            >
                                              <span>{currentChoice === 'later' ? '✓ ' : ''}Give Later (Pending in Rewards)</span>
                                            </button>
                                          </div>
                                          <p className="mt-2 text-[10px] text-emerald-700">
                                            {currentChoice === 'now' ? (
                                              <span className="font-medium text-emerald-800">
                                                ✓ Added as a free item line (₹0) on this sales order. Will be delivered with the invoice goods.
                                              </span>
                                            ) : (
                                              <span className="text-gray-600">
                                                ℹ Will be tracked as Pending in Schemes &amp; Rewards tab for future redemption.
                                              </span>
                                            )}
                                          </p>
                                        </div>
                                      );
                                    })()}
                                  </div>
                                </label>
                              )
                            })}
                          </div>
                          <p className="mt-3 text-[11px] text-gray-500">
                            {selectedSchemeIds.length === 0
                              ? "No scheme selected — nothing will count for this order."
                              : `${selectedSchemeIds.length} scheme${selectedSchemeIds.length > 1 ? "s" : ""} will count for this order.`}
                          </p>
                        </>
                      )}
                    </div>
                  )}

                  {/* Order Summary */}
                  {formData.products.length > 0 && (
                    <>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <h5 className="text-md font-medium text-gray-900 mb-2">Order Summary</h5>
                        <div className="grid grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-gray-600">Gross Amount:</span>
                            <p className="font-medium">₹{calculateOrderTotals().grossAmount.toLocaleString()}</p>
                        </div>
                        {calculateOrderTotals().totalDiscount > 0 && (
                          <div>
                            <span className="text-gray-600">Total Discount:</span>
                            <p className="font-medium text-green-600">-₹{calculateOrderTotals().totalDiscount.toLocaleString()}</p>
                          </div>
                        )}
                        <div>
                          <span className="text-gray-600">GST (incl. in MRP):</span>
                            <p className="font-medium">₹{calculateOrderTotals().totalGst.toLocaleString()}</p>
                        </div>
                        <div>
                          <span className="text-gray-600">Total Amount:</span>
                            <p className="font-medium text-lg">₹{calculateOrderTotals().totalAmount.toLocaleString()}</p>
                        </div>
                      </div>
                    </div>

                    {/* Server-authoritative Credit Preview */}
                    {creditPreview.loading && (
                      <div className="mt-4 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm font-medium text-blue-800">
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        Calculating live dealer credit with the server…
                      </div>
                    )}
                    {creditPreview.error && (
                      <div className="mt-4 rounded-lg border-2 border-red-300 bg-red-50 p-4 text-sm font-medium text-red-800">
                        Credit preview error: {creditPreview.error}
                      </div>
                    )}
                    {creditPreview.creditStatus && (() => {
                      const status = creditPreview.creditStatus
                      const isOverlimit = status.isOverlimit === true
                      const fields = [
                        ['Credit Limit', status.creditLimit],
                        ['Invoice Outstanding', status.invoiceOutstanding],
                        ['Confirmed Orders (not invoiced)', status.confirmedOrdersAmount],
                        ['Total Credit Used Before Order', status.totalCreditUsedBeforeOrder],
                        ['Order Amount', status.orderAmount],
                        ['New Outstanding', status.newOutstanding],
                        ['Overlimit Amount', status.overlimitAmount],
                        ['Overdue Amount', status.overdueAmount]
                      ]
                      return (
                        <div className={`mt-4 rounded-lg border-2 p-4 ${isOverlimit ? 'border-red-300 bg-gradient-to-r from-red-50 to-orange-50' : 'border-green-300 bg-green-50'}`}>
                          <div className="flex items-start gap-3">
                            {isOverlimit ? <AlertTriangle className="mt-1 flex-shrink-0 text-red-600" size={24} /> : <CheckCircle className="mt-1 flex-shrink-0 text-green-600" size={24} />}
                            <div className="flex-1">
                              <h5 className={`font-bold ${isOverlimit ? 'text-red-900' : 'text-green-900'}`}>
                                {isOverlimit ? 'Credit Limit Exceeded' : 'Server Credit Preview'}
                              </h5>
                              <p className={`mt-1 text-sm ${isOverlimit ? 'text-red-700' : 'text-green-700'}`}>
                                {isOverlimit
                                  ? 'This order will be saved Pending and awaits a Super Admin credit decision. Approval leaves it Pending; manual confirmation is still required.'
                                  : 'The complete form is currently within the configured dealer credit limit.'}
                              </p>
                              {status.limitConfigured === false && (
                                <p className="mt-2 font-semibold text-red-800">Dealer credit limit is not configured in Dealer Master.</p>
                              )}
                              <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-white p-3 text-sm sm:grid-cols-2">
                                {fields.map(([label, value]) => (
                                  <div key={label} className="flex justify-between gap-3 border-b border-gray-100 pb-1">
                                    <span className="text-gray-600">{label}:</span>
                                    <span className={`font-semibold ${label === 'Overlimit Amount' && Number(value || 0) > 0 ? 'text-red-700' : 'text-gray-900'}`}>
                                      ₹{Number(value || 0).toLocaleString()}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              <p className="mt-2 text-xs text-gray-600">
                                Eligible credit lines: {creditPreview.lines.filter(line => line.eligible).length} of {creditPreview.lines.length}. No-stock lines are excluded by the server.
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    })()}
                    </>
                  )}
                  </div>
              )}

              <div className="flex gap-4 justify-end">
                    <button
                  type="button"
                  onClick={() => {
                    creditHistoryRequestRef.current += 1
                    invalidateCreditPreview()
                    setCreditApprovalHistory(null)
                    setShowModal(false)
                    // Clear search states
                    setDealerTypeSearch('')
                    setDealerSearch('')
                    setProductSearch('')
                    // Clear dropdown visibility states
                    setShowDealerTypeDropdown(false)
                    setShowDealerDropdown(false)
                    setShowProductDropdown(false)
                  }}
                  className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                  Cancel
                    </button>
                    {partialDispatchMode ? (
                      <button
                        type="button"
                        onClick={() => setShowPartialDispatchModal(true)}
                        disabled={partialDispatchSubmitting || !modalDataReady}
                        className="px-6 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                      >
                        {(partialDispatchSubmitting || modalOpening) && <RefreshCw className="w-4 h-4 animate-spin" />}
                        {!modalDataReady
                          ? (modalOpening ? 'Preparing live stock…' : 'Live stock unavailable')
                          : 'Save Partial Dispatch'}
                      </button>
                    ) : (
                    <button
                  type="submit"
                  disabled={submitting || !modalDataReady || creditPreview.loading || Boolean(creditPreview.error) || !creditPreview.creditStatus}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {(submitting || modalOpening) && (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  )}
                  {!modalDataReady
                    ? (modalOpening ? 'Preparing live stock…' : 'Live stock unavailable')
                    : submitting
                    ? (modalType === "add" ? "Creating..." : "Updating...")
                    : (modalType === "add" ? "Create Order" : "Update Order")
                  }
                    </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
      )}

      {/* Reusable Sales Order Alert Modal */}
      {dashboardAlert && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="dashboard-alert-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDashboardAlert()
          }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className={`px-6 py-5 text-white ${
              dashboardAlert.tone === 'error'
                ? 'bg-gradient-to-r from-red-600 to-rose-600'
                : dashboardAlert.tone === 'warning'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                  : dashboardAlert.tone === 'success'
                    ? 'bg-gradient-to-r from-green-600 to-emerald-600'
                    : 'bg-gradient-to-r from-blue-600 to-indigo-600'
            }`}>
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white/20">
                  {dashboardAlert.tone === 'success'
                    ? <CheckCircle size={24} />
                    : <AlertTriangle size={24} />}
                </div>
                <h3 id="dashboard-alert-title" className="text-xl font-bold">
                  {dashboardAlert.title}
                </h3>
              </div>
            </div>

            <div className="max-h-[60vh] overflow-y-auto px-6 py-5">
              <div className={`whitespace-pre-line rounded-xl border p-4 text-sm leading-6 ${
                dashboardAlert.tone === 'error'
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : dashboardAlert.tone === 'warning'
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : dashboardAlert.tone === 'success'
                      ? 'border-green-200 bg-green-50 text-green-900'
                      : 'border-blue-200 bg-blue-50 text-blue-900'
              }`}>
                {dashboardAlert.body || 'The action has completed.'}
              </div>
            </div>

            <div className="flex justify-end border-t border-gray-200 bg-gray-50 px-6 py-4">
              <button
                type="button"
                autoFocus
                onClick={closeDashboardAlert}
                className={`rounded-lg px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
                  dashboardAlert.tone === 'error'
                    ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500'
                    : dashboardAlert.tone === 'warning'
                      ? 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500'
                      : dashboardAlert.tone === 'success'
                        ? 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
                        : 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
                }`}
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Sales Order Confirmation Modal */}
      {createOrderConfirmation && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-order-confirm-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) resolveCreateOrderConfirmation(false)
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className={`px-6 py-5 text-white ${
              createOrderConfirmation.kind === 'single'
                ? 'bg-gradient-to-r from-blue-600 to-blue-700'
                : 'bg-gradient-to-r from-amber-500 to-orange-500'
            }`}>
              <div className="flex items-start gap-4">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-white/20">
                  {createOrderConfirmation.kind === 'single'
                    ? <CheckCircle size={24} />
                    : <AlertTriangle size={24} />}
                </div>
                <div>
                  <h3 id="create-order-confirm-title" className="text-xl font-bold">
                    {createOrderConfirmation.kind === 'stockSplit'
                      ? 'Stock-Based Order Split'
                      : createOrderConfirmation.kind === 'mixed'
                        ? 'Mixed Product Types Detected'
                        : 'Confirm Sales Order Creation'}
                  </h3>
                  <p className={`mt-1 text-sm ${
                    createOrderConfirmation.kind === 'single' ? 'text-blue-100' : 'text-amber-50'
                  }`}>
                    {createOrderConfirmation.kind === 'stockSplit'
                      ? 'Available and pending quantities will be separated automatically.'
                      : createOrderConfirmation.kind === 'mixed'
                        ? 'This order contains both Regular and CD Sales products.'
                        : 'Please review the order type before creating it.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="px-6 py-5">
              {createOrderConfirmation.kind === 'stockSplit' ? (
                <>
                  <p className="text-sm text-gray-700">
                    Stock availability requires this Sales Order to be split. Review the affected products before continuing.
                  </p>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                      <p className="text-xl font-bold text-green-700">{createOrderConfirmation.fullStockCount}</p>
                      <p className="text-xs text-green-700">Full stock</p>
                    </div>
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <p className="text-xl font-bold text-amber-700">{createOrderConfirmation.partialStockProducts?.length || 0}</p>
                      <p className="text-xs text-amber-700">Partial stock</p>
                    </div>
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                      <p className="text-xl font-bold text-red-700">{createOrderConfirmation.noStockProducts?.length || 0}</p>
                      <p className="text-xs text-red-700">No stock</p>
                    </div>
                  </div>

                  {(createOrderConfirmation.partialStockProducts?.length > 0
                    || createOrderConfirmation.noStockProducts?.length > 0) && (
                    <div className="mt-4 max-h-44 space-y-2 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-3">
                      {createOrderConfirmation.partialStockProducts?.map((product, index) => (
                        <div key={`partial-${index}`} className="flex justify-between gap-3 text-sm">
                          <span className="truncate text-gray-700">{product.productName}</span>
                          <span className="flex-shrink-0 font-semibold text-amber-700">
                            {product.availableStock}/{product.requestedQuantity} available
                          </span>
                        </div>
                      ))}
                      {createOrderConfirmation.noStockProducts?.map((product, index) => (
                        <div key={`none-${index}`} className="flex justify-between gap-3 text-sm">
                          <span className="truncate text-gray-700">{product.productName}</span>
                          <span className="flex-shrink-0 font-semibold text-red-700">
                            0/{product.requestedQuantity} available
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
                    Separate orders will be created for available stock and pending quantities, and also separated by Regular/CD Sales type where applicable.
                  </div>

                  <p className="mt-5 text-sm font-medium text-gray-800">
                    Do you want to continue with automatic order splitting?
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm text-gray-700">
                    {createOrderConfirmation.kind === 'mixed'
                      ? 'Two separate sales orders will be created automatically with their respective credit terms:'
                      : 'The following sales order will be created:'}
                  </p>

                  <div className="mt-4 space-y-3">
                    {createOrderConfirmation.hasRegular && (
                      <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
                            <ShoppingCart size={18} />
                          </span>
                          <div>
                            <p className="font-semibold text-gray-900">Regular Sales Order</p>
                            <p className="text-xs text-gray-500">Regular Sale products</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">
                          {createOrderConfirmation.regularCreditDays} days credit
                        </span>
                      </div>
                    )}

                    {createOrderConfirmation.hasCD && (
                      <div className="flex items-center justify-between rounded-xl border border-purple-200 bg-purple-50 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-purple-600 text-white">
                            <ShoppingCart size={18} />
                          </span>
                          <div>
                            <p className="font-semibold text-gray-900">CD Sales Order</p>
                            <p className="text-xs text-gray-500">CD Sales products</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-purple-100 px-3 py-1 text-sm font-semibold text-purple-700">
                          {createOrderConfirmation.cdCreditDays} days credit
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="mt-5 text-sm font-medium text-gray-800">
                    {createOrderConfirmation.kind === 'mixed'
                      ? 'Do you want to continue and create both orders?'
                      : 'Do you want to create this Sales Order?'}
                  </p>
                </>
              )}
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => resolveCreateOrderConfirmation(false)}
                className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => resolveCreateOrderConfirmation(true)}
                className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                <CheckCircle size={17} />
                {createOrderConfirmation.kind === 'single'
                  ? 'Create Sales Order'
                  : 'Continue & Create Orders'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Controlled credit approval/rejection modal */}
      {creditDecision && selectedOrder && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="credit-decision-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !creditDecisionSubmitting) closeCreditDecision()
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className={`px-6 py-5 text-white ${creditDecision === 'reject' ? 'bg-red-700' : 'bg-green-700'}`}>
              <h3 id="credit-decision-title" className="text-xl font-bold">
                {creditDecision === 'reject' ? 'Reject Credit Overlimit' : 'Approve Credit Overlimit'}
              </h3>
              <p className="mt-1 text-sm text-white/80">Order {selectedOrder.orderNumber}</p>
            </div>
            <div className="px-6 py-5">
              <p className="mb-4 text-sm text-gray-700">
                {creditDecision === 'reject'
                  ? 'A rejection reason is required and will be appended to the immutable credit history.'
                  : 'Approval records this exception but leaves the Sales Order Pending. A protected manual confirmation is still required.'}
              </p>
              <label className="mb-1 block text-sm font-semibold text-gray-800">
                {creditDecision === 'reject' ? 'Rejection reason *' : 'Approval notes (optional)'}
              </label>
              <textarea
                value={creditDecisionText}
                onChange={(event) => setCreditDecisionText(event.target.value)}
                disabled={creditDecisionSubmitting}
                rows="4"
                autoFocus
                placeholder={creditDecision === 'reject' ? 'Explain why this request is rejected' : 'Add approval context'}
                className="w-full rounded-lg border border-gray-300 p-3 focus:border-transparent focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
            </div>
            <div className="flex justify-end gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4">
              <button type="button" onClick={closeCreditDecision} disabled={creditDecisionSubmitting} className="rounded-lg border border-gray-300 px-5 py-2.5 font-semibold text-gray-700 disabled:cursor-not-allowed disabled:opacity-50">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreditDecisionSubmit}
                disabled={creditDecisionSubmitting || (creditDecision === 'reject' && !creditDecisionText.trim())}
                className={`rounded-lg px-5 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 ${creditDecision === 'reject' ? 'bg-red-700 hover:bg-red-800' : 'bg-green-700 hover:bg-green-800'}`}
              >
                {creditDecisionSubmitting ? 'Submitting…' : (creditDecision === 'reject' ? 'Reject Request' : 'Approve Request')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Order Modal - Enhanced */}
      {showViewModal && selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-3">
          <div
            className="bg-white rounded-xl shadow-2xl max-h-[92vh] overflow-y-auto"
            style={{ width: '75vw', maxWidth: 'calc(100vw - 1rem)', flex: '0 0 auto' }}
          >
            {/* Header with gradient */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-5 rounded-t-xl">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-2xl font-bold mb-2">
                    Order Details
                  </h3>
                  <p className="text-blue-100 text-sm">Order #{selectedOrder.orderNumber}</p>
                </div>
                <div className="text-right">
                  <div className={`inline-block px-4 py-2 rounded-lg text-sm font-semibold ${
                    selectedOrder.salesType === 'CD Sales'
                      ? 'bg-purple-500 text-white'
                      : 'bg-green-500 text-white'
                  }`}>
                    {selectedOrder.salesType || 'Regular Sale'}
                  </div>
                  <div className={`mt-2 inline-block px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(selectedOrder.status)}`}>
                    {selectedOrder.status}
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6">
              {/* Expiry Alert Section - Only show if order has expiry date AND status is Pending */}
              {selectedOrder.expiryDate && !selectedOrder.isExpired && selectedOrder.status === "Pending" && (
                <div className={`mb-6 p-4 rounded-lg border-l-4 ${
                  isExpiringSoon(selectedOrder)
                    ? 'bg-red-50 border-red-500'
                    : 'bg-orange-50 border-orange-500'
                }`}>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <svg className={`w-6 h-6 mt-0.5 ${isExpiringSoon(selectedOrder) ? 'text-red-600' : 'text-orange-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div>
                        <h4 className={`font-semibold ${isExpiringSoon(selectedOrder) ? 'text-red-900' : 'text-orange-900'}`}>
                          Order Expiry Set
                        </h4>
                        <p className={`text-sm mt-1 ${isExpiringSoon(selectedOrder) ? 'text-red-700' : 'text-orange-700'}`}>
                          Expires on: {formatExpiryDate(selectedOrder.expiryDate)}
                        </p>
                        <p className={`text-xs mt-1 font-medium ${isExpiringSoon(selectedOrder) ? 'text-red-600' : 'text-orange-600'}`}>
                          {getTimeUntilExpiry(selectedOrder.expiryDate)}
                        </p>
                        {selectedOrder.expiryReason && (
                          <p className={`text-sm mt-2 italic ${isExpiringSoon(selectedOrder) ? 'text-red-600' : 'text-orange-600'}`}>
                            Reason: {selectedOrder.expiryReason}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Expired Order Alert */}
              {selectedOrder.isExpired && (
                <div className="mb-6 p-4 rounded-lg border-l-4 bg-gray-100 border-gray-500">
                  <div className="flex items-start gap-3">
                    <svg className="w-6 h-6 mt-0.5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                    <div>
                      <h4 className="font-semibold text-gray-900">Order Expired</h4>
                      <p className="text-sm mt-1 text-gray-700">
                        Expired on: {selectedOrder.expiredAt ? new Date(selectedOrder.expiredAt).toLocaleString() : 'N/A'}
                      </p>
                      {selectedOrder.expiryReason && (
                        <p className="text-sm mt-2 italic text-gray-600">
                          Reason: {selectedOrder.expiryReason}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Stock Arrival Alert */}
              {selectedOrder.status === 'Pending'
                && !selectedOrder.isExpired
                && selectedOrder.isOutOfStock
                && computeEffectiveStockStatus(selectedOrder).status === 'ready' && (
                <div className="mb-6 p-4 rounded-lg border-l-4 bg-green-50 border-green-500">
                  <div className="flex items-start gap-3">
                    <CheckCircle className="text-green-600 flex-shrink-0 mt-1" size={24} />
                    <div className="flex-1">
                      <h4 className="font-bold text-green-900 mb-2">✅ Stock Has Arrived!</h4>
                      <p className="text-green-700 text-sm mb-3">
                        The products for this order are now in stock. Review the protected status action below to confirm the order.
                      </p>
                      <div className="text-xs text-green-600 mb-3">
                        Stock arrived on: {selectedOrder.stockAvailableNotifiedAt
                          ? new Date(selectedOrder.stockAvailableNotifiedAt).toLocaleString()
                          : 'Recently'}
                      </div>
                      {canApproveSalesOrders && (
                      <button
                        onClick={() => {
                          setViewStatusTarget('Confirmed')
                          setTimeout(() => {
                            document.getElementById('sales-order-status-action')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                          }, 0)
                        }}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium flex items-center gap-2 transition-colors"
                      >
                        <CheckCircle size={16} />
                        Review & Confirm Order
                      </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Order Information Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {/* Order Details Card */}
                <div className="bg-gray-50 rounded-lg p-5 border border-gray-200">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Order Information
                  </h4>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Order Number:</span>
                      <span className="font-medium text-gray-900 text-sm">{selectedOrder.orderNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Order Type:</span>
                      <span className="font-medium text-gray-900 text-sm">{selectedOrder.type}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Sales Type:</span>
                      <span className={`font-semibold text-sm ${
                        selectedOrder.salesType === 'CD Sales' ? 'text-purple-600' : 'text-green-600'
                      }`}>
                        {selectedOrder.salesType || 'Regular Sale'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Order Date:</span>
                      <span className="font-medium text-gray-900 text-sm">
                        {selectedOrder.orderDate ? new Date(selectedOrder.orderDate).toLocaleDateString('en-GB') : 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Credit Days:</span>
                      <span className="font-medium text-gray-900 text-sm">{selectedOrder.creditDays} days</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Due Date:</span>
                      <span className="font-medium text-gray-900 text-sm">
                        {selectedOrder.dueDate ? new Date(selectedOrder.dueDate).toLocaleDateString('en-GB') : 'N/A'}
                      </span>
                    </div>
                    {selectedOrder.deliveryDate && (
                      <div className="flex justify-between">
                        <span className="text-gray-600 text-sm">Delivery Date:</span>
                        <span className="font-medium text-gray-900 text-sm">
                          {new Date(selectedOrder.deliveryDate).toLocaleDateString('en-GB')}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center gap-3">
                      <span className="text-gray-600 text-sm">Current Stock Status:</span>
                      <StockStatusBadge order={selectedOrder} />
                    </div>
                    {selectedOrder.isOutOfStock && (
                      <div className="flex justify-between">
                        <span className="text-gray-600 text-sm">Initially Out of Stock:</span>
                        <span className="font-medium text-orange-600 text-sm">Yes</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Dealer Details Card */}
                <div className="bg-gray-50 rounded-lg p-5 border border-gray-200">
                  <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    Dealer Information
                  </h4>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Name:</span>
                      <span className="font-medium text-gray-900 text-sm">
                        {selectedOrder.dealer?.name || selectedOrder.dealerName || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Code:</span>
                      <span className="font-medium text-gray-900 text-sm">
                        {selectedOrder.dealer?.code || selectedOrder.dealerCode || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Type:</span>
                      <span className="font-medium text-gray-900 text-sm">
                        {selectedOrder.dealer?.dealerType || selectedOrder.dealerType || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Contact:</span>
                      <span className="font-medium text-gray-900 text-sm">
                        {selectedOrder.dealer?.contactPerson || selectedOrder.contactPerson || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Phone:</span>
                      <span className="font-medium text-gray-900 text-sm">
                        {selectedOrder.dealer?.phone || selectedOrder.phone || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 text-sm">Email:</span>
                      <span className="font-medium text-gray-900 text-sm truncate max-w-[200px]">
                        {selectedOrder.dealer?.email || selectedOrder.email || 'N/A'}
                      </span>
                    </div>
                    {selectedOrder.dealer?.gstNumber && (
                      <div className="flex justify-between">
                        <span className="text-gray-600 text-sm">GST:</span>
                        <span className="font-medium text-gray-900 text-sm">{selectedOrder.dealer.gstNumber}</span>
                      </div>
                    )}
                    {selectedOrder.dealer?.panNumber && (
                      <div className="flex justify-between">
                        <span className="text-gray-600 text-sm">PAN:</span>
                        <span className="font-medium text-gray-900 text-sm">{selectedOrder.dealer.panNumber}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Delivery Address Section */}
              {(selectedOrder.deliveryAddress || selectedOrder.dealer?.address || selectedOrder.address) && (
                <div className="bg-blue-50 rounded-lg p-5 border border-blue-200 mb-6">
                  <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Delivery Address
                  </h4>
                  <p className="text-gray-700 text-sm">
                    {selectedOrder.deliveryAddress || selectedOrder.dealer?.address || selectedOrder.address}
                  </p>
                  {(selectedOrder.deliveryCity || selectedOrder.deliveryPinCode || selectedOrder.pinCode) && (
                    <p className="text-gray-600 text-sm mt-1">
                      {selectedOrder.deliveryCity && `${selectedOrder.deliveryCity}, `}
                      {selectedOrder.deliveryPinCode || selectedOrder.pinCode}
                    </p>
                  )}
                </div>
              )}

              {/* Expiry History Section - Only show for Pending or Expired orders */}
              {selectedOrder.expiryHistory && selectedOrder.expiryHistory.length > 0 && (selectedOrder.status === "Pending" || selectedOrder.status === "Expired") && (
                <div className="bg-yellow-50 rounded-lg p-5 border border-yellow-200 mb-6">
                  <h4 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Expiry History
                    {selectedOrder.expiryExtendedCount > 0 && (
                      <span className="text-xs bg-yellow-200 text-yellow-800 px-2 py-1 rounded-full">
                        Extended {selectedOrder.expiryExtendedCount} time{selectedOrder.expiryExtendedCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </h4>
                  <div className="space-y-2">
                    {selectedOrder.expiryHistory.map((history, index) => (
                      <div key={index} className="flex items-start gap-3 text-sm">
                        <div className={`w-2 h-2 rounded-full mt-1.5 ${
                          history.action === 'set' ? 'bg-blue-500' :
                          history.action === 'extended' ? 'bg-green-500' :
                          history.action === 'expired' ? 'bg-red-500' :
                          'bg-gray-500'
                        }`}></div>
                        <div className="flex-1">
                          <div className="flex justify-between items-start">
                            <span className="font-medium text-gray-900 capitalize">{history.action}</span>
                            <span className="text-gray-500 text-xs">
                              {new Date(history.performedAt).toLocaleString()}
                            </span>
                          </div>
                          {history.previousDate && history.newDate && (
                            <p className="text-gray-600 text-xs mt-1">
                              {new Date(history.previousDate).toLocaleDateString('en-GB')} → {new Date(history.newDate).toLocaleDateString('en-GB')}
                            </p>
                          )}
                          {history.reason && (
                            <p className="text-gray-600 text-xs mt-1 italic">"{history.reason}"</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Which schemes were given on this order. Persisted on the order
                  (see appliedSchemesPayload) and previously never shown back. */}
              <div className="mb-6">
                <AppliedSchemesPanel
                  schemes={selectedOrder.appliedSchemes}
                  title="Schemes & Rewards"
                  note="Tick-marked on the order. Progress accumulates per dealer; the reward is released from Schemes & Rewards once the invoice is approved."
                />
              </div>

              {/* Products Table */}
              <div className="mb-6">
                <h4 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                  Products Information
                </h4>
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-100">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Product</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Sales Type</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">HSN</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-indigo-700 uppercase tracking-wider">Int. Rate</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Qty</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">MRP</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Discount Details</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">GST %</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">GST Amt</th>
                        <th className="px-4 py-3 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">Total</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Warehouse</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">Line Stock</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {selectedOrder.products && selectedOrder.products.length > 0 ? (
                        selectedOrder.products.map((product, index) => {
                          const lineSalesType = getSalesOrderLineSalesType(product, selectedOrder)
                          const selectedLevels = product.selectedDiscountLevels || []
                          const directDiscount = product.appliedDiscount?.directDiscountPercentage
                            ?? product.discountPolicySnapshot?.directDiscountPercentage
                            ?? 0
                          const lineStockStatus = product.stockStatus || 'unknown'
                          return (
                            <tr key={product._id || index} className="hover:bg-gray-50 align-top">
                              <td className="px-4 py-3 text-sm text-gray-900 min-w-[180px]">
                                <div className="font-medium">{product.productName || product.product?.itemName || 'Unknown Product'}</div>
                                {(product.productCode || product.product?.productCode) && (
                                  <div className="text-xs text-gray-500">{product.productCode || product.product?.productCode}</div>
                                )}
                                <div className="text-xs text-gray-500 mt-1">
                                  {[product.productType || product.product?.productType, product.unit || product.product?.unit].filter(Boolean).join(' • ') || 'No unit/type details'}
                                </div>
                              </td>
                              <td className="px-4 py-3 text-sm">
                                <span className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${
                                  lineSalesType === 'CD Sales'
                                    ? 'bg-purple-100 text-purple-700'
                                    : 'bg-green-100 text-green-700'
                                }`}>
                                  {lineSalesType}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-600">{product.HSNCode || product.product?.HSNCode || '-'}</td>
                              <td className="px-4 py-3 text-sm text-indigo-600 text-right font-medium">{product.internalRate || product.product?.internalRate || '-'}</td>
                              <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">
                                {product.quantity}
                                {product.alternateUnit && product.alternateUnitQuantity && (
                                  <div className="text-xs text-blue-500 font-normal">
                                    = {(product.quantity / product.alternateUnitQuantity).toFixed(2)} {product.alternateUnit}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 text-right">₹{Number(product.unitPrice || 0).toLocaleString()}</td>
                              <td className="px-4 py-3 text-xs text-gray-600 min-w-[190px]">
                                <div className={product.discountAmount > 0 ? 'text-green-600 font-semibold' : 'text-gray-400'}>
                                  {product.discountAmount > 0 ? `-₹${Number(product.discountAmount).toLocaleString()}` : 'No discount'}
                                </div>
                                {product.appliedDiscount?.discountName && <div>Mapping: {product.appliedDiscount.discountName}</div>}
                                {Number(directDiscount) > 0 && <div>Direct: {formatPercent(directDiscount)}</div>}
                                {selectedLevels.length > 0 && <div>Levels: {selectedLevels.join(', ')}</div>}
                                {Number(product.dealerExtraDiscount || 0) > 0 && <div>Dealer extra: {formatPercent(product.dealerExtraDiscount)}</div>}
                                {product.effectiveDiscountPercentage != null && <div>Effective: {formatPercent(product.effectiveDiscountPercentage)}</div>}
                                {product.promisedEffectiveDiscountPercentage != null && <div>Promised: {formatPercent(product.promisedEffectiveDiscountPercentage)}</div>}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 text-right">{product.gst || 0}%</td>
                              <td className="px-4 py-3 text-sm text-gray-900 text-right">₹{Number(product.gstAmount || 0).toLocaleString()}</td>
                              <td className="px-4 py-3 text-sm text-gray-900 text-right font-semibold">
                                ₹{Number(product.totalPrice ?? ((product.unitPrice * product.quantity) - (product.discountAmount || 0))).toLocaleString()}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-600 min-w-[150px]">
                                {product.warehouseName || product.warehouse?.name || 'N/A'}
                              </td>
                              <td className="px-4 py-3 text-xs min-w-[120px]">
                                <span className={`inline-flex px-2 py-1 rounded-full font-semibold capitalize ${
                                  lineStockStatus === 'available' ? 'bg-green-100 text-green-700'
                                    : lineStockStatus === 'partial' ? 'bg-yellow-100 text-yellow-700'
                                    : lineStockStatus === 'waiting' ? 'bg-red-100 text-red-700'
                                    : 'bg-gray-100 text-gray-600'
                                }`}>
                                  {lineStockStatus === 'waiting' ? 'Awaiting Stock' : lineStockStatus}
                                </span>
                                <div className="mt-1 text-gray-500">Available: {product.availableQuantity ?? 'N/A'}</div>
                                {product.stockCheckedAt && (
                                  <div className="mt-1 text-gray-400">Checked {new Date(product.stockCheckedAt).toLocaleString()}</div>
                                )}
                              </td>
                            </tr>
                          )
                        })
                      ) : (
                        <tr>
                          <td colSpan="12" className="px-4 py-8 text-sm text-gray-500 text-center">
                            No products in this order
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Financial Summary */}
              <div className="bg-gradient-to-br from-green-50 to-blue-50 rounded-lg p-5 border border-green-200 mb-6">
                <h4 className="font-semibold text-gray-900 mb-4">Financial Summary</h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Gross Amount (MRP):</span>
                    <span className="font-medium text-gray-900">₹{(selectedOrder.grossAmount || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">GST (incl. in MRP):</span>
                    <span className="font-medium text-gray-900">₹{(selectedOrder.totalGst || 0).toLocaleString()}</span>
                  </div>
                  {selectedOrder.discountAmount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Discount:</span>
                      <span className="font-medium text-green-600">- ₹{selectedOrder.discountAmount.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="border-t border-gray-300 pt-2 mt-2">
                    <div className="flex justify-between">
                      <span className="font-semibold text-gray-900">Total Amount:</span>
                      <span className="font-bold text-xl text-green-600">₹{Number(selectedOrder.totalAmount ?? ((selectedOrder.grossAmount || 0) - (selectedOrder.discountAmount || 0))).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Invoice and Audit Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="bg-indigo-50 rounded-lg p-5 border border-indigo-200">
                  <h4 className="font-semibold text-gray-900 mb-4">Invoice Information</h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-gray-600">Invoice:</span>
                      <span className={`font-semibold ${selectedOrder.hasInvoice ? 'text-green-700' : 'text-orange-600'}`}>
                        {selectedOrder.hasInvoice ? (selectedOrder.invoice?.invoiceNumber || 'Created') : 'Not Created'}
                      </span>
                    </div>
                    {selectedOrder.invoice && (
                      <>
                        <div className="flex justify-between gap-4">
                          <span className="text-gray-600">Invoice Status:</span>
                          <span className="font-medium text-gray-900">{selectedOrder.invoice.status || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-gray-600">Payment Status:</span>
                          <span className="font-medium text-gray-900">{selectedOrder.invoice.paymentStatus || 'N/A'}</span>
                        </div>
                        {selectedOrder.invoice.invoiceDate && (
                          <div className="flex justify-between gap-4">
                            <span className="text-gray-600">Invoice Date:</span>
                            <span className="font-medium text-gray-900">{new Date(selectedOrder.invoice.invoiceDate).toLocaleDateString('en-GB')}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-5 border border-gray-200">
                  <h4 className="font-semibold text-gray-900 mb-4">Audit Information</h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-4">
                      <span className="text-gray-600">Credit Days Applied:</span>
                      <span className="font-medium text-gray-900">{selectedOrder.creditDaysApplied ?? selectedOrder.creditDays ?? 0} days</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-gray-600">Created By:</span>
                      <span className="font-medium text-gray-900">{selectedOrder.createdBy?.name || selectedOrder.createdBy?.email || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-gray-600">Created At:</span>
                      <span className="font-medium text-gray-900">{selectedOrder.createdAt ? new Date(selectedOrder.createdAt).toLocaleString() : 'N/A'}</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-gray-600">Last Updated:</span>
                      <span className="font-medium text-gray-900">{selectedOrder.updatedAt ? new Date(selectedOrder.updatedAt).toLocaleString() : 'N/A'}</span>
                    </div>
                    {selectedOrder.approvedBy && (
                      <div className="flex justify-between gap-4">
                        <span className="text-gray-600">Confirmed By:</span>
                        <span className="font-medium text-gray-900">{selectedOrder.approvedBy?.name || selectedOrder.approvedBy?.email || 'N/A'}</span>
                      </div>
                    )}
                    {selectedOrder.orderStockStatus?.lastChecked && (
                      <div className="flex justify-between gap-4">
                        <span className="text-gray-600">Stock Last Checked:</span>
                        <span className="font-medium text-gray-900">{new Date(selectedOrder.orderStockStatus.lastChecked).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Persisted credit request/decision snapshot */}
              {selectedOrder.creditOverlimit && (
                selectedOrder.creditOverlimit.isOverlimit
                || selectedOrder.creditOverlimit.approvedBy
                || selectedOrder.creditOverlimit.rejectedBy
                || selectedOrder.creditOverlimit.history?.length > 0
              ) && (
                <div className="mb-6 rounded-lg border-2 border-red-300 bg-gradient-to-br from-red-50 to-orange-50 p-5">
                  <div className="mb-4 flex items-start gap-3">
                    <AlertTriangle className="mt-1 flex-shrink-0 text-red-600" size={24} />
                    <div>
                      <h4 className="text-lg font-bold text-red-900">Persisted Credit Request Snapshot</h4>
                      <p className="text-sm text-red-700">
                        This snapshot records the immutable request/decision lifecycle. An approval leaves the order Pending; manual confirmation is still required.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 rounded-lg bg-white p-4 text-sm sm:grid-cols-2">
                    {[
                      ['Credit Limit', selectedOrder.creditOverlimit.creditLimit],
                      ['Outstanding Before Order', selectedOrder.creditOverlimit.currentOutstanding],
                      ['Order Amount', selectedOrder.creditOverlimit.orderAmount],
                      ['New Outstanding', selectedOrder.creditOverlimit.newOutstanding],
                      ['Overlimit Amount', selectedOrder.creditOverlimit.overlimitAmount]
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-3 border-b border-gray-100 pb-1">
                        <span className="text-gray-600">{label}:</span>
                        <span className="font-semibold text-gray-900">₹{Number(value || 0).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>

                  {selectedOrder.creditOverlimit.approvedBy && (
                    <div className="mt-4 rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-800">
                      <div className="font-semibold">Approved by {getActorLabel(selectedOrder.creditOverlimit.approvedBy) || 'Super Admin'}</div>
                      <div>{selectedOrder.creditOverlimit.approvedAt ? new Date(selectedOrder.creditOverlimit.approvedAt).toLocaleString() : 'Time unavailable'}</div>
                      {selectedOrder.creditOverlimit.approvalNotes && <div className="mt-1 italic">Notes: {selectedOrder.creditOverlimit.approvalNotes}</div>}
                    </div>
                  )}
                  {selectedOrder.creditOverlimit.rejectedBy && (
                    <div className="mt-4 rounded-lg border border-gray-300 bg-gray-100 p-3 text-sm text-gray-800">
                      <div className="font-semibold">Rejected by {getActorLabel(selectedOrder.creditOverlimit.rejectedBy) || 'Super Admin'}</div>
                      <div>{selectedOrder.creditOverlimit.rejectedAt ? new Date(selectedOrder.creditOverlimit.rejectedAt).toLocaleString() : 'Time unavailable'}</div>
                      <div className="mt-1 italic">Reason: {selectedOrder.creditOverlimit.rejectionReason || 'Not recorded'}</div>
                    </div>
                  )}

                  {Array.isArray(selectedOrder.creditOverlimit.history) && selectedOrder.creditOverlimit.history.length > 0 && (
                    <div className="mt-4 rounded-lg border border-gray-200 bg-white p-3">
                      <h5 className="mb-2 font-semibold text-gray-900">Append-only Credit History</h5>
                      <div className="space-y-2">
                        {selectedOrder.creditOverlimit.history.map((event, index) => {
                          const eventAt = event.performedAt || selectedOrder.creditOverlimit.approvedAt
                          return (
                            <div key={event._id || `${event.action}-${index}`} className="rounded border border-gray-100 bg-gray-50 p-2 text-sm">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-semibold capitalize text-gray-900">{event.action || 'event'}</span>
                                <span className="text-xs text-gray-500">{eventAt ? new Date(eventAt).toLocaleString() : 'Time unavailable'}</span>
                              </div>
                              <div className="text-xs text-gray-600">By: {getActorLabel(event.performedBy) || 'Unknown actor'}</div>
                              {event.notes && <div className="mt-1 text-xs italic text-gray-700">{event.notes}</div>}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  {needsCreditDecision(selectedOrder) && canManageCreditOverlimit && (
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                      <button type="button" onClick={() => openCreditDecision('approve')} className="flex-1 rounded-lg bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800">
                        Approve Credit Overlimit
                      </button>
                      <button type="button" onClick={() => openCreditDecision('reject')} className="flex-1 rounded-lg bg-red-700 px-5 py-3 font-semibold text-white hover:bg-red-800">
                        Reject Credit Overlimit
                      </button>
                    </div>
                  )}
                  {needsCreditDecision(selectedOrder) && !canManageCreditOverlimit && (
                    <div className="mt-4 rounded-lg border border-yellow-300 bg-yellow-50 p-3 text-sm font-semibold text-yellow-800">
                      Awaiting a Super Admin with super.admin permission.
                    </div>
                  )}
                </div>
              )}

              {/* Current server-calculated dealer exposure */}
              {selectedOrder.liveCreditStatus && (
                <div className="mb-6 rounded-lg border border-blue-300 bg-blue-50 p-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h4 className="font-bold text-blue-900">Live Credit Status</h4>
                    <span className="text-xs text-blue-700">As of {selectedOrder.liveCreditStatus.asOf ? new Date(selectedOrder.liveCreditStatus.asOf).toLocaleString() : 'now'}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 rounded-lg bg-white p-4 text-sm sm:grid-cols-2">
                    {[
                      ['Current Outstanding', selectedOrder.liveCreditStatus.currentOutstanding],
                      ['Order Amount', selectedOrder.liveCreditStatus.orderAmount],
                      ['New Outstanding', selectedOrder.liveCreditStatus.newOutstanding],
                      ['Overlimit', selectedOrder.liveCreditStatus.overlimitAmount],
                      ['Confirmed Uninvoiced', selectedOrder.liveCreditStatus.confirmedOrdersAmount],
                      ['Total Before Order', selectedOrder.liveCreditStatus.totalCreditUsedBeforeOrder],
                      ['Overdue', selectedOrder.liveCreditStatus.overdueAmount]
                    ].map(([label, value]) => (
                      <div key={label} className="flex justify-between gap-3 border-b border-blue-100 pb-1">
                        <span className="text-gray-600">{label}:</span>
                        <span className="font-semibold text-gray-900">₹{Number(value || 0).toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Safe status-only action */}
              {canApproveSalesOrders && getAllowedSalesOrderStatusTransitions(selectedOrder.status, selectedOrder.hasInvoice).length > 0 && (
                <div id="sales-order-status-action" className="bg-blue-50 rounded-lg p-5 border border-blue-200 mb-6">
                  <div className="flex flex-col lg:flex-row lg:items-end gap-4">
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900 mb-1">Change Order Status</h4>
                      <p className="text-xs text-gray-600 mb-3">
                        Uses the protected status workflow and rechecks warehouse, stock, credit, expiry and notifications.
                      </p>
                      <label className="block text-xs font-medium text-gray-700 mb-1">Next Status</label>
                      <select
                        value={viewStatusTarget}
                        onChange={(event) => setViewStatusTarget(event.target.value)}
                        disabled={viewStatusUpdating}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-60"
                      >
                        <option value="">Select next status</option>
                        {getAllowedSalesOrderStatusTransitions(selectedOrder.status, selectedOrder.hasInvoice).map((status) => (
                          <option key={status} value={status}>{status}</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex-[2]">
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Remarks {['Cancelled', 'Rejected'].includes(viewStatusTarget) ? '*' : '(optional)'}
                      </label>
                      <textarea
                        value={viewStatusRemarks}
                        onChange={(event) => setViewStatusRemarks(event.target.value)}
                        disabled={viewStatusUpdating}
                        rows="2"
                        placeholder={['Cancelled', 'Rejected'].includes(viewStatusTarget)
                          ? `Reason for ${viewStatusTarget.toLowerCase()} is required`
                          : 'Add status-change remarks'}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-60"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleViewStatusUpdate}
                      disabled={viewStatusUpdating || !viewStatusTarget}
                      className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold disabled:bg-gray-400 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {viewStatusUpdating ? 'Updating…' : 'Update Status'}
                    </button>
                  </div>
                  {viewStatusTarget === 'Confirmed'
                    && selectedOrder.creditOverlimit?.isOverlimit
                    && !selectedOrder.creditOverlimit?.approvedBy && (
                    <p className="mt-3 text-sm font-medium text-red-700">
                      Credit exposure will be rechecked against the current outstanding balance. If it still exceeds the limit, Super Admin approval is required.
                    </p>
                  )}
                </div>
              )}

              {/* Remarks Section */}
              {selectedOrder.remarks && (
                <div className="bg-gray-50 rounded-lg p-5 border border-gray-200 mb-6">
                  <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                    </svg>
                    Remarks
                  </h4>
                  <p className="text-gray-700 text-sm italic">{selectedOrder.remarks}</p>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-4 justify-end pt-4 border-t border-gray-200">
                <button
                  onClick={() => setShowViewModal(false)}
                  className="px-6 py-2.5 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}



      {/* OLD Enhanced Product Selection Modal - kept as backup, disabled */}
      {false && showProductModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-bold">Select Products</h3>
                <p className="text-sm text-blue-100 mt-1">
                  {filteredModalProducts.length} products available
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    try {
                      setLoading(true);
                      const stockResponse = await fetchCompleteStockSummary(params => apiService.getStock(params));
                      if (stockResponse.success) {
                        setAllStockData(stockResponse.data || []);
                        // Small delay to ensure state updates propagate
                        setTimeout(() => {
                          setLoading(false);
                          showDashboardAlert('Stock data refreshed successfully!');
                        }, 100);
                      } else {
                        setLoading(false);
                        showDashboardAlert('Failed to refresh stock data');
                      }
                    } catch (error) {
                      console.error('Error refreshing stock:', error);
                      setLoading(false);
                      showDashboardAlert('Failed to refresh stock data');
                    }
                  }}
                  className="flex items-center gap-2 px-3 py-2 bg-white bg-opacity-20 hover:bg-opacity-30 rounded-md transition-colors text-sm disabled:opacity-50"
                  title="Refresh stock data"
                  disabled={loading}
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  {loading ? 'Refreshing...' : 'Refresh Stock'}
                </button>
                <button
                  onClick={handleCloseProductModal}
                  className="text-white hover:bg-white hover:bg-opacity-20 rounded-full p-2 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Filters Section */}
            <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* Search */}
                <div className="lg:col-span-1">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Search</label>
                  <input
                    type="text"
                    value={productModalSearch}
                    onChange={(e) => setProductModalSearch(e.target.value)}
                    placeholder="Search products..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  />
                </div>

                {/* Brand Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Brand</label>
                  <select
                    value={productModalFilters.brand}
                    onChange={(e) => setProductModalFilters(prev => ({
                      ...prev,
                      brand: e.target.value,
                      category: '', // Reset dependent filters
                      subcategory: '',
                      level1: ''
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  >
                    <option value="">All Brands</option>
                    {productBrandOptions.map(brand => (
                      <option key={brand.value} value={brand.value}>{brand.label}</option>
                    ))}
                  </select>
                </div>

                {/* Category Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Category</label>
                  <select
                    value={productModalFilters.category}
                    onChange={(e) => setProductModalFilters(prev => ({
                      ...prev,
                      category: e.target.value,
                      subcategory: '', // Reset dependent filters
                      level1: ''
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    disabled={!productModalFilters.brand}
                  >
                    <option value="">All Categories</option>
                    {productCategoryOptions.map(category => (
                      <option key={category.value} value={category.value}>{category.label}</option>
                    ))}
                  </select>
                </div>

                {/* Subcategory Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Subcategory</label>
                  <select
                    value={productModalFilters.subcategory}
                    onChange={(e) => setProductModalFilters(prev => ({
                      ...prev,
                      subcategory: e.target.value,
                      level1: '' // Reset dependent filter
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    disabled={!productModalFilters.category}
                  >
                    <option value="">All Subcategories</option>
                    {productSubcategoryOptions.map(subcategory => (
                      <option key={subcategory.value} value={subcategory.value}>{subcategory.label}</option>
                    ))}
                  </select>
                </div>

                {/* Level 1 Filter */}
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Level 1</label>
                  <select
                    value={productModalFilters.level1}
                    onChange={(e) => setProductModalFilters(prev => ({ ...prev, level1: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    disabled={!productModalFilters.subcategory}
                  >
                    <option value="">All Level 1</option>
                    {productLevel1Options.map(level1 => (
                      <option key={level1.value} value={level1.value}>{level1.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Clear Filters Button */}
              {(productModalSearch || productModalFilters.brand || productModalFilters.category ||
                productModalFilters.subcategory || productModalFilters.level1) && (
                <div className="mt-3 flex justify-end">
                  <button
                    onClick={handleClearProductFilters}
                    className="px-4 py-2 text-sm bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors"
                  >
                    Clear All Filters
                  </button>
                </div>
              )}
            </div>

            {/* Products Grid */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {paginatedModalProducts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {paginatedModalProducts.map((product) => {
                    const productId = product._id
                    const isAdded = formData.products.some(p =>
                      (typeof p.productId === 'object' ? p.productId._id : p.productId) === productId
                    );

                    // Extract hierarchy names
                    const brandName = product.brand?.name || product.brandName || 'N/A'
                    const categoryName = product.category?.name || product.categoryName || 'N/A'
                    const subcategoryName = product.subcategory?.name || product.subcategoryName
                    const level1Name = product.subcategory1?.name || product.level1Name

                    // Get stock information for this product
                    const productStock = allStockData.filter(stock => {
                      const stockProductId = stock.productId?.toString() || stock.product?._id?.toString() || stock.product?.toString()
                      return stockProductId === productId
                    })

                    // Calculate total stock across all warehouses
                    const totalStock = productStock.reduce((sum, stock) => {
                      const netStock = stock.netStock !== undefined ? stock.netStock : (stock.stock || stock.quantity || 0)
                      return sum + Math.max(0, netStock)
                    }, 0)

                    // Determine stock status and color
                    const getStockStatus = (stock) => {
                      if (stock === 0) return { label: 'No Stock', color: 'bg-red-100 text-red-800 border-red-300' }
                      if (stock < 10) return { label: `Low Stock (${stock})`, color: 'bg-orange-100 text-orange-800 border-orange-300' }
                      if (stock < 50) return { label: `${stock} Available`, color: 'bg-yellow-100 text-yellow-800 border-yellow-300' }
                      return { label: `${stock} In Stock`, color: 'bg-green-100 text-green-800 border-green-300' }
                    }

                    const stockStatus = getStockStatus(totalStock)

                    return (
                      <div
                        key={productId}
                        className={`border rounded-lg p-4 transition-all cursor-pointer ${
                          isAdded
                            ? 'border-green-500 bg-green-50 hover:border-red-400 hover:bg-red-50'
                            : totalStock === 0
                            ? 'border-red-300 bg-red-50 hover:border-red-400'
                            : 'border-gray-200 hover:border-blue-500 hover:shadow-md'
                        }`}
                        onClick={() => handleSelectProductFromModal(product)}
                      >
                        {/* Product Header with Sales Type Badge */}
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-gray-900 text-sm line-clamp-2">
                                {product.itemName}
                              </h4>
                              {/* Sales Type Badge */}
                              <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                                product.salesType === 'CD Sales'
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-blue-100 text-blue-800'
                              }`}>
                                {product.salesType === 'CD Sales' ? '🟢 CD' : '🔵 Regular'}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">{product.productCode}</p>
                          </div>
                          {isAdded && (
                            <div className="ml-2 flex-shrink-0">
                              <svg className="w-6 h-6 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                              </svg>
                            </div>
                          )}
                        </div>

                        {/* Stock Status Badge - Prominent Display */}
                        <div className={`mb-3 px-3 py-2 rounded-lg border-2 ${stockStatus.color} font-semibold text-center text-sm`}>
                          📦 {stockStatus.label}
                        </div>

                        {/* Unit Information */}
                        {product.unit && (
                          <div className="mb-3 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                            <div className="text-xs space-y-1">
                              <div className="flex justify-between items-center">
                                <span className="text-gray-600 font-medium">Unit:</span>
                                <span className="font-semibold text-blue-900">{product.unit}</span>
                              </div>
                              {product.alternateUnit && (
                                <>
                                  <div className="flex justify-between items-center">
                                    <span className="text-gray-600 font-medium">Alternate Unit:</span>
                                    <span className="font-semibold text-blue-900">{product.alternateUnit}</span>
                                  </div>
                                  {product.alternateUnitQuantity && (
                                    <div className="mt-1 pt-1 border-t border-blue-300">
                                      <div className="text-center font-bold text-blue-900">
                                        1 {product.alternateUnit} = {product.alternateUnitQuantity} {product.unit}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Product Details */}
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Brand:</span>
                            <span className="font-medium text-gray-900">{brandName}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Category:</span>
                            <span className="font-medium text-gray-900">{categoryName}</span>
                          </div>
                          {subcategoryName && (
                            <div className="flex justify-between">
                              <span className="text-gray-600">Subcategory:</span>
                              <span className="font-medium text-gray-900">{subcategoryName}</span>
                            </div>
                          )}
                          {level1Name && (
                            <div className="flex justify-between">
                              <span className="text-gray-600">Level 1:</span>
                              <span className="font-medium text-gray-900">{level1Name}</span>
                            </div>
                          )}
                        </div>

                        {/* Warehouse Stock Details - Expandable */}
                        {productStock.length > 0 && (
                          <details className="mt-3">
                            <summary className="cursor-pointer text-xs text-blue-600 hover:text-blue-800 font-medium">
                              View Stock by Warehouse ({productStock.length})
                            </summary>
                            <div className="mt-2 space-y-1 pl-2">
                              {productStock.map((stock, idx) => {
                                const warehouseName = stock.warehouseName || stock.warehouse?.name || stock.warehouse || 'Unknown'
                                const netStock = stock.netStock !== undefined ? stock.netStock : (stock.stock || stock.quantity || 0)
                                const stockColor = netStock === 0 ? 'text-red-600' : netStock < 10 ? 'text-orange-600' : 'text-green-600'
                                return (
                                  <div key={idx} className="flex justify-between text-xs py-1 border-b border-gray-100 last:border-0">
                                    <span className="text-gray-600">{warehouseName}:</span>
                                    <span className={`font-semibold ${stockColor}`}>{Math.max(0, netStock)}</span>
                                  </div>
                                )
                              })}
                            </div>
                          </details>
                        )}

                        {/* Add/Remove Button */}
                        {!isAdded ? (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectProductFromModal(product);
                            }}
                            className={`mt-3 w-full px-3 py-2 text-sm rounded-lg transition-colors ${
                              totalStock === 0
                                ? 'bg-gray-400 text-white cursor-not-allowed'
                                : 'bg-blue-600 text-white hover:bg-blue-700'
                            }`}
                            disabled={totalStock === 0}
                          >
                            {totalStock === 0 ? 'No Stock' : 'Add to Order'}
                          </button>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveProductFromModal(productId);
                            }}
                            className="mt-3 w-full px-3 py-2 bg-red-500 text-white text-sm rounded-lg hover:bg-red-600 transition-colors flex items-center justify-center gap-2"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                            Remove from Order
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-12">
                  <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                  </svg>
                  <p className="text-gray-500 text-lg">No products found</p>
                  <p className="text-gray-400 text-sm mt-2">Try adjusting your filters or search terms</p>
                </div>
              )}
            </div>

            {/* Pagination */}
            {filteredModalProducts.length > 12 && (
              <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
                <div className="text-sm text-gray-600">
                  Showing {((productModalPage - 1) * 12) + 1} to {Math.min(productModalPage * 12, filteredModalProducts.length)} of {filteredModalProducts.length} products
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setProductModalPage(prev => Math.max(1, prev - 1))}
                    disabled={productModalPage === 1}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Previous
                  </button>
                  <div className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">
                    Page {productModalPage} of {Math.ceil(filteredModalProducts.length / 12)}
                  </div>
                  <button
                    onClick={() => setProductModalPage(prev => Math.min(Math.ceil(filteredModalProducts.length / 12), prev + 1))}
                    disabled={productModalPage >= Math.ceil(filteredModalProducts.length / 12)}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-between items-center">
              <div className="text-sm text-gray-600">
                {formData.products.length} product(s) added to order
              </div>
              <button
                onClick={handleCloseProductModal}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tally-Style Product Selection Modal — server-side paginated (50/page) */}
      {showProductModal && (() => {
        // Pre-compute stock map once (O(n))
        const stockMap = {};
        allStockData.forEach(s => {
          const sid = s.productId?.toString() || s.product?._id?.toString() || s.product?.toString();
          if (!sid) return;
          const n = s.netStock !== undefined ? s.netStock : (s.stock || s.quantity || 0);
          stockMap[sid] = (stockMap[sid] || 0) + Math.max(0, n);
        });

        // Already-added product IDs set — hide them from list
        const addedProductIds = new Set(
          formData.products.map(p =>
            typeof p.productId === 'object' ? p.productId?._id?.toString() : p.productId?.toString()
          ).filter(Boolean)
        );

        // Visible products = loaded products minus already-added
        const visibleProducts = modalProducts.filter(p => !addedProductIds.has(p._id?.toString()));

        return (
          <div
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2"
          >
            <div className="bg-white rounded-lg shadow-2xl flex flex-col" style={{ width: '85vw', maxWidth: '1100px', height: '92vh' }}>

              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3 bg-blue-700 text-white rounded-t-lg flex-shrink-0">
                <span className="font-semibold text-sm">
                  Select Products &nbsp;
                  <span className="text-blue-200 font-normal">({modalTotalCount} found, {modalProducts.length} loaded)</span>
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-blue-200 text-xs">↑↓ navigate · Enter select · Shift+Del clear</span>
                  <button onClick={handleCloseProductModal} className="hover:bg-blue-600 rounded p-1">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex-shrink-0">
                <input
                  ref={modalSearchInputRef}
                  type="text"
                  value={productModalSearch}
                  onChange={(e) => { setProductModalSearch(e.target.value); setModalKeyboardIndex(-1); }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setModalKeyboardIndex(prev => Math.min(prev + 1, visibleProducts.length - 1));
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setModalKeyboardIndex(prev => Math.max(prev - 1, -1));
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      const idx = modalKeyboardIndex;
                      if (idx >= 0 && visibleProducts[idx]) {
                        handleSelectProductFromModal(visibleProducts[idx]);
                        setModalKeyboardIndex(-1);
                      }
                    } else if (e.shiftKey && e.key === 'Delete') {
                      e.preventDefault();
                      handleClearProductFilters();
                    }
                  }}
                  placeholder="Search by name or code..."
                  className="border border-gray-300 rounded px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
                  autoFocus
                />
                <select
                  value={productModalFilters.brand}
                  onChange={(e) => { setProductModalFilters(prev => ({ ...prev, brand: e.target.value, category: '', subcategory: '', level1: '' })); setModalKeyboardIndex(-1); }}
                  className="border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">All Brands</option>
                  {productBrandOptions.map(b => <option key={b.value} value={b.value}>{b.label}</option>)}
                </select>
                <select
                  value={productModalFilters.category}
                  onChange={(e) => { setProductModalFilters(prev => ({ ...prev, category: e.target.value, subcategory: '', level1: '' })); setModalKeyboardIndex(-1); }}
                  className="border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  disabled={!productModalFilters.brand}
                >
                  <option value="">All Categories</option>
                  {productCategoryOptions.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <select
                  value={productModalFilters.subcategory}
                  onChange={(e) => { setProductModalFilters(prev => ({ ...prev, subcategory: e.target.value, level1: '' })); setModalKeyboardIndex(-1); }}
                  className="border border-gray-300 rounded px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  disabled={!productModalFilters.category}
                >
                  <option value="">All Subcategories</option>
                  {productSubcategoryOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
                {(productModalSearch || productModalFilters.brand || productModalFilters.category || productModalFilters.subcategory) && (
                  <button
                    onClick={handleClearProductFilters}
                    className="px-3 py-1.5 text-sm bg-gray-200 hover:bg-gray-300 text-gray-700 rounded flex items-center gap-1"
                    title="Clear filters (Shift+Del)"
                  >
                    <X size={13} /> Clear
                  </button>
                )}
                {modalLoading && <span className="text-xs text-blue-500 animate-pulse">Loading...</span>}
              </div>

              {/* Column Headers */}
              <div className="flex-shrink-0 bg-gray-100 border-b border-gray-300 text-xs font-semibold text-gray-600">
                <div className="flex px-3 py-2" style={{ paddingRight: '17px' }}>
                  <div style={{ width: '3%' }}>#</div>
                  <div style={{ width: '42%' }}>Product Name</div>
                  <div style={{ width: '18%' }}>Code</div>
                  <div style={{ width: '13%' }}>Unit</div>
                  <div style={{ width: '12%', textAlign: 'right' }}>Stock</div>
                  <div style={{ width: '12%', textAlign: 'center' }}>Action</div>
                </div>
              </div>

              {/* Product List */}
              <div className="flex-1 overflow-y-auto">
                {!modalLoading && visibleProducts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-400 text-sm">
                    <svg className="w-10 h-10 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                    </svg>
                    {addedProductIds.size > 0 && modalProducts.length > 0
                      ? 'All available products already added'
                      : 'No products found'}
                  </div>
                ) : (
                  <table className="w-full table-fixed text-sm">
                    <colgroup>
                      <col style={{ width: '3%' }} />
                      <col style={{ width: '42%' }} />
                      <col style={{ width: '18%' }} />
                      <col style={{ width: '13%' }} />
                      <col style={{ width: '12%' }} />
                      <col style={{ width: '12%' }} />
                    </colgroup>
                    <tbody>
                      {visibleProducts.map((product, idx) => {
                        const productId = product._id;
                        const totalStock = stockMap[productId] || 0;
                        const stockColor = totalStock === 0 ? '#dc2626' : totalStock < 10 ? '#f97316' : '#16a34a';
                        const isHighlighted = idx === modalKeyboardIndex;
                        const rowBg = isHighlighted ? '#dbeafe' : idx % 2 === 0 ? '#ffffff' : '#f9fafb';
                        const brandName = product.brand?.name || product.brandName || '';
                        const categoryName = product.category?.name || product.categoryName || '';
                        const subcategoryName = product.subcategory?.name || product.subcategoryName || '';
                        const breadcrumb = [brandName, categoryName, subcategoryName].filter(Boolean).join(' › ');

                        return (
                          <tr
                            key={productId}
                            style={{ backgroundColor: rowBg, borderBottom: '1px solid #f3f4f6', cursor: 'pointer' }}
                            className="hover:bg-blue-50"
                            onClick={() => handleSelectProductFromModal(product)}
                          >
                            <td className="px-2 py-2 text-gray-400 text-xs">{idx + 1}</td>
                            <td className="px-2 py-2">
                              <div className="font-medium text-gray-900 truncate">{product.itemName}</div>
                              {breadcrumb && <div className="text-gray-400 truncate" style={{ fontSize: '11px' }}>{breadcrumb}</div>}
                              {product.salesType === 'CD Sales' ? (
                                <span className="inline-block mt-0.5 px-1.5 py-0 rounded text-white font-semibold" style={{ fontSize: '10px', backgroundColor: '#7c3aed' }}>CD</span>
                              ) : (
                                <span className="inline-block mt-0.5 px-1.5 py-0 rounded text-white font-semibold" style={{ fontSize: '10px', backgroundColor: '#2563eb' }}>REG</span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-gray-500 truncate text-xs">{product.productCode || '—'}</td>
                            <td className="px-2 py-2 text-gray-600 truncate text-xs">
                              {product.unit || '—'}{product.alternateUnit ? ` / ${product.alternateUnit}` : ''}
                            </td>
                            <td className="px-2 py-2 text-right font-semibold text-sm" style={{ color: stockColor }}>{totalStock}</td>
                            <td className="px-2 py-2 text-center">
                              <button
                                onClick={(e) => { e.stopPropagation(); handleSelectProductFromModal(product); }}
                                disabled={totalStock === 0}
                                className={`px-2 py-0.5 rounded text-xs font-medium ${totalStock === 0 ? 'bg-gray-100 text-gray-400 cursor-not-allowed' : 'bg-blue-100 text-blue-700 hover:bg-blue-200'}`}
                              >{totalStock === 0 ? 'No Stock' : 'Add'}</button>
                            </td>
                          </tr>
                        );
                      })}
                      {/* Load More row */}
                      {(modalHasMore || modalLoading) && (
                        <tr>
                          <td colSpan={6} className="text-center py-3">
                            <button
                              onClick={() => fetchModalProducts(modalPage + 1, true)}
                              disabled={modalLoading}
                              className="px-4 py-1.5 bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 rounded text-xs font-medium disabled:opacity-50"
                            >
                              {modalLoading ? 'Loading...' : `Load More (${modalProducts.length} / ${modalTotalCount})`}
                            </button>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between px-5 py-2.5 bg-gray-50 border-t border-gray-200 rounded-b-lg flex-shrink-0">
                <span className="text-sm text-gray-600">{formData.products.length} product(s) added</span>
                <button onClick={handleCloseProductModal} className="px-5 py-1.5 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 transition-colors">
                  Done
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Expiring Orders Modal */}
      {showExpiringModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-gray-900">Orders Expiring Soon</h2>
                <button
                  onClick={() => setShowExpiringModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <AlertTriangle size={24} />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
              {expiringOrders.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No orders expiring soon
                </div>
              ) : (
                <div className="space-y-4">
                  {expiringOrders.map(order => (
                    <div
                      key={order._id}
                      className={`border rounded-lg p-4 ${
                        order.isUrgent ? 'border-red-300 bg-red-50' : 'border-orange-300 bg-orange-50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{order.orderNumber}</h3>
                            {order.isUrgent && (
                              <span className="px-2 py-1 text-xs bg-red-600 text-white rounded-full font-medium">
                                URGENT
                              </span>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                              <span className="text-gray-600">Dealer:</span>
                              <span className="ml-2 font-medium">{order.dealer?.name || order.dealerName}</span>
                            </div>
                            <div>
                              <span className="text-gray-600">Amount:</span>
                              <span className="ml-2 font-medium">₹{order.totalAmount?.toLocaleString()}</span>
                            </div>
                            <div>
                              <span className="text-gray-600">Expires:</span>
                              <span className="ml-2 font-medium text-orange-700">
                                {formatExpiryDate(order.expiryDate)}
                              </span>
                            </div>
                            <div>
                              <span className="text-gray-600">Time Left:</span>
                              <span className={`ml-2 font-medium ${order.isUrgent ? 'text-red-600' : 'text-orange-600'}`}>
                                {getTimeUntilExpiry(order.expiryDate)}
                              </span>
                            </div>
                          </div>

                          {order.expiryReason && (
                            <div className="mt-2 text-sm text-gray-600">
                              <span className="font-medium">Reason:</span> {order.expiryReason}
                            </div>
                          )}
                        </div>

                        <div className="flex gap-2 ml-4">
                          <button
                            onClick={() => {
                              setShowExpiringModal(false)
                              openExtendExpiryModal(order)
                            }}
                            className="px-3 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700"
                            title="Extend Expiry"
                          >
                            Extend
                          </button>
                          <button
                            onClick={() => {
                              setShowExpiringModal(false)
                              handleExpireNow(order)
                            }}
                            className="px-3 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700"
                            title="Expire Now"
                          >
                            Expire
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Set Expiry Modal */}
      {showSetExpiryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Set Expiry Date</h2>
                <button
                  onClick={() => {
                    setShowSetExpiryModal(false)
                    setSelectedOrderForExpiry(null)
                    setExpiryDate('')
                    setExpiryReason('')
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <AlertTriangle size={20} />
                </button>
              </div>
            </div>

            <div className="p-6">
              {selectedOrderForExpiry && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                  <div className="text-sm text-gray-600">Order: <span className="font-medium text-gray-900">{selectedOrderForExpiry.orderNumber}</span></div>
                  <div className="text-sm text-gray-600">Dealer: <span className="font-medium text-gray-900">{selectedOrderForExpiry.dealer?.name || selectedOrderForExpiry.dealerName}</span></div>
                </div>
              )}

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Expiry Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  min={new Date().toISOString().slice(0, 16)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason (Optional)
                </label>
                <textarea
                  value={expiryReason}
                  onChange={(e) => setExpiryReason(e.target.value)}
                  placeholder="Why is this order expiring? (e.g., Waiting for stock, Customer request)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleSetExpiry}
                  disabled={!expiryDate || loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Setting...' : 'Set Expiry'}
                </button>
                <button
                  onClick={() => {
                    setShowSetExpiryModal(false)
                    setSelectedOrderForExpiry(null)
                    setExpiryDate('')
                    setExpiryReason('')
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Extend Expiry Modal */}
      {showExtendExpiryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Extend Expiry Date</h2>
                <button
                  onClick={() => {
                    setShowExtendExpiryModal(false)
                    setSelectedOrderForExpiry(null)
                    setExpiryDate('')
                    setExpiryReason('')
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <AlertTriangle size={20} />
                </button>
              </div>
            </div>

            <div className="p-6">
              {selectedOrderForExpiry && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                  <div className="text-sm text-gray-600">Order: <span className="font-medium text-gray-900">{selectedOrderForExpiry.orderNumber}</span></div>
                  <div className="text-sm text-gray-600">Current Expiry: <span className="font-medium text-orange-600">{formatExpiryDate(selectedOrderForExpiry.expiryDate)}</span></div>
                  {selectedOrderForExpiry.expiryExtendedCount > 0 && (
                    <div className="text-sm text-gray-600">Extended: <span className="font-medium text-gray-900">{selectedOrderForExpiry.expiryExtendedCount} time(s)</span></div>
                  )}
                </div>
              )}

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  New Expiry Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="datetime-local"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  min={selectedOrderForExpiry?.expiryDate ? new Date(selectedOrderForExpiry.expiryDate).toISOString().slice(0, 16) : new Date().toISOString().slice(0, 16)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
                <p className="mt-1 text-xs text-gray-500">Must be later than current expiry date</p>
              </div>

              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason for Extension <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={expiryReason}
                  onChange={(e) => setExpiryReason(e.target.value)}
                  placeholder="Why are you extending the expiry? (e.g., Stock delayed, Customer requested)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows="3"
                  required
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleExtendExpiry}
                  disabled={!expiryDate || !expiryReason || loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Extending...' : 'Extend Expiry'}
                </button>
                <button
                  onClick={() => {
                    setShowExtendExpiryModal(false)
                    setSelectedOrderForExpiry(null)
                    setExpiryDate('')
                    setExpiryReason('')
                  }}
                  className="px-4 py-2 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Help Modal */}
      {showShortcutsHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">⌨️ Keyboard Shortcuts</h2>
              <button
                onClick={() => setShowShortcutsHelp(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Common Actions */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Common Actions</h3>
                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Add New Order</span>
                    <KeyboardShortcut keys={['Alt', 'N']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Refresh Orders</span>
                    <KeyboardShortcut keys={['Ctrl', 'R']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Focus Search</span>
                    <KeyboardShortcut keys={['Ctrl', 'F']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Save Order (in modal)</span>
                    <KeyboardShortcut keys={['Ctrl', 'S']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Close Modal</span>
                    <KeyboardShortcut keys={['Esc']} />
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Navigation</h3>
                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Previous Order</span>
                    <KeyboardShortcut keys={['↑']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Next Order</span>
                    <KeyboardShortcut keys={['↓']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">View Order Details</span>
                    <KeyboardShortcut keys={['Enter']} />
                  </div>
                </div>
              </div>

              {/* Quick Filters */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Quick Filters</h3>
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">All Orders</span>
                    <KeyboardShortcut keys={['Alt', '1']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Pending</span>
                    <KeyboardShortcut keys={['Alt', '2']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Stock Arrived</span>
                    <KeyboardShortcut keys={['Alt', '3']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Confirmed</span>
                    <KeyboardShortcut keys={['Alt', '4']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">In Transit</span>
                    <KeyboardShortcut keys={['Alt', '5']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Processing</span>
                    <KeyboardShortcut keys={['Alt', '6']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Delivered</span>
                    <KeyboardShortcut keys={['Alt', '7']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Cancelled</span>
                    <KeyboardShortcut keys={['Alt', '8']} />
                  </div>
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Expired</span>
                    <KeyboardShortcut keys={['Alt', '9']} />
                  </div>
                </div>
              </div>

              {/* Help */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Help</h3>
                <div className="space-y-2">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-gray-700">Show This Help</span>
                    <KeyboardShortcut keys={['?']} />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t">
                <p className="text-sm text-gray-500">
                  💡 Tip: On Mac, use Cmd (⌘) instead of Ctrl
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Partial Dispatch Action Modal */}
      {showPartialDispatchModal && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-md w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <AlertTriangle className="text-orange-500" size={24} />
              <h3 className="text-lg font-bold text-gray-900">Choose Action for Remaining Qty</h3>
            </div>
            <p className="text-gray-600 text-sm mb-6">
              You reduced quantities on this order. What should happen to the remaining (unreduced) units?
            </p>
            <div className="space-y-3 mb-6">
              <button
                onClick={() => handlePartialDispatchSave('new_order')}
                disabled={partialDispatchSubmitting}
                className="w-full px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm font-medium flex items-center gap-2"
              >
                {partialDispatchSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                Create New Sales Order for Remaining Qty
              </button>
              <button
                onClick={() => handlePartialDispatchSave('deviation')}
                disabled={partialDispatchSubmitting}
                className="w-full px-4 py-3 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors disabled:opacity-50 text-sm font-medium flex items-center gap-2"
              >
                {partialDispatchSubmitting && <RefreshCw className="w-4 h-4 animate-spin" />}
                Create Deviation Report Only (No New Order)
              </button>
            </div>
            <button
              onClick={() => setShowPartialDispatchModal(false)}
              disabled={partialDispatchSubmitting}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 text-sm"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Deviation Report Modal */}
      {showDeviationReportModal && deviationReportData && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl shadow-2xl p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <CheckCircle className="text-green-500" size={24} />
                <h3 className="text-lg font-bold text-gray-900">Partial Dispatch Saved</h3>
              </div>
              <button
                onClick={() => { setShowDeviationReportModal(false); setDeviationReportData(null) }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={20} />
              </button>
            </div>

            <p className="text-sm text-gray-600 mb-1">Order: <span className="font-semibold">{deviationReportData.orderNumber}</span></p>
            {deviationReportData.newOrder && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm text-blue-800">
                New order created: <span className="font-bold">{deviationReportData.newOrder.orderNumber}</span> for remaining quantities.
              </div>
            )}

            <h4 className="font-semibold text-gray-800 mb-2 text-sm">Deviation Details</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="text-left p-2 border border-gray-200 font-medium">Product</th>
                    <th className="text-center p-2 border border-gray-200 font-medium">Original Qty</th>
                    <th className="text-center p-2 border border-gray-200 font-medium">Dispatched Qty</th>
                    <th className="text-center p-2 border border-gray-200 font-medium">Reduced Qty</th>
                    <th className="text-left p-2 border border-gray-200 font-medium">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {(deviationReportData.deviations || []).map((dev, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="p-2 border border-gray-200">{dev.productName}</td>
                      <td className="p-2 border border-gray-200 text-center">{dev.originalQty}</td>
                      <td className="p-2 border border-gray-200 text-center text-green-700 font-medium">{dev.dispatchedQty}</td>
                      <td className="p-2 border border-gray-200 text-center text-red-600 font-medium">{dev.reducedQty}</td>
                      <td className="p-2 border border-gray-200 text-gray-600">{dev.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => { setShowDeviationReportModal(false); setDeviationReportData(null) }}
                className="px-5 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-900 text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default SalesOrderDashboard

