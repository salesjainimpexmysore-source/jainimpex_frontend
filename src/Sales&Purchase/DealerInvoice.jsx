// CACHE BUST: v2026-01-23-NEW-DISCOUNT-LOGIC-IMPLEMENTATION
// This file has been updated with new discount validation logic that excludes direct discounts from max limit validation
// CACHE BUST: v2026-01-20-DEALER-EXTRA-DISCOUNT-FIX
// This file has been updated to show dealer extra discounts immediately when loading from sales orders
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useAuth } from "../Context/AuthContext";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Printer,
  Save,
  X,
  Package,
  FileText,
  Calculator,
  MapPin,
  Eye,
  Send,
  RefreshCw,
  Filter,
  Download,
  CheckCircle,
  Settings,
  EyeOff,
  CreditCard,
  AlertTriangle,
  Info
} from 'lucide-react';
import apiService from "../services/api";
import { cachedFetch, fetchCompleteStockSummary, TTL } from "../utils/masterDataCache";
import schemeService from "../services/schemeService";
import InvoicePrintSettings from "./components/InvoicePrintSettings";
import InvoiceLivePreview from "./components/InvoiceLivePreview";
import AppliedSchemesPanel from "./components/AppliedSchemesPanel";
import "../styles/print.css"; // Import print styles

const DEALER_FAMILY_HISTORY_TTL_MS = 60 * 1000;
const DEALER_FAMILY_HISTORY_ERROR_TTL_MS = 10 * 1000;

const toFiniteNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatFiniteNumber = (value) => toFiniteNumber(value).toLocaleString('en-IN');

const getEntityId = (value) => (value && typeof value === 'object' ? value._id : value);

const normalizeSearchText = (value) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.map(normalizeSearchText).join(' ');
  if (typeof value === 'object') {
    return [
      value.name,
      value.itemName,
      value.code,
      value.productCode,
      value.invoiceNumber,
      value.orderNumber,
    ].map(normalizeSearchText).filter(Boolean).join(' ');
  }
  return String(value).toLowerCase();
};

const normalizeDiscountRateMap = (value) => {
  if (!value) return {};
  if (value instanceof Map) return Object.fromEntries(value.entries());
  if (Array.isArray(value)) {
    return Object.fromEntries(value.map(entry => Array.isArray(entry)
      ? entry
      : [entry?.levelName ?? entry?.key, entry?.ratePercentage ?? entry?.discountPercentage ?? entry?.value]
    ).filter(([key]) => key !== null && key !== undefined && key !== ''));
  }
  return { ...value };
};

const getLineSubcategoryId = (item) => {
  const productSubcategory = getEntityId(item?.product?.subcategory)
    || getEntityId(item?.subcategory);
  if (productSubcategory) return String(productSubcategory);

  const familyKey = item?.discountFamilyKey || item?.discountPolicySnapshot?.discountFamilyKey;
  if (typeof familyKey === 'string' && familyKey.startsWith('subcategory:')) {
    return familyKey.slice('subcategory:'.length);
  }

  const legacyAlias = getEntityId(item?.product?.baseSubcategoryId)
    || getEntityId(item?.product?.subcategoryId)
    || getEntityId(item?.baseSubcategoryId)
    || getEntityId(item?.subcategoryId);
  return legacyAlias ? String(legacyAlias) : null;
};

const getLineDiscountFamilyKey = (item) => {
  const subcategoryId = getLineSubcategoryId(item);
  if (subcategoryId) return `subcategory:${subcategoryId}`;
  const persistedKey = item?.discountFamilyKey || item?.discountPolicySnapshot?.discountFamilyKey;
  return persistedKey ? String(persistedKey) : null;
};

const getLineAppliedDiscount = (item) => {
  const applied = item?.appliedDiscounts?.[0] || item?.appliedDiscount || null;
  const snapshot = item?.discountPolicySnapshot;
  if (applied) {
    return {
      ...applied,
      directDiscountPercentage: applied.directDiscountPercentage ?? snapshot?.directDiscountPercentage ?? 0,
      levels: applied.levels?.length ? applied.levels : (snapshot?.levels || []),
      masterDiscountCap: applied.masterDiscountCap ?? snapshot?.masterDiscountCap ?? null,
      combinedLevelDiscountCap: applied.combinedLevelDiscountCap
        ?? snapshot?.combinedLevelDiscountCap
        ?? applied.maxDiscountPercentage
        ?? null
    };
  }
  if (!snapshot) return null;
  return {
    discountId: snapshot.discountMappingId,
    discountName: snapshot.discountMappingName,
    discountType: snapshot.discountType,
    directDiscountPercentage: snapshot.directDiscountPercentage || 0,
    levels: snapshot.levels || [],
    masterDiscountCap: snapshot.masterDiscountCap ?? null,
    combinedLevelDiscountCap: snapshot.combinedLevelDiscountCap ?? null
  };
};

const getInvoiceMasterDiscountCap = (item) => {
  const appliedDiscount = getLineAppliedDiscount(item);
  const rawCap = appliedDiscount?.masterDiscountCap ?? item?.discountPolicySnapshot?.masterDiscountCap;
  if (rawCap === null || rawCap === undefined || rawCap === '') return null;
  const cap = Number(rawCap);
  return Number.isFinite(cap) && cap >= 0 && cap <= 100 ? cap : null;
};

const getInvoiceCombinedLevelDiscountCap = (item) => {
  const appliedDiscount = getLineAppliedDiscount(item);
  const rawCap = appliedDiscount?.combinedLevelDiscountCap
    ?? item?.discountPolicySnapshot?.combinedLevelDiscountCap
    ?? appliedDiscount?.maxDiscountPercentage;
  if (rawCap === null || rawCap === undefined || rawCap === '') return null;
  const cap = Number(rawCap);
  return Number.isFinite(cap) && cap >= 0 && cap <= 100 ? cap : null;
};

const hasMappingDrivenInvoiceDiscount = (item, effectiveDiscountPercentage = 0) => Boolean(
  getLineAppliedDiscount(item) || item?.discountPolicySnapshot
) && Number(effectiveDiscountPercentage || 0) > 0.000001;

// Promised unit price is derived from the invoice MRP snapshot and the existing
// persisted promise percentage. It is reference-only and never changes totals.
const calculatePromisedUnitPrice = (mrp, promisedPercentage) => {
  const normalizedMrp = Number(mrp);
  if (promisedPercentage === null || promisedPercentage === undefined || promisedPercentage === '') return null;
  const normalizedPercentage = Number(promisedPercentage);
  if (!Number.isFinite(normalizedMrp) || normalizedMrp < 0
      || !Number.isFinite(normalizedPercentage) || normalizedPercentage < 0 || normalizedPercentage > 100) {
    return null;
  }
  return Math.round((normalizedMrp * (1 - normalizedPercentage / 100) + Number.EPSILON) * 100) / 100;
};

const calculatePromisedDiscountPercentage = (mrp, promisedUnitPrice) => {
  const normalizedMrp = Number(mrp);
  const normalizedPrice = Number(promisedUnitPrice);
  if (!Number.isFinite(normalizedMrp) || normalizedMrp <= 0
      || !Number.isFinite(normalizedPrice) || normalizedPrice < 0 || normalizedPrice > normalizedMrp) {
    return null;
  }
  return Math.round(((1 - normalizedPrice / normalizedMrp) * 100 + Number.EPSILON) * 1000000) / 1000000;
};

const getSourceSalesOrderPromiseStage = (item) => {
  const rawValue = item?.sourceSalesOrderRequiredSequentialStageRatePercentage;
  if (rawValue === null || rawValue === undefined || rawValue === '') return null;
  const stageRate = Number(rawValue);
  return Number.isFinite(stageRate) && stageRate >= 0 && stageRate <= 100
    ? stageRate
    : null;
};

const calculateSequentialDiscountPreview = (item, quantityOverride) => {
  const quantity = Number(quantityOverride ?? item?.quantity) || 0;
  const mrp = Number(item?.mrp) || Number(item?.unitPrice) || 0;
  const gstPercentage = Number(item?.gst) || 0;
  const grossAmount = quantity * mrp;
  const appliedDiscount = getLineAppliedDiscount(item);
  const policySnapshot = item?.discountPolicySnapshot || {};
  const directDiscountPercentage = (appliedDiscount?.discountType === 'both' || appliedDiscount?.discountType === 'direct')
    ? Number(appliedDiscount?.directDiscountPercentage ?? policySnapshot.directDiscountPercentage ?? 0) || 0
    : 0;
  const selectedDiscountLevels = item?.selectedDiscountLevels || [];
  const manualDiscountLevels = normalizeDiscountRateMap(item?.manualDiscountLevels);
  const availableLevels = appliedDiscount?.levels || policySnapshot.levels || [];
  const stages = [];

  if (directDiscountPercentage > 0) {
    stages.push({ key: 'direct', kind: 'direct', ratePercentage: directDiscountPercentage });
  }

  let selectedLevelRateTotal = 0;
  selectedDiscountLevels.forEach(levelName => {
    const definition = availableLevels.find(level => level.levelName === levelName);
    const configuredRate = Number(definition?.discountPercentage ?? definition?.ratePercentage ?? 0) || 0;
    const requestedRate = manualDiscountLevels[levelName] !== undefined
      ? Number(manualDiscountLevels[levelName]) || 0
      : configuredRate;
    selectedLevelRateTotal += requestedRate;
    if (requestedRate !== 0) {
      stages.push({ key: `level:${levelName}`, kind: 'level', levelName, ratePercentage: requestedRate });
    }
  });

  const dealerExtraDiscount = Number(item?.dealerExtraDiscount) || 0;
  if (dealerExtraDiscount > 0) {
    stages.push({ key: 'dealer-extra', kind: 'dealer_extra', ratePercentage: dealerExtraDiscount });
  }

  let currentAmount = grossAmount;
  stages.forEach(stage => {
    currentAmount -= currentAmount * (stage.ratePercentage / 100);
  });
  const rawDiscountAmount = grossAmount - currentAmount;
  const effectiveDiscountPercentage = grossAmount > 0 ? (rawDiscountAmount / grossAmount) * 100 : 0;
  const promisedValue = item?.promisedEffectiveDiscountPercentage;
  const promisedEffectiveDiscountPercentage = promisedValue === '' || promisedValue === null || promisedValue === undefined
    ? null
    : Number(promisedValue);
  let requiredSequentialStageRatePercentage = 0;
  if (Number.isFinite(promisedEffectiveDiscountPercentage)
      && promisedEffectiveDiscountPercentage > effectiveDiscountPercentage) {
    requiredSequentialStageRatePercentage = effectiveDiscountPercentage >= 100
      ? null
      : 100 * (promisedEffectiveDiscountPercentage - effectiveDiscountPercentage) / (100 - effectiveDiscountPercentage);
  }
  const priceBeforeIncrease = Number(currentAmount.toFixed(2));
  const discountAmount = Number(rawDiscountAmount.toFixed(2));
  const rawIncreasePercentage = item?.oneTimePriceIncreasePercentage;
  const oneTimePriceIncreasePercentage = rawIncreasePercentage === ''
    || rawIncreasePercentage === null
    || rawIncreasePercentage === undefined
    ? 0
    : Number(rawIncreasePercentage);
  const validIncreasePercentage = Number.isFinite(oneTimePriceIncreasePercentage)
    && oneTimePriceIncreasePercentage >= 0
    ? oneTimePriceIncreasePercentage
    : 0;
  const oneTimePriceIncreaseAmount = Number(
    (priceBeforeIncrease * validIncreasePercentage / 100).toFixed(2)
  );
  const total = Number((priceBeforeIncrease + oneTimePriceIncreaseAmount).toFixed(2));
  const gstAmount = gstPercentage > 0
    ? Number((total - total / (1 + gstPercentage / 100)).toFixed(2))
    : 0;
  const aboveMrpOverrideRequested = item?.oneTimePriceIncreaseAboveMrpOverride === true;
  const maximumIncreasePercentage = !aboveMrpOverrideRequested && priceBeforeIncrease > 0
    ? Math.max(0, ((grossAmount / priceBeforeIncrease) - 1) * 100)
    : null;
  const increaseExceedsMrp = total > Number(grossAmount.toFixed(2));
  const increaseExceedsAllowedMaximum = !aboveMrpOverrideRequested && increaseExceedsMrp;
  const masterDiscountCap = getInvoiceMasterDiscountCap(item);
  const combinedLevelDiscountCap = getInvoiceCombinedLevelDiscountCap(item);

  return {
    grossAmount,
    priceBeforeIncrease,
    oneTimePriceIncreasePercentage: validIncreasePercentage,
    oneTimePriceIncreaseAmount,
    maximumIncreasePercentage: Number.isFinite(maximumIncreasePercentage)
      ? Number(maximumIncreasePercentage.toFixed(6))
      : null,
    increaseExceedsMrp,
    increaseExceedsAllowedMaximum,
    total,
    discountAmount,
    gstAmount,
    effectiveDiscountPercentage: Number(effectiveDiscountPercentage.toFixed(6)),
    promisedEffectiveDiscountPercentage: Number.isFinite(promisedEffectiveDiscountPercentage)
      ? promisedEffectiveDiscountPercentage
      : null,
    requiredSequentialStageRatePercentage: Number.isFinite(requiredSequentialStageRatePercentage)
      ? Number(requiredSequentialStageRatePercentage.toFixed(6))
      : null,
    masterDiscountCap,
    masterDiscountCapApplied: masterDiscountCap !== null && masterDiscountCap !== undefined,
    combinedLevelDiscountCap,
    combinedLevelDiscountCapApplied: combinedLevelDiscountCap !== null && combinedLevelDiscountCap !== undefined,
    levelDiscountTotalPercentage: Number(selectedLevelRateTotal.toFixed(6)),
    directDiscountPercentage,
    legacyDiscountPercentage: directDiscountPercentage + selectedLevelRateTotal,
    stages
  };
};

const applySequentialDiscountPreview = (item, quantityOverride) => {
  const preview = calculateSequentialDiscountPreview(item, quantityOverride);
  item.discountAmount = preview.discountAmount;
  item.priceBeforeIncrease = preview.priceBeforeIncrease;
  item.oneTimePriceIncreasePercentage = preview.oneTimePriceIncreasePercentage;
  item.oneTimePriceIncreaseAmount = preview.oneTimePriceIncreaseAmount;
  item.totalPrice = preview.total;
  item.gstAmount = preview.gstAmount;
  item.effectiveDiscountPercentage = preview.effectiveDiscountPercentage;
  item.requiredSequentialStageRatePercentage = preview.requiredSequentialStageRatePercentage;
  item.masterDiscountCapApplied = preview.masterDiscountCapApplied;
  item.combinedLevelDiscountCapApplied = preview.combinedLevelDiscountCapApplied;
  item.levelDiscountTotalPercentage = preview.levelDiscountTotalPercentage;
  item.discountFamilyKey = getLineDiscountFamilyKey(item);
  item.discountPercentage = preview.legacyDiscountPercentage;
  item.baseDiscountPercentage = preview.directDiscountPercentage;
  return preview;
};

// SearchableDropdown Component
const SearchableDropdown = ({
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
    const searchNeedle = normalizeSearchText(searchValue);
    return (Array.isArray(options) ? options : []).filter(option =>
      [option?.name, option?.itemName, option?.code, option?.productCode]
        .some(field => normalizeSearchText(field).includes(searchNeedle))
    );
  }, [options, searchValue]);

  const handleInputChange = useCallback((e) => {
    onSearchChange(e.target.value);
    setShowDropdown(true);
  }, [onSearchChange, setShowDropdown]);

  const handleFocus = useCallback(() => {
    setShowDropdown(true);
  }, [setShowDropdown]);

  const handleOptionClick = useCallback((option) => {
    onChange(option._id);
    onSearchChange(option.name || option.itemName);
    setShowDropdown(false);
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
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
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
                key={option._id}
                type="button"
                onClick={() => handleOptionClick(option)}
                className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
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
            <div className="px-3 py-2 text-gray-500 text-center">No options found</div>
          )}
        </div>
      )}

      {/* Show selected value below the input */}
      {value && (
        <div className="mt-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
            {options.find(opt => opt._id === value)?.name || options.find(opt => opt._id === value)?.itemName}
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
};

const APPLICATION_DIALOG_STYLES = {
  success: {
    icon: CheckCircle,
    iconClass: 'text-green-600',
    iconBackground: 'bg-green-100',
    confirmButton: 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
  },
  info: {
    icon: Info,
    iconClass: 'text-blue-600',
    iconBackground: 'bg-blue-100',
    confirmButton: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500'
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-amber-600',
    iconBackground: 'bg-amber-100',
    confirmButton: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500'
  },
  error: {
    icon: X,
    iconClass: 'text-red-600',
    iconBackground: 'bg-red-100',
    confirmButton: 'bg-red-600 hover:bg-red-700 focus:ring-red-500'
  },
  danger: {
    icon: AlertTriangle,
    iconClass: 'text-red-600',
    iconBackground: 'bg-red-100',
    confirmButton: 'bg-red-600 hover:bg-red-700 focus:ring-red-500'
  }
};

const ApplicationDialog = ({ dialog, onInputChange, onConfirm, onCancel }) => {
  const dialogPanelRef = useRef(null);
  const previouslyFocusedElementRef = useRef(null);
  const isOpen = Boolean(dialog);

  useEffect(() => {
    if (!isOpen) return undefined;

    previouslyFocusedElementRef.current = document.activeElement;
    const panel = dialogPanelRef.current;
    const focusableSelector = [
      'button:not([disabled])',
      'textarea:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(',');
    const getFocusableElements = () => Array.from(panel?.querySelectorAll(focusableSelector) || []);
    const initialFocusTarget = panel?.querySelector('[data-dialog-autofocus="true"]')
      || getFocusableElements()[0]
      || panel;
    initialFocusTarget?.focus();

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusableElements = getFocusableElements();
      if (focusableElements.length === 0) {
        event.preventDefault();
        panel?.focus();
        return;
      }
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && (document.activeElement === firstElement || !panel?.contains(document.activeElement))) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      if (previouslyFocusedElementRef.current?.isConnected) {
        previouslyFocusedElementRef.current.focus();
      }
    };
  }, [isOpen, onCancel]);

  if (!dialog) return null;

  const styles = APPLICATION_DIALOG_STYLES[dialog.type] || APPLICATION_DIALOG_STYLES.info;
  const Icon = styles.icon;
  const inputErrorId = dialog.validationError ? 'application-dialog-input-error' : undefined;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-dialog-title"
        aria-describedby={dialog.message ? 'application-dialog-message' : undefined}
      >
        <div className="flex items-start gap-4 border-b border-gray-100 px-6 py-5">
          <div className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full ${styles.iconBackground}`}>
            <Icon className={`h-6 w-6 ${styles.iconClass}`} />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="application-dialog-title" className="text-lg font-semibold text-gray-900">
              {dialog.title}
            </h2>
            {dialog.message && (
              <p id="application-dialog-message" className="mt-2 whitespace-pre-line text-sm leading-6 text-gray-600">
                {dialog.message}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {dialog.inputLabel && (
          <div className="px-6 pt-5">
            <label htmlFor="application-dialog-input" className="mb-2 block text-sm font-medium text-gray-700">
              {dialog.inputLabel}
              {dialog.inputRequired && <span className="ml-1 text-red-600">*</span>}
            </label>
            <textarea
              id="application-dialog-input"
              data-dialog-autofocus="true"
              rows={4}
              value={dialog.inputValue}
              onChange={(event) => onInputChange(event.target.value)}
              placeholder={dialog.inputPlaceholder}
              aria-required={dialog.inputRequired}
              aria-invalid={Boolean(dialog.validationError)}
              aria-describedby={inputErrorId}
              className={`w-full resize-y rounded-lg border px-3 py-2 text-sm outline-none transition focus:ring-2 ${
                dialog.validationError
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-200'
                  : 'border-gray-300 focus:border-blue-500 focus:ring-blue-200'
              }`}
            />
            {dialog.validationError && (
              <p id={inputErrorId} role="alert" className="mt-1.5 text-sm text-red-600">
                {dialog.validationError}
              </p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-3 px-6 py-5">
          {dialog.showCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
            >
              {dialog.cancelLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            data-dialog-autofocus={dialog.inputLabel ? undefined : 'true'}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${styles.confirmButton}`}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

const DealerInvoice = () => {
  const { user, authLoading, isAuthenticated, hasAnyPermission } = useAuth();
  const canViewInvoices = hasAnyPermission([
    'invoice',
    'invoices.view',
    'invoices.create',
    'invoices.update',
    'invoices.approve',
    'invoices.delete',
    'invoices.cancel'
  ]);
  const canCreateInvoice = hasAnyPermission(['invoice', 'invoices.create']);
  const canUpdateInvoice = hasAnyPermission(['invoice', 'invoices.update']);
  const canApproveInvoice = hasAnyPermission(['invoice', 'invoices.approve']);
  const canDeleteInvoice = hasAnyPermission(['invoice', 'invoices.delete']);
  const canCancelInvoice = hasAnyPermission(['invoice', 'invoices.cancel']);
  const normalizedUserRole = String(user?.role || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  const isSuperAdmin = normalizedUserRole === 'super_admin';

  // User Management assignments apply to every role, including Super Admin.
  const allowedDiscountLevels = user?.allowedDiscountLevels || [];
  // State management
  const [dealers, setDealers] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [stock, setStock] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [serviceCharges, setServiceCharges] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  // Non-fatal: service-charge rows the server ignored (e.g. no master selected).
  // Previously these vanished silently, so a charge could be lost unnoticed.
  const [serviceChargeWarning, setServiceChargeWarning] = useState(null);

  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [showSalesOrderModal, setShowSalesOrderModal] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showPaymentHistoryModal, setShowPaymentHistoryModal] = useState(false);
  const [showPaymentDetailsModal, setShowPaymentDetailsModal] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState(null);
  const [selectedInvoiceForPaymentDetails, setSelectedInvoiceForPaymentDetails] = useState(null);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [appliedSchemes, setAppliedSchemes] = useState([]);
  const [dealerOutstanding, setDealerOutstanding] = useState(null);
  const dealerOutstandingRequestGenerationRef = useRef(0);
  const dealerOutstandingDealerIdRef = useRef('');
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [discountHistoryByFamily, setDiscountHistoryByFamily] = useState({});
  const discountHistoryCacheRef = useRef(new Map());
  const discountHistoryRequestsRef = useRef(new Map());
  const [showSchemeModal, setShowSchemeModal] = useState(false);
  const [showViewDetailsModal, setShowViewDetailsModal] = useState(false);
  const [selectedInvoiceForView, setSelectedInvoiceForView] = useState(null);
  const [applicationDialog, setApplicationDialog] = useState(null);
  const applicationDialogResolverRef = useRef(null);

  const showApplicationDialog = useCallback((options) => new Promise(resolve => {
    if (applicationDialogResolverRef.current) {
      applicationDialogResolverRef.current(false);
    }
    applicationDialogResolverRef.current = resolve;
    setApplicationDialog({
      type: 'info',
      title: 'Notice',
      message: '',
      confirmLabel: 'OK',
      cancelLabel: 'Cancel',
      showCancel: false,
      inputLabel: '',
      inputPlaceholder: '',
      inputRequired: false,
      inputRequiredMessage: 'This field is required.',
      inputValue: '',
      validationError: '',
      ...options
    });
  }), []);

  const handleApplicationDialogInputChange = useCallback((inputValue) => {
    setApplicationDialog(current => current
      ? { ...current, inputValue, validationError: '' }
      : current);
  }, []);

  const handleApplicationDialogConfirm = useCallback(() => {
    if (!applicationDialog) return;
    const inputValue = String(applicationDialog.inputValue || '').trim();
    if (applicationDialog.inputRequired && !inputValue) {
      setApplicationDialog(current => current
        ? { ...current, validationError: current.inputRequiredMessage }
        : current);
      return;
    }

    const resolve = applicationDialogResolverRef.current;
    applicationDialogResolverRef.current = null;
    setApplicationDialog(null);
    resolve?.(applicationDialog.inputLabel ? inputValue : true);
  }, [applicationDialog]);

  const handleApplicationDialogCancel = useCallback(() => {
    const resolve = applicationDialogResolverRef.current;
    applicationDialogResolverRef.current = null;
    setApplicationDialog(null);
    resolve?.(false);
  }, []);

  const showNotice = useCallback((message, type = 'info', title = 'Notice') => (
    showApplicationDialog({ message, type, title })
  ), [showApplicationDialog]);

  const requestConfirmation = useCallback((options) => showApplicationDialog({
    type: 'warning',
    title: 'Please Confirm',
    confirmLabel: 'Confirm',
    cancelLabel: 'Cancel',
    showCancel: true,
    ...options
  }), [showApplicationDialog]);

  // Form states
  const [selectedDealer, setSelectedDealer] = useState(null);
  const [selectedSalesOrder, setSelectedSalesOrder] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentView, setCurrentView] = useState("invoices");

  // Filter states
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState("");
  const [dealerFilter, setDealerFilter] = useState("");
  const [dealerFilterSearch, setDealerFilterSearch] = useState("");
  const [showDealerFilterDropdown, setShowDealerFilterDropdown] = useState(false);
  const [dateFromFilter, setDateFromFilter] = useState("");
  const [dateToFilter, setDateToFilter] = useState("");
  const [minAmountFilter, setMinAmountFilter] = useState("");
  const [maxAmountFilter, setMaxAmountFilter] = useState("");
  const [showCancelled, setShowCancelled] = useState(true); // Show cancelled by default

  // Search states for dropdowns
  const [dealerSearch, setDealerSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  const [warehouseSearch, setWarehouseSearch] = useState('');

  // Dropdown visibility states
  const [showDealerDropdown, setShowDealerDropdown] = useState(false);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [showWarehouseDropdown, setShowWarehouseDropdown] = useState(false);

  // Print states
  const [printInvoice, setPrintInvoice] = useState(null);
  const [printSettings, setPrintSettings] = useState({
    layout: "portrait",
    pages: "all",
    pageRange: "",
  });

  // Invoice print customization states
  const [showPrintSettingsModal, setShowPrintSettingsModal] = useState(false);
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [invoicePrintSettings, setInvoicePrintSettings] = useState({
    // Product columns
    showSerialNumber: true,
    showProductCode: true,
    showProductName: true,
    showDescription: false,
    showHSNCode: true,
    showCategory: false,
    showSubcategory: false,
    showBrand: false,
    showUnit: true,
    showAlternateUnit: true,
    showQuantity: true,
    showRate: true,
    showAmount: true,
    showDiscount: true,
    showGST: true,
    showTotal: true,
    showProductType: false,
    showSalesType: false,
    showWarehouse: false,
    showPointsEarned: true,
    showInternalRate: false,

    // Invoice sections
    showCompanyLogo: true,
    showCompanyDetails: true,
    showInvoiceNumber: true,
    showInvoiceDate: true,
    showDueDate: true,
    showCustomerInfo: true,
    showCustomerGST: true,
    showBankDetails: true,
    showTermsAndConditions: true,
    showSignature: true,
    showSchemes: true,

    // Layout
    fontSize: 'medium',
    orientation: 'portrait',
    showProductImages: false,
    compactMode: false
  });

  // Form data
  const [formData, setFormData] = useState({
    dealerId: "",
    salesOrderId: "",
    customerInfo: {
      name: "",
      address: "",
      phone: "",
      email: "",
      gst: ""
    },
    items: [],
    serviceCharges: [],
    creditDays: 30,
    remarks: "",
    internalNotes: ""
  });

  // Group items by hierarchy for better organization
  const groupedItems = useMemo(() => {
    if (!formData.items || formData.items.length === 0) return {};

    const groups = {};

    formData.items.forEach(item => {
      // Get hierarchy names
      const brandName = brands.find(b => b._id === item.brand)?.name || 'Unknown Brand';
      const categoryName = categories.find(c => c._id === item.category)?.name || 'Unknown Category';
      const subcategoryName = subcategories.find(s => s._id === item.subcategory)?.name || 'Unknown Subcategory';

      // Create hierarchy key
      const key = `${brandName}|${categoryName}|${subcategoryName}`;

      if (!groups[key]) {
        groups[key] = {
          brandName,
          categoryName,
          subcategoryName,
          items: []
        };
      }

      groups[key].items.push(item);
    });

    return groups;
  }, [formData.items, brands, categories, subcategories]);

  const discountHistoryTargetKey = useMemo(() => [...new Set(
    formData.items.map(item => getLineSubcategoryId(item)).filter(Boolean)
  )].sort().join('|'), [formData.items]);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const printRef = useRef();

  // Check if product is already invoiced for this dealer
  const isProductAlreadyInvoiced = (productId, dealerId) => {
    return invoices.some(invoice =>
      invoice.dealer === dealerId &&
      invoice.status !== 'Cancelled' &&
      invoice.items.some(item => item.product === productId)
    );
  };

  // Filter products to exclude already invoiced ones
  const getAvailableProducts = () => {
    if (!formData.dealerId) return products;

    return products.filter(product =>
      !isProductAlreadyInvoiced(product._id, formData.dealerId)
    );
  };

  // Find warehouse ID by name (fallback for sales order data)
  const findWarehouseIdByName = (warehouseName) => {
    if (!warehouseName || !warehouses.length) return "";

    const targetName = normalizeSearchText(warehouseName);
    const warehouse = warehouses.find(w => {
      const candidateName = normalizeSearchText(w?.name);
      return candidateName && (
        candidateName.includes(targetName) || targetName.includes(candidateName)
      );
    });
    return warehouse ? warehouse._id : "";
  };

  // Manual warehouse loading function
  const loadWarehousesManually = async () => {
    try {
      const response = await apiService.getWarehouses({ limit: 1000 });
      // Try different possible response structures
      let warehouses = [];
      if (response.warehouses) {
        warehouses = response.warehouses;
      } else if (response.data && response.data.warehouses) {
        warehouses = response.data.warehouses;
      } else if (response.data) {
        warehouses = response.data;
      } else if (Array.isArray(response)) {
        warehouses = response;
      }
      if (warehouses && warehouses.length > 0) {
        setWarehouses(warehouses);
      } else {
        console.error("No warehouses found in response structure");
      }
    } catch (error) {
      console.error("Error in manual warehouse loading:", error);
    }
  };

  // Load list data once on authentication and whenever cancelled visibility changes.
  // Keeping one effect avoids duplicate invoice requests on the initial render.
  useEffect(() => {
    if (isAuthenticated) {
      loadInitialData();
    }
  }, [isAuthenticated, showCancelled]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.searchable-dropdown') && !event.target.closest('.dealer-filter-dropdown')) {
        setShowDealerDropdown(false);
        setShowProductDropdown(false);
        setShowWarehouseDropdown(false);
        setShowDealerFilterDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const invalidateDealerFamilyHistory = useCallback((dealer) => {
    const dealerId = getEntityId(dealer);
    if (!dealerId) return;

    const keyPrefix = `${dealerId}:`;
    for (const key of discountHistoryCacheRef.current.keys()) {
      if (key.startsWith(keyPrefix)) discountHistoryCacheRef.current.delete(key);
    }
    for (const key of discountHistoryRequestsRef.current.keys()) {
      if (key.startsWith(keyPrefix)) discountHistoryRequestsRef.current.delete(key);
    }
    setDiscountHistoryByFamily(prev => {
      const matchingKeys = Object.keys(prev).filter(key => key.startsWith(keyPrefix));
      if (matchingKeys.length === 0) return prev;
      const next = { ...prev };
      matchingKeys.forEach(key => delete next[key]);
      return next;
    });
  }, []);

  const loadDealerFamilyHistory = useCallback((dealerId, subcategoryId, { force = false } = {}) => {
    if (!dealerId || !subcategoryId) return Promise.resolve(null);
    const familyKey = `subcategory:${subcategoryId}`;
    const cacheKey = `${dealerId}:${subcategoryId}`;
    if (force) discountHistoryCacheRef.current.delete(cacheKey);

    const cachedEntry = discountHistoryCacheRef.current.get(cacheKey);
    const cacheTtl = cachedEntry?.error
      ? DEALER_FAMILY_HISTORY_ERROR_TTL_MS
      : DEALER_FAMILY_HISTORY_TTL_MS;
    if (cachedEntry && Date.now() - cachedEntry.fetchedAt < cacheTtl) {
      setDiscountHistoryByFamily(prev => prev[cacheKey] === cachedEntry
        ? prev
        : { ...prev, [cacheKey]: cachedEntry });
      return Promise.resolve(cachedEntry);
    }
    if (cachedEntry) discountHistoryCacheRef.current.delete(cacheKey);

    const existingRequest = discountHistoryRequestsRef.current.get(cacheKey);
    if (existingRequest) return existingRequest.request;

    setDiscountHistoryByFamily(prev => ({
      ...prev,
      [cacheKey]: { loading: true, history: null, error: null, familyKey }
    }));

    const token = Symbol(cacheKey);
    const request = apiService.getLastFinalizedDealerFamilyDiscount(dealerId, subcategoryId)
      .then(response => {
        if (discountHistoryRequestsRef.current.get(cacheKey)?.token !== token) return null;
        if (!response.success) {
          throw new Error(response.message || 'Unable to load history');
        }
        const entry = {
          loading: false,
          history: response.history || null,
          error: null,
          familyKey,
          fetchedAt: Date.now()
        };
        discountHistoryCacheRef.current.set(cacheKey, entry);
        setDiscountHistoryByFamily(prev => ({ ...prev, [cacheKey]: entry }));
        return entry;
      })
      .catch(historyError => {
        if (discountHistoryRequestsRef.current.get(cacheKey)?.token !== token) return null;
        console.error('Error fetching finalized dealer family discount:', historyError);
        const entry = {
          loading: false,
          history: null,
          error: historyError.response?.data?.message || historyError.message || 'Unable to load history',
          familyKey,
          fetchedAt: Date.now()
        };
        discountHistoryCacheRef.current.set(cacheKey, entry);
        setDiscountHistoryByFamily(prev => ({ ...prev, [cacheKey]: entry }));
        return entry;
      })
      .finally(() => {
        if (discountHistoryRequestsRef.current.get(cacheKey)?.token === token) {
          discountHistoryRequestsRef.current.delete(cacheKey);
        }
      });

    discountHistoryRequestsRef.current.set(cacheKey, { request, token });
    return request;
  }, []);

  const refreshDealerFamilyHistory = useCallback((dealerId, subcategoryId) => (
    loadDealerFamilyHistory(dealerId, subcategoryId, { force: true })
  ), [loadDealerFamilyHistory]);

  // Load the latest finalized discount for each stable dealer/base-subcategory target.
  useEffect(() => {
    if (!showModal || !formData.dealerId || !discountHistoryTargetKey) return;
    discountHistoryTargetKey.split('|').filter(Boolean).forEach(subcategoryId => {
      loadDealerFamilyHistory(formData.dealerId, subcategoryId);
    });
  }, [showModal, formData.dealerId, discountHistoryTargetKey, loadDealerFamilyHistory]);

  // Tracks whether the heavy "create invoice" master data has been loaded
  const masterDataLoadedRef = useRef(false);
  const [masterDataLoading, setMasterDataLoading] = useState(false);

  // Heavy master data needed only for the Create Invoice flow (products, taxonomy, stock).
  // Load it on demand so simply opening the invoice list does not start expensive stock work.
  const loadInvoiceMasterData = async () => {
    if (masterDataLoadedRef.current || masterDataLoading) return;
    try {
      setMasterDataLoading(true);
      const [productsRes, categoriesRes, subcategoriesRes, brandsRes, warehousesRes, stockRes, serviceChargesRes] = await Promise.all([
        cachedFetch('products_invoice_form_compact_no_stock_1000_v2', TTL.PRODUCTS, () => apiService.getProducts({
          limit: 1000,
          includeStock: false,
          compact: true
        })),
        cachedFetch('categories', TTL.STATIC, () => apiService.getCategories({ limit: 1000 })),
        cachedFetch('subcategories', TTL.STATIC, () => apiService.getSubcategories({ limit: 1000 })),
        cachedFetch('brands', TTL.STATIC, () => apiService.getBrands({ limit: 1000 })),
        cachedFetch('warehouses', TTL.STATIC, () => apiService.getWarehouses({ limit: 1000 })),
        fetchCompleteStockSummary(params => apiService.getStock(params)), // live lightweight balances — never cached
        cachedFetch('serviceCharges', TTL.STATIC, () => apiService.getAllServiceCharges()),
      ]);

      if (productsRes.success) setProducts(productsRes.products || []);
      if (categoriesRes.success) setCategories(categoriesRes.categories || []);
      if (subcategoriesRes.success) setSubcategories(subcategoriesRes.data || subcategoriesRes.subcategories || []);
      if (brandsRes.success) setBrands(brandsRes.brands || []);
      if (serviceChargesRes.success) setServiceCharges((serviceChargesRes.data || serviceChargesRes.serviceCharges || []).filter(sc => sc.isActive));

      // Warehouses — handle the various response shapes (same logic as before)
      let warehouses = [];
      if (warehousesRes.success && warehousesRes.warehouses) {
        warehouses = warehousesRes.warehouses;
      } else if (warehousesRes.warehouses) {
        warehouses = warehousesRes.warehouses;
      } else if (warehousesRes.data && warehousesRes.data.warehouses) {
        warehouses = warehousesRes.data.warehouses;
      } else if (warehousesRes.data) {
        warehouses = warehousesRes.data;
      } else if (Array.isArray(warehousesRes)) {
        warehouses = warehousesRes;
      }
      const stockRows = stockRes.data || stockRes.stock || [];
      if (warehouses && warehouses.length > 0) {
        setWarehouses(warehouses);
      } else {
        const warehouseMap = new Map();
        stockRows.forEach(item => {
          if (!item.warehouseId || warehouseMap.has(item.warehouseId)) return;
          warehouseMap.set(item.warehouseId, {
            _id: item.warehouseId,
            name: item.warehouse,
            code: item.warehouseId?.slice(-4) || 'WH'
          });
        });
        const stockWarehouses = [...warehouseMap.values()];
        if (stockWarehouses.length > 0) setWarehouses(stockWarehouses);
      }

      if (stockRes.success) setStock(stockRows);
      masterDataLoadedRef.current = true;
    } catch (error) {
      console.error("Error loading invoice master data:", error);
    } finally {
      setMasterDataLoading(false);
    }
  };

  const loadInitialData = async () => {
    try {
      setLoading(true);
      setError(null);
      // Phase 1 (fast) — only what the invoices list view needs, so the page renders quickly
      const [invoicesResult, dealersResult] = await Promise.allSettled([
        canViewInvoices
          ? apiService.getDealerInvoices({ limit: 100, showCancelled })
          : Promise.resolve({ success: true, invoices: [] }),
        cachedFetch('dealers_order_forms_v1', TTL.DEALERS, () => apiService.getDealers({
          limit: 2000,
          compact: true,
          isActive: true
        })),
      ]);

      if (invoicesResult.status === 'rejected') {
        throw invoicesResult.reason;
      }

      const invoicesRes = invoicesResult.value;
      if (invoicesRes.success) setInvoices(invoicesRes.invoices || []);

      if (dealersResult.status === 'fulfilled' && dealersResult.value.success) {
        setDealers((dealersResult.value.dealers || []).filter(d => d.isActive !== false));
      } else if (dealersResult.status === 'rejected') {
        // Dealer master access is optional for view/approve/delete/cancel-only users.
        console.warn('Dealer filter data unavailable:', dealersResult.reason);
        setDealers([]);
      }
      setLoading(false);
    } catch (error) {
      console.error("Error loading initial data:", error);
      setError("Failed to load data. Please try again.");
      setLoading(false);
    }
  };

  // Load dealer's sales orders
  const loadDealerSalesOrders = async (dealerId) => {
    try {
      setLoading(true);
      const response = await apiService.getDealerSalesOrders(dealerId, { status: "Delivered" });
      if (response.success) {
        const allSalesOrders = response.salesOrders || [];

        // Filter out sales orders that already have any active invoice (approved OR draft)
        // Backend will also block duplicate creation, but hide them from the dropdown too
        const availableSalesOrders = allSalesOrders.filter(salesOrder => {
          const hasActiveInvoice = invoices.some(invoice =>
            invoice.salesOrder &&
            (invoice.salesOrder._id === salesOrder._id || invoice.salesOrder === salesOrder._id) &&
            !invoice.isDeleted &&
            invoice.status !== 'Cancelled' &&
            invoice.status !== 'Rejected'
          );
          return !hasActiveInvoice;
        });

        setSalesOrders(availableSalesOrders);
      }
    } catch (error) {
      console.error("Error loading sales orders:", error);
      setError("Failed to load sales orders.");
    } finally {
      setLoading(false);
    }
  };

  // Calculate discounts and points for items
  const calculateDiscountsAndPoints = async (items, dealerId) => {
    try {
      const response = await apiService.calculateDiscountsAndPoints({
        items: items.map(item => ({
          productId: item.product,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          warehouseId: item.warehouse,
          warehouseName: item.warehouseName
        })),
        dealerId
      });

      if (response.success) {
        return response.items;
      }
      return items;
    } catch (error) {
      console.error("Error calculating discounts:", error);
      return items;
    }
  };

  // Handle dealer selection
  const handleDealerSelect = async (dealerId) => {
    const dealer = dealers.find(d => d._id === dealerId);
    if (dealer) {
      setSelectedDealer(dealer);
      setDealerSearch(dealer.name);
      setFormData(prev => ({
        ...prev,
        dealerId,
        creditDays: dealer.creditDays || 30, // Auto-fill credit days from dealer
        customerInfo: {
          name: dealer.name,
          address: dealer.address,
          phone: dealer.phone,
          email: dealer.email,
          gst: dealer.gst
        }
      }));

      // Outstanding and available Sales Orders are independent; load them together.
      await Promise.all([
        fetchDealerOutstanding(dealerId),
        loadDealerSalesOrders(dealerId)
      ]);
    } else {
      // Clear dealer data and invalidate any outstanding request for the previous dealer.
      dealerOutstandingRequestGenerationRef.current += 1;
      dealerOutstandingDealerIdRef.current = '';
      setSelectedDealer(null);
      setDealerOutstanding(null);
      setFormData(prev => ({
        ...prev,
        dealerId: '',
        creditDays: 30,
        customerInfo: {
          name: '',
          address: '',
          phone: '',
          email: '',
          gst: ''
        }
      }));
    }
  };

  // Handle sales order selection
  const handleSalesOrderSelect = async (salesOrderId) => {
    const salesOrder = salesOrders.find(so => so._id === salesOrderId);
    if (salesOrder) {
      setSelectedSalesOrder(salesOrder);

      // Get dealer info for discount fetching - use both dealer sources
      const dealer = dealers.find(d => d._id === formData.dealerId);
      const dealerForDiscounts = selectedDealer || dealer; // Use selectedDealer first, fallback to dealer from list
      // Convert sales order products to invoice items
      const invoiceItems = await Promise.all(salesOrder.products.map(async (product) => {
        // Extract warehouse ID from warehouse object or string
        let warehouseId = product.warehouse;
        if (typeof warehouseId === 'object' && warehouseId._id) {
          warehouseId = warehouseId._id;
        } else if (!warehouseId && product.warehouseName) {
          warehouseId = findWarehouseIdByName(product.warehouseName);
        }

        // Find full product to get category/subcategory/brand
        const fullProduct = products.find(p => p._id === (product.product?._id || product.product));
        const getId = (val) => (typeof val === 'object' && val !== null ? val._id : val);

        // Prefer the persisted Sales Order policy and permission snapshots. Live mapping is
        // only a legacy fallback when the source does not contain a complete policy.
        const persistedPolicySnapshot = product.discountPolicySnapshot || null;
        const persistedPermissionSnapshot = product.discountPermissionSnapshot || null;
        let appliedDiscount = product.appliedDiscount
          ? {
              ...product.appliedDiscount,
              directDiscountPercentage: product.appliedDiscount.directDiscountPercentage
                ?? persistedPolicySnapshot?.directDiscountPercentage
                ?? 0,
              levels: product.appliedDiscount.levels?.length
                ? product.appliedDiscount.levels
                : (persistedPolicySnapshot?.levels || []),
              masterDiscountCap: product.appliedDiscount.masterDiscountCap
                ?? persistedPolicySnapshot?.masterDiscountCap
                ?? null,
              combinedLevelDiscountCap: product.appliedDiscount.combinedLevelDiscountCap
                ?? persistedPolicySnapshot?.combinedLevelDiscountCap
                ?? product.appliedDiscount.maxDiscountPercentage
                ?? null
            }
          : (persistedPolicySnapshot ? {
              discountId: persistedPolicySnapshot.discountMappingId,
              discountName: persistedPolicySnapshot.discountMappingName,
              discountType: persistedPolicySnapshot.discountType,
              directDiscountPercentage: persistedPolicySnapshot.directDiscountPercentage || 0,
              levels: persistedPolicySnapshot.levels || [],
              masterDiscountCap: persistedPolicySnapshot.masterDiscountCap ?? null,
              combinedLevelDiscountCap: persistedPolicySnapshot.combinedLevelDiscountCap ?? null
            } : null);
        let appliedDiscountsArray = appliedDiscount ? [{ ...appliedDiscount }] : [];
        // selectedLevel in SalesOrder is a numeric index — we'll resolve to level name after fetching levels
        let selectedLevelIndex = product.appliedDiscount?.selectedLevel ?? null;
        let selectedLevel = null; // will be resolved to level name string below

        // ── SE order: carry over SE's manual level discount values ──────────
        // SalesOrder stores selectedDiscountLevel (index) and discountAmount (already computed).
        // We need to reconstruct selectedDiscountLevels (name array) and manualDiscountLevels.
        // These are stored on the SalesOrder product if it came from an SE order request.
        const seSelectedLevels  = product.selectedDiscountLevels  || [];  // level name strings if stored
        const seManualLevels    = product.manualDiscountLevels    || {};  // { levelName: pct }

        // hasSELevelData: true if we have level names (even without manual pcts)
        const hasSELevelData    = seSelectedLevels.length > 0;

        // If SE selected levels but manualDiscountLevels is empty (older SalesOrders before schema update),
        // back-calculate the SE's actual % from the stored discountAmount and discountPercentage.
        // discountPercentage on the SalesOrder = direct + level combined.
        // We can derive level % = total% - direct% (direct comes from the discount mapping).
        const seManualLevelsResolved = { ...seManualLevels };
        // These will be set after discount mapping is fetched (inside the if/else blocks below)
        let levelNamesToResolve = [];
        // If sales order doesn't have discount, fetch it now
        if (!appliedDiscount && dealerForDiscounts) {
          try {
            const discountResponse = await apiService.getApplicableDiscounts(
              product.product._id || product.product,
              'sales',
              dealerForDiscounts.dealerType
            );
            if (discountResponse.success && discountResponse.applicableDiscounts && discountResponse.applicableDiscounts.length > 0) {
              const discount = discountResponse.applicableDiscounts[0];
              if (discount.levels && discount.levels.length > 0) {
                discount.levels.forEach((level, idx) => {
                });
              }

              appliedDiscount = {
                discountId: discount._id,
                discountName: discount.discountName,
                discountType: discount.discountType,
                directDiscountPercentage: discount.directDiscountPercentage || 0,
                targetType: discount.targetType,
                levels: discount.levels || [],
                masterDiscountCap: discount.masterDiscountCap ?? null, // Preserve configured effective cap
                combinedLevelDiscountCap: discount.combinedLevelDiscountCap
                  ?? discount.maxDiscountPercentage
                  ?? null
              };

              appliedDiscountsArray = [{
                discountName: discount.discountName,
                discountType: discount.discountType,
                directDiscountPercentage: discount.directDiscountPercentage || 0,
                levels: discount.levels || [],
                targetType: discount.targetType,
                masterDiscountCap: discount.masterDiscountCap ?? null,
                combinedLevelDiscountCap: discount.combinedLevelDiscountCap
                  ?? discount.maxDiscountPercentage
                  ?? null
              }];
              // Calculate discount percentage based on type
              if (discount.discountType === 'direct') {
                // Direct stage is represented by the persisted/applied mapping.
              } else if (discount.discountType === 'level_based' && discount.levels && discount.levels.length > 0) {
                // For level-based, don't auto-apply, let user select
                selectedLevel = null;
              } else if (discount.discountType === 'both') {
                // Direct stage is represented by the persisted/applied mapping.
                selectedLevel = null;
              }
            } else {
            }
          } catch (error) {
            console.error('  ❌ Error fetching discount:', error);
          }
        } else if (appliedDiscount) {
          // Fetch a live mapping only when neither the saved applied discount nor policy
          // snapshot contains the level definitions needed to preserve the source choice.
          const needsLevels = (appliedDiscount.discountType === 'level_based' || appliedDiscount.discountType === 'both');
          const hasLevels = appliedDiscount.levels && appliedDiscount.levels.length > 0;

          if (needsLevels && !hasLevels) {
            try {
              const discountResponse = await apiService.getApplicableDiscounts(
                product.product._id || product.product,
                'sales',
                dealerForDiscounts.dealerType
              );
              if (discountResponse.success && discountResponse.applicableDiscounts && discountResponse.applicableDiscounts.length > 0) {
                const freshDiscount = discountResponse.applicableDiscounts.find(d => d._id === appliedDiscount.discountId) || discountResponse.applicableDiscounts[0];
                appliedDiscount = {
                  discountId: freshDiscount._id,
                  discountName: freshDiscount.discountName,
                  discountType: freshDiscount.discountType,
                  directDiscountPercentage: freshDiscount.directDiscountPercentage || 0,
                  targetType: freshDiscount.targetType,
                  levels: freshDiscount.levels || [],
                  masterDiscountCap: freshDiscount.masterDiscountCap ?? null,
                  combinedLevelDiscountCap: freshDiscount.combinedLevelDiscountCap
                    ?? freshDiscount.maxDiscountPercentage
                    ?? null
                };
                appliedDiscountsArray = [{
                  discountName: freshDiscount.discountName,
                  discountType: freshDiscount.discountType,
                  directDiscountPercentage: freshDiscount.directDiscountPercentage || 0,
                  levels: freshDiscount.levels || [],
                  targetType: freshDiscount.targetType,
                  masterDiscountCap: freshDiscount.masterDiscountCap ?? null,
                  combinedLevelDiscountCap: freshDiscount.combinedLevelDiscountCap
                    ?? freshDiscount.maxDiscountPercentage
                    ?? null
                }];
              }
            } catch (error) {
              console.error('  ❌ Error fetching fresh discount:', error);
            }
          }

          if (appliedDiscountsArray.length === 0) {
            appliedDiscountsArray = [{
              discountName: appliedDiscount.discountName || 'Applied Discount',
              discountType: appliedDiscount.discountType || 'direct',
              directDiscountPercentage: appliedDiscount.directDiscountPercentage ?? persistedPolicySnapshot?.directDiscountPercentage ?? product.discountPercentage ?? 0,
              levels: appliedDiscount.levels || persistedPolicySnapshot?.levels || [],
              targetType: appliedDiscount.targetType,
              masterDiscountCap: appliedDiscount.masterDiscountCap ?? persistedPolicySnapshot?.masterDiscountCap ?? null,
              combinedLevelDiscountCap: appliedDiscount.combinedLevelDiscountCap
                ?? persistedPolicySnapshot?.combinedLevelDiscountCap
                ?? appliedDiscount.maxDiscountPercentage
                ?? null
            }];
          }

          // ── Resolve numeric selectedLevel index → level name string ──────
          // SalesOrder stores selectedLevel as a Number (index into levels array).
          // Invoice needs the level NAME string for selectedDiscountLevels.
          const allLevels = appliedDiscount?.levels || appliedDiscountsArray[0]?.levels || [];
          if (selectedLevelIndex !== null && selectedLevelIndex !== undefined && allLevels.length > 0) {
            if (typeof selectedLevelIndex === 'number') {
              // Resolve index to level name
              const resolvedLevelObj = allLevels[selectedLevelIndex];
              if (resolvedLevelObj) selectedLevel = resolvedLevelObj.levelName;
            } else if (typeof selectedLevelIndex === 'string') {
              // Already a name — use directly
              selectedLevel = selectedLevelIndex;
            }
          }

          // ── If SE order: use SE's stored level names directly ─────────────
          // seSelectedLevels are already level name strings stored on the SalesOrder
          // (set during prefill from DealerOrderRequest.products.selectedDiscountLevels)
          if (hasSELevelData && seSelectedLevels.length > 0) {
            selectedLevel = seSelectedLevels[0]; // primary level for backward compat
          }

          // ── Back-calculate SE's actual % if manualDiscountLevels is empty ─
          // For SalesOrders created before the schema update, manualDiscountLevels
          // won't be stored. We derive the level % from:
          //   storedDiscountPct (total) - directDiscountPct (from mapping) = levelPct
          // This runs when: SE gave a level discount (selectedLevel resolved) AND no manual pcts stored
          levelNamesToResolve = seSelectedLevels.length > 0
            ? seSelectedLevels
            : (selectedLevel ? [selectedLevel] : []);

          if (levelNamesToResolve.length > 0 && Object.keys(seManualLevelsResolved).length === 0) {
            const discountMapping = appliedDiscountsArray[0];
            const directPct = discountMapping?.directDiscountPercentage || 0;
            const storedTotalPct = product.discountPercentage || 0;
            // Level pct = total - direct (dealer extra is added separately, not in discountPercentage)
            const derivedLevelPct = Math.max(0, storedTotalPct - directPct);
            if (derivedLevelPct > 0) {
              // Distribute evenly across selected levels (usually just one)
              const perLevelPct = derivedLevelPct / levelNamesToResolve.length;
              levelNamesToResolve.forEach(lvlName => {
                seManualLevelsResolved[lvlName] = Math.round(perLevelPct * 100) / 100;
              });
            }
          }

          // levelNamesToResolve now contains the canonical/legacy names for hydration.
        } else {
        }
        // Linked invoice hydration must replay the persisted Sales Order value.
        // Legacy lines without this field use the explicit snapshot-safe default 0;
        // live dealer configuration is only applied during explicit Sales Order repricing.
        const dealerExtraDiscount = Number(product.dealerExtraDiscount || 0);
        // Canonical Sales Order line fields below remain the source of truth.
        const sourceProduct = product.product && typeof product.product === 'object' ? product.product : null;
        const persistedFamilyKey = product.discountFamilyKey || persistedPolicySnapshot?.discountFamilyKey || null;
        const persistedFamilySubcategory = typeof persistedFamilyKey === 'string'
          && persistedFamilyKey.startsWith('subcategory:')
          ? persistedFamilyKey.slice('subcategory:'.length)
          : null;
        const sourceSubcategory = getId(
          sourceProduct?.subcategory
          ?? fullProduct?.subcategory
          ?? product.subcategory
          ?? persistedFamilySubcategory
          ?? sourceProduct?.baseSubcategoryId
          ?? sourceProduct?.subcategoryId
          ?? fullProduct?.baseSubcategoryId
          ?? fullProduct?.subcategoryId
          ?? product.baseSubcategoryId
          ?? product.subcategoryId
        );
        const sourceSelectedLevels = seSelectedLevels.length > 0
          ? [...seSelectedLevels]
          : (levelNamesToResolve.length > 0 ? levelNamesToResolve : (selectedLevel ? [selectedLevel] : []));
        const sourceManualLevels = Object.keys(seManualLevelsResolved).length > 0
          ? seManualLevelsResolved
          : (selectedLevel ? (() => {
              const manualLevels = {};
              const levelDiscount = appliedDiscountsArray.find(d => d.discountType === 'level_based' || d.discountType === 'both');
              const level = levelDiscount?.levels?.find(l => l.levelName === selectedLevel);
              if (level) manualLevels[selectedLevel] = level.discountPercentage;
              return manualLevels;
            })() : {});
        const invoiceItem = {
          product: product.product._id || product.product,
          sourceSalesOrderLineId: product._id || null,
          productCode: product.productCode,
          productName: product.productName,
          HSNCode: product.HSNCode,
          quantity: product.quantity,
          unitPrice: product.unitPrice,
          mrp: product.mrp ?? product.unitPrice,
          gst: product.gst,
          warehouse: warehouseId,
          warehouseName: product.warehouseName,
          // Preserve the base product taxonomy used by the backend family key.
          category: getId(product.category ?? sourceProduct?.category ?? fullProduct?.category),
          subcategory: sourceSubcategory,
          baseSubcategoryId: sourceSubcategory,
          subcategoryId: sourceSubcategory,
          brand: getId(product.brand ?? sourceProduct?.brand ?? fullProduct?.brand),
          discountPercentage: product.discountPercentage || 0,
          discountAmount: product.discountAmount || 0,
          baseDiscountPercentage: appliedDiscountsArray[0]?.directDiscountPercentage || 0,
          appliedDiscount,
          appliedDiscounts: appliedDiscountsArray,
          selectedDiscountLevel: null,
          // Discount levels are invoice-owned. The Sales Order contributes only
          // Direct, Dealer Extra, configured level definitions, and its promise.
          selectedDiscountLevels: [],
          manualDiscountLevels: {},
          dealerExtraDiscount,
          promisedEffectiveDiscountPercentage: product.promisedEffectiveDiscountPercentage ?? null,
          requiredSequentialStageRatePercentage: product.requiredSequentialStageRatePercentage ?? null,
          sourceSalesOrderRequiredSequentialStageRatePercentage:
            product.requiredSequentialStageRatePercentage ?? null,
          effectiveDiscountPercentage: product.effectiveDiscountPercentage ?? null,
          masterDiscountCapApplied: product.masterDiscountCapApplied ?? false,
          discountFamilyKey: sourceSubcategory
            ? `subcategory:${sourceSubcategory}`
            : (product.discountFamilyKey || persistedPolicySnapshot?.discountFamilyKey || null),
          // Keep the Sales Order audit snapshots by reference/value exactly as received.
          discountPolicySnapshot: persistedPolicySnapshot,
          discountPermissionSnapshot: persistedPermissionSnapshot,
          pointsEarned: product.pointsEarned || 0,
          priceBeforeIncrease: product.totalPrice || 0,
          oneTimePriceIncreasePercentage: 0,
          oneTimePriceIncreaseAmount: 0,
          oneTimePriceIncreaseAboveMrpOverride: false,
          oneTimePriceIncreaseReason: '',
          oneTimePriceIncreaseAppliedBy: null,
          oneTimePriceIncreaseAppliedAt: null,
          gstAmount: product.gstAmount || 0,
          totalPrice: product.totalPrice
        };

        // Recalculate the invoice preview from source-owned Direct/Dealer Extra
        // with no level selected until this invoice creator chooses one.
        applySequentialDiscountPreview(invoiceItem);
        return invoiceItem;
      }));
      // DON'T call calculateDiscountsAndPoints - it overwrites our fetched discount data!
      // We already have the correct discount data from the sales order or from fetching
      setFormData(prev => ({
        ...prev,
        salesOrderId,
        items: invoiceItems,
        creditDays: salesOrder.creditDays || selectedDealer?.creditDays || dealer?.creditDays || 30 // Auto-fill credit days from sales order
      }));

      setShowSalesOrderModal(false);
    }
  };

  // Add new item
  const addItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [
        ...prev.items,
        {
          product: "",
          productCode: "",
          productName: "",
          HSNCode: "",
          quantity: 1,
          unitPrice: 0,
          gst: 0,
          warehouse: "",
          warehouseName: "",
          discountPercentage: 0,
          discountAmount: 0,
          appliedDiscounts: [],
          selectedDiscountLevel: null, // For backward compatibility
          selectedDiscountLevels: [], // NEW: Support multiple levels
          manualDiscountLevels: {}, // NEW: Manual discount levels
          dealerExtraDiscount: 0, // NEW: Dealer extra discount
          promisedEffectiveDiscountPercentage: null,
          requiredSequentialStageRatePercentage: 0,
          sourceSalesOrderRequiredSequentialStageRatePercentage: null,
          effectiveDiscountPercentage: 0,
          masterDiscountCapApplied: false,
          discountFamilyKey: null,
          discountPolicySnapshot: null,
          discountPermissionSnapshot: null,
          pointsEarned: 0,
          priceBeforeIncrease: 0,
          oneTimePriceIncreasePercentage: 0,
          oneTimePriceIncreaseAmount: 0,
          oneTimePriceIncreaseAboveMrpOverride: false,
          oneTimePriceIncreaseReason: '',
          oneTimePriceIncreaseAppliedBy: null,
          oneTimePriceIncreaseAppliedAt: null,
          totalPrice: 0
        }
      ]
    }));
  };

  // Handle item change
  const handleItemChange = async (index, field, value) => {
    const currentItem = formData.items[index];
    const protectedOverrideFields = [
      'product',
      'quantity',
      'unitPrice',
      'mrp',
      'gst',
      'oneTimePriceIncreasePercentage',
      'oneTimePriceIncreaseAboveMrpOverride',
      'oneTimePriceIncreaseReason'
    ];
    if (currentItem?.oneTimePriceIncreaseAboveMrpOverride === true
        && !isSuperAdmin
        && protectedOverrideFields.includes(field)) {
      return;
    }
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };

    // If product is changed, populate product details and fetch discounts
    if (field === 'product' && value) {
      const product = products.find(p => p._id === value);
      if (product) {
        updatedItems[index] = {
          ...updatedItems[index],
          productCode: product.productCode,
          productName: product.itemName,
          HSNCode: product.HSNCode,
          gst: product.gst || 0,
          unitPrice: product.mrp || product.totalAmount || ((product.unitPrice || product.rateSlabs?.[0]?.rate || 0) * (1 + (product.gst || 0) / 100)),
          mrp: product.mrp || product.totalAmount || ((product.unitPrice || product.rateSlabs?.[0]?.rate || 0) * (1 + (product.gst || 0) / 100)),
          // Set classification for scheme matching and dealer extra discount matching
          category: (typeof product.category === 'object' && product.category !== null) ? product.category._id : product.category,
          subcategory: (typeof product.subcategory === 'object' && product.subcategory !== null) ? product.subcategory._id : product.subcategory,
          discountFamilyKey: product.subcategory
            ? `subcategory:${getEntityId(product.subcategory)}`
            : null,
          brand: (typeof product.brand === 'object' && product.brand !== null) ? product.brand._id : product.brand,
          // Initialize discount fields
          selectedDiscountLevels: [],
          manualDiscountLevels: {}, // NEW: Manual discount levels
          dealerExtraDiscount: 0,
          priceBeforeIncrease: 0,
          oneTimePriceIncreasePercentage: 0,
          oneTimePriceIncreaseAmount: 0,
          oneTimePriceIncreaseAboveMrpOverride: false,
          oneTimePriceIncreaseReason: '',
          oneTimePriceIncreaseAppliedBy: null,
          oneTimePriceIncreaseAppliedAt: null
        };

        // Fetch applicable discounts for this product
        if (selectedDealer) {
          try {
            const discountResponse = await apiService.getApplicableDiscounts(
              value,
              'sales',
              selectedDealer.dealerType
            );

            if (discountResponse.success && discountResponse.applicableDiscounts && discountResponse.applicableDiscounts.length > 0) {
              const discount = discountResponse.applicableDiscounts[0];

              updatedItems[index].appliedDiscounts = [{
                discountName: discount.discountName,
                discountType: discount.discountType,
                directDiscountPercentage: discount.directDiscountPercentage || 0,
                levels: discount.levels || [],
                targetType: discount.targetType,
                masterDiscountCap: discount.masterDiscountCap ?? null,
                combinedLevelDiscountCap: discount.combinedLevelDiscountCap
                  ?? discount.maxDiscountPercentage
                  ?? null
              }];

              // Apply direct discount automatically if available
              if (discount.discountType === 'direct') {
                updatedItems[index].discountPercentage = discount.directDiscountPercentage || 0;
              } else if (discount.discountType === 'both') {
                updatedItems[index].discountPercentage = discount.directDiscountPercentage || 0;
              }
            }
          } catch (error) {
            console.error('Error fetching discount for product:', error);
          }

          // Check for dealer extra discounts using nearest-parent priority (product > subcategory > category > brand)
          const dealerExtraDiscounts = (selectedDealer.extraDiscounts || []).filter(ed => ed?.isActive !== false);
          const itemObj = updatedItems[index];
          const extraTargets = [
            { targetType: 'product', targetId: value },
            { targetType: 'subcategory', targetId: itemObj.subcategory },
            { targetType: 'category', targetId: itemObj.category },
            { targetType: 'brand', targetId: itemObj.brand },
          ].filter(t => t.targetId);

          let applicableExtraDiscount = null;
          for (const target of extraTargets) {
            const match = dealerExtraDiscounts.find(
              ed => ed.targetType === target.targetType && String(ed.targetId) === String(target.targetId)
            );
            if (match) {
              applicableExtraDiscount = match;
              break;
            }
          }

          if (applicableExtraDiscount) {
            updatedItems[index].dealerExtraDiscount = applicableExtraDiscount.discountPercentage || 0;
          }
        }
      }
    }

    // If warehouse is changed, update warehouse name
    if (field === 'warehouse' && value) {
      const warehouse = warehouses.find(w => w._id === value);
      if (warehouse) {
        updatedItems[index].warehouseName = warehouse.name;
      }
    }

    if (['oneTimePriceIncreasePercentage', 'oneTimePriceIncreaseAboveMrpOverride'].includes(field)) {
      // The server records the authenticated actor/time when this exceptional
      // percentage or above-MRP authorization changes; clear stale display audit.
      updatedItems[index].oneTimePriceIncreaseAppliedBy = null;
      updatedItems[index].oneTimePriceIncreaseAppliedAt = null;
    }

    setFormData(prev => ({ ...prev, items: updatedItems }));

    // Recalculate discounts and points if product, quantity, price, or the
    // separate post-discount invoice increase changed.
    if (['product', 'quantity', 'unitPrice', 'oneTimePriceIncreasePercentage', 'oneTimePriceIncreaseAboveMrpOverride'].includes(field)) {
      // Store the canonical sequential preview and effective/guidance fields together.
      const item = updatedItems[index];
      applySequentialDiscountPreview(item);
      setFormData(prev => ({ ...prev, items: updatedItems }));
    }
  };

  // Remove item
  const removeItem = (index) => {
    if (formData.items[index]?.oneTimePriceIncreaseAboveMrpOverride === true && !isSuperAdmin) {
      return;
    }
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  // Handle multiple discount level selection
  const handleDiscountLevelChange = (index, levelName, isMultiple = false) => {
    const currentItem = formData.items[index];
    if (!currentItem
        || (currentItem.oneTimePriceIncreaseAboveMrpOverride === true && !isSuperAdmin)) {
      return;
    }
    const levelDiscount = getLineAppliedDiscount(currentItem);
    if (!levelDiscount) return;

    const selectedLevels = currentItem.selectedDiscountLevels || [];
    const isSelected = selectedLevels.includes(levelName);
    const isAddingLevel = levelName && (!isMultiple || !isSelected);
    if (isAddingLevel && !allowedDiscountLevels.includes(levelName)) {
      void showNotice(
        `You are not allowed to apply ${levelName}.`,
        'warning',
        'Discount Level Not Allowed'
      );
      return;
    }
    if (isAddingLevel && !levelDiscount.levels?.some(level => level.levelName === levelName)) {
      void showNotice(
        `${levelName} is not configured for this product mapping.`,
        'warning',
        'Discount Level Unavailable'
      );
      return;
    }

    setFormData(prev => {
      const updatedItems = prev.items.map((entry, entryIndex) => entryIndex === index
        ? {
            ...entry,
            selectedDiscountLevels: [...(entry.selectedDiscountLevels || [])],
            manualDiscountLevels: { ...normalizeDiscountRateMap(entry.manualDiscountLevels) },
            appliedDiscounts: [...(entry.appliedDiscounts || [])]
          }
        : entry);
      const item = updatedItems[index];
      let nextSelectedLevels = [...(item.selectedDiscountLevels || [])];

      if (isMultiple) {
        if (nextSelectedLevels.includes(levelName)) {
          nextSelectedLevels = nextSelectedLevels.filter(name => name !== levelName);
          delete item.manualDiscountLevels[levelName];
        } else {
          nextSelectedLevels.push(levelName);
          item.manualDiscountLevels[levelName] = 0;
        }
      } else if (!levelName) {
        nextSelectedLevels = [];
        item.manualDiscountLevels = {};
      } else {
        nextSelectedLevels = [levelName];
        item.manualDiscountLevels = { [levelName]: 0 };
      }

      item.selectedDiscountLevels = nextSelectedLevels;
      applySequentialDiscountPreview(item);
      return { ...prev, items: updatedItems };
    });
  };

  // Handle multiple level selection toggle
  const handleMultipleLevelToggle = (index, levelName) => {
    handleDiscountLevelChange(index, levelName, true);
  };

  // Apply the selected invoice-owned level setup to compatible products in the same exact family.
  const handleBulkApplyLevelDiscounts = (sourceIndex) => {
    const sourceItem = formData.items[sourceIndex];
    const selectedLevels = [...(sourceItem.selectedDiscountLevels || [])];

    if (selectedLevels.length === 0) {
      void showNotice(
        'Select at least one level discount before applying it to the exact family.',
        'warning',
        'Select a Discount Level'
      );
      return;
    }

    const sourceFamilyKey = getLineDiscountFamilyKey(sourceItem);
    if (!sourceFamilyKey?.startsWith('subcategory:')) {
      void showNotice(
        'This product does not have a canonical base subcategory discount family.',
        'warning',
        'Discount Family Unavailable'
      );
      return;
    }

    const updatedItems = formData.items.map(item => ({ ...item }));
    const allSourceManualRates = normalizeDiscountRateMap(sourceItem.manualDiscountLevels);
    const selectedManualRates = Object.fromEntries(selectedLevels
      .filter(levelName => Object.prototype.hasOwnProperty.call(allSourceManualRates, levelName)
        && allSourceManualRates[levelName] !== '')
      .map(levelName => [levelName, allSourceManualRates[levelName]]));
    let appliedCount = 0;
    let incompatibleCount = 0;

    updatedItems.forEach((item, index) => {
        if (index === sourceIndex || getLineDiscountFamilyKey(item) !== sourceFamilyKey) return;
        if (item.oneTimePriceIncreaseAboveMrpOverride === true && !isSuperAdmin) {
          incompatibleCount++;
          return;
        }

        const targetDiscount = getLineAppliedDiscount(item);
        const targetLevels = targetDiscount?.levels
          || item.discountPolicySnapshot?.levels
          || [];
        const perLevelCompatible = selectedLevels.every(levelName => {
          const targetDefinition = targetLevels.find(level => level.levelName === levelName);
          if (!targetDefinition || !allowedDiscountLevels.includes(levelName)) return false;
          const configuredRate = Number(
            targetDefinition.discountPercentage ?? targetDefinition.ratePercentage
          );
          if (!Number.isFinite(configuredRate) || configuredRate < 0) return false;
          if (!Object.prototype.hasOwnProperty.call(selectedManualRates, levelName)) return true;
          const requestedRate = Number(selectedManualRates[levelName]);
          return Number.isFinite(requestedRate)
            && requestedRate >= 0
            && requestedRate <= configuredRate;
        });
        const candidate = {
          ...item,
          selectedDiscountLevels: [...selectedLevels],
          manualDiscountLevels: { ...selectedManualRates }
        };
        const candidatePreview = calculateSequentialDiscountPreview(candidate);
        const requiresMasterCap = hasMappingDrivenInvoiceDiscount(
          candidate,
          candidatePreview.effectiveDiscountPercentage
        );
        const masterCapCompatible = !requiresMasterCap
          || (candidatePreview.masterDiscountCap !== null
            && candidatePreview.effectiveDiscountPercentage
              <= Number(candidatePreview.masterDiscountCap) + 0.000001);
        const requiresCombinedLevelCap = candidatePreview.levelDiscountTotalPercentage > 0;
        const combinedLevelCapCompatible = !requiresCombinedLevelCap
          || (candidatePreview.combinedLevelDiscountCap !== null
            && candidatePreview.levelDiscountTotalPercentage
              <= Number(candidatePreview.combinedLevelDiscountCap) + 0.000001);
        const levelSetupCompatible = perLevelCompatible
          && masterCapCompatible
          && combinedLevelCapCompatible;

        if (!levelSetupCompatible) {
          incompatibleCount++;
          return;
        }

        item.selectedDiscountLevels = [...selectedLevels];
        item.manualDiscountLevels = { ...selectedManualRates };
        applySequentialDiscountPreview(item);
        appliedCount++;
      });

    setFormData(prev => ({ ...prev, items: updatedItems }));

      // Show success/compatibility message
      if (appliedCount > 0 || incompatibleCount > 0) {
        const successDiv = document.createElement('div');
        successDiv.className = 'fixed top-4 right-4 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg shadow-lg z-50 max-w-sm';
        successDiv.innerHTML = `
          <div class="flex items-start">
            <div class="flex-shrink-0">
              <svg class="h-5 w-5 text-green-400" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
              </svg>
            </div>
            <div class="ml-3">
              <h3 class="text-sm font-medium text-green-800">Family Level Setup Checked</h3>
              <p class="mt-1 text-sm text-green-700">
                Selected levels and entered percentages were copied to <strong>${appliedCount}</strong> compatible product(s) in exact family <strong>${sourceFamilyKey}</strong>.
                ${incompatibleCount > 0 ? `<strong>${incompatibleCount}</strong> incompatible product(s) kept their existing levels.` : ''}
              </p>
            </div>
          </div>
        `;

        document.body.appendChild(successDiv);

        setTimeout(() => {
          if (document.body.contains(successDiv)) {
            document.body.removeChild(successDiv);
          }
        }, 4000);
      } else {
        const infoDiv = document.createElement('div');
        infoDiv.className = 'fixed top-4 right-4 bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded-lg shadow-lg z-50 max-w-sm';
        infoDiv.innerHTML = `
          <div class="flex items-start">
            <div class="flex-shrink-0">
              <svg class="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
              </svg>
            </div>
            <div class="ml-3">
              <h3 class="text-sm font-medium text-blue-800">No Matching Products</h3>
              <p class="mt-1 text-sm text-blue-700">
                No other products found with the exact discount family <strong>${sourceFamilyKey}</strong>.
              </p>
            </div>
          </div>
        `;

        document.body.appendChild(infoDiv);

        setTimeout(() => {
          if (document.body.contains(infoDiv)) {
            document.body.removeChild(infoDiv);
          }
        }, 4000);
      }
  };

  // Handle standalone manual level rate changes.
  const handleManualDiscountChange = (index, levelName, value, maxPercentage) => {
    const numericValue = value === '' ? 0 : Number(value);
    const configuredMaximum = Number(maxPercentage) || 0;
    if (!Number.isFinite(numericValue) || numericValue < 0 || numericValue > configuredMaximum) {
      void showNotice(
        `Allowed range for ${levelName} is 0% to ${configuredMaximum}%.`,
        'warning',
        'Discount Percentage Not Allowed'
      );
      return;
    }

    const currentItem = formData.items[index];
    if (!currentItem
        || (currentItem.oneTimePriceIncreaseAboveMrpOverride === true && !isSuperAdmin)) {
      return;
    }
    const candidateItem = {
      ...currentItem,
      manualDiscountLevels: {
        ...normalizeDiscountRateMap(currentItem.manualDiscountLevels),
        [levelName]: value === '' ? '' : numericValue
      }
    };
    const preview = calculateSequentialDiscountPreview(candidateItem);
    if (preview.levelDiscountTotalPercentage > 0
        && preview.combinedLevelDiscountCap !== null
        && preview.levelDiscountTotalPercentage > preview.combinedLevelDiscountCap + 0.000001) {
      void showNotice(
        `${levelName} at ${numericValue}% would raise selected level discounts to `
        + `${preview.levelDiscountTotalPercentage.toFixed(2)}%, above the combined level cap of ${preview.combinedLevelDiscountCap}%. `
        + 'Direct and dealer-extra discounts are not included in this level total.',
        'warning',
        'Combined Discount Cap Exceeded'
      );
      return;
    }
    if (preview.masterDiscountCap !== null
        && preview.effectiveDiscountPercentage > preview.masterDiscountCap + 0.000001) {
      void showNotice(
        `${levelName} at ${numericValue}% would raise the actual effective discount to `
        + `${preview.effectiveDiscountPercentage.toFixed(2)}%, above the mapping master cap of ${preview.masterDiscountCap}%.`,
        'warning',
        'Master Discount Cap Exceeded'
      );
      return;
    }

    setFormData(prev => {
      const updatedItems = prev.items.map((entry, entryIndex) => {
        if (entryIndex !== index) return entry;
        const item = {
          ...entry,
          manualDiscountLevels: {
            ...normalizeDiscountRateMap(entry.manualDiscountLevels),
            [levelName]: value === '' ? '' : numericValue
          }
        };
        applySequentialDiscountPreview(item);
        return item;
      });
      return { ...prev, items: updatedItems };
    });
  };

  const handlePromisedDiscountChange = (index, value) => {
    setFormData(prev => {
      const updatedItems = prev.items.map((entry, entryIndex) => entryIndex === index ? { ...entry } : entry);
      const item = updatedItems[index];
      if (value === '') {
        item.promisedEffectiveDiscountPercentage = null;
      } else {
        const percentage = Number(value);
        if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) return prev;
        item.promisedEffectiveDiscountPercentage = percentage;
      }
      applySequentialDiscountPreview(item);
      return { ...prev, items: updatedItems };
    });
  };

  const handlePromisedUnitPriceChange = (index, value) => {
    setFormData(prev => {
      const updatedItems = prev.items.map((entry, entryIndex) => entryIndex === index ? { ...entry } : entry);
      const item = updatedItems[index];
      if (value === '') {
        item.promisedEffectiveDiscountPercentage = null;
      } else {
        const mrp = Number(item.mrp) || Number(item.unitPrice) || 0;
        const percentage = calculatePromisedDiscountPercentage(mrp, value);
        if (percentage === null) return prev;
        item.promisedEffectiveDiscountPercentage = percentage;
      }
      applySequentialDiscountPreview(item);
      return { ...prev, items: updatedItems };
    });
  };

  // Service Charge Handlers
  const handleAddServiceCharge = () => {
    const newCharge = {
      serviceChargeId: '',
      chargeName: '',
      description: '',
      sacCode: '',
      amount: 0,
      taxApplicable: false,
      taxRate: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      taxAmount: 0,
      totalAmount: 0
    };
    setFormData(prev => ({
      ...prev,
      serviceCharges: [...prev.serviceCharges, newCharge]
    }));
  };

  const handleServiceChargeChange = (index, field, value) => {
    const updatedCharges = [...formData.serviceCharges];
    updatedCharges[index] = { ...updatedCharges[index], [field]: value };

    // If service charge is selected, populate details
    if (field === 'serviceChargeId' && value) {
      const charge = serviceCharges.find(sc => sc._id === value);
      if (charge) {
        updatedCharges[index] = {
          ...updatedCharges[index],
          serviceChargeId: charge._id,
          chargeName: charge.chargeName,
          description: charge.description || '',
          sacCode: charge.sacCode,
          taxApplicable: charge.taxApplicable,
          taxRate: charge.taxRate || 0
        };
      }
    }

    // Calculate tax when amount or taxRate changes
    if (field === 'amount' || field === 'taxRate' || field === 'serviceChargeId') {
      const charge = updatedCharges[index];
      const amount = Number(charge.amount) || 0;
      const taxRate = Number(charge.taxRate) || 0;
      
      if (charge.taxApplicable && taxRate > 0) {
        const taxAmount = (amount * taxRate) / 100;
        charge.cgst = taxAmount / 2;
        charge.sgst = taxAmount / 2;
        charge.igst = 0; // For now, only intra-state
        charge.taxAmount = taxAmount;
        charge.totalAmount = amount + taxAmount;
      } else {
        charge.cgst = 0;
        charge.sgst = 0;
        charge.igst = 0;
        charge.taxAmount = 0;
        charge.totalAmount = amount;
      }
    }

    setFormData(prev => ({ ...prev, serviceCharges: updatedCharges }));
  };

  const handleRemoveServiceCharge = (index) => {
    setFormData(prev => ({
      ...prev,
      serviceCharges: prev.serviceCharges.filter((_, i) => i !== index)
    }));
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();

    if ((editingInvoice && !canUpdateInvoice)
      || (!editingInvoice && !canCreateInvoice)) {
      setError("You do not have permission for this Invoice action.");
      return;
    }

    if (!formData.dealerId || formData.items.length === 0) {
      setError("Please select a dealer and add at least one item.");
      return;
    }

    const discountValidationErrors = formData.items.flatMap((item, index) => {
      const preview = calculateSequentialDiscountPreview(item);
      const itemLabel = `Item ${index + 1} (${item.productName || item.productCode || 'product'})`;
      const errors = [];
      const appliedDiscount = getLineAppliedDiscount(item);
      const levelDefinitions = appliedDiscount?.levels || item.discountPolicySnapshot?.levels || [];
      const manualRates = normalizeDiscountRateMap(item.manualDiscountLevels);

      (item.selectedDiscountLevels || []).forEach(levelName => {
        if (!allowedDiscountLevels.includes(levelName)) {
          errors.push(`${itemLabel}: not allowed to use level ${levelName}.`);
        }
        const definition = levelDefinitions.find(level => level.levelName === levelName);
        const configuredMaximum = Number(definition?.discountPercentage ?? definition?.ratePercentage ?? 0);
        const actualRate = Number(manualRates[levelName] ?? configuredMaximum);
        if (!definition || !Number.isFinite(actualRate) || actualRate < 0
            || actualRate > configuredMaximum + 0.000001) {
          errors.push(`${itemLabel}: ${levelName} exceeds its configured maximum of ${Number.isFinite(configuredMaximum) ? configuredMaximum : 0}%.`);
        }
      });

      if (preview.levelDiscountTotalPercentage > 0) {
        if (preview.combinedLevelDiscountCap === null) {
          errors.push(`${itemLabel}: selected level discounts require a Combined Selected-Level Discount Cap.`);
        } else if (preview.levelDiscountTotalPercentage > preview.combinedLevelDiscountCap + 0.000001) {
          errors.push(
            `${itemLabel}: selected level discounts total ${preview.levelDiscountTotalPercentage.toFixed(2)}% and exceed the combined level cap of ${preview.combinedLevelDiscountCap}%.`
          );
        }
      }

      if (hasMappingDrivenInvoiceDiscount(item, preview.effectiveDiscountPercentage)) {
        if (preview.masterDiscountCap === null) {
          errors.push(`${itemLabel}: mapping-driven discount requires a Master Effective Discount Cap.`);
        } else if (preview.effectiveDiscountPercentage > preview.masterDiscountCap + 0.000001) {
          errors.push(
            `${itemLabel}: effective discount ${preview.effectiveDiscountPercentage.toFixed(2)}% exceeds Mapping Master Cap ${preview.masterDiscountCap}%.`
          );
        }
      }

      const increasePercentage = item.oneTimePriceIncreasePercentage === ''
        ? 0
        : Number(item.oneTimePriceIncreasePercentage || 0);
      if (!Number.isFinite(increasePercentage) || increasePercentage < 0) {
        errors.push(`${itemLabel}: one-time price increase must be a non-negative percentage.`);
      } else if (!Number.isFinite(preview.oneTimePriceIncreaseAmount)
          || !Number.isFinite(preview.total)) {
        errors.push(`${itemLabel}: one-time price increase produces an amount outside the supported numeric range.`);
      } else if (increasePercentage > 0 && !String(item.oneTimePriceIncreaseReason || '').trim()) {
        errors.push(`${itemLabel}: enter a reason for the one-time price increase.`);
      }
      if (preview.increaseExceedsAllowedMaximum) {
        errors.push(`${itemLabel}: one-time price increase cannot make the final line amount exceed MRP unless a Super Admin enables the override.`);
      }
      return errors;
    });
    if (discountValidationErrors.length > 0) {
      setError(discountValidationErrors.join('\n'));
      return;
    }

    const aboveMrpOverrideLines = formData.items.flatMap((item, index) => {
      const preview = calculateSequentialDiscountPreview(item);
      if (!item.oneTimePriceIncreaseAboveMrpOverride
          || !preview.increaseExceedsMrp
          || preview.increaseExceedsAllowedMaximum) {
        return [];
      }
      return [{
        label: `Item ${index + 1} (${item.productName || item.productCode || 'product'})`,
        mrpTotal: preview.grossAmount,
        finalTotal: preview.total
      }];
    });
    if (aboveMrpOverrideLines.length > 0) {
      const confirmed = await requestConfirmation({
        type: 'warning',
        title: 'Confirm Super Admin MRP Override',
        message:
          `The following invoice lines will exceed their original MRP total:\n\n${aboveMrpOverrideLines
            .map(line => `${line.label}: MRP ₹${line.mrpTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} → Final ₹${line.finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)
            .join('\n')}\n\nConfirm this exceptional Super Admin override before submitting.`,
        confirmLabel: 'Confirm MRP Override'
      });
      if (!confirmed) return;
    }

    try {
      setLoading(true);
      setError(null);

      // Persist only service charge rows that reference a master charge; empty rows are dropped
      // so the backend never receives a blank ObjectId.
      const submittedServiceCharges = (formData.serviceCharges || [])
        .filter(sc => sc && sc.serviceChargeId && sc.chargeName)
        .map(sc => ({
          serviceChargeId: sc.serviceChargeId,
          chargeName: sc.chargeName || '',
          description: sc.description || '',
          sacCode: sc.sacCode || '',
          amount: Number(sc.amount) || 0,
          taxApplicable: !!sc.taxApplicable,
          taxRate: Number(sc.taxRate) || 0,
          cgst: Number(sc.cgst) || 0,
          sgst: Number(sc.sgst) || 0,
          igst: Number(sc.igst) || 0,
          taxAmount: Number(sc.taxAmount) || 0,
          totalAmount: Number(sc.totalAmount) || 0
        }));

      const invoiceData = {
        dealerId: formData.dealerId,
        salesOrderId: formData.salesOrderId || null,
        customerInfo: formData.customerInfo,
        items: formData.items.map(item => {
          const preview = calculateSequentialDiscountPreview(item);
          return {
            _id: item._id,
            product: item.product,
            sourceSalesOrderLineId: formData.salesOrderId
              ? (item.sourceSalesOrderLineId || item.salesOrderLineId || undefined)
              : undefined,
            productCode: item.productCode,
            productName: item.productName,
            description: item.description,
            HSNCode: item.HSNCode,
            unit: item.unit,
            alternateUnit: item.alternateUnit,
            alternateUnitQuantity: item.alternateUnitQuantity,
            category: item.category,
            subcategory: getLineSubcategoryId(item),
            baseSubcategoryId: getLineSubcategoryId(item),
            subcategoryId: getLineSubcategoryId(item),
            brand: item.brand,
            productType: item.productType,
            salesType: item.salesType,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            mrp: item.mrp || item.unitPrice || null,
            gst: item.gst,
            oneTimePriceIncreasePercentage: preview.oneTimePriceIncreasePercentage,
            oneTimePriceIncreaseAboveMrpOverride: item.oneTimePriceIncreaseAboveMrpOverride === true,
            oneTimePriceIncreaseReason: String(item.oneTimePriceIncreaseReason || '').trim() || null,
            discountPercentage: preview.legacyDiscountPercentage,
            totalPrice: preview.total,
            discountAmount: preview.discountAmount,
            gstAmount: preview.gstAmount,
            effectiveDiscountPercentage: preview.effectiveDiscountPercentage,
            promisedEffectiveDiscountPercentage: preview.promisedEffectiveDiscountPercentage,
            requiredSequentialStageRatePercentage: preview.requiredSequentialStageRatePercentage,
            masterDiscountCapApplied: preview.masterDiscountCapApplied,
            combinedLevelDiscountCapApplied: preview.combinedLevelDiscountCapApplied,
            levelDiscountTotalPercentage: preview.levelDiscountTotalPercentage,
            discountFamilyKey: getLineDiscountFamilyKey(item),
            discountPolicySnapshot: item.discountPolicySnapshot || null,
            discountPermissionSnapshot: item.discountPermissionSnapshot || null,
            pointsEarned: item.pointsEarned || 0,
            warehouse: item.warehouse,
            warehouseName: item.warehouseName,
            // CRITICAL: Include discount detail fields for persistence
            selectedDiscountLevels: item.selectedDiscountLevels || [],
            manualDiscountLevels: item.manualDiscountLevels || {},
            dealerExtraDiscount: item.dealerExtraDiscount || 0,
            appliedDiscounts: item.appliedDiscounts || []
          };
        }),
        creditDays: formData.creditDays,
        remarks: formData.remarks,
        internalNotes: formData.internalNotes,
        subtotal: totals.subtotal,
        totalDiscount: totals.totalDiscount,
        totalIncrease: totals.totalIncrease,
        totalGst: totals.totalGst,
        totalAmount: totals.totalAmount,
        totalPoints: totals.totalPoints,
        serviceCharges: submittedServiceCharges
      };

      const response = editingInvoice
        ? await apiService.updateDealerInvoice(editingInvoice._id, invoiceData)
        : await apiService.createDealerInvoice(invoiceData);

      if (response.success) {
        // Surface any service-charge rows the server ignored, instead of letting
        // a charge disappear without a trace.
        setServiceChargeWarning(
          Array.isArray(response.serviceChargeWarnings) && response.serviceChargeWarnings.length > 0
            ? response.serviceChargeWarnings
            : null
        );
        let appliedSchemesForInvoice = [];
        invalidateDealerFamilyHistory(formData.dealerId);
        if (editingInvoice) {
          // Update existing invoice in list
          setInvoices(prev => prev.map(inv => inv._id === editingInvoice._id ? response.invoice : inv));
        } else {
          setInvoices(prev => [response.invoice, ...prev]);
        }

        // Send notification to dealer about new invoice
        try {
          const notificationResponse = await apiService.sendDealerNotification(formData.dealerId, {
            type: 'system', // Use 'system' type (invoice_created will be stored in metadata)
            title: 'New Invoice Generated',
            message: `Invoice ${response.invoice.invoiceNumber} has been generated for ₹${totals.totalAmount.toLocaleString()}. Please check your invoices.`,
            data: {
              invoiceId: response.invoice._id,
              invoiceNumber: response.invoice.invoiceNumber,
              amount: totals.totalAmount,
              type: 'invoice',
              originalType: 'invoice_created' // Store original type for filtering
            },
            priority: 'high'
          });

          if (notificationResponse && notificationResponse.success) {
          } else {
          }
        } catch (notificationError) {
          console.error('❌ Error sending notification:', notificationError);
          console.error('Notification error details:', {
            message: notificationError.message,
            response: notificationError.response?.data,
            status: notificationError.response?.status
          });
          // Don't fail the invoice creation if notification fails, but let the user acknowledge the warning.
          await showNotice(
            `Invoice created successfully, but notification could not be sent. Error: ${notificationError.message}`,
            'warning',
            'Invoice Created — Notification Failed'
          );
        }

        // Auto-Apply Sale Schemes if invoice creation is successful
        try {
          const saleSchemeData = {
            dealerId: formData.dealerId,
            items: formData.items.map(item => ({
              productId: item.productId,
              category: item.category,
              subcategory: item.subcategory,
              brand: item.brand,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              totalPrice: calculateItemTotal(item).total
            })),
            totalAmount: totals.totalAmount,
            invoiceDate: new Date().toISOString().split('T')[0]
          };

          const schemeResult = await schemeService.checkAndApplySaleSchemes(saleSchemeData);

          if (schemeResult.appliedSchemes.length > 0) {
            appliedSchemesForInvoice = schemeResult.appliedSchemes;
            setAppliedSchemes(appliedSchemesForInvoice);
            setShowSchemeModal(true);

            // Log scheme applications
            await schemeService.logSchemeApplication({
              invoiceId: response.invoice?._id,
              dealerId: formData.dealerId,
              appliedSchemes: schemeResult.appliedSchemes,
              totalBenefits: schemeResult.totalBenefits,
              appliedAt: new Date().toISOString()
            });
          }
        } catch (schemeError) {
          console.error('Error applying sale schemes:', schemeError);
          // Don't fail the invoice creation if scheme application fails
        }

        // Refresh sales orders list to remove the invoiced order
        if (formData.dealerId) {
          await loadDealerSalesOrders(formData.dealerId);
        }

        resetForm();
        setShowModal(false);

        // The scheme modal owns the success flow when schemes were applied.
        if (appliedSchemesForInvoice.length === 0) {
          await showNotice("Invoice created successfully!", 'success', 'Invoice Created');
        }
      } else {
        setError(response.message || "Failed to create invoice.");
      }
    } catch (error) {
      console.error("Error creating invoice:", error);

      const errorMessage = error.response?.data?.message;
      setError(errorMessage || "Failed to create invoice. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Reset form
  const resetForm = () => {
    dealerOutstandingRequestGenerationRef.current += 1;
    dealerOutstandingDealerIdRef.current = '';
    setDealerOutstanding(null);
    setFormData({
      dealerId: "",
      salesOrderId: "",
      customerInfo: {
        name: "",
        address: "",
        phone: "",
        email: "",
        gst: ""
      },
      items: [],
      serviceCharges: [],
      creditDays: 30,
      remarks: "",
      internalNotes: ""
    });
    setSelectedDealer(null);
    setSelectedSalesOrder(null);
    setSalesOrders([]);
    // Clear search states
    setDealerSearch('');
    setProductSearch('');
    setWarehouseSearch('');
    setShowDealerDropdown(false);
    setShowProductDropdown(false);
    setShowWarehouseDropdown(false);
  };

  // Handle edit
  const handleEdit = async (invoice) => {
    if (!canUpdateInvoice) return;
    
    try {
      // Fetch full invoice details with populated service charges
      const response = await apiService.getDealerInvoice(invoice._id);
      if (!response.success) {
        void showNotice('Failed to load invoice details');
        return;
      }
      
      const fullInvoice = response.invoice;
      setEditingInvoice(fullInvoice);

      // Map invoice items to include all discount data
      const mappedItems = fullInvoice.items.map(item => {
        const appliedDiscount = getLineAppliedDiscount(item);
        return {
          ...item,
          product: item.product?._id || item.product,
          warehouse: item.warehouse?._id || item.warehouse,
          subcategory: getEntityId(item.subcategory),
          discountFamilyKey: getLineDiscountFamilyKey(item),
          selectedDiscountLevels: [...(item.selectedDiscountLevels || [])],
          manualDiscountLevels: normalizeDiscountRateMap(item.manualDiscountLevels),
          dealerExtraDiscount: Number(item.dealerExtraDiscount || 0),
          appliedDiscounts: item.appliedDiscounts?.length
            ? item.appliedDiscounts.map(discount => ({ ...discount }))
            : (appliedDiscount ? [appliedDiscount] : []),
          baseDiscountPercentage: appliedDiscount?.directDiscountPercentage || 0,
          promisedEffectiveDiscountPercentage: item.promisedEffectiveDiscountPercentage ?? null,
          requiredSequentialStageRatePercentage: item.requiredSequentialStageRatePercentage ?? null,
          sourceSalesOrderRequiredSequentialStageRatePercentage:
            item.sourceSalesOrderRequiredSequentialStageRatePercentage ?? null,
          effectiveDiscountPercentage: item.effectiveDiscountPercentage ?? null,
          masterDiscountCapApplied: item.masterDiscountCapApplied ?? false,
          discountPolicySnapshot: item.discountPolicySnapshot || null,
          discountPermissionSnapshot: item.discountPermissionSnapshot || null,
          priceBeforeIncrease: Number(item.priceBeforeIncrease ?? item.totalPrice ?? 0),
          oneTimePriceIncreasePercentage: Number(item.oneTimePriceIncreasePercentage || 0),
          oneTimePriceIncreaseAmount: Number(item.oneTimePriceIncreaseAmount || 0),
          oneTimePriceIncreaseAboveMrpOverride: item.oneTimePriceIncreaseAboveMrpOverride === true,
          oneTimePriceIncreaseReason: item.oneTimePriceIncreaseReason || '',
          oneTimePriceIncreaseAppliedBy: item.oneTimePriceIncreaseAppliedBy || null,
          oneTimePriceIncreaseAppliedAt: item.oneTimePriceIncreaseAppliedAt || null
        };
      });

      setFormData({
        dealerId: fullInvoice.dealer._id || fullInvoice.dealer,
        salesOrderId: fullInvoice.salesOrder?._id || "",
        customerInfo: {
          name: fullInvoice.customerName || fullInvoice.dealer.name,
          address: fullInvoice.customerAddress || fullInvoice.dealer.address,
          phone: fullInvoice.customerPhone || fullInvoice.dealer.phone,
          email: fullInvoice.customerEmail || fullInvoice.dealer.email,
          gst: fullInvoice.customerGST || fullInvoice.dealer.gst
        },
        items: mappedItems,
        // serviceChargeId arrives populated as an object — flatten it to a plain id
        // so the dropdown can match the option value and the payload stays a valid ObjectId
        serviceCharges: (fullInvoice.serviceCharges || []).map(sc => ({
          ...sc,
          serviceChargeId: sc.serviceChargeId?._id || sc.serviceChargeId || ''
        })),
        creditDays: fullInvoice.creditDays,
        remarks: fullInvoice.remarks || "",
        internalNotes: fullInvoice.internalNotes || ""
      });
      setSelectedDealer(fullInvoice.dealer);
      void fetchDealerOutstanding(fullInvoice.dealer?._id || fullInvoice.dealer);
      setShowModal(true);
    } catch (error) {
      console.error('Error loading invoice for edit:', error);
      void showNotice('Failed to load invoice details');
    }
  };

  // Canonical draft approval workflow
  const handleApproveDraft = async (id) => {
    if (!canApproveInvoice) return;
    const invoice = invoices.find(inv => inv._id === id);
    if (!invoice) return;

    const confirmed = await requestConfirmation({
      type: 'warning',
      title: 'Approve Draft Invoice?',
      message:
        `This will:\n` +
        `• Generate invoice number\n` +
        `• Create ledger entry\n` +
        `• Make invoice available for payments\n` +
        `• Start credit days monitoring`,
      confirmLabel: 'Approve Invoice'
    });

    if (confirmed) {
      try {
        const response = await apiService.approveDealerInvoice(id);
        if (response.success) {
          invalidateDealerFamilyHistory(invoice.dealer);
          await loadInitialData();
          void showNotice(response.message || "Invoice approved successfully!");
        }
      } catch (error) {
        console.error("Error approving invoice:", error);
        const errData = error.response?.data;
        // Quantity mismatch — guide user to sync first
        if (errData?.mismatches && errData.mismatches.length > 0) {
          const lines = errData.mismatches
            .map(m => `• ${m.productName}: invoice qty ${m.invoiceQty} → sales order qty ${m.salesOrderQty}`)
            .join('\n');
          void showNotice(
            `⚠️ Cannot Approve — Quantity Mismatch\n\n` +
            `The sales order quantities were changed after this draft was created:\n\n` +
            `${lines}\n\n` +
            `Please click the 🔄 Sync button on this draft invoice to update quantities from the sales order, then try approving again.`
          );
        } else {
          void showNotice(errData?.message || "Failed to approve invoice.");
        }
      }
    }
  };

  // Handle sync draft invoice quantities from linked sales order
  const handleSyncFromSalesOrder = async (invoice) => {
    if (!invoice.salesOrder) {
      void showNotice("This draft invoice is not linked to a sales order.");
      return;
    }

    try {
      const salesOrderId = invoice.salesOrder?._id || invoice.salesOrder;
      const soRes = await apiService.getSalesOrder(salesOrderId);
      if (!soRes.success) {
        void showNotice("Could not fetch linked sales order.");
        return;
      }

      const salesOrder = soRes.salesOrder;
      const soProducts = salesOrder.products || [];

      // Resolve source rows by stable Sales Order line ID. Product fallback is safe only
      // when that product appears exactly once on the Sales Order.
      const soProductsByLineId = new Map();
      const soProductsByProductId = new Map();
      soProducts.forEach(sourceLine => {
        const sourceLineId = String(sourceLine._id || sourceLine.sourceSalesOrderLineId || '');
        const productId = String(sourceLine.product?._id || sourceLine.product || '');
        if (sourceLineId) soProductsByLineId.set(sourceLineId, sourceLine);
        const productLines = soProductsByProductId.get(productId) || [];
        productLines.push(sourceLine);
        soProductsByProductId.set(productId, productLines);
      });

      const currentItems = invoice.items || [];
      const getSourceLineForInvoiceItem = (item) => {
        const explicitLineId = String(item.sourceSalesOrderLineId || item.salesOrderLineId || '');
        if (explicitLineId) return soProductsByLineId.get(explicitLineId) || null;
        const productId = String(item.product?._id || item.product || '');
        const productLines = soProductsByProductId.get(productId) || [];
        return productLines.length === 1 ? productLines[0] : null;
      };

      const ambiguousItems = currentItems.filter(item => {
        if (item.sourceSalesOrderLineId || item.salesOrderLineId) return false;
        const productId = String(item.product?._id || item.product || '');
        return (soProductsByProductId.get(productId) || []).length > 1;
      });
      if (ambiguousItems.length > 0) {
        void showNotice(`Cannot sync duplicate Sales Order product lines without stable line IDs: ${ambiguousItems.map(item => item.productName || item.productCode).join(', ')}. Recreate or migrate this legacy draft first.`);
        return;
      }

      // Missing explicit rows were removed from the SO; unique product fallback supports legacy drafts.
      const removedItems = currentItems.filter(item => {
        const sourceLine = getSourceLineForInvoiceItem(item);
        return !sourceLine || Number(sourceLine.quantity) === 0;
      });

      const changedItems = currentItems.filter(item => {
        const sourceLine = getSourceLineForInvoiceItem(item);
        return sourceLine && Number(sourceLine.quantity) > 0 && Number(sourceLine.quantity) !== Number(item.quantity);
      });

      if (removedItems.length === 0 && changedItems.length === 0) {
        void showNotice("No changes found in the sales order. Invoice is already in sync.");
        return;
      }

      // Build confirmation message
      const lines = [];
      if (removedItems.length > 0) {
        lines.push("Products REMOVED from sales order (will be deleted from invoice):");
        removedItems.forEach(i => lines.push(`  ✕ ${i.productName}`));
      }
      if (changedItems.length > 0) {
        lines.push(removedItems.length > 0 ? "\nQuantity changes:" : "Quantity changes:");
        changedItems.forEach(item => {
          const sourceLine = getSourceLineForInvoiceItem(item);
          lines.push(`  • ${item.productName}: ${item.quantity} → ${sourceLine.quantity}`);
        });
      }

      const confirmed = await requestConfirmation({
        type: 'warning',
        title: `Sync from Sales Order ${salesOrder.orderNumber}?`,
        message:
          `${lines.join('\n')}\n\n` +
          `Discounts will be kept as-is and amounts will be recalculated.`,
        confirmLabel: 'Sync Invoice'
      });

      if (!confirmed) return;

      // Keep only items that still exist in the SO with qty > 0, update their quantities
      const syncedItems = currentItems
        .map(item => ({ item, sourceLine: getSourceLineForInvoiceItem(item) }))
        .filter(({ sourceLine }) => sourceLine && Number(sourceLine.quantity) > 0)
        .map(({ item, sourceLine }) => {
          const qty = Number(sourceLine.quantity);
          const syncedItem = {
            ...item,
            sourceSalesOrderLineId: sourceLine._id || sourceLine.sourceSalesOrderLineId,
            quantity: qty,
            selectedDiscountLevels: [...(item.selectedDiscountLevels || [])],
            manualDiscountLevels: normalizeDiscountRateMap(item.manualDiscountLevels),
            discountFamilyKey: getLineDiscountFamilyKey(item),
            // Preserve source/audit snapshots exactly while recalculating only derived preview fields.
            discountPolicySnapshot: item.discountPolicySnapshot || null,
            discountPermissionSnapshot: item.discountPermissionSnapshot || null
          };
          applySequentialDiscountPreview(syncedItem, qty);
          return syncedItem;
        });

      if (syncedItems.length === 0) {
        void showNotice("All products were removed from the sales order. Cannot create an empty invoice. Please delete this draft.");
        return;
      }

      const subtotal = syncedItems.reduce((s, i) => s + i.quantity * (Number(i.mrp) || Number(i.unitPrice) || 0), 0);
      const totalDiscount = syncedItems.reduce((s, i) => s + (i.discountAmount || 0), 0);
      const totalGst = syncedItems.reduce((s, i) => s + (i.gstAmount || 0), 0);
      const totalAmount = syncedItems.reduce((s, i) => s + (i.totalPrice || 0), 0);

      const updateRes = await apiService.updateDealerInvoice(invoice._id, {
        items: syncedItems, subtotal, totalDiscount, totalGst, totalAmount
      });

      if (updateRes.success) {
        setInvoices(prev => prev.map(inv => inv._id === invoice._id ? updateRes.invoice : inv));
        const msg = removedItems.length > 0
          ? `Synced! ${removedItems.length} product(s) removed, amounts recalculated.`
          : "Invoice quantities synced and amounts recalculated successfully!";
        void showNotice(msg);
      } else {
        void showNotice(updateRes.message || "Failed to sync invoice.");
      }
    } catch (error) {
      console.error("Error syncing invoice from sales order:", error);
      void showNotice(error.response?.data?.message || "Failed to sync invoice.");
    }
  };

  // Handle cancel invoice (soft delete)
  const handleDelete = async (id) => {
    const invoice = invoices.find(inv => inv._id === id);
    if (!invoice) return;

    const isDraftInvoice = invoice.isDraft || invoice.status === 'Draft';
    if ((isDraftInvoice && !canDeleteInvoice)
      || (!isDraftInvoice && !canCancelInvoice)) return;

    // Different handling for drafts vs approved invoices
    if (isDraftInvoice) {
      const confirmed = await requestConfirmation({
        type: 'danger',
        title: 'Delete Draft Invoice?',
        message: 'This will permanently delete the draft. This action cannot be undone.',
        confirmLabel: 'Delete Draft'
      });

      if (confirmed) {
        try {
          const response = await apiService.deleteDealerInvoice(id, {});
          if (response.success) {
            await loadInitialData();
            void showNotice(response.message || "Draft invoice deleted successfully!");
          }
        } catch (error) {
          console.error("Error deleting draft invoice:", error);
          void showNotice(error.response?.data?.message || "Failed to delete draft invoice.");
        }
      }
    } else {
      const reason = await requestConfirmation({
        type: 'danger',
        title: `Cancel Invoice ${invoice.invoiceNumber}?`,
        message:
          `This will:\n` +
          `• Mark invoice as cancelled (not deleted)\n` +
          `• Release sales order for re-invoicing\n` +
          `• Reverse stock movements\n` +
          `• Reverse ledger entries`,
        confirmLabel: 'Cancel Invoice',
        inputLabel: 'Cancellation reason',
        inputPlaceholder: 'Explain why this invoice is being cancelled',
        inputRequired: true,
        inputRequiredMessage: 'Cancellation reason is required.'
      });
      if (!reason) return;

      try {
        const response = await apiService.deleteDealerInvoice(id, { reason });
        if (response.success) {
          invalidateDealerFamilyHistory(invoice.dealer);
          // Reload invoices to get updated data
          await loadInitialData();
          void showNotice(response.message || "Invoice cancelled successfully!", 'success', 'Invoice Cancelled');
        }
      } catch (error) {
        console.error("Error cancelling invoice:", error);
        void showNotice(
          error.response?.data?.message || "Failed to cancel invoice.",
          'error',
          'Cancellation Failed'
        );
      }
    }
  };

  // Fetch the dealer's canonical outstanding and credit exposure snapshot.
  const fetchDealerOutstanding = async (dealerId) => {
    const normalizedDealerId = String(dealerId?._id || dealerId || '');
    const requestGeneration = ++dealerOutstandingRequestGenerationRef.current;
    dealerOutstandingDealerIdRef.current = normalizedDealerId;
    setDealerOutstanding(null);

    const isLatestRequest = () => (
      dealerOutstandingRequestGenerationRef.current === requestGeneration
      && dealerOutstandingDealerIdRef.current === normalizedDealerId
    );

    if (!normalizedDealerId) return;

    try {
      const response = await apiService.getDealerOutstanding(normalizedDealerId);
      if (!isLatestRequest()) return;

      if (response.success) {
        const creditStatus = response.creditStatus || {};
        const paymentStatus = response.paymentStatus || {};
        setDealerOutstanding({
          creditLimit: creditStatus.creditLimit,
          limitConfigured: creditStatus.limitConfigured,
          currentOutstanding: creditStatus.currentOutstanding,
          invoiceOutstanding: creditStatus.invoiceOutstanding,
          confirmedOrdersAmount: creditStatus.confirmedOrdersAmount,
          totalCreditUsed: creditStatus.totalCreditUsed,
          availableCredit: creditStatus.availableCredit,
          utilizationPercent: creditStatus.utilizationPercent,
          status: creditStatus.status,
          overdueAmount: paymentStatus.overdueAmount,
          asOf: creditStatus.asOf
        });
      } else {
        setDealerOutstanding(null);
      }
    } catch (error) {
      if (!isLatestRequest()) return;
      console.error("Error fetching dealer outstanding:", error);
      setDealerOutstanding(null);
    }
  };

  // Fetch payment history for an invoice
  const fetchPaymentHistory = async (invoiceId) => {
    try {
      const response = await apiService.getDealerPayments({ dealerInvoice: invoiceId });
      if (response.success) {
        setPaymentHistory(response.payments || []);
      }
    } catch (error) {
      console.error("Error fetching payment history:", error);
      setPaymentHistory([]);
    }
  };

  // Handle payment history modal
  const handleShowPaymentHistory = async (invoice) => {
    setSelectedInvoiceForPayment(invoice);
    await fetchPaymentHistory(invoice._id);
    setShowPaymentHistoryModal(true);
  };

  // Get payment status badge
  const getPaymentStatusBadge = (invoice) => {
    const statusColors = {
      'Pending': 'bg-yellow-100 text-yellow-800',
      'Partial': 'bg-blue-100 text-blue-800',
      'Paid': 'bg-green-100 text-green-800',
      'Overdue': 'bg-red-100 text-red-800'
    };

    return (
      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${statusColors[invoice.paymentStatus] || 'bg-gray-100 text-gray-800'}`}>
        {invoice.paymentStatus || 'Pending'}
      </span>
    );
  };

  // Handle print
  const handlePrint = async (invoice) => {
    try {
      // Fetch full invoice details with populated service charges
      const response = await apiService.getDealerInvoice(invoice._id);
      if (response.success) {
        setPrintInvoice(response.invoice);
        setShowPrintPreview(true);
      } else {
        void showNotice('Failed to load invoice details');
      }
    } catch (error) {
      console.error('Error loading invoice for print:', error);
      void showNotice('Failed to load invoice details');
    }
  };

  // Print action — prints only the invoice preview using a hidden iframe
  const handlePrintAction = () => {
    if (!printRef.current) return;

    // Create a hidden iframe
    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;border:none;z-index:-1;opacity:0;';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;

    // Copy all styles from the current page into the iframe
    const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map(link => link.outerHTML).join('');
    const styleBlocks = Array.from(document.querySelectorAll('style'))
      .map(style => `<style>${style.innerHTML}</style>`).join('');

    iframeDoc.open();
    iframeDoc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  ${styleLinks}
  ${styleBlocks}
  <style>
    @page { margin: 0.5cm; size: A4 portrait; }
    body { margin:0; padding:0; background:white; }
    * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
    table { border-collapse:collapse; width:100%; }
  </style>
</head>
<body>${printRef.current.innerHTML}</body>
</html>`);
    iframeDoc.close();

    iframe.onload = () => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => document.body.removeChild(iframe), 1000);
    };

    // Fallback
    setTimeout(() => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) document.body.removeChild(iframe);
        }, 1000);
      } catch (e) { /* already printed */ }
    }, 800);
  };

  // Print settings change
  const handlePrintSettingsChange = (field, value) => {
    setPrintSettings(prev => ({ ...prev, [field]: value }));
  };

  // Filter invoices
  const invoiceSearchNeedle = normalizeSearchText(searchTerm);
  const filteredInvoices = invoices.filter(invoice => {
    // Drafts intentionally have no invoice number, so every searched value is
    // normalized before matching rather than calling string methods directly.
    const matchesSearch = !invoiceSearchNeedle || [
      invoice.isDraft || invoice.status === 'Draft' ? 'DRAFT' : invoice.invoiceNumber,
      invoice.dealerName ?? invoice.dealer?.name,
      invoice.customerName,
      invoice.salesOrderNumber ?? invoice.salesOrder?.orderNumber,
    ].some(value => normalizeSearchText(value).includes(invoiceSearchNeedle));

    // Status filter
    const matchesStatus = !statusFilter || invoice.status === statusFilter;

    // Payment status filter
    const matchesPaymentStatus = !paymentStatusFilter || invoice.paymentStatus === paymentStatusFilter;

    // Dealer filter
    const matchesDealer = !dealerFilter || invoice.dealer === dealerFilter;

    // Date range filter
    const invoiceDate = new Date(invoice.invoiceDate);
    const matchesDateFrom = !dateFromFilter || invoiceDate >= new Date(dateFromFilter);
    const matchesDateTo = !dateToFilter || invoiceDate <= new Date(dateToFilter);

    // Amount range filter
    const matchesMinAmount = !minAmountFilter || invoice.totalAmount >= parseFloat(minAmountFilter);
    const matchesMaxAmount = !maxAmountFilter || invoice.totalAmount <= parseFloat(maxAmountFilter);

    return matchesSearch && matchesStatus && matchesPaymentStatus && matchesDealer &&
           matchesDateFrom && matchesDateTo && matchesMinAmount && matchesMaxAmount;
  });

  const dealerFilterNeedle = normalizeSearchText(dealerFilterSearch);
  const filteredDealerOptions = (Array.isArray(dealers) ? dealers : []).filter(dealer =>
    [dealer?.name, dealer?.code]
      .some(value => normalizeSearchText(value).includes(dealerFilterNeedle))
  );

  // Pagination
  const totalPages = Math.ceil(filteredInvoices.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedInvoices = filteredInvoices.slice(startIndex, startIndex + itemsPerPage);

  // Clear all filters
  const clearAllFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setPaymentStatusFilter("");
    setDealerFilter("");
    setDealerFilterSearch("");
    setDateFromFilter("");
    setDateToFilter("");
    setMinAmountFilter("");
    setMaxAmountFilter("");
  };

  // Calculate totals
  const calculateTotals = () => {
    // All calculations are MRP-based (GST inclusive)
    // item.unitPrice in the form IS MRP. item.mrp is also MRP. Use mrp with fallback to unitPrice.
    const subtotal = formData.items.reduce((sum, item) => {
      const quantity = Number(item.quantity) || 0;
      const mrp = Number(item.mrp) || Number(item.unitPrice) || 0;
      return sum + (quantity * mrp);
    }, 0);

    const totalDiscount = formData.items.reduce((sum, item) => {
      const itemCalc = calculateItemTotal(item);
      return sum + itemCalc.discountAmount;
    }, 0);

    const totalIncrease = formData.items.reduce((sum, item) => {
      const itemCalc = calculateItemTotal(item);
      return sum + itemCalc.oneTimePriceIncreaseAmount;
    }, 0);

    // GST is reverse-calculated for display (already included in MRP)
    const totalGst = formData.items.reduce((sum, item) => {
      const itemCalc = calculateItemTotal(item);
      return sum + itemCalc.gstAmount;
    }, 0);

    // totalAmount = sum of item totals (MRP after sequential discounts, GST already included)
    const totalAmount = formData.items.reduce((sum, item) => {
      const itemCalc = calculateItemTotal(item);
      return sum + itemCalc.total;
    }, 0);
    const totalPoints = formData.items.reduce((sum, item) => sum + (Number(item.pointsEarned) || 0), 0);

    // Service charges calculations — only rows tied to a selected master charge are persisted,
    // so incomplete rows must not inflate the totals either.
    const appliedServiceCharges = (formData.serviceCharges || []).filter(sc => sc && sc.serviceChargeId && sc.chargeName);
    const serviceChargesSubtotal = appliedServiceCharges.reduce((sum, sc) => sum + (Number(sc.amount) || 0), 0);
    const serviceChargesTax = appliedServiceCharges.reduce((sum, sc) => sum + (Number(sc.taxAmount) || 0), 0);
    const serviceChargesTotal = appliedServiceCharges.reduce((sum, sc) => sum + (Number(sc.totalAmount) || 0), 0);

    return { 
      subtotal, 
      totalDiscount, 
      totalIncrease, 
      totalGst, 
      totalAmount: totalAmount + serviceChargesTotal, 
      totalPoints,
      serviceChargesSubtotal,
      serviceChargesTax,
      serviceChargesTotal
    };
  };

  // Calculate individual item total
  const calculateItemTotal = (item) => {
    const preview = calculateSequentialDiscountPreview(item);
    return {
      subtotal: preview.grossAmount,
      discountAmount: preview.discountAmount,
      priceBeforeIncrease: preview.priceBeforeIncrease,
      oneTimePriceIncreasePercentage: preview.oneTimePriceIncreasePercentage,
      oneTimePriceIncreaseAmount: preview.oneTimePriceIncreaseAmount,
      gstAmount: preview.gstAmount,
      total: preview.total,
      effectiveDiscountPercentage: preview.effectiveDiscountPercentage,
      requiredSequentialStageRatePercentage: preview.requiredSequentialStageRatePercentage
    };
  };

  const totals = calculateTotals();

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h2>
          <p className="text-gray-600">Please log in to access this page.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Dealer Invoice Management</h1>
              <p className="text-gray-600 mt-2">Create and manage dealer invoices with automatic discount and points calculation</p>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => setCurrentView("invoices")}
                className={`px-4 py-2 rounded-lg font-medium ${
                  currentView === "invoices"
                    ? "bg-blue-600 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                <FileText className="w-4 h-4 inline mr-2" />
                Invoices
              </button>
              {canCreateInvoice && (
                <button
                  onClick={async () => {
                    resetForm();
                    setShowModal(true);
                    if (!masterDataLoadedRef.current) await loadInvoiceMasterData();
                  }}
                  disabled={masterDataLoading}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 flex items-center disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  {masterDataLoading ? 'Loading…' : 'Create Invoice'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && !showModal && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex">
              <div className="flex-shrink-0">
                <X className="h-5 w-5 text-red-400" />
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">Error</h3>
                <div className="mt-2 text-sm text-red-700">{error}</div>
              </div>
            </div>
          </div>
        )}

        {/* Non-fatal service-charge warnings — the invoice saved, but rows were ignored */}
        {serviceChargeWarning && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
            <div className="flex">
              <div className="flex-shrink-0">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
              </div>
              <div className="ml-3 flex-1">
                <h3 className="text-sm font-medium text-amber-800">
                  Invoice saved, but some service charges need attention
                </h3>
                <ul className="mt-2 text-sm text-amber-700 list-disc list-inside space-y-1">
                  {serviceChargeWarning.map((warning, index) => (
                    <li key={index}>{warning}</li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-amber-700">
                  The invoice was saved. Edit it and re-select the charge from the master if it should be billed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setServiceChargeWarning(null)}
                className="ml-3 text-amber-600 hover:text-amber-800"
                title="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Invoices List */}
        {currentView === "invoices" && (
          <div className="bg-white rounded-lg shadow-sm">
            {/* Search and Filters */}
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-4 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input
                      type="text"
                      placeholder="Search invoices..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <select
                    value={itemsPerPage}
                    onChange={(e) => setItemsPerPage(Number(e.target.value))}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value={10}>10 per page</option>
                    <option value={25}>25 per page</option>
                    <option value={50}>50 per page</option>
                  </select>
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={`px-4 py-2 rounded-lg flex items-center gap-2 transition-colors ${
                      showFilters ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    <Filter className="w-4 h-4" />
                    Filters
                    {(statusFilter || paymentStatusFilter || dealerFilter || dateFromFilter || dateToFilter || minAmountFilter || maxAmountFilter) && (
                      <span className="bg-blue-600 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                        {[statusFilter, paymentStatusFilter, dealerFilter, dateFromFilter, dateToFilter, minAmountFilter, maxAmountFilter].filter(Boolean).length}
                      </span>
                    )}
                  </button>
                  {(searchTerm || statusFilter || paymentStatusFilter || dealerFilter || dateFromFilter || dateToFilter || minAmountFilter || maxAmountFilter) && (
                    <button
                      onClick={clearAllFilters}
                      className="px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
                    >
                      Clear All
                    </button>
                  )}
                  <button
                    onClick={loadInitialData}
                    className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Advanced Filters */}
              {showFilters && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-gray-200">
                  {/* Status Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">All Status</option>
                      <option value="Draft">Draft</option>
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Dispatched">Dispatched</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>

                  {/* Payment Status Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Payment Status</label>
                    <select
                      value={paymentStatusFilter}
                      onChange={(e) => setPaymentStatusFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">All Payment Status</option>
                      <option value="Pending">Pending</option>
                      <option value="Partial">Partial</option>
                      <option value="Paid">Paid</option>
                      <option value="Overdue">Overdue</option>
                    </select>
                  </div>

                  {/* Dealer Filter - Searchable */}
                  <div className="relative dealer-filter-dropdown">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Dealer</label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          placeholder="Search dealers..."
                          value={dealerFilterSearch}
                          onChange={(e) => {
                            setDealerFilterSearch(e.target.value);
                            setShowDealerFilterDropdown(true);
                          }}
                          onFocus={() => setShowDealerFilterDropdown(true)}
                          className="w-full px-3 py-2 pr-8 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                          <Search className="h-4 w-4 text-gray-400" />
                        </div>

                        {/* Dropdown */}
                        {showDealerFilterDropdown && (
                          <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                            {/* All Dealers Option */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDealerFilter("");
                                setDealerFilterSearch("");
                                setShowDealerFilterDropdown(false);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100"
                            >
                              <div className="font-medium text-gray-900">All Dealers</div>
                            </button>

                            {/* Filtered Dealers */}
                            {filteredDealerOptions.map(dealer => (
                                <button
                                  key={dealer._id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDealerFilter(dealer._id);
                                    setDealerFilterSearch(dealer.name);
                                    setShowDealerFilterDropdown(false);
                                  }}
                                  className={`w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0 ${
                                    dealerFilter === dealer._id ? 'bg-blue-50' : ''
                                  }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <div className="font-medium text-gray-900">{dealer.name}</div>
                                      {dealer.code && (
                                        <div className="text-sm text-gray-500">{dealer.code}</div>
                                      )}
                                    </div>
                                    {dealerFilter === dealer._id && (
                                      <CheckCircle className="w-4 h-4 text-blue-600" />
                                    )}
                                  </div>
                                </button>
                              ))}

                            {/* No results */}
                            {filteredDealerOptions.length === 0 && (
                              <div className="px-3 py-2 text-gray-500 text-center">No dealers found</div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Reset Button */}
                      {(dealerFilter || dealerFilterSearch) && (
                        <button
                          type="button"
                          onClick={() => {
                            setDealerFilter("");
                            setDealerFilterSearch("");
                            setShowDealerFilterDropdown(false);
                          }}
                          className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-1"
                          title="Reset dealer filter"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                    </div>

                    {/* Selected dealer badge */}
                    {dealerFilter && (
                      <div className="mt-2">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                          {dealers.find(d => d._id === dealerFilter)?.name}
                          <button
                            type="button"
                            onClick={() => {
                              setDealerFilter("");
                              setDealerFilterSearch("");
                            }}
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

                  {/* Date From Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Date From</label>
                    <input
                      type="date"
                      value={dateFromFilter}
                      onChange={(e) => setDateFromFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  {/* Date To Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Date To</label>
                    <input
                      type="date"
                      value={dateToFilter}
                      onChange={(e) => setDateToFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  {/* Min Amount Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Min Amount (₹)</label>
                    <input
                      type="number"
                      value={minAmountFilter}
                      onChange={(e) => setMinAmountFilter(e.target.value)}
                      placeholder="0"
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  {/* Max Amount Filter */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Max Amount (₹)</label>
                    <input
                      type="number"
                      value={maxAmountFilter}
                      onChange={(e) => setMaxAmountFilter(e.target.value)}
                      placeholder="No limit"
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>

                  {/* Show Cancelled Invoices Toggle */}
                  <div className="flex items-center pt-6">
                    <label className="flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showCancelled}
                        onChange={(e) => setShowCancelled(e.target.checked)}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <span className="ml-2 text-sm font-medium text-gray-700">
                        Show Cancelled Invoices
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Invoices Table */}
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Invoice #
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Dealer
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Customer
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Payment Details
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {paginatedInvoices.map((invoice) => (
                    <tr key={invoice._id} className={`hover:bg-gray-50 ${invoice.isDeleted ? 'bg-red-50' : invoice.isDraft || invoice.status === 'Draft' ? 'bg-yellow-50' : ''}`}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        <div className="flex items-center gap-2">
                          {invoice.isDraft || invoice.status === 'Draft' ? (
                            <span className="text-gray-500 italic">DRAFT</span>
                          ) : (
                            invoice.invoiceNumber
                          )}
                          {(invoice.isDraft || invoice.status === 'Draft') && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                              📝 DRAFT
                            </span>
                          )}
                          {invoice.isDeleted && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                              ❌ CANCELLED
                            </span>
                          )}
                        </div>
                        {(invoice.salesOrderNumber || invoice.salesOrder?.orderNumber) && (
                          <div className="mt-1 text-xs text-blue-600 font-normal">
                            📦 {invoice.salesOrderNumber || invoice.salesOrder?.orderNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {invoice.dealerName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {invoice.customerName || invoice.dealerName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {invoice.invoiceDate ? new Date(invoice.invoiceDate).toLocaleDateString('en-GB') : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₹{invoice.totalAmount?.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          invoice.isDraft || invoice.status === 'Draft' ? 'bg-yellow-100 text-yellow-800' :
                          invoice.paymentStatus === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                          invoice.paymentStatus === 'Partial' ? 'bg-blue-100 text-blue-800' :
                          invoice.paymentStatus === 'Paid' ? 'bg-green-100 text-green-800' :
                          invoice.paymentStatus === 'Overdue' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {invoice.isDraft || invoice.status === 'Draft' ? 'Draft' : invoice.paymentStatus || 'Pending'}
                        </span>
                      </td>

                      {/* Payment Details Column */}
                      <td className="px-6 py-4">
                        {(invoice.paymentStatus === 'Paid' || invoice.paymentStatus === 'Partially Paid' || invoice.paymentStatus === 'Partial') && !invoice.isDraft && invoice.status !== 'Draft' ? (
                          <div className="space-y-1 max-w-xs">
                            {/* New Voucher System Payments */}
                            {invoice.paymentAllocations && invoice.paymentAllocations.length > 0 && (
                              <>
                                {invoice.paymentAllocations.slice(0, 2).map((alloc, idx) => (
                                  <div key={idx} className="text-xs bg-green-50 border border-green-200 rounded px-2 py-1">
                                    <div className="flex items-center justify-between">
                                      <span className="font-medium text-green-700">
                                        {alloc.voucherNumber}
                                      </span>
                                      <span className="text-green-600 font-semibold">
                                        ₹{alloc.allocatedAmount?.toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between text-gray-600 mt-0.5">
                                      <span>{alloc.voucherDate ? new Date(alloc.voucherDate).toLocaleDateString('en-IN') : 'N/A'}</span>
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-blue-100 text-blue-800">
                                        {alloc.paymentMethod}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                                {invoice.paymentAllocations.length > 2 && (
                                  <div className="text-xs text-gray-500 italic">
                                    +{invoice.paymentAllocations.length - 2} more...
                                  </div>
                                )}
                              </>
                            )}

                            {/* Old System Payments (for backward compatibility) */}
                            {invoice.oldPayments && invoice.oldPayments.length > 0 && (
                              <>
                                {invoice.oldPayments.slice(0, 2).map((payment, idx) => (
                                  <div key={idx} className="text-xs bg-blue-50 border border-blue-200 rounded px-2 py-1">
                                    <div className="flex items-center justify-between">
                                      <span className="font-medium text-blue-700">
                                        {payment.paymentNumber}
                                      </span>
                                      <span className="text-blue-600 font-semibold">
                                        ₹{payment.paymentAmount?.toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between text-gray-600 mt-0.5">
                                      <span>{payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString('en-IN') : 'N/A'}</span>
                                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs bg-purple-100 text-purple-800">
                                        {payment.paymentMethod}
                                      </span>
                                    </div>
                                    <div className="text-xs text-gray-500 mt-0.5">
                                      (Old System)
                                    </div>
                                  </div>
                                ))}
                                {invoice.oldPayments.length > 2 && (
                                  <div className="text-xs text-gray-500 italic">
                                    +{invoice.oldPayments.length - 2} more...
                                  </div>
                                )}
                              </>
                            )}

                            {/* View Full Details Button */}
                            {((invoice.paymentAllocations && invoice.paymentAllocations.length > 0) ||
                              (invoice.oldPayments && invoice.oldPayments.length > 0)) && (
                              <button
                                onClick={() => {
                                  setSelectedInvoiceForPaymentDetails(invoice);
                                  setShowPaymentDetailsModal(true);
                                }}
                                className="text-xs text-blue-600 hover:text-blue-800 underline mt-1 block"
                              >
                                View Full Details →
                              </button>
                            )}

                            {/* No Payments Found */}
                            {(!invoice.paymentAllocations || invoice.paymentAllocations.length === 0) &&
                             (!invoice.oldPayments || invoice.oldPayments.length === 0) && (
                              <span className="text-xs text-gray-500 italic">Payment recorded but details not found</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">
                            {invoice.isDraft || invoice.status === 'Draft' ? 'Draft invoice' : 'No payments yet'}
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={async () => {
                              try {
                                // Fetch full invoice details with populated service charges
                                const response = await apiService.getDealerInvoice(invoice._id);
                                if (response.success) {
                                  setSelectedInvoiceForView(response.invoice);
                                  setShowViewDetailsModal(true);
                                } else {
                                  void showNotice('Failed to load invoice details');
                                }
                              } catch (error) {
                                console.error('Error loading invoice:', error);
                                void showNotice('Failed to load invoice details');
                              }
                            }}
                            className="text-indigo-600 hover:text-indigo-900"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Show Approve button for drafts */}
                          {canApproveInvoice && !invoice.isDeleted && (invoice.isDraft || invoice.status === 'Draft') && (
                            <button
                              onClick={() => handleApproveDraft(invoice._id)}
                              className="text-green-600 hover:text-green-900"
                              title="Approve Draft Invoice"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                          )}

                          {/* Edit button only for drafts */}
                          {canUpdateInvoice && !invoice.isDeleted && (invoice.isDraft || invoice.status === 'Draft') && (
                            <button
                              onClick={() => handleEdit(invoice)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Edit Draft Invoice"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          )}

                          {/* Sync quantities from Sales Order - only for drafts linked to a sales order */}
                          {canUpdateInvoice && !invoice.isDeleted && (invoice.isDraft || invoice.status === 'Draft') && invoice.salesOrder && (
                            <button
                              onClick={() => handleSyncFromSalesOrder(invoice)}
                              className="text-orange-500 hover:text-orange-700"
                              title="Sync quantities from Sales Order (keeps discounts, recalculates amounts)"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          )}

                          {/* Show approved status for approved invoices */}
                          {!invoice.isDeleted && invoice.status === "Approved" && !(invoice.isDraft || invoice.status === 'Draft') && (
                            <span className="text-xs text-green-600 font-medium" title="Invoice is approved">
                              ✓ Approved
                            </span>
                          )}

                          {/* Payment history only for approved invoices */}
                          {!invoice.isDeleted && invoice.status === "Approved" && !(invoice.isDraft || invoice.status === 'Draft') && (
                            <button
                              onClick={() => handleShowPaymentHistory(invoice)}
                              className="text-purple-600 hover:text-purple-900"
                              title="Payment History"
                            >
                              <CreditCard className="w-4 h-4" />
                            </button>
                          )}

                          {/* Print button for all invoices */}
                          <button
                            onClick={() => handlePrint(invoice)}
                            className="text-green-600 hover:text-green-900"
                            title="Print Invoice"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {/* Delete/Cancel button */}
                          {!invoice.isDeleted && (
                            ((invoice.isDraft || invoice.status === 'Draft') && canDeleteInvoice)
                            || (invoice.status === 'Approved' && !invoice.isDraft && canCancelInvoice)
                          ) && (
                            <button
                              onClick={() => handleDelete(invoice._id)}
                              className="text-red-600 hover:text-red-900"
                              title={invoice.isDraft || invoice.status === 'Draft' ? 'Delete Draft' : 'Cancel Invoice'}
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}

                          {invoice.isDeleted && (
                            <span className="text-xs text-gray-400 italic">Cancelled</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                <div className="flex-1 flex justify-between sm:hidden">
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
                <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm text-gray-700">
                      Showing <span className="font-medium">{startIndex + 1}</span> to{' '}
                      <span className="font-medium">
                        {Math.min(startIndex + itemsPerPage, filteredInvoices.length)}
                      </span>{' '}
                      of <span className="font-medium">{filteredInvoices.length}</span> results
                    </p>
                  </div>
                  <div>
                    <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                      <button
                        onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Previous
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page)}
                          className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                            page === currentPage
                              ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                              : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          {page}
                        </button>
                      ))}
                      <button
                        onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                        disabled={currentPage === totalPages}
                        className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Next
                      </button>
                    </nav>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Create/Edit Invoice Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
            <div className="relative top-8 mx-auto p-5 border w-[96vw] max-w-[1600px] max-h-[92vh] overflow-y-auto shadow-lg rounded-md bg-white">
              <div className="mt-3">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    {editingInvoice ? 'Edit Invoice' : 'Create New Invoice'}
                  </h3>
                  <button
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                      setEditingInvoice(null);
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  {error && (
                    <div className="sticky top-0 z-30 rounded-lg border-2 border-red-400 bg-red-50 p-4 shadow-md">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-red-800">Please fix the following before saving:</div>
                          <div className="mt-1 whitespace-pre-line text-sm text-red-700">{error}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setError(null)}
                          className="text-red-500 hover:text-red-700"
                          aria-label="Dismiss error"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  )}
                  {/* Dealer Selection */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Select Dealer *
                      </label>
                      <SearchableDropdown
                        options={dealers}
                        value={formData.dealerId}
                        onChange={(value) => handleDealerSelect(value)}
                        placeholder="Search dealers..."
                        searchValue={dealerSearch}
                        onSearchChange={setDealerSearch}
                        showDropdown={showDealerDropdown}
                        setShowDropdown={setShowDealerDropdown}
                        disabled={loading}
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Credit Days
                      </label>
                      <input
                        type="number"
                        value={formData.creditDays}
                        onChange={(e) => setFormData(prev => ({ ...prev, creditDays: Number(e.target.value) }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      {formData.creditDays > 0 && (
                        <div className="mt-1 text-sm text-gray-600">
                          <span className="font-medium">Due Date:</span> {(() => {
                            const dueDate = new Date();
                            dueDate.setDate(dueDate.getDate() + formData.creditDays);
                            return dueDate.toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric'
                            });
                          })()}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Dealer Credit Information Panel */}
                  {selectedDealer && dealerOutstanding && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-semibold text-blue-900 mb-3 flex items-center">
                        <span className="mr-2">💳</span>
                        Credit Information - {selectedDealer.name}
                      </h4>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="text-blue-700">Credit Limit:</span>
                          <div className="font-medium text-lg">
                            {dealerOutstanding.limitConfigured === false
                              ? 'Not Configured'
                              : `₹${formatFiniteNumber(dealerOutstanding.creditLimit)}`}
                          </div>
                        </div>
                        <div>
                          <span className="text-blue-700">Ledger Outstanding:</span>
                          <div className="font-medium text-lg text-orange-600">
                            ₹{formatFiniteNumber(dealerOutstanding.currentOutstanding)}
                          </div>
                        </div>
                        <div>
                          <span className="text-blue-700">Invoice Outstanding:</span>
                          <div className="font-medium text-lg text-orange-600">
                            ₹{formatFiniteNumber(dealerOutstanding.invoiceOutstanding)}
                          </div>
                        </div>
                        <div>
                          <span className="text-blue-700">Confirmed Orders Not Invoiced:</span>
                          <div className="font-medium text-lg text-orange-600">
                            ₹{formatFiniteNumber(dealerOutstanding.confirmedOrdersAmount)}
                          </div>
                        </div>
                        <div>
                          <span className="text-blue-700">Total Credit Used:</span>
                          <div className="font-medium text-lg text-orange-700">
                            ₹{formatFiniteNumber(dealerOutstanding.totalCreditUsed)}
                          </div>
                        </div>
                        <div>
                          <span className="text-blue-700">Available Credit:</span>
                          <div className="font-medium text-lg text-green-600">
                            ₹{formatFiniteNumber(dealerOutstanding.availableCredit)}
                          </div>
                        </div>
                        <div>
                          <span className="text-blue-700">Overdue Amount:</span>
                          <div className="font-medium text-lg text-red-600">
                            ₹{formatFiniteNumber(dealerOutstanding.overdueAmount)}
                          </div>
                        </div>
                        <div>
                          <span className="text-blue-700">As Of:</span>
                          <div className="font-medium">
                            {dealerOutstanding.asOf
                              ? new Date(dealerOutstanding.asOf).toLocaleString('en-IN')
                              : '—'}
                          </div>
                        </div>
                      </div>
                      {(dealerOutstanding.status === 'warning' || dealerOutstanding.status === 'exceeded') && (
                        <div className={`mt-3 p-2 border rounded text-sm ${
                          dealerOutstanding.status === 'exceeded'
                            ? 'bg-red-100 border-red-300 text-red-800'
                            : 'bg-yellow-100 border-yellow-300 text-yellow-800'
                        }`}>
                          ⚠️ {dealerOutstanding.status === 'exceeded'
                            ? 'Credit limit exceeded'
                            : 'Credit utilization warning'}: {formatFiniteNumber(dealerOutstanding.utilizationPercent)}% utilized
                        </div>
                      )}
                    </div>
                  )}

                  {/* Sales Order Selection */}
                  {selectedDealer && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Select Sales Order (Optional)
                      </label>
                      {salesOrders.length > 0 ? (
                        <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-300 rounded-lg p-3">
                          {salesOrders.map((order) => {
                            const isSelected = formData.salesOrderId === order._id;
                            return (
                              <div
                                key={order._id}
                                className={`flex items-center justify-between p-2 border rounded cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-blue-50 border-blue-500 shadow-sm'
                                    : 'border-gray-200 hover:bg-gray-50'
                                }`}
                                onClick={() => handleSalesOrderSelect(order._id)}
                              >
                                <div>
                                  <div className={`font-medium ${isSelected ? 'text-blue-700' : ''}`}>
                                    {order.orderNumber}
                                    {isSelected && (
                                      <span className="ml-2 text-xs bg-blue-500 text-white px-2 py-0.5 rounded">
                                        Selected
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-sm text-gray-600">
                                    {order.products.length} items • ₹{order.totalAmount?.toLocaleString()}
                                  </div>
                                </div>
                                <div className="text-sm text-gray-500">
                                  {new Date(order.orderDate).toLocaleDateString('en-GB')}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="border border-gray-300 rounded-lg p-4 text-center">
                          <div className="text-gray-500 text-sm">
                            No available sales orders found for this dealer.
                            <br />
                            <span className="text-xs text-gray-400 mt-1 block">
                              All delivered sales orders have already been invoiced.
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Customer Information */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Name
                      </label>
                      <input
                        type="text"
                        value={formData.customerInfo.name}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, name: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Phone
                      </label>
                      <input
                        type="text"
                        value={formData.customerInfo.phone}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, phone: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Email
                      </label>
                      <input
                        type="email"
                        value={formData.customerInfo.email}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, email: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer GST
                      </label>
                      <input
                        type="text"
                        value={formData.customerInfo.gst}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, gst: e.target.value }
                        }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Customer Address
                      </label>
                      <textarea
                        value={formData.customerInfo.address}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          customerInfo: { ...prev.customerInfo, address: e.target.value }
                        }))}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Items */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-lg font-medium text-gray-900">Invoice Items</h4>
                      <button
                        type="button"
                        onClick={addItem}
                        disabled={Boolean(formData.salesOrderId)}
                        title={formData.salesOrderId ? 'Linked Sales Order lines are immutable; sync or reprice the Sales Order instead.' : 'Add item'}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center disabled:bg-gray-400 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Item
                      </button>
                    </div>

                    {/* Warning for already invoiced products */}
                    {formData.dealerId && getAvailableProducts().length < products.length && (
                      <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <div className="flex">
                          <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                          </div>
                          <div className="ml-3">
                            <h3 className="text-sm font-medium text-yellow-800">Note</h3>
                            <div className="mt-2 text-sm text-yellow-700">
                              {products.length - getAvailableProducts().length} product(s) already invoiced for this dealer and cannot be selected again.
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-6">
                      {Object.entries(groupedItems).map(([key, group]) => (
                        <div key={key} className="border border-gray-300 rounded-lg overflow-hidden">
                          {/* Hierarchy Header */}
                          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3 border-b border-gray-300">
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-700">
                              <Package className="w-4 h-4 text-blue-600" />
                              <span className="text-blue-900">{group.brandName}</span>
                              <span className="text-gray-400">›</span>
                              <span className="text-indigo-900">{group.categoryName}</span>
                              <span className="text-gray-400">›</span>
                              <span className="text-purple-900">{group.subcategoryName}</span>
                              <span className="ml-auto text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded">
                                {group.items.length} {group.items.length === 1 ? 'product' : 'products'}
                              </span>
                            </div>
                          </div>

                          {/* Products in this group */}
                          <div className="divide-y divide-gray-200">
                            {group.items.map((item) => {
                              const itemIndex = formData.items.indexOf(item);
                              const itemPreview = calculateSequentialDiscountPreview(item);
                              const missingIncreaseReason = itemPreview.oneTimePriceIncreasePercentage > 0
                                && !String(item.oneTimePriceIncreaseReason || '').trim();
                              const overrideReadOnly = item.oneTimePriceIncreaseAboveMrpOverride === true
                                && !isSuperAdmin;
                              const itemAppliedDiscount = getLineAppliedDiscount(item);
                              const itemFamilyKey = getLineDiscountFamilyKey(item);
                              const historySubcategoryId = getLineSubcategoryId(item);
                              const historyCacheKey = historySubcategoryId && formData.dealerId
                                ? `${formData.dealerId}:${historySubcategoryId}`
                                : null;
                              const discountHistoryEntry = historyCacheKey ? discountHistoryByFamily[historyCacheKey] : null;
                              const promisedEffective = itemPreview.promisedEffectiveDiscountPercentage;
                              const promisedMrp = Number(item.mrp) || Number(item.unitPrice) || 0;
                              const promisedUnitPrice = calculatePromisedUnitPrice(promisedMrp, promisedEffective);
                              const sourceSalesOrderPromiseStage = getSourceSalesOrderPromiseStage(item);
                              const actualBelowPromise = promisedEffective !== null
                                && itemPreview.effectiveDiscountPercentage + 0.000001 < promisedEffective;
                              const unauthorizedSelectedLevels = (item.selectedDiscountLevels || [])
                                .filter(levelName => !allowedDiscountLevels.includes(levelName));
                              const configuredRateViolations = (item.selectedDiscountLevels || []).filter(levelName => {
                                const level = itemAppliedDiscount?.levels?.find(candidate => candidate.levelName === levelName);
                                const configured = Number(level?.discountPercentage ?? level?.ratePercentage ?? 0);
                                const actual = Number(normalizeDiscountRateMap(item.manualDiscountLevels)[levelName] ?? configured);
                                return !Number.isFinite(actual) || actual < 0 || actual > configured;
                              });
                              const selectedLevelStages = (item.selectedDiscountLevels || []).map(levelName => {
                                const level = itemAppliedDiscount?.levels?.find(candidate => candidate.levelName === levelName);
                                const configured = Number(level?.discountPercentage ?? level?.ratePercentage ?? 0) || 0;
                                const rate = Number(normalizeDiscountRateMap(item.manualDiscountLevels)[levelName] ?? configured) || 0;
                                return { levelName, rate };
                              });
                              const exceedsMasterCap = itemPreview.masterDiscountCap !== null
                                && itemPreview.effectiveDiscountPercentage > Number(itemPreview.masterDiscountCap);
                              const missingMasterCap = itemPreview.masterDiscountCap === null
                                && hasMappingDrivenInvoiceDiscount(item, itemPreview.effectiveDiscountPercentage);
                              const remainingEffectiveAllowance = itemPreview.masterDiscountCap === null
                                ? null
                                : Math.max(0, Number(itemPreview.masterDiscountCap) - itemPreview.effectiveDiscountPercentage);
                              return (
                                <div key={itemIndex} className="p-4 hover:bg-gray-50">
                                  <div className="grid grid-cols-12 gap-3 items-start">
                                    {/* Product Name - 3 cols */}
                                    <div className="col-span-3">
                                      <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Product
                                      </label>
                                      <div className="text-sm font-medium text-gray-900">{item.productName}</div>
                                      <div className="text-xs text-gray-500 mt-0.5">{item.productCode}</div>
                                    </div>

                                    {/* Quantity - 1 col */}
                                    <div className="col-span-1">
                                      <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Qty
                                      </label>
                                      <input
                                        type="number"
                                        min="1"
                                        value={item.quantity}
                                        onChange={(e) => handleItemChange(itemIndex, 'quantity', Number(e.target.value))}
                                        disabled={true}
                                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded bg-gray-100 cursor-not-allowed"
                                      />
                                      {item.unit && <div className="text-xs text-gray-500 mt-0.5">{item.unit}</div>}
                                      {item.alternateUnit && item.alternateUnitQuantity && item.quantity > 0 && (
                                        <div className="text-xs text-blue-600 mt-0.5 font-medium">
                                          = {(item.quantity / item.alternateUnitQuantity).toFixed(2)} {item.alternateUnit}
                                        </div>
                                      )}
                                    </div>

                                    {/* Unit Price - 1 col */}
                                    <div className="col-span-1">
                                      <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Price
                                      </label>
                                      <input
                                        type="number"
                                        value={item.unitPrice}
                                        disabled={true}
                                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded bg-gray-100 cursor-not-allowed"
                                      />
                                    </div>

                                    {/* Warehouse - 2 cols */}
                                    <div className="col-span-2">
                                      <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Warehouse
                                      </label>
                                      <SearchableDropdown
                                        options={warehouses}
                                        value={item.warehouse}
                                        onChange={(value) => handleItemChange(itemIndex, 'warehouse', value)}
                                        placeholder="Search..."
                                        searchValue={warehouseSearch}
                                        onSearchChange={setWarehouseSearch}
                                        showDropdown={showWarehouseDropdown}
                                        setShowDropdown={setShowWarehouseDropdown}
                                        disabled={true}
                                      />
                                    </div>

                                    {/* Direct Discount % - 1 col */}
                                    <div className="col-span-1">
                                      <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Direct %
                                      </label>
                                      <input
                                        type="number"
                                        value={item.baseDiscountPercentage || 0}
                                        disabled={true}
                                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded bg-green-50 text-green-700 font-medium cursor-not-allowed"
                                      />
                                    </div>

                                    {/* Dealer Extra % - 1 col */}
                                    <div className="col-span-1">
                                      <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Extra %
                                      </label>
                                      <input
                                        type="number"
                                        value={item.dealerExtraDiscount || 0}
                                        disabled={true}
                                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded bg-orange-50 text-orange-700 font-medium cursor-not-allowed"
                                      />
                                    </div>

                                    {/* Effective sequential discount - 1 col */}
                                    <div className="col-span-1">
                                      <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Effective %
                                      </label>
                                      <input
                                        type="number"
                                        value={itemPreview.effectiveDiscountPercentage.toFixed(2)}
                                        disabled={true}
                                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded bg-blue-50 text-blue-700 font-semibold cursor-not-allowed"
                                      />
                                    </div>

                                    {/* Delete Button - 1 col */}
                                    <div className="col-span-1 flex items-end">
                                      <button
                                        type="button"
                                        onClick={() => removeItem(itemIndex)}
                                        disabled={Boolean(formData.salesOrderId) || overrideReadOnly}
                                        title={formData.salesOrderId
                                          ? 'Linked Sales Order lines must be changed through partial dispatch and Sync.'
                                          : overrideReadOnly
                                            ? 'Only a Super Admin may remove a line with an active MRP override.'
                                            : 'Remove item'}
                                        className="w-full bg-red-600 text-white px-2 py-1.5 rounded hover:bg-red-700 flex items-center justify-center disabled:bg-gray-400 disabled:cursor-not-allowed"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>

                                  {/* Rare, invoice-only increase applied after every discount stage. */}
                                  <details
                                    defaultOpen={Number(item.oneTimePriceIncreasePercentage || 0) > 0}
                                    className="mt-3 rounded-lg border border-amber-300 bg-amber-50"
                                  >
                                    <summary className="cursor-pointer select-none px-3 py-2 text-xs font-semibold text-amber-900">
                                      Rare use: apply a one-time price increase after all discounts
                                    </summary>
                                    <div className="border-t border-amber-200 p-3">
                                      {isSuperAdmin ? (
                                        <label className="mb-3 flex items-start gap-2 rounded border border-red-300 bg-red-50 p-3 text-xs font-semibold text-red-900">
                                          <input
                                            type="checkbox"
                                            checked={item.oneTimePriceIncreaseAboveMrpOverride === true}
                                            onChange={(event) => handleItemChange(
                                              itemIndex,
                                              'oneTimePriceIncreaseAboveMrpOverride',
                                              event.target.checked
                                            )}
                                            className="mt-0.5 h-4 w-4 rounded border-red-400 text-red-600 focus:ring-red-500"
                                          />
                                          <span>
                                            Allow exceptional increase above MRP (no fixed percentage cap)
                                            <span className="mt-1 block font-normal text-red-700">This authorization is recorded against your Super Admin account. Enter carefully: the server will accept any non-negative percentage when enabled.</span>
                                          </span>
                                        </label>
                                      ) : item.oneTimePriceIncreaseAboveMrpOverride ? (
                                        <div className="mb-3 rounded border border-red-300 bg-red-50 p-3 text-xs font-semibold text-red-900">
                                          A Super Admin MRP override is already recorded on this line. The increase percentage is read-only; only a Super Admin may change or remove the override.
                                        </div>
                                      ) : null}
                                      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                                        <div>
                                          <label className="mb-1 block text-xs font-bold text-amber-900">
                                            One-time increase %
                                          </label>
                                          <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={item.oneTimePriceIncreasePercentage ?? 0}
                                            disabled={item.oneTimePriceIncreaseAboveMrpOverride === true && !isSuperAdmin}
                                            onChange={(event) => handleItemChange(
                                              itemIndex,
                                              'oneTimePriceIncreasePercentage',
                                              event.target.value === '' ? '' : Number(event.target.value)
                                            )}
                                            className="w-full rounded border border-amber-300 bg-white px-2 py-1.5 text-sm focus:ring-2 focus:ring-amber-500 disabled:cursor-not-allowed disabled:bg-gray-100"
                                          />
                                          <div className="mt-1 text-[10px] text-amber-800">
                                            {item.oneTimePriceIncreaseAboveMrpOverride
                                              ? 'No fixed percentage ceiling; Super Admin confirmation, reason, and audit are required.'
                                              : `Maximum without exceeding MRP: ${Number(itemPreview.maximumIncreasePercentage || 0).toFixed(2)}%.`}
                                          </div>
                                        </div>
                                        <div className="md:col-span-2">
                                          <label className="mb-1 block text-xs font-bold text-amber-900">
                                            Reason {itemPreview.oneTimePriceIncreasePercentage > 0 ? '(required)' : ''}
                                          </label>
                                          <input
                                            type="text"
                                            maxLength={500}
                                            value={item.oneTimePriceIncreaseReason || ''}
                                            disabled={overrideReadOnly}
                                            onChange={(event) => handleItemChange(
                                              itemIndex,
                                              'oneTimePriceIncreaseReason',
                                              event.target.value
                                            )}
                                            placeholder="Internal reason for this exceptional invoice price"
                                            aria-invalid={missingIncreaseReason}
                                            className={`w-full rounded bg-white px-2 py-1.5 text-sm focus:ring-2 disabled:cursor-not-allowed disabled:bg-gray-100 ${missingIncreaseReason
                                              ? 'border-2 border-red-500 focus:ring-red-500'
                                              : 'border border-amber-300 focus:ring-amber-500'}`}
                                          />
                                          {missingIncreaseReason && (
                                            <div className="mt-1 rounded border border-red-300 bg-red-50 px-2 py-1.5 text-xs font-semibold text-red-700">
                                              Please enter a reason for this price increase before saving.
                                            </div>
                                          )}
                                        </div>
                                      </div>

                                      <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                                        <div className="rounded border border-gray-200 bg-white p-2">
                                          <div className="text-gray-500">After existing discounts</div>
                                          <div className="font-bold text-gray-900">₹{itemPreview.priceBeforeIncrease.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                        </div>
                                        <div className="rounded border border-amber-200 bg-white p-2">
                                          <div className="text-amber-700">One-time increase</div>
                                          <div className="font-bold text-amber-900">+₹{itemPreview.oneTimePriceIncreaseAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                        </div>
                                        <div className="rounded border border-indigo-200 bg-white p-2">
                                          <div className="text-indigo-600">Final payable line amount</div>
                                          <div className="font-bold text-indigo-900">₹{itemPreview.total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                        </div>
                                      </div>
                                      <div className="mt-2 text-[10px] text-amber-800">
                                        The effective discount stays {itemPreview.effectiveDiscountPercentage.toFixed(2)}%. This exceptional increase applies only to this invoice and is not copied to Sales Order, Product Master, Dealer Pricing, or last-purchase discount history.
                                      </div>
                                      {itemPreview.increaseExceedsMrp
                                        && item.oneTimePriceIncreaseAboveMrpOverride && (
                                        <div className="mt-2 rounded border-2 border-red-400 bg-red-100 p-3 text-xs font-bold text-red-900">
                                          Super Admin MRP override will be used: final line amount exceeds MRP. There is no preset percentage ceiling, so verify the amount carefully before confirming.
                                        </div>
                                      )}
                                      {itemPreview.increaseExceedsAllowedMaximum && (
                                        <div className="mt-2 rounded border border-red-300 bg-red-100 p-2 text-xs font-semibold text-red-800">
                                          Final line amount exceeds MRP. A Super Admin must enable the exceptional override before saving.
                                        </div>
                                      )}
                                    </div>
                                  </details>

                                  {/* Promise, sequential outcome, policy/permission guidance and family history */}
                                  <div className={`mt-3 rounded-lg border p-3 ${actualBelowPromise ? 'bg-red-50 border-red-300' : 'bg-indigo-50 border-indigo-200'}`}>
                                    <div className={`grid grid-cols-1 gap-3 ${formData.salesOrderId ? 'md:grid-cols-5' : 'md:grid-cols-4'}`}>
                                      <div>
                                        <label className="block text-xs font-bold text-indigo-900 mb-1">
                                          {formData.salesOrderId ? 'Sales Order promised effective %' : 'Promised effective %'}
                                        </label>
                                        <input
                                          type="number"
                                          min="0"
                                          max="100"
                                          step="0.01"
                                          value={item.promisedEffectiveDiscountPercentage ?? ''}
                                          onChange={(event) => handlePromisedDiscountChange(itemIndex, event.target.value)}
                                          disabled={Boolean(formData.salesOrderId)}
                                          placeholder="No promise"
                                          className="w-full px-2 py-1.5 text-sm border border-indigo-300 rounded bg-white focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                        />
                                        <div className="text-[10px] text-gray-500 mt-1">
                                          {formData.salesOrderId
                                            ? 'Locked Sales Order reference; it never changes invoice calculations.'
                                            : 'Guidance only; it may exceed current permissions or caps.'}
                                        </div>
                                      </div>
                                      <div>
                                        <label className="block text-xs font-bold text-indigo-900 mb-1">
                                          {formData.salesOrderId ? 'Sales Order promised unit price (₹)' : 'Promised unit price (₹)'}
                                        </label>
                                        <input
                                          type="number"
                                          min="0"
                                          max={promisedMrp}
                                          step="0.01"
                                          value={promisedUnitPrice ?? ''}
                                          onChange={(event) => handlePromisedUnitPriceChange(itemIndex, event.target.value)}
                                          disabled={Boolean(formData.salesOrderId) || promisedMrp <= 0}
                                          placeholder="Price after promise"
                                          className="w-full px-2 py-1.5 text-sm border border-indigo-300 rounded bg-white focus:ring-2 focus:ring-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                        />
                                        <div className="text-[10px] text-gray-500 mt-1">MRP-derived reference only.</div>
                                      </div>
                                      {formData.salesOrderId && (
                                        <div className="rounded-md bg-violet-100 p-2 text-violet-900">
                                          <div className="text-xs font-medium">Sales Order additional promise stage %</div>
                                          <div className="text-xl font-bold">
                                            {sourceSalesOrderPromiseStage === null
                                              ? 'Not recorded'
                                              : `${sourceSalesOrderPromiseStage.toFixed(6).replace(/\.?0+$/, '')}%`}
                                          </div>
                                          <div className="text-[10px]">Original Sales Order reference only; it is not automatically applied to this invoice.</div>
                                        </div>
                                      )}
                                      <div className={`rounded-md p-2 ${actualBelowPromise ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                        <div className="text-xs font-medium">Actual effective %</div>
                                        <div className="text-xl font-bold">{itemPreview.effectiveDiscountPercentage.toFixed(2)}%</div>
                                        <div className="text-[10px]">Derived from sequential discount amount / gross.</div>
                                      </div>
                                      <div className="rounded-md p-2 bg-amber-100 text-amber-900">
                                        <div className="text-xs font-medium">Required next-stage %</div>
                                        <div className="text-xl font-bold">
                                          {itemPreview.requiredSequentialStageRatePercentage === null
                                            ? 'Not reachable'
                                            : `${itemPreview.requiredSequentialStageRatePercentage.toFixed(2)}%`}
                                        </div>
                                        <div className="text-[10px]">Additional sequential stage needed to meet the promise.</div>
                                      </div>
                                    </div>

                                    <div className="mt-3 rounded-md bg-white border border-indigo-100 p-3 text-xs">
                                      <div className="mb-2 font-semibold text-gray-800">Invoice line discount reference</div>
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1">
                                        <div>Direct %: <strong>{itemPreview.directDiscountPercentage.toFixed(2)}%</strong></div>
                                        <div>Dealer Extra %: <strong>{Number(item.dealerExtraDiscount || 0).toFixed(2)}%</strong></div>
                                        <div className="md:col-span-2">
                                          Selected level stages/rates: <strong>{selectedLevelStages.length
                                            ? selectedLevelStages.map(stage => `${stage.levelName} ${stage.rate.toFixed(2)}%`).join(' → ')
                                            : 'None'}</strong>
                                        </div>
                                        <div>Current Effective %: <strong>{itemPreview.effectiveDiscountPercentage.toFixed(2)}%</strong></div>
                                        <div>Mapping Master Cap %: <strong>{itemPreview.masterDiscountCap === null ? 'Not configured' : `${Number(itemPreview.masterDiscountCap).toFixed(2)}%`}</strong></div>
                                        <div className="md:col-span-2">Remaining Effective Allowance: <strong>{remainingEffectiveAllowance === null ? 'Unavailable without a master cap' : `${remainingEffectiveAllowance.toFixed(2)}%`}</strong></div>
                                        <div className="md:col-span-2">Discount family: <strong className="break-all">{itemFamilyKey || 'Unavailable'}</strong></div>
                                      </div>
                                    </div>

                                    <div className="mt-3 text-xs">
                                      <span className="font-semibold text-gray-700">My allowed level names: </span>
                                      <span className="text-gray-600">{allowedDiscountLevels.length > 0 ? allowedDiscountLevels.join(', ') : 'None assigned'}</span>
                                    </div>

                                    {actualBelowPromise && (
                                      <div className="mt-2 text-sm font-semibold text-red-700">
                                        Actual effective discount is {(promisedEffective - itemPreview.effectiveDiscountPercentage).toFixed(2)} percentage points below the promise.
                                      </div>
                                    )}
                                    {(unauthorizedSelectedLevels.length > 0 || configuredRateViolations.length > 0 || exceedsMasterCap || missingMasterCap) && (
                                      <div className="mt-2 p-2 bg-red-100 border border-red-200 rounded text-xs text-red-800 space-y-1">
                                        <div className="font-semibold">Discount policy issue:</div>
                                        {unauthorizedSelectedLevels.length > 0 && <div>Not allowed level(s): {unauthorizedSelectedLevels.join(', ')}</div>}
                                        {configuredRateViolations.length > 0 && <div>Rate exceeds configured level maximum: {configuredRateViolations.join(', ')}</div>}
                                        {missingMasterCap && <div>This mapping-driven discounted line has no Master Effective Discount Cap and cannot be submitted.</div>}
                                        {exceedsMasterCap && <div>Effective discount exceeds the configured {itemPreview.masterDiscountCap}% master cap.</div>}
                                      </div>
                                    )}

                                    <div className="mt-3 pt-2 border-t border-indigo-200 text-xs">
                                      <div className="flex items-center justify-between gap-2 mb-1">
                                        <div className="font-semibold text-gray-700">Last finalized dealer + base-subcategory history</div>
                                        {historySubcategoryId && (
                                          <button
                                            type="button"
                                            onClick={() => refreshDealerFamilyHistory(formData.dealerId, historySubcategoryId)}
                                            disabled={discountHistoryEntry?.loading}
                                            className="rounded border border-indigo-300 bg-white px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                                          >
                                            {discountHistoryEntry?.error ? 'Retry' : 'Refresh'}
                                          </button>
                                        )}
                                      </div>
                                      {!historySubcategoryId ? (
                                        <div className="text-gray-500">No history: base subcategory is unavailable for this line.</div>
                                      ) : discountHistoryEntry?.loading ? (
                                        <div className="text-indigo-600">Loading history…</div>
                                      ) : discountHistoryEntry?.error ? (
                                        <div className="text-red-600">{discountHistoryEntry.error}</div>
                                      ) : discountHistoryEntry?.history ? (
                                        <div className="bg-white border border-indigo-100 rounded p-2">
                                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-gray-600">
                                            <span>Source: <strong>{discountHistoryEntry.history.source === 'dealer_invoice' ? 'Dealer invoice' : 'Sales order'}</strong></span>
                                            <span>Reference: <strong>{discountHistoryEntry.history.reference || '—'}</strong></span>
                                            <span>Date: <strong>{discountHistoryEntry.history.date ? new Date(discountHistoryEntry.history.date).toLocaleDateString('en-IN') : '—'}</strong></span>
                                          </div>
                                          <div className="mt-1 space-y-1">
                                            {(discountHistoryEntry.history.lines || []).map((historyLine, historyIndex) => (
                                              <div key={`${historyLine.productCode || historyIndex}-${historyIndex}`} className="flex flex-wrap gap-x-4 text-gray-700">
                                                <span>{historyLine.productName || historyLine.productCode || `Line ${historyIndex + 1}`}</span>
                                                <span>Effective: <strong>{Number(historyLine.effectiveDiscountPercentage || 0).toFixed(2)}%</strong></span>
                                                <span>Promised: <strong>{historyLine.promisedEffectiveDiscountPercentage === null || historyLine.promisedEffectiveDiscountPercentage === undefined ? 'None' : `${Number(historyLine.promisedEffectiveDiscountPercentage).toFixed(2)}%`}</strong></span>
                                              </div>
                                            ))}
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="text-gray-500">No finalized invoice or eligible Sales Order history for this dealer and subcategory.</div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Applied Discounts Display - Enhanced */}
                                  {itemAppliedDiscount && (
                                    <div className="mt-3 p-3 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg">
                                      <div className="flex items-center justify-between mb-2">
                                        <div className="text-xs font-medium text-green-800">🎁 Applied Discounts:</div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            // Show detailed discount modal
                                            const modal = document.createElement('div');
                                            modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50';
                                            modal.innerHTML = `
                                              <div class="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
                                                <div class="p-6">
                                                  <div class="flex items-center justify-between mb-4">
                                                    <h3 class="text-lg font-semibold text-gray-900">Discount Details - ${item.productName}</h3>
                                                    <button onclick="this.closest('.fixed').remove()" class="text-gray-400 hover:text-gray-600">
                                                      <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                                                      </svg>
                                                    </button>
                                                  </div>

                                                  <div class="space-y-4">
                                                    ${(() => {
                                                      const discount = itemAppliedDiscount;
                                                      const directDiscount = itemPreview.directDiscountPercentage;
                                                      const dealerExtra = Number(item.dealerExtraDiscount) || 0;
                                                      const selectedLevels = item.selectedDiscountLevels || [];
                                                      const manualLevels = normalizeDiscountRateMap(item.manualDiscountLevels);

                                                      let html = '<div class="bg-gray-50 p-4 rounded-lg">';
                                                      html += '<h4 class="font-medium text-gray-900 mb-3">Discount Breakdown</h4>';

                                                      // Direct Discount
                                                      if (directDiscount > 0) {
                                                        html += `
                                                          <div class="flex justify-between py-2 border-b border-gray-200">
                                                            <span class="text-gray-700">Direct Discount:</span>
                                                            <span class="font-semibold text-green-600">${directDiscount}%</span>
                                                          </div>
                                                        `;
                                                      }

                                                      // Level Discounts
                                                      if (selectedLevels.length > 0) {
                                                        html += '<div class="mt-3"><div class="text-sm font-medium text-gray-700 mb-2">Level-Based Discounts:</div>';
                                                        selectedLevels.forEach(levelName => {
                                                          const level = discount.levels?.find(l => l.levelName === levelName);
                                                          const manualPercentage = manualLevels[levelName];
                                                          const percentage = manualPercentage !== undefined ? manualPercentage : (level?.discountPercentage || 0);
                                                          html += `
                                                            <div class="flex justify-between py-2 pl-4 border-b border-gray-200">
                                                              <span class="text-gray-600">${levelName}:</span>
                                                              <span class="font-semibold text-blue-600">${percentage}%${manualPercentage !== undefined ? ' (manual)' : ''}</span>
                                                            </div>
                                                          `;
                                                        });
                                                        html += '</div>';
                                                      }

                                                      // Dealer Extra
                                                      if (dealerExtra > 0) {
                                                        html += `
                                                          <div class="flex justify-between py-2 border-b border-gray-200">
                                                            <span class="text-gray-700">Dealer Extra Discount:</span>
                                                            <span class="font-semibold text-orange-600">${dealerExtra}%</span>
                                                          </div>
                                                        `;
                                                      }

                                                      // Effective sequential result (not an additive sum of stage rates).
                                                      html += `
                                                        <div class="flex justify-between py-3 mt-3 border-t-2 border-gray-300">
                                                          <span class="text-gray-900 font-semibold">Effective Sequential Discount:</span>
                                                          <span class="font-bold text-lg text-indigo-600">${itemPreview.effectiveDiscountPercentage.toFixed(2)}%</span>
                                                        </div>
                                                      `;

                                                      html += '</div>';
                                                      return html;
                                                    })()}

                                                    <div class="bg-blue-50 p-4 rounded-lg">
                                                      <h4 class="font-medium text-gray-900 mb-2">Discount Rules</h4>
                                                      <ul class="text-sm text-gray-700 space-y-1">
                                                        <li>• Direct, selected levels, and dealer extra are all included in the master effective cap</li>
                                                        <li>• Mapping Master Cap: ${itemPreview.masterDiscountCap === null ? 'Not configured' : `${itemPreview.masterDiscountCap}%`}</li>
                                                        <li>• Effective discount is calculated sequentially: Direct → Levels → Dealer Extra</li>
                                                      </ul>
                                                    </div>
                                                  </div>

                                                  <div class="mt-6 flex justify-end">
                                                    <button onclick="this.closest('.fixed').remove()" class="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700">
                                                      Close
                                                    </button>
                                                  </div>
                                                </div>
                                              </div>
                                            `;
                                            document.body.appendChild(modal);
                                          }}
                                          className="flex items-center space-x-1 px-2 py-1 bg-white border border-green-300 rounded hover:bg-green-50 transition-colors"
                                        >
                                          <svg className="h-4 w-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                          </svg>
                                          <span className="text-xs text-green-700 font-medium">View Details</span>
                                        </button>
                                      </div>
                                      <div className="space-y-1">
                                        {(() => {
                                          const discount = itemAppliedDiscount;
                                          const directDiscount = itemPreview.directDiscountPercentage;
                                          const dealerExtra = Number(item.dealerExtraDiscount) || 0;
                                          const selectedLevels = item.selectedDiscountLevels || [];
                                          const manualLevels = normalizeDiscountRateMap(item.manualDiscountLevels);

                                          return (
                                            <>
                                              {directDiscount > 0 && (
                                                <div className="flex items-center justify-between text-xs">
                                                  <span className="text-green-700">• Direct Discount:</span>
                                                  <span className="font-semibold text-green-800">{directDiscount}%</span>
                                                </div>
                                              )}
                                              {selectedLevels.map(levelName => {
                                                const level = discount.levels?.find(l => l.levelName === levelName);
                                                const manualPercentage = manualLevels[levelName];
                                                const percentage = manualPercentage !== undefined ? manualPercentage : (level?.discountPercentage || 0);
                                                return (
                                                  <div key={levelName} className="flex items-center justify-between text-xs">
                                                    <span className="text-blue-700">• {levelName}:</span>
                                                    <span className="font-semibold text-blue-800">{percentage}%{manualPercentage !== undefined ? ' *' : ''}</span>
                                                  </div>
                                                );
                                              })}
                                              {dealerExtra > 0 && (
                                                <div className="flex items-center justify-between text-xs">
                                                  <span className="text-orange-700">• Dealer Extra:</span>
                                                  <span className="font-semibold text-orange-800">{dealerExtra}%</span>
                                                </div>
                                              )}
                                              {selectedLevels.some(levelName => manualLevels[levelName] !== undefined) && (
                                                <div className="text-xs text-gray-500 mt-1 italic">* Manual percentage</div>
                                              )}
                                            </>
                                          );
                                        })()}
                                      </div>
                                    </div>
                                  )}

                                  {/* Enhanced Level Selection with Multiple Selection Support */}
                                  {item.appliedDiscounts.some(d => d.discountType === 'level_based' || d.discountType === 'both') && (
                                    <div className="mt-3">
                                      <div className="flex items-center justify-between mb-2">
                                        <label className="block text-sm font-medium text-gray-700">
                                          Select Discount Levels (Multiple Selection Allowed)
                                    </label>
                                  </div>

                                  {/* Available Levels with Manual Input */}
                                  <div className="space-y-2 mb-3">
                                    {/* No Discount Levels Message */}
                                    {allowedDiscountLevels.length === 0 && (
                                      <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                                        <div className="flex items-start space-x-2">
                                          <svg className="h-5 w-5 text-yellow-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                          </svg>
                                          <div>
                                            <p className="text-sm font-medium text-yellow-800">No Discount Levels Assigned</p>
                                            <p className="text-xs text-yellow-700 mt-1">
                                              You don't have permission to apply any discount levels. Please contact your administrator to assign discount levels to your account.
                                            </p>
                                          </div>
                                        </div>
                                      </div>
                                    )}

                                    {/* Copy only selected invoice level rates across the exact discount family. */}
                                    {(item.selectedDiscountLevels || []).length > 0 && (
                                      <div className="mb-3 p-2 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg">
                                        <button
                                          type="button"
                                          disabled={overrideReadOnly}
                                          onClick={() => handleBulkApplyLevelDiscounts(itemIndex)}
                                          className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors duration-200 shadow-sm hover:shadow-md disabled:cursor-not-allowed disabled:bg-gray-400"
                                        >
                                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                          </svg>
                                          <span>Apply Levels to Exact Family</span>
                                        </button>
                                        <p className="text-xs text-blue-600 mt-1 text-center">
                                          Copies only selected level names and entered percentages to compatible products in the same canonical base subcategory
                                        </p>
                                      </div>
                                    )}

                                    {item.appliedDiscounts
                                      .find(d => d.discountType === 'level_based' || d.discountType === 'both')
                                      ?.levels?.filter(level => allowedDiscountLevels.includes(level.levelName))
                                      .map(level => (
                                        <div key={level.levelName} className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                                          <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center space-x-3">
                                              <input
                                                type="checkbox"
                                                id={`level-${itemIndex}-${level.levelName}`}
                                                checked={(item.selectedDiscountLevels || []).includes(level.levelName)}
                                                disabled={overrideReadOnly}
                                                onChange={() => handleMultipleLevelToggle(itemIndex, level.levelName)}
                                                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:cursor-not-allowed disabled:opacity-60"
                                              />
                                              <label
                                                htmlFor={`level-${itemIndex}-${level.levelName}`}
                                                className="text-sm font-medium text-gray-700 cursor-pointer"
                                              >
                                                {level.levelName}
                                              </label>
                                            </div>
                                          </div>

                                          {/* Manual Input Field - Only show when level is selected */}
                                          {(item.selectedDiscountLevels || []).includes(level.levelName) && (
                                            <div className="mt-2 flex items-center space-x-2">
                                              <label className="text-xs text-gray-600 min-w-0 flex-shrink-0">
                                                Enter %:
                                              </label>
                                              <div className="relative flex-1 max-w-24">
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  placeholder="0"
                                                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                                                  value={item.manualDiscountLevels?.[level.levelName] ?? ''}
                                                  disabled={overrideReadOnly}
                                                  onChange={(e) => handleManualDiscountChange(itemIndex, level.levelName, e.target.value, level.discountPercentage)}
                                                />
                                                <span className="absolute right-2 top-1 text-xs text-gray-400">%</span>
                                              </div>
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                  </div>

                                  {/* Selected Levels Summary */}
                                  {(item.selectedDiscountLevels || []).length > 0 && (
                                    <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                                      <div className="text-xs font-medium text-green-800 mb-2">✓ Selected Levels:</div>
                                      <div className="flex flex-wrap gap-2">
                                        {(item.selectedDiscountLevels || []).map(levelName => {
                                          const level = item.appliedDiscounts
                                            .find(d => d.discountType === 'level_based' || d.discountType === 'both')
                                            ?.levels?.find(l => l.levelName === levelName);
                                          const manualPercentage = item.manualDiscountLevels?.[levelName];
                                          const displayPercentage = manualPercentage !== undefined ? manualPercentage : (level?.discountPercentage || 0);
                                          return (
                                            <span key={levelName} className="inline-flex items-center px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs">
                                              {levelName}: {displayPercentage}%
                                              {manualPercentage !== undefined && manualPercentage !== level?.discountPercentage && (
                                                <span className="ml-1 text-green-600 font-bold">*</span>
                                              )}
                                              <button
                                                type="button"
                                                disabled={overrideReadOnly}
                                                onClick={() => handleMultipleLevelToggle(itemIndex, levelName)}
                                                className="ml-1 text-green-600 hover:text-green-800 disabled:cursor-not-allowed disabled:opacity-50"
                                              >
                                                ×
                                              </button>
                                            </span>
                                          );
                                        })}
                                      </div>
                                      {(item.selectedDiscountLevels || []).some(levelName => {
                                        const level = item.appliedDiscounts
                                          .find(d => d.discountType === 'level_based' || d.discountType === 'both')
                                          ?.levels?.find(l => l.levelName === levelName);
                                        const manualPercentage = item.manualDiscountLevels?.[levelName];
                                        return manualPercentage !== undefined && manualPercentage !== level?.discountPercentage;
                                      }) && (
                                        <div className="text-xs text-green-600 mt-1">
                                          * Manual percentage entered
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Discount Breakdown */}
                                  <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                                    <div className="text-xs font-medium text-blue-800 mb-2">💰 Discount Breakdown:</div>
                                    <div className="space-y-1 text-sm">
                                      {/* Direct Discount */}
                                      {item.appliedDiscounts.some(d => d.discountType === 'both') && (
                                        <div className="flex justify-between">
                                          <span className="text-blue-700">Direct Discount:</span>
                                          <span className="font-medium">
                                            {item.appliedDiscounts.find(d => d.discountType === 'both')?.directDiscountPercentage || 0}%
                                          </span>
                                        </div>
                                      )}

                                      {/* Level Discounts */}
                                      {(item.selectedDiscountLevels || []).map(levelName => {
                                        const level = item.appliedDiscounts
                                          .find(d => d.discountType === 'level_based' || d.discountType === 'both')
                                          ?.levels?.find(l => l.levelName === levelName);
                                        const manualPercentage = item.manualDiscountLevels?.[levelName];
                                        const displayPercentage = manualPercentage !== undefined ? manualPercentage : (level?.discountPercentage || 0);
                                        return (
                                          <div key={levelName} className="flex justify-between">
                                            <span className="text-blue-700">
                                              {levelName}
                                              {manualPercentage !== undefined && manualPercentage !== level?.discountPercentage && (
                                                <span className="text-green-600 ml-1">*</span>
                                              )}:
                                            </span>
                                            <span className="font-medium">{displayPercentage}%</span>
                                          </div>
                                        );
                                      })}

                                      {/* Dealer Extra Discount */}
                                      {item.dealerExtraDiscount > 0 && (
                                        <div className="flex justify-between border-t border-blue-300 pt-1">
                                          <span className="text-purple-700">Dealer Extra:</span>
                                          <span className="font-medium">{item.dealerExtraDiscount}%</span>
                                        </div>
                                      )}

                                      {/* Effective sequential outcome */}
                                      <div className="flex justify-between border-t border-blue-300 pt-1 font-bold">
                                        <span className="text-blue-900">Effective Sequential Discount:</span>
                                        <span className="text-blue-900">
                                          {itemPreview.effectiveDiscountPercentage.toFixed(2)}%
                                        </span>
                                      </div>

                                      {exceedsMasterCap && (
                                        <div className="text-xs text-red-600 mt-1">
                                          Effective discount exceeds the {itemPreview.masterDiscountCap}% master cap; reduce actual discount stages before submitting.
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* Clear All Button */}
                                  {(item.selectedDiscountLevels || []).length > 0 && (
                                    <div className="mt-2">
                                      <button
                                        type="button"
                                        onClick={() => handleDiscountLevelChange(itemIndex, '', false)}
                                        className="text-xs text-red-600 hover:text-red-800 underline"
                                      >
                                        Clear all level discounts
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Item Details */}
                              <div className="mt-3 grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                                <div>
                                  <span className="text-gray-600">HSN Code:</span>
                                  <span className="ml-2 font-medium">{item.HSNCode}</span>
                                </div>
                                <div>
                                  <span className="text-gray-600">GST:</span>
                                  <span className="ml-2 font-medium">{item.gst}%</span>
                                </div>
                                <div>
                                  <span className="text-gray-600">Effective Discount:</span>
                                  <span className="ml-2 font-medium text-green-600">
                                    {itemPreview.effectiveDiscountPercentage.toFixed(2)}%
                                    {(item.selectedDiscountLevels || []).length > 0 && (
                                      <span className="text-xs ml-1">({(item.selectedDiscountLevels || []).join(', ')})</span>
                                    )}
                                    {' = '}₹{itemPreview.discountAmount.toLocaleString()}
                                    {(actualBelowPromise || exceedsMasterCap) && (
                                      <span className="text-xs text-orange-600 ml-1">⚠️</span>
                                    )}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-gray-600">Points:</span>
                                  <span className="ml-2 font-medium">{item.pointsEarned}</span>
                                </div>
                                <div>
                                  <span className="text-gray-600">Total:</span>
                                  <span className="ml-2 font-medium">₹{calculateItemTotal(item).total.toLocaleString()}</span>
                                </div>
                              </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Service Charges Section */}
                  <div className="bg-white rounded-lg border border-gray-200 p-4">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-800">Service Charges</h3>
                      <button
                        type="button"
                        onClick={handleAddServiceCharge}
                        className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center text-sm transition-colors"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Service Charge
                      </button>
                    </div>

                    {formData.serviceCharges.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>No service charges added yet</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {formData.serviceCharges.map((charge, index) => (
                          <div key={index} className="bg-gray-50 rounded-lg border border-gray-200 p-4">
                            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                              {/* Service Charge Dropdown */}
                              <div className="md:col-span-2">
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Service Charge
                                </label>
                                <select
                                  value={charge.serviceChargeId}
                                  onChange={(e) => handleServiceChargeChange(index, 'serviceChargeId', e.target.value)}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                                >
                                  <option value="">Select Service Charge</option>
                                  {serviceCharges.map(sc => (
                                    <option key={sc._id} value={sc._id}>
                                      {sc.chargeName} - {sc.sacCode} {sc.taxApplicable ? `(${sc.taxRate}% GST)` : '(No Tax)'}
                                    </option>
                                  ))}
                                </select>
                                {charge.description && (
                                  <p className="text-xs text-gray-500 mt-1">{charge.description}</p>
                                )}
                              </div>

                              {/* Amount */}
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Amount (₹)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={charge.amount}
                                  onChange={(e) => handleServiceChargeChange(index, 'amount', Number(e.target.value))}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                                  placeholder="0.00"
                                />
                              </div>

                              {/* Tax Amount */}
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                  Tax Amount
                                </label>
                                <div className="px-3 py-2 bg-gray-100 border border-gray-300 rounded-lg text-sm text-gray-700">
                                  ₹{(charge.taxAmount || 0).toFixed(2)}
                                  {charge.taxApplicable && (
                                    <div className="text-xs text-gray-500 mt-0.5">
                                      CGST: ₹{(charge.cgst || 0).toFixed(2)} | SGST: ₹{(charge.sgst || 0).toFixed(2)}
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Total */}
                              <div className="flex items-end gap-2">
                                <div className="flex-1">
                                  <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Total Amount
                                  </label>
                                  <div className="px-3 py-2 bg-purple-50 border border-purple-300 rounded-lg text-sm font-semibold text-purple-900">
                                    ₹{(charge.totalAmount || 0).toFixed(2)}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveServiceCharge(index)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Remove Service Charge"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Totals */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-sm">
                      <div>
                        <span className="text-gray-600">Subtotal:</span>
                        <div className="font-medium">₹{totals.subtotal.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">Discount:</span>
                        <div className="font-medium">₹{totals.totalDiscount.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">One-time Increase:</span>
                        <div className="font-medium text-amber-700">₹{totals.totalIncrease.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">GST:</span>
                        <div className="font-medium">₹{totals.totalGst.toLocaleString()}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">Total Points:</span>
                        <div className="font-medium">{totals.totalPoints}</div>
                      </div>
                      <div>
                        <span className="text-gray-600">Product Total:</span>
                        <div className="font-medium">₹{(totals.totalAmount - (totals.serviceChargesTotal || 0)).toLocaleString()}</div>
                      </div>
                    </div>
                    {formData.serviceCharges.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-gray-300">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <span className="text-purple-600">Service Charges:</span>
                            <div className="font-medium">₹{(totals.serviceChargesSubtotal || 0).toLocaleString()}</div>
                          </div>
                          <div>
                            <span className="text-purple-600">Service Tax:</span>
                            <div className="font-medium">₹{(totals.serviceChargesTax || 0).toLocaleString()}</div>
                          </div>
                          <div>
                            <span className="text-purple-600">Service Total:</span>
                            <div className="font-medium">₹{(totals.serviceChargesTotal || 0).toLocaleString()}</div>
                          </div>
                          <div>
                            <span className="text-gray-800 font-semibold">Grand Total:</span>
                            <div className="font-bold text-lg text-indigo-700">₹{totals.totalAmount.toLocaleString()}</div>
                          </div>
                        </div>
                      </div>
                    )}
                    {formData.serviceCharges.length === 0 && (
                      <div className="mt-2 text-right">
                        <span className="text-gray-800 font-semibold">Grand Total: </span>
                        <span className="font-bold text-lg text-indigo-700">₹{totals.totalAmount.toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  {/* Remarks */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Remarks
                      </label>
                      <textarea
                        value={formData.remarks}
                        onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Internal Notes
                      </label>
                      <textarea
                        value={formData.internalNotes}
                        onChange={(e) => setFormData(prev => ({ ...prev, internalNotes: e.target.value }))}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Form Actions */}
                  <div className="flex items-center justify-between pt-6 border-t border-gray-200">
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setShowPrintSettingsModal(true)}
                        className="px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 flex items-center transition-colors"
                      >
                        <Settings className="w-4 h-4 mr-2" />
                        Print Settings
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowLivePreview(!showLivePreview)}
                        className="px-4 py-2 border border-gray-600 text-gray-700 rounded-lg hover:bg-gray-50 flex items-center transition-colors"
                      >
                        {showLivePreview ? (
                          <>
                            <EyeOff className="w-4 h-4 mr-2" />
                            Hide Preview
                          </>
                        ) : (
                          <>
                            <Eye className="w-4 h-4 mr-2" />
                            Show Preview
                          </>
                        )}
                      </button>
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setShowModal(false);
                          resetForm();
                          setEditingInvoice(null);
                        }}
                        className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={loading || formData.items.length === 0 || (editingInvoice ? !canUpdateInvoice : !canCreateInvoice)}
                        className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                      >
                        {loading ? (
                          <>
                            <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                            {editingInvoice ? 'Updating...' : 'Creating...'}
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4 mr-2" />
                            {editingInvoice ? 'Update Invoice' : 'Create Invoice'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>

                {/* Live Preview Section */}
                {showLivePreview && (
                  <div className="mt-6 border-t-2 border-gray-300 pt-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                        <Eye className="w-5 h-5 mr-2 text-blue-600" />
                        Live Invoice Preview
                      </h3>
                      <span className="text-sm text-gray-500">
                        This is how your invoice will look when printed
                      </span>
                    </div>
                    <div className="bg-gray-100 p-6 rounded-lg overflow-auto max-h-[600px]">
                      <InvoiceLivePreview
                        formData={formData}
                        printSettings={invoicePrintSettings}
                        dealers={dealers}
                        products={products}
                        categories={categories}
                        subcategories={subcategories}
                        brands={brands}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Print Preview Modal */}
        {showPrintPreview && printInvoice && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-stretch no-print">
            {/* ── Left: Settings Panel ── */}
            <div className="w-80 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col shadow-xl overflow-hidden">
              {/* Settings header */}
              <div className="bg-gradient-to-r from-gray-800 to-gray-900 px-4 py-3 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2 text-white">
                  <Settings className="w-4 h-4" />
                  <span className="font-semibold text-sm">Print Settings</span>
                </div>
                <button onClick={() => setShowPrintPreview(false)} className="text-gray-400 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Settings body */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {/* Page setup */}
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Page Setup</div>
                  <div className="space-y-2">
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Layout</label>
                      <select
                        value={printSettings.layout}
                        onChange={(e) => handlePrintSettingsChange('layout', e.target.value)}
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="portrait">Portrait</option>
                        <option value="landscape">Landscape</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Paper Size</label>
                      <select
                        value={invoicePrintSettings.paperSize || 'A4'}
                        onChange={(e) => setInvoicePrintSettings(prev => ({ ...prev, paperSize: e.target.value }))}
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="A4">A4</option>
                        <option value="A5">A5</option>
                        <option value="Letter">Letter</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-600 mb-1">Font Size</label>
                      <select
                        value={invoicePrintSettings.fontSize || 'medium'}
                        onChange={(e) => setInvoicePrintSettings(prev => ({ ...prev, fontSize: e.target.value }))}
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="small">Small</option>
                        <option value="medium">Medium</option>
                        <option value="large">Large</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Company info */}
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Company Info</div>
                  <div className="space-y-1.5">
                    {[
                      { key: 'showCompanyLogo', label: 'Company Logo' },
                      { key: 'showCompanyName', label: 'Company Name' },
                      { key: 'showCompanyAddress', label: 'Company Address' },
                      { key: 'showCompanyPhone', label: 'Company Phone' },
                      { key: 'showCompanyGST', label: 'Company GST' },
                    ].map(({ key, label }) => (
                      <label key={key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={invoicePrintSettings[key] !== false}
                          onChange={() => setInvoicePrintSettings(prev => ({ ...prev, [key]: !prev[key] }))}
                          className="rounded text-blue-600"
                        />
                        <span className="text-sm text-gray-700">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Customer info */}
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Customer Info</div>
                  <div className="space-y-1.5">
                    {[
                      { key: 'showCustomerName', label: 'Customer Name' },
                      { key: 'showCustomerAddress', label: 'Customer Address' },
                      { key: 'showCustomerPhone', label: 'Customer Phone' },
                      { key: 'showCustomerGST', label: 'Customer GST' },
                    ].map(({ key, label }) => (
                      <label key={key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={invoicePrintSettings[key] !== false}
                          onChange={() => setInvoicePrintSettings(prev => ({ ...prev, [key]: !prev[key] }))}
                          className="rounded text-blue-600"
                        />
                        <span className="text-sm text-gray-700">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Product columns */}
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Product Columns</div>
                  <div className="space-y-1.5">
                    {[
                      { key: 'showSerialNumber', label: 'Sr. No.' },
                      { key: 'showProductCode', label: 'Product Code' },
                      { key: 'showHSNCode', label: 'HSN Code' },
                      { key: 'showUnit', label: 'Unit' },
                      { key: 'showAlternateUnit', label: 'Alternate Unit' },
                      { key: 'showBrand', label: 'Brand' },
                      { key: 'showCategory', label: 'Category' },
                      { key: 'showDescription', label: 'Description' },
                      { key: 'showQuantity', label: 'Quantity' },
                      { key: 'showRate', label: 'Rate' },
                      { key: 'showInternalRate', label: 'Internal Rate' },
                      { key: 'showDiscount', label: 'Discount' },
                      { key: 'showGST', label: 'GST %' },
                      { key: 'showGSTAmount', label: 'GST Amount' },
                      { key: 'showAmount', label: 'Amount' },
                    ].map(({ key, label }) => (
                      <label key={key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={invoicePrintSettings[key] !== false}
                          onChange={() => setInvoicePrintSettings(prev => ({ ...prev, [key]: !prev[key] }))}
                          className="rounded text-blue-600"
                        />
                        <span className="text-sm text-gray-700">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Footer options */}
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Footer</div>
                  <div className="space-y-1.5">
                    {[
                      { key: 'showTotals', label: 'Totals Summary' },
                      { key: 'showGSTSummary', label: 'GST Summary' },
                      { key: 'showBankDetails', label: 'Bank Details' },
                      { key: 'showTermsConditions', label: 'Terms & Conditions' },
                      { key: 'showSignature', label: 'Signature Block' },
                      { key: 'showPoints', label: 'Points Earned' },
                    ].map(({ key, label }) => (
                      <label key={key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={invoicePrintSettings[key] !== false}
                          onChange={() => setInvoicePrintSettings(prev => ({ ...prev, [key]: !prev[key] }))}
                          className="rounded text-blue-600"
                        />
                        <span className="text-sm text-gray-700">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Advanced settings via full modal */}
                <button
                  type="button"
                  onClick={() => setShowPrintSettingsModal(true)}
                  className="w-full px-3 py-2 text-sm border border-blue-300 text-blue-600 rounded-lg hover:bg-blue-50 flex items-center justify-center gap-2 transition-colors"
                >
                  <Settings className="w-4 h-4" />
                  Advanced Settings & Templates
                </button>
              </div>

              {/* Print button */}
              <div className="flex-shrink-0 border-t p-4">
                <button
                  onClick={handlePrintAction}
                  className="w-full bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 font-medium transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Print Invoice
                </button>
              </div>
            </div>

            {/* ── Right: Live Preview ── */}
            <div className="flex-1 bg-gray-200 overflow-y-auto flex flex-col">
              {/* Preview header */}
              <div className="bg-gray-700 px-4 py-2.5 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2 text-gray-300 text-sm">
                  <Eye className="w-4 h-4" />
                  <span>Preview — {printInvoice.isDraft || printInvoice.status === 'Draft' ? 'DRAFT' : printInvoice.invoiceNumber}</span>
                  {(printInvoice.isDeleted) && <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">CANCELLED</span>}
                  {(printInvoice.isDraft || printInvoice.status === 'Draft') && <span className="bg-yellow-500 text-white text-xs px-2 py-0.5 rounded-full">DRAFT</span>}
                </div>
                <button onClick={() => setShowPrintPreview(false)} className="text-gray-400 hover:text-white transition-colors text-sm flex items-center gap-1">
                  <X className="w-4 h-4" /> Close
                </button>
              </div>

              {/* Preview content */}
              <div className="flex-1 p-6 flex justify-center">
                <div ref={printRef} id="print-content" className="relative bg-white shadow-lg w-full max-w-3xl" style={{ minHeight: '297mm' }}>
                  {printInvoice.isDeleted && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                      <div className="transform -rotate-45 text-red-500 opacity-20 text-9xl font-bold border-8 border-red-500 px-20 py-10">CANCELLED</div>
                    </div>
                  )}
                  {(printInvoice.isDraft || printInvoice.status === 'Draft') && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                      <div className="transform -rotate-45 text-yellow-500 opacity-20 text-9xl font-bold border-8 border-yellow-500 px-20 py-10">DRAFT</div>
                    </div>
                  )}
                  <InvoiceLivePreview
                    formData={{
                      dealerId: printInvoice.dealerId,
                      invoiceNumber: printInvoice.isDraft || printInvoice.status === 'Draft' ? 'DRAFT' : printInvoice.invoiceNumber,
                      invoiceDate: printInvoice.invoiceDate,
                      creditDays: printInvoice.creditDays,
                      customerInfo: {
                        name: printInvoice.customerName || printInvoice.dealerName,
                        address: printInvoice.customerAddress || printInvoice.dealer?.address,
                        phone: printInvoice.customerPhone || printInvoice.dealer?.phone,
                        email: printInvoice.customerEmail || printInvoice.dealer?.email,
                        gst: printInvoice.customerGST || printInvoice.dealer?.gst
                      },
                      items: (printInvoice.items || []).map(item => {
                        const pm = products.find(p => p._id === (item.product?._id || item.product));
                        return {
                          ...item,
                          unit: item.unit || pm?.unit || '',
                          alternateUnit: item.alternateUnit || pm?.alternateUnit || '',
                          alternateUnitQuantity: item.alternateUnitQuantity || pm?.alternateUnitQuantity || null,
                          internalRate: pm?.internalRate || item.internalRate || null,
                        };
                      }),
                      serviceCharges: printInvoice.serviceCharges || [],
                      totalPoints: printInvoice.totalPoints || 0
                    }}
                    printSettings={invoicePrintSettings}
                    dealers={dealers}
                    products={products}
                    categories={categories}
                    subcategories={subcategories}
                    brands={brands}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scheme Application Modal */}
        {showSchemeModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                  <CheckCircle size={24} className="mr-2 text-green-600" />
                  Sale Schemes Applied
                </h2>
              </div>

              <div className="p-6">
                <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                  <p className="text-green-800 font-medium">
                    🎉 Great! Your dealer invoice qualifies for sale schemes. The following points have been automatically awarded:
                  </p>
                </div>

                <div className="space-y-4">
                  {appliedSchemes.map((scheme, index) => (
                    <div key={index} className="bg-gray-50 p-4 rounded-lg border">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900">{scheme.schemeName}</h3>
                          <p className="text-sm text-gray-600 mt-1">{scheme.benefitDescription}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            Applied: {new Date(scheme.appliedAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-lg font-bold text-green-600">
                            {scheme.benefitAmount} Points
                          </div>
                          <div className="text-xs text-gray-500">Auto-Applied</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <h4 className="font-semibold text-blue-900 mb-2">What happens next?</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Points are automatically credited to the dealer's account</li>
                    <li>• Dealer can view their points balance in their dashboard</li>
                    <li>• Points can be redeemed for discounts on future purchases</li>
                    <li>• All point transactions are tracked for audit purposes</li>
                  </ul>
                </div>

                <div className="flex gap-4 mt-6">
                  <button
                    onClick={() => {
                      setShowSchemeModal(false);
                      setAppliedSchemes([]);
                    }}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors"
                  >
                    Continue
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Invoice Print Settings Modal */}
        {showPrintSettingsModal && (
          <InvoicePrintSettings
            settings={invoicePrintSettings}
            onSettingsChange={setInvoicePrintSettings}
            onClose={() => setShowPrintSettingsModal(false)}
            showTemplateSelector={true}
          />
        )}

        {/* Payment History Modal */}
        {showPaymentHistoryModal && selectedInvoiceForPayment && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto m-4">
              <div className="p-6 border-b">
                <div className="flex justify-between items-center">
                  <h2 className="text-xl font-bold flex items-center">
                    <CreditCard className="w-5 h-5 mr-2 text-purple-600" />
                    Payment History - {selectedInvoiceForPayment.invoiceNumber}
                  </h2>
                  <button
                    onClick={() => setShowPaymentHistoryModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="p-6">
                {/* Payment Summary */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <div className="text-sm text-gray-600">Total Amount</div>
                    <div className="text-lg font-bold">₹{selectedInvoiceForPayment.totalAmount?.toLocaleString()}</div>
                  </div>
                  <div className="bg-green-50 p-4 rounded-lg">
                    <div className="text-sm text-gray-600">Paid Amount</div>
                    <div className="text-lg font-bold text-green-600">₹{selectedInvoiceForPayment.paidAmount?.toLocaleString() || '0'}</div>
                  </div>
                  <div className="bg-red-50 p-4 rounded-lg">
                    <div className="text-sm text-gray-600">Remaining</div>
                    <div className="text-lg font-bold text-red-600">
                      ₹{((selectedInvoiceForPayment.totalAmount || 0) - (selectedInvoiceForPayment.paidAmount || 0)).toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Payment Status */}
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-sm text-blue-700">Payment Status</div>
                      <div className="flex items-center mt-1">
                        {getPaymentStatusBadge(selectedInvoiceForPayment)}
                        {selectedInvoiceForPayment.dueDate && (
                          <span className="ml-3 text-sm text-gray-600">
                            Due: {new Date(selectedInvoiceForPayment.dueDate).toLocaleDateString('en-GB')}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-blue-700">Credit Days</div>
                      <div className="font-medium">{selectedInvoiceForPayment.creditDays || 0} days</div>
                    </div>
                  </div>
                </div>

                {/* Payment List */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-gray-900">Payment Transactions</h3>
                  {paymentHistory.length > 0 ? (
                    paymentHistory.map((payment) => (
                      <div key={payment._id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <div className="font-medium">{payment.paymentNumber}</div>
                            <div className="text-sm text-gray-600 mt-1">
                              {new Date(payment.paymentDate).toLocaleDateString('en-GB')} • {payment.paymentMethod}
                            </div>
                            {payment.remarks && (
                              <div className="text-sm text-gray-500 mt-1">
                                Remarks: {payment.remarks}
                              </div>
                            )}
                            {payment.chequeDetails && (
                              <div className="text-sm text-gray-500 mt-1">
                                Cheque: {payment.chequeDetails.chequeNo} - {payment.chequeDetails.bankName}
                              </div>
                            )}
                            {payment.upiDetails && (
                              <div className="text-sm text-gray-500 mt-1">
                                UPI: {payment.upiDetails.upiId} - {payment.upiDetails.transactionId}
                              </div>
                            )}
                          </div>
                          <div className="text-right">
                            <div className="font-bold text-lg">₹{payment.paymentAmount?.toLocaleString()}</div>
                            <span className={`inline-flex px-2 py-1 text-xs rounded-full ${
                              payment.status === 'Approved' ? 'bg-green-100 text-green-800' :
                              payment.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {payment.status}
                            </span>
                            <div className="text-xs text-gray-500 mt-1">
                              {payment.source === 'App' ? '📱 Mobile App' : '💻 Web Portal'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <CreditCard className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                      <p>No payments recorded for this invoice</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="p-6 border-t bg-gray-50">
                <div className="flex justify-between items-center">
                  <div className="text-sm text-gray-600">
                    Last updated: {new Date().toLocaleString()}
                  </div>
                  <button
                    onClick={() => setShowPaymentHistoryModal(false)}
                    className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Payment Details Modal (New Voucher System) */}
        {showPaymentDetailsModal && selectedInvoiceForPaymentDetails && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                    <CreditCard className="w-6 h-6 mr-2 text-green-600" />
                    Payment Details - {selectedInvoiceForPaymentDetails.invoiceNumber}
                  </h2>
                  <button
                    onClick={() => {
                      setShowPaymentDetailsModal(false);
                      setSelectedInvoiceForPaymentDetails(null);
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>
              </div>

              <div className="p-6">
                {/* Invoice Summary */}
                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-sm text-gray-600">Invoice Amount:</span>
                      <div className="text-lg font-semibold text-gray-900">
                        ₹{selectedInvoiceForPaymentDetails.totalAmount?.toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Paid Amount:</span>
                      <div className="text-lg font-semibold text-green-600">
                        ₹{(selectedInvoiceForPaymentDetails.paidAmount || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Pending Amount:</span>
                      <div className="text-lg font-semibold text-orange-600">
                        ₹{(selectedInvoiceForPaymentDetails.pendingAmount || 0).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Payment Status:</span>
                      <div className="text-lg font-semibold">
                        {getPaymentStatusBadge(selectedInvoiceForPaymentDetails)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* New System Payments */}
                {selectedInvoiceForPaymentDetails.paymentAllocations &&
                 selectedInvoiceForPaymentDetails.paymentAllocations.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                      <span className="inline-block w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                      Payment Allocations (New Voucher System)
                    </h3>
                    <div className="space-y-3">
                      {selectedInvoiceForPaymentDetails.paymentAllocations.map((alloc, idx) => (
                        <div key={idx} className="border border-green-200 rounded-lg p-4 bg-green-50">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-semibold text-green-700 text-lg">
                              {alloc.voucherNumber}
                            </span>
                            <span className="text-xl font-bold text-green-600">
                              ₹{alloc.allocatedAmount?.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div>
                              <span className="text-gray-600">Voucher Type:</span>
                              <div className="font-medium">{alloc.voucherType}</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Payment Method:</span>
                              <div className="font-medium">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800">
                                  {alloc.paymentMethod}
                                </span>
                              </div>
                            </div>
                            <div>
                              <span className="text-gray-600">Voucher Date:</span>
                              <div className="font-medium">
                                {alloc.voucherDate ? new Date(alloc.voucherDate).toLocaleDateString('en-IN') : 'N/A'}
                              </div>
                            </div>
                            <div>
                              <span className="text-gray-600">Allocation Date:</span>
                              <div className="font-medium">
                                {alloc.allocationDate ? new Date(alloc.allocationDate).toLocaleDateString('en-IN') : 'N/A'}
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 text-xs text-gray-600 bg-white rounded px-2 py-1">
                            Allocation #: {alloc.allocationNumber}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Old System Payments */}
                {selectedInvoiceForPaymentDetails.oldPayments &&
                 selectedInvoiceForPaymentDetails.oldPayments.length > 0 && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center">
                      <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                      Payments (Old System)
                    </h3>
                    <div className="space-y-3">
                      {selectedInvoiceForPaymentDetails.oldPayments.map((payment, idx) => (
                        <div key={idx} className="border border-blue-200 rounded-lg p-4 bg-blue-50">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-semibold text-blue-700 text-lg">
                              {payment.paymentNumber}
                            </span>
                            <span className="text-xl font-bold text-blue-600">
                              ₹{payment.paymentAmount?.toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div>
                              <span className="text-gray-600">Payment Method:</span>
                              <div className="font-medium">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-purple-100 text-purple-800">
                                  {payment.paymentMethod}
                                </span>
                              </div>
                            </div>
                            <div>
                              <span className="text-gray-600">Payment Type:</span>
                              <div className="font-medium">{payment.paymentType}</div>
                            </div>
                            <div>
                              <span className="text-gray-600">Payment Date:</span>
                              <div className="font-medium">
                                {payment.paymentDate ? new Date(payment.paymentDate).toLocaleDateString('en-IN') : 'N/A'}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* No Payments */}
                {(!selectedInvoiceForPaymentDetails.paymentAllocations ||
                  selectedInvoiceForPaymentDetails.paymentAllocations.length === 0) &&
                 (!selectedInvoiceForPaymentDetails.oldPayments ||
                  selectedInvoiceForPaymentDetails.oldPayments.length === 0) && (
                  <div className="text-center py-8 text-gray-500">
                    <CreditCard className="w-16 h-16 mx-auto mb-3 text-gray-300" />
                    <p className="text-lg">No payments recorded for this invoice yet</p>
                    <p className="text-sm mt-2">Payments will appear here once they are allocated to this invoice</p>
                  </div>
                )}
              </div>

              <div className="p-6 border-t border-gray-200 bg-gray-50">
                <button
                  onClick={() => {
                    setShowPaymentDetailsModal(false);
                    setSelectedInvoiceForPaymentDetails(null);
                  }}
                  className="w-full px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* View Invoice Details Modal */}
        {showViewDetailsModal && selectedInvoiceForView && (() => {
          const inv = selectedInvoiceForView;
          const payStatus = inv.isDraft || inv.status === 'Draft' ? 'Draft'
            : inv.paymentStatus || 'Pending';
          const payBadge = {
            Draft:    'bg-yellow-100 text-yellow-800 border-yellow-300',
            Paid:     'bg-green-100 text-green-800 border-green-300',
            Partial:  'bg-blue-100 text-blue-800 border-blue-300',
            Overdue:  'bg-red-100 text-red-800 border-red-300',
            Pending:  'bg-orange-100 text-orange-800 border-orange-300',
          }[payStatus] || 'bg-gray-100 text-gray-700 border-gray-300';

          return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">

              {/* ── Header ── */}
              <div className="bg-gradient-to-r from-indigo-600 to-indigo-700 px-6 py-4 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-3">
                  <div className="bg-white/20 rounded-lg p-2">
                    <Eye className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <div className="text-white font-bold text-lg leading-tight">
                      {inv.isDraft || inv.status === 'Draft' ? 'DRAFT INVOICE' : inv.invoiceNumber}
                    </div>
                    <div className="text-indigo-200 text-xs mt-0.5">
                      {inv.invoiceDate ? new Date(inv.invoiceDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' }) : 'Date pending'}
                    </div>
                  </div>
                  <span className={`ml-2 px-3 py-1 rounded-full text-xs font-semibold border ${payBadge}`}>
                    {payStatus}
                  </span>
                </div>
                <button
                  onClick={() => { setShowViewDetailsModal(false); setSelectedInvoiceForView(null); }}
                  className="text-white/70 hover:text-white hover:bg-white/20 rounded-lg p-1.5 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* ── Scrollable body ── */}
              <div className="overflow-y-auto flex-1 p-6 space-y-5">

                {/* Schemes applied to this invoice — inherited from the Sales Order it
                    was raised against and persisted on the invoice. This was previously
                    only ever driven by a dead client-side service that always returned
                    nothing, so the section never appeared. */}
                <AppliedSchemesPanel
                  schemes={inv.appliedSchemes}
                  title="Schemes & Rewards"
                  note="Inherited from the Sales Order. The reward is released from Schemes & Rewards once this invoice is approved."
                />

                {/* Cancellation banner */}
                {inv.isDeleted && (
                  <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl p-4">
                    <div className="bg-red-100 rounded-lg p-1.5 flex-shrink-0">
                      <X className="w-4 h-4 text-red-600" />
                    </div>
                    <div>
                      <div className="font-semibold text-red-800 text-sm">Invoice Cancelled</div>
                      <div className="text-red-700 text-xs mt-1 space-y-0.5">
                        <div>By: {inv.deletedBy?.name || 'Unknown'} &nbsp;·&nbsp; {inv.deletedAt ? new Date(inv.deletedAt).toLocaleString() : 'N/A'}</div>
                        <div>Reason: {inv.cancellationReason || inv.deletionReason || 'No reason provided'}</div>
                      </div>
                    </div>
                  </div>
                )}

                {/* ── Info cards row ── */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: 'Dealer', value: inv.dealerName, icon: '🏪' },
                    { label: 'Customer', value: inv.customerName || inv.dealerName, icon: '👤' },
                    { label: 'Credit Days', value: inv.creditDays ? `${inv.creditDays} days` : '—', icon: '📅' },
                    { label: 'Payment Status', value: payStatus, icon: '💳', highlight: true },
                  ].map(({ label, value, icon, highlight }) => (
                    <div key={label} className="bg-gray-50 border border-gray-100 rounded-xl p-3">
                      <div className="text-xs text-gray-500 mb-1">{icon} {label}</div>
                      <div className={`font-semibold text-sm ${highlight ? 'text-indigo-700' : 'text-gray-900'}`}>{value}</div>
                    </div>
                  ))}
                </div>

                {/* Audit Trail (Created By / Approved By) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-gray-50 border border-gray-100 rounded-xl p-3">
                    <div className="text-xs text-gray-500 mb-1">Created By</div>
                    <div className="font-semibold text-sm text-gray-900">
                      {inv.createdBy?.name || inv.createdBy?.email || 'N/A'}
                    </div>
                    {inv.createdAt && (
                      <div className="text-xs text-gray-400 mt-0.5">
                        {new Date(inv.createdAt).toLocaleString()}
                      </div>
                    )}
                  </div>
                  {inv.approvedBy && (
                    <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3">
                      <div className="text-xs text-emerald-700 mb-1">Approved By</div>
                      <div className="font-semibold text-sm text-emerald-900">
                        {inv.approvedBy?.name || inv.approvedBy?.email || 'N/A'}
                      </div>
                      {inv.approvedAt && (
                        <div className="text-xs text-emerald-600 mt-0.5">
                          {new Date(inv.approvedAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Linked SO */}
                {(inv.salesOrderNumber || inv.salesOrder?.orderNumber) && (
                  <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-3">
                    <span className="text-lg">📦</span>
                    <div>
                      <div className="text-xs text-blue-500 font-medium">Linked Sales Order</div>
                      <div className="font-bold text-blue-800">{inv.salesOrderNumber || inv.salesOrder?.orderNumber}</div>
                    </div>
                  </div>
                )}

                {/* ── Products ── */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-1 h-5 bg-indigo-500 rounded-full"></div>
                    <h3 className="font-semibold text-gray-800">Products &amp; Pricing</h3>
                    <span className="ml-auto text-xs text-gray-400">{inv.items?.length || 0} item{inv.items?.length !== 1 ? 's' : ''}</span>
                  </div>

                  <div className="space-y-3">
                  {inv.items?.map((item, index) => {
                    const productMaster = products.find(p => p._id === (item.product?._id || item.product));
                    const altUnit = item.alternateUnit || productMaster?.alternateUnit || '';
                    const altUnitQty = item.alternateUnitQuantity || productMaster?.alternateUnitQuantity || null;
                    const itemUnit = item.unit || productMaster?.unit || '';

                    const itemViewPreview = calculateSequentialDiscountPreview(item);
                    const directDiscount = itemViewPreview.directDiscountPercentage;
                    const masterDiscountCap = itemViewPreview.masterDiscountCap;
                    const remainingEffectiveAllowance = masterDiscountCap === null
                      ? null
                      : Math.max(0, masterDiscountCap - itemViewPreview.effectiveDiscountPercentage);
                    const dealerExtra = Number(item.dealerExtraDiscount) || 0;
                    const selectedLevelDetails = itemViewPreview.stages.filter(stage => stage.kind === 'level');
                    const hasLinkedSalesOrder = Boolean(inv.salesOrder || inv.salesOrderNumber);
                    const sourceSalesOrderPromiseStage = getSourceSalesOrderPromiseStage(item);
                    const hasDiscount = itemViewPreview.stages.length > 0;
                    // Subtotal: MRP × qty (unitPrice here IS MRP, GST inclusive)
                    const mrpPerUnit = item.mrp || item.unitPrice || 0;
                    const subtotalAmt = mrpPerUnit * (item.quantity || 0);
                    const displayEffectiveDiscount = itemViewPreview.effectiveDiscountPercentage;
                    const displayDiscountAmount = itemViewPreview.discountAmount;
                    const displayIncreasePercentage = Number(item.oneTimePriceIncreasePercentage || 0);
                    const displayAboveMrpOverride = item.oneTimePriceIncreaseAboveMrpOverride === true;
                    const displayPriceBeforeIncrease = displayIncreasePercentage > 0
                      ? Number(item.priceBeforeIncrease ?? itemViewPreview.priceBeforeIncrease)
                      : itemViewPreview.priceBeforeIncrease;
                    const displayIncreaseAmount = displayIncreasePercentage > 0
                      ? Number(item.oneTimePriceIncreaseAmount ?? itemViewPreview.oneTimePriceIncreaseAmount)
                      : 0;
                    const persistedTotalPrice = Number(item.totalPrice);
                    const displayTotalPrice = Number.isFinite(persistedTotalPrice)
                      ? persistedTotalPrice
                      : itemViewPreview.total;
                    const displayPromise = itemViewPreview.promisedEffectiveDiscountPercentage;
                    const displayPromisedUnitPrice = calculatePromisedUnitPrice(mrpPerUnit, displayPromise);
                    const viewBelowPromise = displayPromise !== null && displayEffectiveDiscount + 0.000001 < Number(displayPromise);

                    return (
                      <div key={index} className="border border-gray-200 rounded-xl overflow-hidden">
                        {/* Product title bar */}
                        <div className="bg-gray-50 border-b border-gray-200 px-4 py-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="bg-indigo-100 text-indigo-700 text-xs font-bold rounded-md px-2 py-0.5">#{index + 1}</span>
                            <span className="font-semibold text-gray-900 text-sm">{item.productName}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-gray-500">
                            {item.productCode && <span className="bg-gray-200 rounded px-1.5 py-0.5">{item.productCode}</span>}
                            <span>HSN: {item.HSNCode || '—'}</span>
                            <span className="bg-orange-100 text-orange-700 rounded px-1.5 py-0.5">GST {item.gst}%</span>
                          </div>
                        </div>

                        <div className="p-4">
                          {/* Quantity + pricing row */}
                          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-3">
                            {/* Quantity */}
                            <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 text-center">
                              <div className="text-xs text-indigo-500 mb-1">Quantity</div>
                              <div className="font-bold text-indigo-900 text-lg leading-tight">{item.quantity}</div>
                              {itemUnit && <div className="text-xs text-indigo-600 mt-0.5">{itemUnit}</div>}
                              {altUnit && altUnitQty && (
                                <div className="mt-1 pt-1 border-t border-indigo-200 text-xs text-blue-600 font-medium">
                                  = {(item.quantity / altUnitQty).toFixed(2)} {altUnit}
                                </div>
                              )}
                            </div>
                            {/* Rate */}
                            <div className="bg-gray-50 border border-gray-100 rounded-lg p-3 text-center">
                              <div className="text-xs text-gray-500 mb-1">Rate (MRP)</div>
                              <div className="font-bold text-gray-900">₹{(item.mrp || item.unitPrice)?.toLocaleString()}</div>
                              {itemUnit && <div className="text-xs text-gray-400">per {itemUnit} (incl. GST)</div>}
                            </div>
                            {/* Subtotal */}
                            <div className="bg-gray-50 border border-gray-100 rounded-lg p-3 text-center">
                              <div className="text-xs text-gray-500 mb-1">Subtotal</div>
                              <div className="font-bold text-gray-900">₹{subtotalAmt.toLocaleString()}</div>
                            </div>
                            {/* Discount */}
                            <div className="bg-green-50 border border-green-100 rounded-lg p-3 text-center">
                              <div className="text-xs text-green-600 mb-1">Effective Discount</div>
                              <div className={`font-bold ${viewBelowPromise ? 'text-red-700' : 'text-green-700'}`}>
                                {displayEffectiveDiscount.toFixed(2)}%
                              </div>
                              {displayDiscountAmount > 0 && (
                                <div className="text-xs text-green-600 mt-0.5">−₹{displayDiscountAmount.toLocaleString()}</div>
                              )}
                            </div>
                            {/* Final */}
                            <div className="bg-indigo-600 rounded-lg p-3 text-center">
                              <div className="text-xs text-indigo-200 mb-1">Final Amount</div>
                              <div className="font-bold text-white text-lg">₹{displayTotalPrice.toLocaleString()}</div>
                            </div>
                          </div>

                          {displayIncreasePercentage > 0 && (
                            <div className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                              <div className="mb-2 flex items-center justify-between gap-3">
                                <div className="text-xs font-bold text-amber-900">Exceptional one-time invoice price increase (internal only)</div>
                                <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-bold text-amber-900">
                                  +{displayIncreasePercentage.toFixed(2)}%
                                </span>
                              </div>
                              {displayAboveMrpOverride && (
                                <div className="mb-3 rounded border-2 border-red-400 bg-red-100 p-2 text-xs font-bold text-red-900">
                                  Super Admin MRP override used — this final line total was permitted above MRP with no preset percentage ceiling.
                                </div>
                              )}
                              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
                                <div className="rounded bg-white p-2">
                                  <div className="text-gray-500">After existing discounts</div>
                                  <div className="font-bold text-gray-900">₹{displayPriceBeforeIncrease.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                </div>
                                <div className="rounded bg-white p-2">
                                  <div className="text-amber-700">Increase amount</div>
                                  <div className="font-bold text-amber-900">+₹{displayIncreaseAmount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                </div>
                                <div className="rounded bg-white p-2">
                                  <div className="text-indigo-600">Final payable amount</div>
                                  <div className="font-bold text-indigo-900">₹{displayTotalPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                </div>
                              </div>
                              <div className="mt-2 grid grid-cols-1 gap-1 text-[11px] text-amber-900 md:grid-cols-2">
                                <div><span className="font-semibold">Reason:</span> {item.oneTimePriceIncreaseReason || '—'}</div>
                                <div><span className="font-semibold">Applied by:</span> {item.oneTimePriceIncreaseAppliedBy?.name || item.oneTimePriceIncreaseAppliedBy?.email || 'Recorded user'}</div>
                                <div><span className="font-semibold">Applied at:</span> {item.oneTimePriceIncreaseAppliedAt ? new Date(item.oneTimePriceIncreaseAppliedAt).toLocaleString('en-IN') : 'Pending save'}</div>
                                <div><span className="font-semibold">Discount history:</span> remains {displayEffectiveDiscount.toFixed(2)}%</div>
                              </div>
                            </div>
                          )}

                          {/* Unit conversion info strip */}
                          {altUnit && altUnitQty && (
                            <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 mb-3 text-xs text-blue-700">
                              <span>📐</span>
                              <span>Unit conversion: 1 <strong>{altUnit}</strong> = {altUnitQty} <strong>{itemUnit}</strong></span>
                              <span className="ml-auto font-medium">{item.quantity} {itemUnit} = {(item.quantity / altUnitQty).toFixed(2)} {altUnit}</span>
                            </div>
                          )}

                          {/* Discount breakdown — Sequential calculation display */}
                          {hasDiscount || displayPromise !== null ? (
                            <div className="bg-green-50 border border-green-100 rounded-lg p-3">
                              <div className="text-xs font-semibold text-green-800 mb-2">
                                {hasDiscount ? '🎁 Sequential Discount Breakdown' : 'Promised Discount Reference'}
                              </div>
                              <div className="space-y-1.5">
                                {/* Show MRP base */}
                                <div className="flex items-center justify-between text-xs text-gray-500 pb-1 border-b border-green-100">
                                  <span>MRP × Qty</span>
                                  <span className="font-medium">₹{subtotalAmt.toLocaleString()}</span>
                                </div>
                                {directDiscount > 0 && (() => {
                                  const directAmt = subtotalAmt * (directDiscount / 100);
                                  return (
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="flex items-center gap-1.5 text-gray-700"><CheckCircle className="w-3.5 h-3.5 text-green-500" /> Direct Discount</span>
                                      <span className="font-semibold text-green-700">{directDiscount}% (−₹{directAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })})</span>
                                    </div>
                                  );
                                })()}
                                {selectedLevelDetails.map((stage, idx) => (
                                  <div key={stage.key || idx} className="flex items-center justify-between text-xs">
                                    <span className="flex items-center gap-1.5 text-gray-700 ml-3">
                                      <CheckCircle className="w-3.5 h-3.5 text-blue-500" /> {stage.levelName}
                                    </span>
                                    <span className="font-semibold text-blue-700">{stage.ratePercentage}% <span className="text-gray-400 text-[10px]">(on reduced amt)</span></span>
                                  </div>
                                ))}
                                {dealerExtra > 0 && (
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="flex items-center gap-1.5 text-gray-700"><CheckCircle className="w-3.5 h-3.5 text-purple-500" /> Dealer Extra</span>
                                    <span className="font-semibold text-purple-700">{dealerExtra}% <span className="text-gray-400 text-[10px]">(on reduced amt)</span></span>
                                  </div>
                                )}
                                <div className={`flex items-center justify-between text-xs pt-1.5 border-t border-green-200 font-semibold ${viewBelowPromise ? 'text-red-700' : 'text-green-700'}`}>
                                  <span>Actual effective discount</span>
                                  <span>{displayEffectiveDiscount.toFixed(2)}%</span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-gray-600">
                                  <span>Promised effective discount</span>
                                  <span>{displayPromise === null ? 'None' : `${Number(displayPromise).toFixed(2)}%`}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-gray-600">
                                  <span>Promised unit price</span>
                                  <span>{displayPromisedUnitPrice === null
                                    ? 'None'
                                    : `₹${displayPromisedUnitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}</span>
                                </div>
                                {hasLinkedSalesOrder && (
                                  <div className="flex items-center justify-between text-xs font-semibold text-violet-700">
                                    <span>Sales Order additional promise stage</span>
                                    <span>{sourceSalesOrderPromiseStage === null
                                      ? 'Not recorded'
                                      : `${sourceSalesOrderPromiseStage.toFixed(6).replace(/\.?0+$/, '')}%`}</span>
                                  </div>
                                )}
                                {viewBelowPromise && (
                                  <div className="text-xs font-semibold text-red-700">
                                    Below promise; required next stage: {itemViewPreview.requiredSequentialStageRatePercentage === null
                                      ? 'Not reachable'
                                      : `${itemViewPreview.requiredSequentialStageRatePercentage.toFixed(2)}%`}
                                  </div>
                                )}
                                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-green-200 text-gray-600">
                                  <span>Mapping Master Cap</span>
                                  <span className="font-medium">{masterDiscountCap === null ? 'Not configured' : `${masterDiscountCap.toFixed(2)}%`}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs text-gray-600">
                                  <span>Remaining Effective Allowance</span>
                                  <span className="font-medium">{remainingEffectiveAllowance === null ? 'Unavailable' : `${remainingEffectiveAllowance.toFixed(2)}%`}</span>
                                </div>
                                <div className="flex items-center justify-between text-xs pt-1.5 border-t border-green-200 font-semibold">
                                  <span className="text-gray-700">Total Discount Amount</span>
                                  <span className="text-green-700">−₹{displayDiscountAmount.toLocaleString()}</span>
                                </div>
                                <div className="text-[10px] text-gray-400 italic mt-1">
                                  {hasDiscount
                                    ? 'Discounts applied sequentially (each on the reduced amount after previous discount)'
                                    : 'Promise is an MRP-derived reference and does not change invoice totals.'}
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs text-gray-400 italic">No discounts applied</div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>

                {/* ── Totals summary ── */}
                <div className="bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2 bg-gray-100 border-b border-gray-200">
                    <span className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Invoice Summary</span>
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Subtotal (MRP × Qty)</span>
                      <span className="font-medium text-gray-900">₹{inv.subtotal?.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm text-gray-600">
                      <span>Total Discount</span>
                      <span className="font-medium text-green-600">−₹{inv.totalDiscount?.toLocaleString()}</span>
                    </div>
                    {Number(inv.totalIncrease || 0) > 0 && (
                      <div className="flex justify-between text-sm text-amber-700">
                        <span>One-time Invoice Increase (internal)</span>
                        <span className="font-medium">+₹{Number(inv.totalIncrease).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    {/* CGST/SGST Breakdown */}
                    {(() => {
                      const gstByRate = {};
                      (inv.items || []).forEach(item => {
                        const gstRate = item.gst || 0;
                        const gstAmt = item.gstAmount || 0;
                        if (gstRate > 0 && gstAmt > 0) {
                          if (!gstByRate[gstRate]) gstByRate[gstRate] = 0;
                          gstByRate[gstRate] += gstAmt;
                        }
                      });
                      return Object.keys(gstByRate).sort((a, b) => Number(b) - Number(a)).map(rate => {
                        const halfRate = (Number(rate) / 2);
                        const halfRateStr = halfRate % 1 === 0 ? halfRate.toFixed(0) : halfRate.toFixed(1);
                        const halfAmt = (gstByRate[rate] / 2).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2});
                        return (
                          <div key={rate}>
                            <div className="flex justify-between text-sm text-gray-600">
                              <span>Output CGST @{halfRateStr}%</span>
                              <span className="font-medium text-gray-900">₹{halfAmt}</span>
                            </div>
                            <div className="flex justify-between text-sm text-gray-600">
                              <span>Output SGST @{halfRateStr}%</span>
                              <span className="font-medium text-gray-900">₹{halfAmt}</span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                    
                    {/* Service Charges Summary */}
                    {inv.serviceCharges && inv.serviceCharges.length > 0 && (
                      <>
                        <div className="border-t border-gray-300 pt-2 mt-2">
                          <div className="text-xs font-semibold text-purple-600 uppercase tracking-wide mb-2">Service Charges</div>
                          {inv.serviceCharges.map((sc, idx) => (
                            <div key={idx} className="mb-1">
                              <div className="flex justify-between text-sm text-gray-600">
                                <span className="text-purple-700">{sc.chargeName} ({sc.sacCode})</span>
                                <span className="font-medium text-gray-900">₹{(Number(sc.amount) || 0).toLocaleString()}</span>
                              </div>
                              {sc.taxApplicable && (
                                <div className="flex justify-between text-xs text-gray-500 ml-4">
                                  <span>Tax ({sc.taxRate}%)</span>
                                  <span>₹{(Number(sc.taxAmount) || 0).toFixed(2)}</span>
                                </div>
                              )}
                            </div>
                          ))}
                          <div className="flex justify-between text-sm text-purple-700 font-medium border-t border-purple-200 pt-1 mt-1">
                            <span>Service Charges Total</span>
                            <span>₹{(inv.serviceChargesTotal || 0).toLocaleString()}</span>
                          </div>
                        </div>
                      </>
                    )}
                    
                    <div className="flex justify-between text-base font-bold border-t border-gray-200 pt-2 mt-1">
                      <span className="text-gray-800">Total Amount</span>
                      <span className="text-indigo-700 text-lg">₹{inv.totalAmount?.toLocaleString()}</span>
                    </div>
                    {inv.paidAmount > 0 && (
                      <div className="flex justify-between text-sm text-gray-600">
                        <span>Paid</span>
                        <span className="font-medium text-green-600">₹{inv.paidAmount?.toLocaleString()}</span>
                      </div>
                    )}
                    {inv.outstandingAmount > 0 && (
                      <div className="flex justify-between text-sm font-semibold text-red-600">
                        <span>Outstanding</span>
                        <span>₹{inv.outstandingAmount?.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Remarks */}
                {inv.remarks && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-sm text-yellow-800">
                    <span className="font-semibold">Remarks:</span> {inv.remarks}
                  </div>
                )}

              </div>{/* end scrollable body */}

              {/* ── Footer ── */}
              <div className="flex-shrink-0 border-t bg-gray-50 px-6 py-4 flex justify-end">
                <button
                  onClick={() => { setShowViewDetailsModal(false); setSelectedInvoiceForView(null); }}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
          );
        })()}

        <ApplicationDialog
          dialog={applicationDialog}
          onInputChange={handleApplicationDialogInputChange}
          onConfirm={handleApplicationDialogConfirm}
          onCancel={handleApplicationDialogCancel}
        />
      </div>
    </div>
  );
};

export default DealerInvoice;