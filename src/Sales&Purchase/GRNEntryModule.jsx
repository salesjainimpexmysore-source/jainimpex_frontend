import React, { useState, useMemo, useEffect, useRef } from "react";
import { Search, Plus, FileText, Package, Edit2, Save, X, ChevronLeft, ChevronRight, Eye, Download, Delete, Trash2, Building2, Truck, CheckCircle, AlertCircle, Loader } from "lucide-react";
import apiService from "../services/api";
import schemeService from "../services/schemeService";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { logDownload } from "../utils/downloadLogger.js";
import { matchesProductSearch } from "../utils/productSearch.js";
import RefreshButton from "../Components/RefreshButton.jsx";
import { useTallyShortcuts } from "../hooks/useTallyShortcuts.js";

const getReferencedId = (value) => value?._id || value || '';

const formatGRNDate = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) return 'N/A';

  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}/${month}/${date.getFullYear()}`;
};

const getGRNItemKey = (item) => String(
  item._uiKey
  || item._id
  || [
    getReferencedId(item.productId),
    Number(item.unitPrice || 0),
    Number(item.directDiscount ?? item.purchaseDiscount?.directDiscountPercentage ?? 0),
    Number(item.referenceFloating ?? item.purchaseDiscount?.floatingDiscountPercentage ?? 0)
  ].join('|')
);

const parsePositiveSerial = (value) => {
  const text = String(value ?? '').trim();
  if (!/^[1-9]\d*$/.test(text)) return null;
  const parsed = Number(text);
  return Number.isSafeInteger(parsed) ? parsed : null;
};

const getNextAvailableSerial = (items) => {
  const used = new Set(items.map(item => parsePositiveSerial(item.serialNo)).filter(Boolean));
  let serial = 1;
  while (used.has(serial)) serial += 1;
  return serial;
};

// Move an item to a serial position while preserving the relative order of assigned rows.
const moveItemToSerial = (items, rowKey, targetSerial) => {
  const targetIndex = items.findIndex(item => getGRNItemKey(item) === rowKey);
  if (targetIndex < 0) return items;

  const currentSerial = parsePositiveSerial(items[targetIndex].serialNo);
  return items.map((item, index) => {
    const serial = parsePositiveSerial(item.serialNo);
    if (index === targetIndex) {
      return { ...item, serialNo: targetSerial, serialDraft: String(targetSerial) };
    }

    if (serial === null) return item;
    if (currentSerial === null && serial >= targetSerial) {
      return { ...item, serialNo: serial + 1, serialDraft: String(serial + 1) };
    }
    if (currentSerial !== null && targetSerial < currentSerial && serial >= targetSerial && serial < currentSerial) {
      return { ...item, serialNo: serial + 1, serialDraft: String(serial + 1) };
    }
    if (currentSerial !== null && targetSerial > currentSerial && serial > currentSerial && serial <= targetSerial) {
      return { ...item, serialNo: serial - 1, serialDraft: String(serial - 1) };
    }
    return item;
  });
};

// Commit any serial drafts that were never blurred (e.g. submit via keyboard while an input is focused).
// Only genuine, still-pending changes are applied; committed rows already keep serialNo in sync with
// serialDraft, so we must read live state each iteration rather than the original snapshot to avoid
// replaying a displaced row's stale draft and undoing an earlier move.
const resolveSerialDrafts = (items) => {
  const rowKeys = items.map(item => getGRNItemKey(item));

  // Validate every draft up front against its own pre-resolution value.
  for (const item of items) {
    const draft = String(item.serialDraft ?? item.serialNo ?? '').trim();
    if (draft && parsePositiveSerial(draft) === null) {
      return { error: `Serial number "${draft}" must be a positive whole number.`, items };
    }
  }

  let resolvedItems = items.map(item => ({ ...item }));

  // Only rows whose live draft still differs from their live committed serial are genuine pending
  // edits. Reading live state (which moveItemToSerial keeps in sync for displaced rows) prevents a
  // shifted row from being re-processed against its stale original draft and undoing an earlier move.
  for (const rowKey of rowKeys) {
    const liveItem = resolvedItems.find(item => getGRNItemKey(item) === rowKey);
    const draft = String(liveItem?.serialDraft ?? liveItem?.serialNo ?? '').trim();
    const liveSerial = parsePositiveSerial(liveItem?.serialNo);

    if (!draft) {
      if (liveSerial !== null) {
        resolvedItems = resolvedItems.map(item => getGRNItemKey(item) === rowKey
          ? { ...item, serialNo: null, serialDraft: '' }
          : item);
      }
      continue;
    }

    const parsed = parsePositiveSerial(draft);
    // Skip rows already at their requested serial — including ones shifted here by a prior move.
    if (liveSerial === parsed) continue;

    resolvedItems = moveItemToSerial(resolvedItems, rowKey, parsed);
  }

  const assigned = resolvedItems.map(item => parsePositiveSerial(item.serialNo)).filter(Boolean);
  if (new Set(assigned).size !== assigned.length) {
    return { error: 'Every assigned serial number must be unique.', items };
  }

  return { error: null, items: resolvedItems };
};

const GRNEntryModule = () => {
  const [activeTab, setActiveTab] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [viewModal, setViewModal] = useState(false);
  const [modalType, setModalType] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [poSearchTerm, setPOSearchTerm] = useState("");
  const [itemSearchTerm, setItemSearchTerm] = useState("");
  const [showPODropdown, setShowPODropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchingPOs, setSearchingPOs] = useState(false);
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onNew: () => {
      if (!showModal) {
        setShowModal(true);
        setModalType("add");
        resetForm();
      }
    },
    onSave: () => {
      if (!showModal) return false;
      const form = document.querySelector('form[data-grn-form]');
      form?.requestSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      loadGRNs();
      loadStats();
    },
    onEscape: () => {
      if (showModal) {
        setShowModal(false);
        resetForm();
      }
    },
  });
  const [viewingGRN, setViewingGRN] = useState(null);
  const manuallyPositionedItemKeysRef = useRef(new Set());
  const grnRequestIdRef = useRef(0);
  const approvedPORequestIdRef = useRef(0);

  // NEW: Supplier-first flow
  const [suppliers, setSuppliers] = useState([]);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  
  // Date filter for GRN list
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  
  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [limit] = useState(10);

  // Data states
  const [grnList, setGrnList] = useState([]);
  const [approvedPOs, setApprovedPOs] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [stats, setStats] = useState({
    totalGRNs: 0,
    monthlyGRNs: 0,
    yearlyGRNs: 0,
    totalValue: 0
  });

  // Form states
  const [formData, setFormData] = useState({
    poId: "",
    warehouseId: "",
    items: [],
    remarks: "",
    shortageNote: "",
    excessNote: "",
    damageNote: "",
    generalNote: "",
    receivedBy: "",
    inspectedBy: ""
  });

  const [selectedPO, setSelectedPO] = useState(null);

  // Static references and global stats do not depend on list filters.
  useEffect(() => {
    loadWarehouses();
    loadStats();
    loadSuppliers();
  }, []);

  // Debounce only free-text list search; tab, date, and page changes remain immediate.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setCurrentPage(1);
      setDebouncedSearchTerm(searchTerm);
    }, 400);
    return () => clearTimeout(timeoutId);
  }, [searchTerm]);

  useEffect(() => {
    loadGRNs();
    return () => {
      grnRequestIdRef.current += 1;
    };
  }, [currentPage, activeTab, debouncedSearchTerm, dateFrom, dateTo]);

  // Load suppliers for the dropdown
  const loadSuppliers = async () => {
    try {
      const response = await apiService.getSuppliers({ limit: 500 });
      if (response.success) {
        setSuppliers(response.suppliers || response.data || []);
      }
    } catch (error) {
      console.error('Error loading suppliers:', error);
    }
  };

  // Search approved POs for the selected supplier. Request IDs prevent stale results
  // from replacing a newer supplier/search response.
  useEffect(() => {
    const requestId = ++approvedPORequestIdRef.current;
    const searchPOs = async () => {
      if (!(showPODropdown || selectedSupplier)) return;

      setSearchingPOs(true);
      try {
        const response = await apiService.getApprovedPOs(
          poSearchTerm,
          selectedSupplier?._id || ''
        );
        if (requestId !== approvedPORequestIdRef.current) return;

        if (response.success) {
          let pos = response.data || [];
          // Retain the client check as a defensive response-shape guard.
          if (selectedSupplier) {
            pos = pos.filter(po =>
              po.supplierId?._id === selectedSupplier._id ||
              po.supplierId === selectedSupplier._id
            );
          }
          pos.sort((a, b) => new Date(b.orderDate || b.createdAt) - new Date(a.orderDate || a.createdAt));
          setApprovedPOs(pos);
        } else {
          setApprovedPOs([]);
        }
      } catch (error) {
        if (requestId !== approvedPORequestIdRef.current) return;
        console.error('Error searching POs:', error);
        setApprovedPOs([]);
      } finally {
        if (requestId === approvedPORequestIdRef.current) {
          setSearchingPOs(false);
        }
      }
    };

    const timeoutId = setTimeout(searchPOs, 500);
    return () => {
      clearTimeout(timeoutId);
      if (requestId === approvedPORequestIdRef.current) {
        approvedPORequestIdRef.current += 1;
      }
    };
  }, [poSearchTerm, showPODropdown, selectedSupplier]);

  // Load GRNs with pagination. Only the newest request may update list state.
  const loadGRNs = async () => {
    const requestId = ++grnRequestIdRef.current;
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit,
        search: debouncedSearchTerm,
        status: activeTab === 'all' ? '' : activeTab,
        ...(dateFrom && { startDate: dateFrom }),
        ...(dateTo && { endDate: dateTo })
      };

      const response = await apiService.getGRNs(params);
      if (requestId !== grnRequestIdRef.current) return;

      if (response.success) {
        setGrnList(response.data || []);
        setTotalPages(response.pagination?.totalPages || 1);
        setTotalRecords(response.pagination?.totalRecords || 0);
      } else {
        console.error('API Error:', response.message);
        alert(response.message || 'Failed to load GRNs');
      }
    } catch (error) {
      if (requestId !== grnRequestIdRef.current) return;
      console.error('Error loading GRNs:', error);
      alert('Failed to load GRNs');
    } finally {
      if (requestId === grnRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  // Load warehouses
  const loadWarehouses = async () => {
    try {
      const response = await apiService.getWarehouses();
      if (response.success) {
        setWarehouses(response.data || []);
      } else {
        console.error('API Error:', response.message);
      }
    } catch (error) {
      console.error('Error loading warehouses:', error);
    }
  };

  // Load stats
  const loadStats = async () => {
    try {
      const response = await apiService.getGRNStats();
      if (response.success) {
        setStats(response.data || {
          totalGRNs: 0,
          monthlyGRNs: 0,
          yearlyGRNs: 0,
          totalValue: 0
        });
      } else {
        console.error('API Error:', response.message);
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  // Handle PO selection (multi-select: toggle PO in/out of selection)
  const handlePOSelect = (po) => {
    setSelectedPO(prev => {
      const currentPOs = Array.isArray(prev) ? prev : (prev ? [prev] : []);
      const exists = currentPOs.find(p => p._id === po._id);
      
      let updated;
      if (exists) {
        updated = currentPOs.filter(p => p._id !== po._id);
      } else {
        updated = [...currentPOs, po];
      }

      if (updated.length === 0) {
        setItemSearchTerm('');
        manuallyPositionedItemKeysRef.current.clear();
        setFormData(prev => ({ ...prev, poId: "", items: [] }));
        return null;
      }

      // Build items with merge logic:
      // Same product + same price + same directDiscount + same floatingDiscount → merge
      // Otherwise keep separate
      const rawItems = [];
      updated.forEach(selectedPo => {
        selectedPo.lines.forEach(line => {
          rawItems.push({
            productId: line.productId._id,
            productName: line.productId.itemName || line.productId.productName || '',
            productCode: line.productId.productCode || '',
            hsnCode: line.productId.HSNCode || '',
            sourcePOId: selectedPo._id,
            sourcePONumber: selectedPo.poNumber,
            poQuantity: line.quantity,
            unitPrice: line.price,
            gst: line.gst,
            directDiscount: line.purchaseDiscount?.directDiscountPercentage || 0,
            floatingMin: line.purchaseDiscount?.floatingDiscountRange?.min || 0,
            floatingMax: line.purchaseDiscount?.floatingDiscountRange?.max || 0,
            floatingEnabled: line.purchaseDiscount?.floatingDiscountRange?.enabled || false,
            referenceFloating: line.purchaseDiscount?.referenceFloatingDiscount || 0,
            lineRef: line
          });
        });
      });

      // Merge: same productId + same unitPrice + same directDiscount + same referenceFloating
      const mergedItems = [];
      for (const raw of rawItems) {
        const existingMerge = mergedItems.find(m =>
          m.productId === raw.productId &&
          m.unitPrice === raw.unitPrice &&
          m.directDiscount === raw.directDiscount &&
          m.referenceFloating === raw.referenceFloating
        );

        if (existingMerge) {
          // Merge: combine PO quantities, track source POs
          existingMerge.poQuantity += raw.poQuantity;
          if (!existingMerge.sourcePONumber.includes(raw.sourcePONumber)) {
            existingMerge.sourcePONumber += `, ${raw.sourcePONumber}`;
          }
          existingMerge.mergedFromPOs = existingMerge.mergedFromPOs || [existingMerge.sourcePOId];
          if (!existingMerge.mergedFromPOs.includes(raw.sourcePOId)) {
            existingMerge.mergedFromPOs.push(raw.sourcePOId);
          }
        } else {
          const uiKey = [raw.productId, raw.unitPrice, raw.directDiscount, raw.referenceFloating].join('|');
          mergedItems.push({
            _uiKey: uiKey,
            serialNo: null,
            serialDraft: '',
            productId: raw.productId,
            productName: raw.productName,
            productCode: raw.productCode,
            hsnCode: raw.hsnCode,
            sourcePOId: raw.sourcePOId,
            sourcePONumber: raw.sourcePONumber,
            poQuantity: raw.poQuantity,
            companyBillQuantity: 0,
            receivedQuantity: 0,
            damageQuantity: 0,
            acceptedQuantity: 0,
            shortageQuantity: 0,
            unitPrice: raw.unitPrice,
            gst: raw.gst,
            directDiscount: raw.directDiscount,
            referenceFloating: raw.referenceFloating,
            totalPrice: 0,
            remarks: '',
            mergedFromPOs: null
          });
        }
      }

      setFormData(prev => {
        const itemsWithPreservedDetails = mergedItems.map(nextItem => {
          const existingItem = prev.items.find(currentItem =>
            currentItem.productId === nextItem.productId
            && currentItem.unitPrice === nextItem.unitPrice
            && currentItem.directDiscount === nextItem.directDiscount
            && currentItem.referenceFloating === nextItem.referenceFloating
          );
          if (!existingItem) return nextItem;

          return {
            ...nextItem,
            _uiKey: getGRNItemKey(existingItem),
            serialNo: existingItem.serialNo ?? null,
            serialDraft: existingItem.serialDraft ?? String(existingItem.serialNo ?? ''),
            companyBillQuantity: existingItem.companyBillQuantity || 0,
            receivedQuantity: existingItem.receivedQuantity || 0,
            damageQuantity: existingItem.damageQuantity || 0,
            acceptedQuantity: existingItem.acceptedQuantity || 0,
            shortageQuantity: existingItem.shortageQuantity || 0,
            totalPrice: existingItem.totalPrice || 0,
            remarks: existingItem.remarks || ''
          };
        });

        // Prune manual-position flags to rows that still exist after the PO rebuild, so removing and
        // re-adding a PO cannot carry stale intent onto a freshly re-created row.
        const survivingKeys = new Set(itemsWithPreservedDetails.map(getGRNItemKey));
        manuallyPositionedItemKeysRef.current = new Set(
          [...manuallyPositionedItemKeysRef.current].filter(key => survivingKeys.has(key))
        );

        const distinctWarehouses = new Set(
          updated
            .map((po) => po.warehouseId?._id || po.warehouseId)
            .filter(Boolean)
            .map(String)
        );
        if (distinctWarehouses.size > 1) {
          alert('Warning: Selected Purchase Orders belong to different warehouses. A single GRN can only receive into one warehouse.');
        }

        return {
          ...prev,
          poId: updated[0]._id,
          warehouseId: updated[0].warehouseId._id,
          items: itemsWithPreservedDetails
        };
      });
      return updated;
    });
  };

  // Helper: get all selected PO objects as array
  const getSelectedPOs = () => {
    if (!selectedPO) return [];
    return Array.isArray(selectedPO) ? selectedPO : [selectedPO];
  };

  // Helper: find the PO line for a given item
  const findPOLineForItem = (item) => {
    const pos = getSelectedPOs();
    if (!pos.length) return null;
    const po = pos.find(p => p._id === item.sourcePOId);
    if (po && po.lines) {
      const line = po.lines.find(l => l.productId?._id === item.productId);
      if (line) return line;
    }
    // Fallback: Try all POs
    for (const p of pos) {
      if (!p.lines) continue;
      const line = p.lines.find(l => l.productId?._id === item.productId && l.price === item.unitPrice);
      if (line) return line;
    }
    return null;
  };

  const handleSerialDraftChange = (rowKey, value) => {
    if (!/^\d*$/.test(value)) return;
    setFormData(prev => ({
      ...prev,
      items: prev.items.map(item => getGRNItemKey(item) === rowKey
        ? { ...item, serialDraft: value }
        : item)
    }));
  };

  const commitSerialNumber = (rowKey) => {
    const currentItem = formData.items.find(item => getGRNItemKey(item) === rowKey);
    if (!currentItem) return;

    const draft = String(currentItem.serialDraft ?? currentItem.serialNo ?? '').trim();

    if (!draft) {
      // Clearing the serial is explicit manual intent to unassign the row.
      manuallyPositionedItemKeysRef.current.delete(rowKey);
      setFormData(prev => ({
        ...prev,
        items: prev.items.map(item => getGRNItemKey(item) === rowKey
          ? { ...item, serialNo: null, serialDraft: '' }
          : item)
      }));
      return;
    }

    const targetSerial = parsePositiveSerial(draft);
    if (targetSerial === null) {
      // Invalid draft: revert to the committed value and leave manual-position state untouched.
      alert('Serial number must be a positive whole number.');
      setFormData(prev => ({
        ...prev,
        items: prev.items.map(item => getGRNItemKey(item) === rowKey
          ? { ...item, serialDraft: String(item.serialNo ?? '') }
          : item)
      }));
      return;
    }

    // Only a valid positive serial records manual placement so auto-numbering leaves this row alone.
    manuallyPositionedItemKeysRef.current.add(rowKey);
    setFormData(prev => ({
      ...prev,
      items: moveItemToSerial(prev.items, rowKey, targetSerial)
    }));
  };

  // Update the authoritative full item list by stable row identity, never by filtered position.
  const handleItemChange = (rowKey, field, value) => {
    setFormData(prev => {
      const itemIndex = prev.items.findIndex(item => getGRNItemKey(item) === rowKey);
      if (itemIndex < 0) return prev;

      const newItems = [...prev.items];
      const item = { ...newItems[itemIndex] };
      const isMeaningfulSearchEdit = itemSearchTerm.trim() && (
        (field === 'remarks' && String(value || '').trim())
        || (field !== 'remarks' && Number(value) > 0)
      );

      if (
        isMeaningfulSearchEdit
        && parsePositiveSerial(item.serialNo) === null
        && !manuallyPositionedItemKeysRef.current.has(rowKey)
      ) {
        const nextSerial = getNextAvailableSerial(newItems);
        item.serialNo = nextSerial;
        item.serialDraft = String(nextSerial);
      }

      if (field === 'remarks') {
        item.remarks = String(value || '').slice(0, 500);
      } else if (field === 'companyBillQuantity') {
        item.companyBillQuantity = parseInt(value) || 0;
        item.shortageQuantity = Math.max(0, item.companyBillQuantity - item.receivedQuantity);
      } else {
        item[field] = parseInt(value) || 0;
      }

      if (field === 'receivedQuantity' || field === 'damageQuantity') {
        item.acceptedQuantity = Math.max(0, item.receivedQuantity - item.damageQuantity);
        item.totalPrice = item.acceptedQuantity * item.unitPrice;
        item.shortageQuantity = Math.max(0, item.companyBillQuantity - item.receivedQuantity);
      }

      newItems[itemIndex] = item;

      if (!['companyBillQuantity', 'receivedQuantity', 'damageQuantity'].includes(field)) {
        return { ...prev, items: newItems };
      }

      // Auto-generate notes only when quantities change; serial and item-note edits must not overwrite them.
      const shortageItems = newItems.filter(i => (i.companyBillQuantity || i.poQuantity || 0) > (i.receivedQuantity || 0));
      const excessItems = newItems.filter(i => (i.receivedQuantity || 0) > (i.poQuantity || 0));
      const damageItems = newItems.filter(i => (i.damageQuantity || 0) > 0);

      const shortageNote = shortageItems.length > 0
        ? shortageItems.map(i => `${i.productName || 'Product'}: short ${(i.companyBillQuantity || i.poQuantity || 0) - (i.receivedQuantity || 0)} units`).join('; ')
        : '';
      const excessNote = excessItems.length > 0
        ? excessItems.map(i => `${i.productName || 'Product'}: excess ${(i.receivedQuantity || 0) - (i.poQuantity || 0)} units`).join('; ')
        : '';
      const damageNote = damageItems.length > 0
        ? damageItems.map(i => `${i.productName || 'Product'}: ${i.damageQuantity} units damaged`).join('; ')
        : '';

      return { ...prev, items: newItems, shortageNote, excessNote, damageNote };
    });
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const selectedPOs = getSelectedPOs();
    if (selectedPOs.length === 0 || !formData.warehouseId || !formData.items.length) {
      alert("Please select PO(s) and fill all required fields!");
      return;
    }

    const distinctWarehouses = new Set(
      selectedPOs.map((po) => po.warehouseId?._id || po.warehouseId).filter(Boolean).map(String)
    );
    if (distinctWarehouses.size > 1) {
      alert("Selected Purchase Orders belong to different warehouses. Please create separate GRNs per warehouse.");
      return;
    }

    const serialResolution = resolveSerialDrafts(formData.items);
    if (serialResolution.error) {
      alert(serialResolution.error);
      return;
    }
    const resolvedItems = serialResolution.items;

    // Validate quantities — allow 0 (product not received at all)
    for (const item of resolvedItems) {
      if (item.receivedQuantity < 0) {
        alert("Received quantity cannot be negative");
        return;
      }
      if (item.receivedQuantity < item.damageQuantity) {
        alert("Damage quantity cannot exceed received quantity");
        return;
      }
    }

    try {
      setLoading(true);
      setFormData(prev => ({ ...prev, items: resolvedItems }));

      const submitData = {
        ...formData,
        poId: selectedPOs[0]._id,
        poIds: selectedPOs.map(p => p._id),
        inspectedBy: '', // Always empty on first create — inspection is stage 2
        items: resolvedItems.map(item => {
          const submittedItem = {
            ...item,
            serialNo: parsePositiveSerial(item.serialNo),
            companyBillQuantity: item.companyBillQuantity || item.receivedQuantity,
          };
          // Remove UI-only fields that are not part of the GRN item contract.
          delete submittedItem._uiKey;
          delete submittedItem.serialDraft;
          delete submittedItem.productCode;
          delete submittedItem.hsnCode;
          return submittedItem;
        })
      };

      if (modalType === "add") {
        const response = await apiService.createGRN(submitData);
        if (response.success) {
          let msg = response.message || "GRN created successfully!";
          if (response.autoCreatedPOs?.length > 0) {
            msg += `\n\n🔄 Auto-created ${response.autoCreatedPOs.length} PO(s) for excess quantities.`;
          }
          alert(msg);
        } else {
          alert(response.message || "Failed to create GRN");
          return;
        }
      } else {
        const response = await apiService.updateGRN(editingId, submitData);
        if (response.success) {
          alert("GRN updated successfully!");
        } else {
          alert(response.message || "Failed to update GRN");
          return;
        }
      }
      
      resetForm();
      setShowModal(false);
      loadGRNs();
      loadStats();
    } catch (error) {
      console.error('Error saving GRN:', error);
      alert(error.message || 'Failed to save GRN');
    } finally {
      setLoading(false);
    }
  };

  // Handle GRN Inspection (Stage 2) — opens the view modal with inspection mode
  const [inspectMode, setInspectMode] = useState(false);
  const [inspectName, setInspectName] = useState('');
  const [shortageModal, setShortageModal] = useState(null); // { items: [...], grnId }
  const [shortageSelections, setShortageSelections] = useState({}); // { productId: 'createPO' | 'end' }

  const handleInspect = async (grnId) => {
    try {
      setLoading(true);
      const grnResponse = await apiService.getGRN(grnId);
      if (!grnResponse.success) {
        alert("Failed to load GRN details");
        return;
      }
      setViewingGRN(grnResponse.data);
      setInspectMode(true);
      setInspectName('');
      setViewModal(true);
    } catch (error) {
      console.error('Error loading GRN for inspection:', error);
      alert('Failed to load GRN');
    } finally {
      setLoading(false);
    }
  };

  const handleInspectSubmit = async () => {
    if (!inspectName.trim()) {
      alert("Please enter Inspector's name");
      return;
    }

    const grn = viewingGRN;
    // Check for shortage items (including 0 received = full shortage)
    const shortageItems = grn.items.filter(item => item.poQuantity > item.receivedQuantity);

    if (shortageItems.length > 0) {
      // Open shortage modal — use index as key (not productId) to handle same product from multiple POs
      const selections = {};
      shortageItems.forEach((item, idx) => { selections[idx] = 'createPO'; }); // default to createPO
      setShortageSelections(selections);
      setShortageModal({ items: shortageItems, grnId: grn._id });
      return;
    }

    // No shortage — submit directly
    await submitInspection(grn._id, []);
  };

  const submitInspection = async (grnId, shortageActions) => {
    try {
      setLoading(true);
      const response = await apiService.inspectGRN(grnId, { inspectedBy: inspectName, shortageActions });
      if (response.success) {
        let msg = "✅ GRN inspection completed! Stock updated.";
        if (response.autoCreatedPOs?.length > 0) {
          msg += `\n\n📝 Created ${response.autoCreatedPOs.length} Draft PO(s) for shortage — pending admin approval.`;
        }
        alert(msg);
        setViewModal(false);
        setInspectMode(false);
        setShortageModal(null);
        loadGRNs();
        loadStats();
      } else {
        alert(response.message || "Inspection failed");
      }
    } catch (error) {
      console.error('Inspection error:', error);
      alert(error.message || 'Failed to inspect GRN');
    } finally {
      setLoading(false);
    }
  };

  const handleShortageConfirm = () => {
    // Map index-based selections back to productId-based actions for the backend
    const actions = shortageModal.items.map((item, idx) => ({
      productId: item.productId?._id || item.productId,
      action: shortageSelections[idx] || 'end',
      // Include sourcePOId for items that have same productId (so backend can differentiate)
      sourcePOId: item.sourcePOId?._id || item.sourcePOId || null
    }));
    submitInspection(shortageModal.grnId, actions);
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      poId: "",
      warehouseId: "",
      items: [],
      remarks: "",
      shortageNote: "",
      excessNote: "",
      damageNote: "",
      generalNote: "",
      receivedBy: "",
      inspectedBy: ""
    });
    setSelectedPO(null);
    setSelectedSupplier(null);
    setSupplierSearch("");
    setShowSupplierDropdown(false);
    setPOSearchTerm("");
    setItemSearchTerm("");
    manuallyPositionedItemKeysRef.current.clear();
    setEditingId(null);
    setShowPODropdown(false);
    setApprovedPOs([]);
  };

  // Handle edit
  const handleEdit = async (id) => {
    try {
      setLoading(true);
      setItemSearchTerm('');
      manuallyPositionedItemKeysRef.current.clear();
      const response = await apiService.getGRN(id);
      
      if (response.success) {
        const grn = response.data;
        
        // Load full PO data with lines for the edit form
        const poIdsToLoad = [...new Set((grn.poIds?.length > 0
          ? grn.poIds.map(p => p._id || p)
          : [grn.poId?._id || grn.poId]
        ).filter(Boolean))];

        // Fetch every attached PO directly because completed/used POs are excluded
        // from the approved-PO list, while edit reconciliation still needs their lines.
        const fullPOs = await Promise.all(poIdsToLoad.map(async poId => {
          const poResponse = await apiService.getPurchaseOrder(poId);
          if (!poResponse.success || !Array.isArray(poResponse.data?.lines)) {
            throw new Error(`Unable to load purchase order ${poId}`);
          }
          return poResponse.data;
        }));

        // Set selected POs as array
        setSelectedPO(fullPOs.length > 0 ? fullPOs : null);
        
        // Set supplier from GRN
        if (grn.supplierId) {
          setSelectedSupplier(grn.supplierId);
          setSupplierSearch(grn.supplierId.name || '');
        }

        setFormData({
          poId: grn.poId?._id || grn.poId,
          warehouseId: grn.warehouseId?._id || grn.warehouseId,
          items: grn.items.map(item => ({
            ...item,
            _uiKey: String(item._id || getGRNItemKey(item)),
            serialNo: parsePositiveSerial(item.serialNo),
            serialDraft: String(item.serialNo ?? ''),
            productName: item.productId?.itemName || item.productId?.productName || '',
            productCode: item.productId?.productCode || '',
            hsnCode: item.productId?.HSNCode || '',
            productId: item.productId?._id || item.productId,
            sourcePOId: item.sourcePOId?._id || item.sourcePOId,
            sourcePONumber: item.sourcePONumber || '',
            directDiscount: item.directDiscount ?? item.purchaseDiscount?.directDiscountPercentage ?? 0,
            referenceFloating: item.referenceFloating ?? item.purchaseDiscount?.floatingDiscountPercentage ?? 0,
            remarks: item.remarks || '',
          })),
          remarks: grn.remarks || '',
          shortageNote: grn.shortageNote || '',
          excessNote: grn.excessNote || '',
          damageNote: grn.damageNote || '',
          generalNote: grn.generalNote || '',
          receivedBy: grn.receivedBy || '',
          inspectedBy: grn.inspectedBy || ''
        });
        
        setEditingId(id);
        setModalType("edit");
        setShowModal(true);
      } else {
        alert(response.message || 'Failed to load GRN details');
      }
    } catch (error) {
      console.error('Error loading GRN:', error);
      alert('Failed to load GRN details');
    } finally {
      setLoading(false);
    }
  };

  // Handle view details
  const handleView = async (id) => {
    try {
      setLoading(true);
      const response = await apiService.getGRN(id);
      
      if (response.success) {
        setViewingGRN(response.data);
        setViewModal(true);
      } else {
        console.error('API Error:', response.message);
        alert(response.message || 'Failed to load GRN details');
      }
    } catch (error) {
      console.error('Error loading GRN details:', error);
      alert('Failed to load GRN details');
    } finally {
      setLoading(false);
    }
  };

  // Handle delete
  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this GRN?')) {
      try {
        const response = await apiService.deleteGRN(id);
        if (response.success) {
          alert('GRN deleted successfully');
          loadGRNs();
          loadStats();
        } else {
          alert(response.message || 'Failed to delete GRN');
        }
      } catch (error) {
        console.error('Error deleting GRN:', error);
        alert('Failed to delete GRN');
      }
    }
  };

  // Download PDF
  const handleDownloadPDF = async () => {
    try {
      setLoading(true);
      
      // Get all GRNs for PDF (without pagination)
      const response = await apiService.getGRNs({
        search: searchTerm,
        status: activeTab === 'all' ? '' : activeTab,
        page: 1,
        limit: 10000
      });

      if (!response.success) {
        alert(response.message || 'Failed to load GRN data for PDF');
        return;
      }

      const grns = response.data || [];
      
      // Create proper PDF using jsPDF
      await generatePDF(grns);
      
      alert('PDF downloaded successfully!');
    } catch (error) {
      console.error('Error downloading PDF:', error);
      alert('Failed to download PDF');
    } finally {
      setLoading(false);
    }
  };

  // Generate PDF using jsPDF
  const generatePDF = async (grns) => {
    const doc = new jsPDF();
    const today = formatGRNDate(new Date());
    
    // Set font
    doc.setFont('helvetica');
    
    // Header
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('JAIN IMPEX', 105, 20, { align: 'center' });
    
    doc.setFontSize(16);
    doc.setFont('helvetica', 'normal');
    doc.text('Goods Received Note (GRN) Report', 105, 30, { align: 'center' });
    
    doc.setFontSize(12);
    doc.text(`Generated on: ${today}`, 105, 40, { align: 'center' });
    
    // Summary section
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Summary', 20, 55);
    
    // Summary data
    const summaryData = [
      ['Total GRNs', grns.length.toString()],
      ['Received', grns.filter(g => g.status === 'Received').length.toString()],
      ['Partial', grns.filter(g => g.status === 'Partially Received').length.toString()],
      ['Total Value', `₹${grns.reduce((sum, grn) => sum + (grn.totalAmount || 0), 0).toLocaleString('en-IN')}`]
    ];
    
    autoTable(doc, {
      startY: 60,
      head: [['Metric', 'Value']],
      body: summaryData,
      theme: 'grid',
      headStyles: { fillColor: [66, 139, 202] },
      styles: { fontSize: 10 },
      columnStyles: {
        0: { halign: 'left', fontStyle: 'bold' },
        1: { halign: 'right' }
      }
    });
    
    // Main GRN table
    let finalY = doc.lastAutoTable.finalY + 15;
    
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('GRN Details', 20, finalY);
    
    // Prepare table data
    const tableData = grns.map(grn => [
      grn.grnNo,
      grn.poId?.poNumber || 'N/A',
      grn.supplierId?.name || 'N/A',
      grn.warehouseId?.name || 'N/A',
      grn.status,
      `₹${(grn.totalAmount || 0).toLocaleString('en-IN')}`,
      formatGRNDate(grn.grnDate),
      grn.receivedBy || 'N/A'
    ]);
    
    autoTable(doc, {
      startY: finalY + 5,
      head: [['GRN No', 'PO No', 'Supplier', 'Warehouse', 'Status', 'Total Amount', 'Date', 'Received By']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [66, 139, 202] },
      styles: { fontSize: 8 },
      columnStyles: {
        5: { halign: 'right' },
        6: { halign: 'center' }
      },
      didDrawPage: (data) => {
        // Add page numbers
        const pageCount = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.text(`Page ${data.pageNumber} of ${pageCount}`, 20, doc.internal.pageSize.height - 10);
      }
    });
    
    // Add total row
    finalY = doc.lastAutoTable.finalY + 5;
    const totalAmount = grns.reduce((sum, grn) => sum + (grn.totalAmount || 0), 0);
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`Grand Total: ₹${totalAmount.toLocaleString('en-IN')}`, 20, finalY);
    
    // Detailed items section
    finalY += 15;
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Detailed Items', 20, finalY);
    
    // Add detailed items for each GRN
    grns.forEach((grn, grnIndex) => {
      if (finalY > 250) {
        doc.addPage();
        finalY = 20;
      }
      
      finalY += 10;
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text(`GRN: ${grn.grnNo} | PO: ${grn.poId?.poNumber || 'N/A'} | Supplier: ${grn.supplierId?.name || 'N/A'}`, 20, finalY);
      
      // Items table
      const itemsData = grn.items?.map(item => [
        item.productId?.productCode || 'N/A',
        item.productId?.itemName || 'N/A',
        item.poQuantity.toString(),
        item.receivedQuantity.toString(),
        item.damageQuantity.toString(),
        item.acceptedQuantity.toString(),
        `₹${item.unitPrice?.toLocaleString('en-IN')}`,
        `${item.gst}%`,
        `₹${item.totalPrice?.toLocaleString('en-IN')}`
      ]) || [];
      
      autoTable(doc, {
        startY: finalY + 5,
        head: [['Product Code', 'Item Name', 'PO Qty', 'Received Qty', 'Damage Qty', 'Accepted Qty', 'MRP', 'GST %', 'Total']],
        body: itemsData,
        theme: 'grid',
        headStyles: { fillColor: [52, 152, 219] },
        styles: { fontSize: 7 },
        columnStyles: {
          6: { halign: 'right' },
          8: { halign: 'right' }
        },
        didDrawPage: (data) => {
          const pageCount = doc.getNumberOfPages();
          doc.setFontSize(8);
          doc.text(`Page ${data.pageNumber} of ${pageCount}`, 20, doc.internal.pageSize.height - 10);
        }
      });
      
      finalY = doc.lastAutoTable.finalY + 10;
    });
    
    // Generate PDF blob to get file size
    const pdfBlob = doc.output('blob');
    const fileName = `GRN-Report-${new Date().toISOString().split('T')[0]}.pdf`;
    
    // Save the PDF
    doc.save(fileName);
    
    // Log the download
    await logDownload(
      'GRN Entry',
      `GRN Report - ${new Date().toISOString().split('T')[0]}`,
      'PDF',
      pdfBlob.size,
      {
        filters: {
          searchTerm: searchTerm,
          status: activeTab === 'all' ? '' : activeTab,
          grnsCount: grns.length,
          totalValue: grns.reduce((sum, grn) => sum + (grn.totalAmount || 0), 0)
        }
      }
    );
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showPODropdown && !event.target.closest('.po-search-container')) {
        setShowPODropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showPODropdown]);

  // Pagination controls
  const renderPagination = () => {
    const pages = [];
    const maxVisiblePages = 5;
    
    let startPage = Math.max(1, currentPage - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(
        <button
          key={i}
          onClick={() => setCurrentPage(i)}
          className={`px-3 py-1 rounded ${
            currentPage === i
              ? 'bg-blue-600 text-white'
              : 'bg-white text-gray-700 hover:bg-gray-100'
          }`}
        >
          {i}
        </button>
      );
    }

    return (
      <div className="flex items-center justify-between mt-4">
        <div className="text-sm text-gray-700">
          Showing {((currentPage - 1) * limit) + 1} to {Math.min(currentPage * limit, totalRecords)} of {totalRecords} entries
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            disabled={currentPage === 1}
            className="p-1 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
          >
            <ChevronLeft size={20} />
          </button>
          
          {pages}
          
          <button
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            disabled={currentPage === totalPages}
            className="p-1 rounded disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-100"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
    );
  };

  const visibleGRNItems = useMemo(() => {
    const query = itemSearchTerm.trim().toLowerCase();

    return formData.items
      .map((item, originalIndex) => ({
        item,
        originalIndex,
        rowKey: getGRNItemKey(item)
      }))
      .filter(({ item }) => {
        if (!query) return true;
        const hasProductQuery = /[^\s/._-]/.test(query);
        return (hasProductQuery && matchesProductSearch(item, query))
          || String(item.sourcePONumber || '').toLowerCase().includes(query);
      })
      .sort((a, b) => {
        const serialA = parsePositiveSerial(a.item.serialNo) ?? Number.POSITIVE_INFINITY;
        const serialB = parsePositiveSerial(b.item.serialNo) ?? Number.POSITIVE_INFINITY;
        return serialA - serialB || a.originalIndex - b.originalIndex;
      });
  }, [formData.items, itemSearchTerm]);

  return (
    <div className="max-w-full min-h-screen p-6 mx-auto bg-gray-50">
      {/* Header and Stats */}
      <div className="p-6 mb-6 bg-white rounded-lg shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Package className="text-blue-600" size={24} />
            <h1 className="text-2xl font-bold text-gray-800">GRN Entry Module</h1>
          </div>
          <div className="flex items-center gap-2">
            <RefreshButton onClick={() => { loadGRNs(); loadStats(); }} refreshing={loading} />
            <button
              onClick={() => {
                setShowModal(true);
                setModalType("add");
                resetForm();
              }}
              className="flex items-center gap-2 px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              disabled={loading}
            >
              <Plus size={16} />
              Create GRN
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 gap-4 mb-6 md:grid-cols-4">
          <div className="p-4 rounded-lg bg-blue-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-600">Total GRNs</p>
                <p className="text-2xl font-bold text-blue-800">{stats.totalGRNs}</p>
              </div>
              <FileText className="text-blue-600" size={24} />
            </div>
          </div>
          <div className="p-4 rounded-lg bg-green-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-600">This Month</p>
                <p className="text-2xl font-bold text-green-800">{stats.monthlyGRNs}</p>
              </div>
              <Package className="text-green-600" size={24} />
            </div>
          </div>
          <div className="p-4 rounded-lg bg-purple-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-purple-600">This Year</p>
                <p className="text-2xl font-bold text-purple-800">{stats.yearlyGRNs}</p>
              </div>
              <Package className="text-purple-600" size={24} />
            </div>
          </div>
          <div className="p-4 rounded-lg bg-orange-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-orange-600">Total Value</p>
                <p className="text-2xl font-bold text-orange-800">
                  ₹{(stats.totalValue || 0).toLocaleString()}
                </p>
              </div>
              <FileText className="text-orange-600" size={24} />
            </div>
          </div>
        </div>

        {/* Tabs and Search */}
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex p-1 bg-gray-100 rounded-lg flex-wrap">
            <button
              onClick={() => { setActiveTab("all"); setCurrentPage(1); }}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "all" ? "bg-white text-blue-600 shadow-sm" : "text-gray-600 hover:text-gray-800"
              }`}
            >
              All
            </button>
            <button
              onClick={() => { setActiveTab("Draft"); setCurrentPage(1); }}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "Draft" ? "bg-white text-orange-600 shadow-sm" : "text-gray-600 hover:text-gray-800"
              }`}
            >
              Draft
            </button>
            <button
              onClick={() => { setActiveTab("Received"); setCurrentPage(1); }}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "Received" ? "bg-white text-green-600 shadow-sm" : "text-gray-600 hover:text-gray-800"
              }`}
            >
              Received
            </button>
            <button
              onClick={() => { setActiveTab("Partially Received"); setCurrentPage(1); }}
              className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === "Partially Received" ? "bg-white text-yellow-600 shadow-sm" : "text-gray-600 hover:text-gray-800"
              }`}
            >
              Partial
            </button>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search className="absolute text-gray-400 transform -translate-y-1/2 left-3 top-1/2" size={16} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Search GRNs... (Ctrl+F)"
                className="py-2 pl-10 pr-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <input type="date" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setCurrentPage(1); }}
              className="py-2 px-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" title="From Date" />
            <input type="date" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setCurrentPage(1); }}
              className="py-2 px-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500" title="To Date" />
            {(dateFrom || dateTo) && (
              <button onClick={() => { setDateFrom(""); setDateTo(""); setCurrentPage(1); }}
                className="text-xs text-red-600 hover:text-red-800 underline">Clear dates</button>
            )}
            <button
              onClick={handleDownloadPDF}
              className="flex items-center gap-2 px-4 py-2 text-green-600 bg-green-50 rounded-lg hover:bg-green-100"
              disabled={loading}
            >
              <Download size={16} />
              PDF
            </button>
          </div>
        </div>
      </div>

      {/* GRN List Table */}
      <div className="overflow-hidden bg-white rounded-lg shadow-sm">
        {loading && (
          <div className="p-4 text-center">Loading...</div>
        )}
        
        {/* Filter Results Summary */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <div className="text-sm text-gray-600">
              Showing {grnList.length} of {totalRecords} GRNs
              {(activeTab !== 'all' || searchTerm) && (
                <span className="ml-2 text-blue-600">(filtered)</span>
              )}
              {activeTab === 'Partially Received' && (
                <span className="ml-2 text-yellow-600">• GRNs with partially received items</span>
              )}
            </div>
            <div className="text-sm text-gray-500">
              {grnList.length > 0 && (
                <>Total Value: ₹{grnList.reduce((sum, grn) => sum + (grn.totalAmount || 0), 0).toLocaleString()}</>
              )}
            </div>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">GRN No</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">PO No</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Supplier</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Warehouse</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Total Amount</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Date</th>
                <th className="px-6 py-3 text-xs font-medium tracking-wider text-left text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {grnList.length === 0 ? (
                <tr>
                  <td colSpan="8" className="px-6 py-4 text-center text-gray-500 whitespace-nowrap">
                    {loading ? 'Loading...' : 'No GRNs found'}
                  </td>
                </tr>
              ) : (
                grnList.map((grn) => (
                  <tr key={grn._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900 whitespace-nowrap">{grn.grnNo}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{grn.poId?.poNumber}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{grn.supplierId?.name}</td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">{grn.warehouseId?.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        grn.status === 'Received' ? 'bg-green-100 text-green-800' :
                        grn.status === 'Partially Received' ? 'bg-yellow-100 text-yellow-800' :
                        grn.status === 'Draft' ? 'bg-orange-100 text-orange-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {grn.status === 'Partially Received' ? (
                          <>
                            <span className="w-2 h-2 bg-yellow-500 rounded-full mr-1"></span>
                            Partial
                          </>
                        ) : (
                          grn.status
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                      ₹{grn.totalAmount?.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 whitespace-nowrap">
                      {formatGRNDate(grn.grnDate)}
                    </td>
                    <td className="px-6 py-4 text-sm font-medium whitespace-nowrap">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleView(grn._id)}
                          className="text-green-600 hover:text-green-900"
                          disabled={loading}
                          title="View Details"
                        >
                          <Eye size={16} />
                        </button>
                        {/* Inspect button for Draft GRNs (Stage 2) */}
                        {grn.status === 'Draft' && (
                          <button
                            onClick={() => handleInspect(grn._id)}
                            className="px-2 py-1 text-xs font-semibold text-white bg-orange-500 rounded hover:bg-orange-600"
                            disabled={loading}
                            title="Inspect & Complete GRN"
                          >
                            Inspect
                          </button>
                        )}
                        {/* Edit only for Draft GRNs */}
                        {grn.status === 'Draft' && !grn.isInvoiceCreated && (
                          <button
                            onClick={() => handleEdit(grn._id)}
                            className="text-blue-600 hover:text-blue-900"
                            disabled={loading}
                            title="Edit GRN"
                          >
                            <Edit2 size={16} />
                          </button>
                        )}
                        {/* Delete only for Draft GRNs */}
                        {grn.status === 'Draft' && !grn.isInvoiceCreated && (
                          <button
                            onClick={() => handleDelete(grn._id)}
                            className="text-red-600 hover:text-red-900"
                            disabled={loading}
                            title="Delete GRN"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        {grnList.length > 0 && renderPagination()}
      </div>

      {/* Create/Edit Modal — REDESIGNED: Supplier → PO → Items flow */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 bg-black bg-opacity-60 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl my-4 min-h-[85vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-t-2xl">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white bg-opacity-20 rounded-lg">
                  <Package className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">
                    {modalType === "add" ? "Create New GRN" : "Edit GRN"}
                  </h2>
                  <p className="text-blue-100 text-sm">
                    {modalType === "add"
                      ? "Select supplier → Choose PO → Enter received quantities"
                      : "Source supplier and POs are locked → Update quantities and notes"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => { setShowModal(false); resetForm(); }}
                className="p-2 text-white hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
                disabled={loading}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} data-grn-form className="p-6">
              {/* Step 1: Supplier Selection */}
              <div className="mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold">1</div>
                  <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Select Supplier</h3>
                  {selectedSupplier && <span className="ml-2 flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-200"><CheckCircle size={12} /> Selected</span>}
                </div>
                <div className="relative">
                  <div className="flex items-center gap-3">
                    <div className="relative flex-1">
                      <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                      <input type="text" placeholder="Search supplier by name..." value={supplierSearch}
                        onChange={(e) => { setSupplierSearch(e.target.value); setShowSupplierDropdown(true); }}
                        onFocus={() => setShowSupplierDropdown(true)}
                        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent text-base disabled:bg-gray-100 disabled:text-gray-600" disabled={loading || modalType === "edit"} />
                    </div>
                    {selectedSupplier && modalType === "add" && (
                      <button type="button" onClick={() => { setSelectedSupplier(null); setSupplierSearch(""); setSelectedPO(null); setItemSearchTerm(''); manuallyPositionedItemKeysRef.current.clear(); setFormData(prev => ({ ...prev, poId: "", items: [] })); setApprovedPOs([]); }}
                        className="px-3 py-3 text-sm text-red-600 bg-red-50 rounded-xl hover:bg-red-100 border border-red-200 transition-colors">Change</button>
                    )}
                  </div>
                  {modalType === "add" && showSupplierDropdown && !selectedSupplier && (
                    <div className="absolute z-50 w-full mt-2 bg-white border border-gray-200 rounded-xl shadow-xl max-h-64 overflow-y-auto">
                      {suppliers.filter(s => !supplierSearch || s.name?.toLowerCase().includes(supplierSearch.toLowerCase()) || s.companyName?.toLowerCase().includes(supplierSearch.toLowerCase())).slice(0, 15).map(s => (
                        <div key={s._id} onClick={() => { setSelectedSupplier(s); setSupplierSearch(s.name); setShowSupplierDropdown(false); setSelectedPO(null); setItemSearchTerm(''); manuallyPositionedItemKeysRef.current.clear(); setFormData(prev => ({ ...prev, poId: "", items: [] })); setPOSearchTerm(""); }}
                          className="px-4 py-3 hover:bg-blue-50 cursor-pointer border-b border-gray-50 last:border-0 transition-colors">
                          <div className="font-medium text-gray-900">{s.name}</div>
                          {s.companyName && <div className="text-xs text-gray-500">{s.companyName}</div>}
                        </div>
                      ))}
                      {suppliers.filter(s => !supplierSearch || s.name?.toLowerCase().includes(supplierSearch.toLowerCase())).length === 0 && (
                        <div className="p-4 text-center text-gray-500 text-sm">No suppliers found</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Step 2: PO Selection (always show when supplier selected — multi-select) */}
              {selectedSupplier && (
                <div className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold">2</div>
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                      {modalType === "add" ? "Select Purchase Orders" : "Attached Purchase Orders"}
                    </h3>
                    <span className="text-xs text-gray-500 ml-2">
                      {modalType === "add"
                        ? `(${approvedPOs.length} available — select multiple)`
                        : `(${getSelectedPOs().length} attached — locked after creation)`}
                    </span>
                    {getSelectedPOs().length > 0 && (
                      <span className="ml-2 flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full border border-green-200">
                        <CheckCircle size={12} /> {getSelectedPOs().length} selected
                      </span>
                    )}
                  </div>
                  {modalType === "add" && (
                    <div className="relative po-search-container mb-3">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                      <input type="text" placeholder={`Search POs for ${selectedSupplier.name}...`} value={poSearchTerm}
                        onChange={(e) => setPOSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 text-sm" disabled={loading} />
                    </div>
                  )}
                  {searchingPOs && modalType === "add" ? (
                    <div className="flex items-center justify-center py-6 text-gray-500"><Loader className="w-5 h-5 animate-spin mr-2" /> Loading POs...</div>
                  ) : (modalType === "edit" ? getSelectedPOs() : approvedPOs).length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs text-blue-600 font-medium mb-1">
                        {modalType === "add"
                          ? "✓ Click to select/deselect POs. Multiple POs can be combined into one GRN."
                          : "Source POs cannot be changed on an existing Draft GRN. Delete and recreate the Draft to use different POs."}
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-60 overflow-y-auto pr-1">
                        {(modalType === "edit" ? getSelectedPOs() : approvedPOs).map((po) => {
                          const totalItems = po.lines?.length || 0;
                          const totalValue = po.lines?.reduce((sum, l) => sum + (l.quantity * l.price), 0) || 0;
                          const isChecked = getSelectedPOs().some(p => p._id === po._id);
                          return (
                            <div
                              key={po._id}
                              onClick={() => { if (modalType === "add") handlePOSelect(po); }}
                              className={`p-3 bg-white border-2 rounded-xl transition-all group ${modalType === "add" ? 'cursor-pointer' : 'cursor-default'} ${isChecked ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-300' : 'border-gray-200 hover:border-blue-300'}`}
                            >
                              <div className="flex items-start gap-2">
                                <input type="checkbox" checked={isChecked} readOnly className="mt-1 w-4 h-4 text-blue-600 rounded border-gray-300" />
                                <div className="flex-1 min-w-0">
                                  <div className="flex justify-between items-start">
                                    <div className="font-bold text-sm text-gray-900">{po.poNumber}</div>
                                    <span className="text-[10px] font-semibold text-green-700 bg-green-100 px-1.5 py-0.5 rounded">Approved</span>
                                  </div>
                                  <div className="text-xs text-gray-500 mt-0.5">{new Date(po.orderDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} • {totalItems} items • ₹{totalValue.toLocaleString('en-IN')}</div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {getSelectedPOs().length > 0 && (
                        <div className="flex items-center justify-between bg-blue-50 border border-blue-200 rounded-xl px-4 py-2">
                          <span className="text-sm text-blue-700 font-medium">{getSelectedPOs().length} PO(s) selected — {formData.items.length} total items</span>
                          {modalType === "add" && (
                            <button type="button" onClick={() => { setSelectedPO(null); setItemSearchTerm(''); manuallyPositionedItemKeysRef.current.clear(); setFormData(prev => ({ ...prev, poId: "", items: [] })); }}
                              className="text-xs text-red-600 hover:text-red-800 underline">Clear All</button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-6 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200">
                      <Package className="mx-auto mb-2 text-gray-300" size={32} />
                      <p className="text-sm text-gray-500">No approved POs found for {selectedSupplier.name}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: GRN Items */}
              {formData.items.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold">3</div>
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Enter Received Quantities</h3>
                    <span className="ml-auto text-sm font-semibold text-gray-700">
                      Total: ₹{formData.items.reduce((s, item) => s + ((item.acceptedQuantity || 0) * (item.unitPrice || 0)), 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                      <input
                        type="text"
                        value={itemSearchTerm}
                        onChange={(e) => setItemSearchTerm(e.target.value)}
                        placeholder="Search product name, code, HSN, or PO number..."
                        className="w-full rounded-xl border border-gray-300 py-2.5 pl-10 pr-10 text-sm focus:border-transparent focus:ring-2 focus:ring-blue-500"
                        disabled={loading}
                      />
                      {itemSearchTerm && (
                        <button
                          type="button"
                          onClick={() => setItemSearchTerm('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                          aria-label="Clear product search"
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>
                    <span className="text-xs font-medium text-gray-500">
                      Showing {visibleGRNItems.length} of {formData.items.length} products
                    </span>
                  </div>
                  {itemSearchTerm.trim() && (
                    <p className="mb-3 text-xs text-blue-600">
                      Entering a quantity or item note assigns the next available serial number automatically.
                    </p>
                  )}
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="min-w-full">
                      <thead className="bg-gradient-to-r from-gray-50 to-gray-100">
                        <tr>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase w-14">Sr#</th>
                          <th className="px-3 py-3 text-xs font-semibold text-left text-gray-600 uppercase">Product</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">PO#</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">PO Qty</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">Bill Qty</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">Received*</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">Damage</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">Accepted</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">Shortage</th>
                          <th className="px-2 py-3 text-xs font-semibold text-center text-gray-600 uppercase">MRP</th>
                          <th className="px-2 py-3 text-xs font-semibold text-right text-gray-600 uppercase">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {visibleGRNItems.map(({ item, originalIndex, rowKey }) => {
                          const poLine = findPOLineForItem(item);
                          const discountInfo = poLine?.purchaseDiscount;
                          return (
                            <tr key={rowKey} className="hover:bg-blue-50/30 transition-colors">
                              <td className="px-2 py-2 text-center">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  value={item.serialDraft ?? String(item.serialNo ?? '')}
                                  onChange={(e) => handleSerialDraftChange(rowKey, e.target.value)}
                                  onBlur={() => commitSerialNumber(rowKey)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  className="w-12 px-1 py-1 text-xs text-center border border-gray-300 rounded focus:ring-1 focus:ring-blue-500"
                                  placeholder={`${originalIndex + 1}`}
                                  aria-label={`Serial number for ${item.productName || 'product'}`}
                                  disabled={loading}
                                />
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-medium text-gray-900 text-sm">{poLine?.productId?.itemName || 'Product'}</div>
                                <div className="text-[10px] text-gray-500">{poLine?.productId?.productCode}</div>
                                {discountInfo?.hasDiscount && (
                                  <div className="mt-0.5 flex flex-wrap gap-0.5">
                                    {discountInfo.directDiscountPercentage > 0 && <span className="text-[9px] font-medium text-green-700 bg-green-100 px-1 py-0 rounded">D:{discountInfo.directDiscountPercentage}%</span>}
                                    {discountInfo.floatingDiscountRange?.enabled && <span className="text-[9px] font-medium text-blue-700 bg-blue-100 px-1 py-0 rounded">F:{discountInfo.floatingDiscountRange.min}-{discountInfo.floatingDiscountRange.max}%</span>}
                                  </div>
                                )}
                                <div className="mt-2 min-w-[190px]">
                                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-gray-500">
                                    Item Note (optional)
                                  </label>
                                  <textarea
                                    rows={2}
                                    maxLength={500}
                                    value={item.remarks || ''}
                                    onChange={(e) => handleItemChange(rowKey, 'remarks', e.target.value)}
                                    placeholder="Note for this product"
                                    disabled={loading}
                                    className="w-full resize-y rounded border border-gray-300 px-2 py-1.5 text-xs focus:border-blue-500 focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100"
                                  />
                                </div>
                              </td>
                              <td className="px-2 py-2 text-center text-[10px] text-gray-500 font-mono">
                                {item.mergedFromPOs ? (
                                  <span className="text-purple-600 font-medium" title={item.sourcePONumber}>Merged ({item.mergedFromPOs.length})</span>
                                ) : (
                                  item.sourcePONumber || '-'
                                )}
                              </td>
                              <td className="px-2 py-2 text-center text-sm font-semibold text-gray-700">{item.poQuantity}</td>
                              <td className="px-2 py-2 text-center">
                                <input type="number" min="0" value={item.companyBillQuantity || ''} onChange={(e) => handleItemChange(rowKey, 'companyBillQuantity', e.target.value)}
                                  className="w-16 px-1 py-1 text-sm text-center border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" placeholder="0" disabled={loading} />
                              </td>
                              <td className="px-2 py-2 text-center">
                                <input type="number" min="0" value={item.receivedQuantity || ''} onChange={(e) => handleItemChange(rowKey, 'receivedQuantity', e.target.value)}
                                  className="w-16 px-1 py-1 text-sm text-center border border-blue-300 rounded focus:ring-1 focus:ring-blue-500 bg-blue-50" disabled={loading} required />
                              </td>
                              <td className="px-2 py-2 text-center">
                                <input type="number" min="0" max={item.receivedQuantity} value={item.damageQuantity || ''} onChange={(e) => handleItemChange(rowKey, 'damageQuantity', e.target.value)}
                                  className="w-16 px-1 py-1 text-sm text-center border border-gray-300 rounded focus:ring-1 focus:ring-blue-500" placeholder="0" disabled={loading} />
                              </td>
                              <td className="px-2 py-2 text-center">
                                <span className={`inline-block px-2 py-0.5 rounded text-sm font-bold ${item.acceptedQuantity === 0 ? 'bg-gray-100 text-gray-500' : item.acceptedQuantity < item.poQuantity ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}>{item.acceptedQuantity}</span>
                              </td>
                              <td className="px-2 py-2 text-center">
                                {(() => {
                                  const diff = (item.companyBillQuantity || 0) - (item.receivedQuantity || 0);
                                  if (diff > 0) return <span className="text-sm font-medium text-red-600">-{diff}</span>;
                                  if (diff < 0) return <span className="text-sm font-medium text-green-600">+{Math.abs(diff)}</span>;
                                  return <span className="text-sm text-gray-400">0</span>;
                                })()}
                              </td>
                              <td className="px-2 py-2 text-center text-sm text-gray-700">₹{item.unitPrice?.toLocaleString()}</td>
                              <td className="px-2 py-2 text-right text-sm font-bold text-gray-900">₹{((item.acceptedQuantity || 0) * (item.unitPrice || 0)).toLocaleString()}</td>
                            </tr>
                          );
                        })}
                        {visibleGRNItems.length === 0 && (
                          <tr>
                            <td colSpan="11" className="px-4 py-10 text-center text-sm text-gray-500">
                              No PO products match “{itemSearchTerm}”. Clear the search to see all products; entered details are preserved.
                            </td>
                          </tr>
                        )}
                      </tbody>
                      <tfoot className="bg-gray-50">
                        <tr>
                          <td className="px-2 py-3 font-semibold text-sm text-gray-700 text-center" colSpan="5">Total</td>
                          <td className="px-2 py-3 text-center font-bold text-blue-700">{formData.items.reduce((s, i) => s + (i.receivedQuantity || 0), 0)}</td>
                          <td className="px-2 py-3 text-center text-xs text-gray-500">{formData.items.reduce((s, i) => s + (i.damageQuantity || 0), 0)}</td>
                          <td className="px-2 py-3 text-center font-bold text-green-700">{formData.items.reduce((s, i) => s + (i.acceptedQuantity || 0), 0)}</td>
                          <td className="px-2 py-3 text-center text-red-600 font-medium">{formData.items.reduce((s, i) => s + (i.shortageQuantity || 0), 0)}</td>
                          <td></td>
                          <td className="px-2 py-3 text-right font-bold text-lg text-blue-700">₹{formData.items.reduce((s, i) => s + ((i.acceptedQuantity || 0) * (i.unitPrice || 0)), 0).toLocaleString('en-IN')}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              {/* Step 4: Additional Fields */}
              {formData.items.length > 0 && (
                <div className="mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold">4</div>
                    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Additional Details</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl border border-gray-200">
                    <div>
                      <label className="block mb-1.5 text-sm font-medium text-gray-700">Received By</label>
                      <input type="text" value={formData.receivedBy} onChange={(e) => setFormData(prev => ({ ...prev, receivedBy: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm" placeholder="Name of person who received goods" disabled={loading} />
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium text-gray-500">Inspected By</label>
                      <input type="text" value="" readOnly
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg bg-gray-100 text-sm text-gray-400 cursor-not-allowed" placeholder="Filled during inspection stage" disabled={true} />
                      <p className="text-[10px] text-gray-400 mt-1">This will be filled when the inspector verifies the GRN</p>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block mb-1.5 text-sm font-medium text-gray-700">Remarks</label>
                      <textarea value={formData.remarks} onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 text-sm resize-none" rows="2" placeholder="Any additional remarks..." disabled={loading} />
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium text-amber-700">Shortage Note</label>
                      <textarea value={formData.shortageNote} onChange={(e) => setFormData(prev => ({ ...prev, shortageNote: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-amber-200 rounded-lg focus:ring-2 focus:ring-amber-400 text-sm resize-none bg-amber-50/50" rows="2" placeholder="Note about shortage items..." disabled={loading} />
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium text-blue-700">Excess Note</label>
                      <textarea value={formData.excessNote} onChange={(e) => setFormData(prev => ({ ...prev, excessNote: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-400 text-sm resize-none bg-blue-50/50" rows="2" placeholder="Note about excess items..." disabled={loading} />
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium text-red-700">Damage Note</label>
                      <textarea value={formData.damageNote} onChange={(e) => setFormData(prev => ({ ...prev, damageNote: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-red-200 rounded-lg focus:ring-2 focus:ring-red-400 text-sm resize-none bg-red-50/50" rows="2" placeholder="Note about damaged items..." disabled={loading} />
                    </div>
                    <div>
                      <label className="block mb-1.5 text-sm font-medium text-slate-700">General Note</label>
                      <textarea value={formData.generalNote} onChange={(e) => setFormData(prev => ({ ...prev, generalNote: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-400 text-sm resize-none bg-slate-50/50" rows="2" placeholder="General observations..." disabled={loading} />
                    </div>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              {formData.items.length > 0 ? (
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <div className="text-sm text-green-600 font-medium flex items-center gap-1.5">
                    <CheckCircle size={16} />
                    Ready — {formData.items.filter(i => i.receivedQuantity > 0).length}/{formData.items.length} items filled
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => { setShowModal(false); resetForm(); }}
                      className="px-5 py-2.5 text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 font-medium text-sm" disabled={loading}>Cancel</button>
                    <button type="submit" className="px-6 py-2.5 text-white bg-blue-600 rounded-xl hover:bg-blue-700 disabled:opacity-50 font-medium text-sm flex items-center gap-2 shadow-sm" disabled={loading}>
                      {loading && <Loader size={16} className="animate-spin" />}
                      {loading ? 'Saving...' : (modalType === "add" ? "Create GRN" : "Update GRN")}
                    </button>
                  </div>
                </div>
              ) : !selectedSupplier ? (
                <div className="text-center py-10 text-gray-400">
                  <Building2 size={48} className="mx-auto mb-3 text-gray-300" />
                  <p className="text-base font-medium text-gray-500">Select a supplier to begin</p>
                  <p className="text-sm">Then pick approved PO(s) to create the GRN</p>
                </div>
              ) : getSelectedPOs().length === 0 ? null : null}
            </form>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {viewModal && viewingGRN && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-800">GRN Details - {viewingGRN.grnNo}</h2>
                <button
                  onClick={() => setViewModal(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={24} />
                </button>
              </div>

              {/* GRN Header Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-blue-800 mb-3">Basic Information</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium">GRN Number:</span>
                      <span className="text-blue-600 font-bold">{viewingGRN.grnNo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">PO Number:</span>
                      <span>
                        {viewingGRN.poIds && viewingGRN.poIds.length > 1 
                          ? `${viewingGRN.poIds.length} POs` 
                          : viewingGRN.poId?.poNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">GRN Date:</span>
                      <span>{formatGRNDate(viewingGRN.grnDate)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Status:</span>
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                        viewingGRN.status === 'Received' ? 'bg-green-100 text-green-800' :
                        viewingGRN.status === 'Partially Received' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {viewingGRN.status}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-green-800 mb-3">Parties Information</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium">Supplier:</span>
                      <span>{viewingGRN.supplierId?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Company:</span>
                      <span>{viewingGRN.supplierId?.companyName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Warehouse:</span>
                      <span>{viewingGRN.warehouseId?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Location:</span>
                      <span>{viewingGRN.warehouseId?.address?.city}, {viewingGRN.warehouseId?.address?.state}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="bg-purple-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-purple-800 mb-3">Contact Information</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium">Received By:</span>
                      <span>{viewingGRN.receivedBy || 'Not specified'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Inspected By:</span>
                      <span>{viewingGRN.inspectedBy || 'Not specified'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Created By:</span>
                      <span>{viewingGRN.createdBy?.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Created On:</span>
                      <span>{formatGRNDate(viewingGRN.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-orange-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold text-orange-800 mb-3">Financial Information</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="font-medium">Total Amount:</span>
                      <span className="text-xl font-bold text-orange-600">₹{(viewingGRN.items?.reduce((sum, item) => sum + (item.acceptedQuantity || item.quantity || 0) * (item.unitPrice || 0), 0) || viewingGRN.totalAmount)?.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Total Items:</span>
                      <span>{viewingGRN.items?.length} products</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Total Received Qty:</span>
                      <span>{viewingGRN.items?.reduce((sum, item) => sum + item.receivedQuantity, 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-medium">Total Accepted Qty:</span>
                      <span>{viewingGRN.items?.reduce((sum, item) => sum + item.acceptedQuantity, 0)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* PO References */}
              <div className="mb-6 bg-indigo-50 p-4 rounded-lg">
                <h3 className="text-lg font-semibold text-indigo-800 mb-3">Purchase Orders</h3>
                <div className="flex flex-wrap gap-2">
                  {(viewingGRN.poIds && viewingGRN.poIds.length > 0 ? viewingGRN.poIds : [viewingGRN.poId]).map((po, i) => (
                    <span key={i} className="px-3 py-1 bg-white border border-indigo-200 rounded-full text-sm font-medium text-indigo-700">
                      {po?.poNumber || (typeof po === 'string' ? po.slice(-8) : 'PO')}
                    </span>
                  ))}
                </div>
                {viewingGRN.autoCreatedPOs?.length > 0 && (
                  <div className="mt-3 border-t border-indigo-200 pt-3">
                    <p className="text-sm font-medium text-indigo-700 mb-2">Auto-Created POs:</p>
                    <div className="space-y-1">
                      {viewingGRN.autoCreatedPOs.map((apo, i) => (
                        <div key={i} className="flex items-center gap-2 text-sm">
                          <span className={`px-2 py-0.5 rounded text-xs font-bold ${apo.reason === 'excess' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                            {apo.reason === 'excess' ? '↑ Excess' : '↓ Shortage'}
                          </span>
                          <span className="font-medium">{apo.poNumber}</span>
                          <span className="text-gray-500">— {apo.quantity} units</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Items Details — sorted by serial number */}
              <div className="mb-6">
                <h3 className="text-xl font-semibold text-gray-800 mb-4">Items Details</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full border border-gray-300 rounded-lg">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">Sr#</th>
                        <th className="px-3 py-3 text-xs font-medium text-left text-gray-500 uppercase border-b">Product</th>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">Source PO</th>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">PO Qty</th>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">Bill Qty</th>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">Received</th>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">Damage</th>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">Accepted</th>
                        <th className="px-3 py-3 text-xs font-medium text-center text-gray-500 uppercase border-b">Shortage</th>
                        <th className="px-3 py-3 text-xs font-medium text-right text-gray-500 uppercase border-b">MRP</th>
                        <th className="px-3 py-3 text-xs font-medium text-right text-gray-500 uppercase border-b">Total</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {[...(viewingGRN.items || [])].sort((a, b) => {
                        const serialA = parsePositiveSerial(a.serialNo) ?? Number.POSITIVE_INFINITY;
                        const serialB = parsePositiveSerial(b.serialNo) ?? Number.POSITIVE_INFINITY;
                        return serialA - serialB;
                      }).map((item, index) => (
                        <tr key={item._id || getGRNItemKey(item)} className="hover:bg-gray-50">
                          <td className="px-3 py-3 text-sm text-center border-b font-bold text-blue-600">{item.serialNo || index + 1}</td>
                          <td className="px-3 py-3 text-sm border-b">
                            <div className="font-medium">{item.productId?.itemName}</div>
                            <div className="text-xs text-gray-500">{item.productId?.productCode} | HSN: {item.productId?.HSNCode || '-'}</div>
                            {item.remarks && (
                              <div className="mt-2 max-w-xs whitespace-pre-wrap break-words rounded border border-blue-200 bg-blue-50 px-2 py-1.5 text-xs text-blue-800">
                                <span className="font-semibold">Item Note:</span> {item.remarks}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs text-center border-b text-gray-500">
                            {(() => {
                              const poNumbers = item.sourcePONumber ? item.sourcePONumber.split(', ') : [];
                              // Find if this item has an auto-excess PO that's NOT already in sourcePONumber
                              const itemProductId = item.productId?._id || item.productId;
                              const excessForItem = viewingGRN.autoCreatedPOs?.find(a => 
                                a.reason === 'excess' && 
                                (a.productId === itemProductId || !a.productId) &&
                                !poNumbers.includes(a.poNumber)
                              );
                              // Also check if received > original PO qty (indicates excess happened for this item)
                              const hasExcess = item.receivedQuantity > (item.poQuantity - (excessForItem?.quantity || 0));
                              
                              const allPOs = [...poNumbers];
                              if (excessForItem && hasExcess && !allPOs.includes(excessForItem.poNumber)) {
                                allPOs.push(excessForItem.poNumber);
                              }

                              if (allPOs.length === 0) return '-';

                              return (
                                <div className="space-y-0.5">
                                  {allPOs.map((po, i) => {
                                    const autoExcess = viewingGRN.autoCreatedPOs?.find(a => a.poNumber === po && a.reason === 'excess');
                                    const autoShortage = viewingGRN.autoCreatedPOs?.find(a => a.poNumber === po && a.reason === 'shortage');
                                    return (
                                      <div key={i} className="flex items-center justify-center gap-1 flex-wrap">
                                        <span className="font-mono text-[10px]">{po}</span>
                                        {autoExcess && (
                                          <span className="text-[9px] bg-green-100 text-green-700 px-1 rounded font-bold">+{autoExcess.quantity}</span>
                                        )}
                                        {autoShortage && (
                                          <span className="text-[9px] bg-orange-100 text-orange-700 px-1 rounded font-bold">-{autoShortage.quantity}</span>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="px-3 py-3 text-sm text-center border-b font-semibold">{item.poQuantity}</td>
                          <td className="px-3 py-3 text-sm text-center border-b">{item.companyBillQuantity || '-'}</td>
                          <td className="px-3 py-3 text-sm text-center border-b font-medium text-blue-600">{item.receivedQuantity}</td>
                          <td className="px-3 py-3 text-sm text-center border-b">
                            <span className={item.damageQuantity > 0 ? 'text-red-600 font-medium' : 'text-gray-400'}>{item.damageQuantity}</span>
                          </td>
                          <td className="px-3 py-3 text-sm text-center border-b">
                            <span className={`font-bold ${item.acceptedQuantity < item.poQuantity ? 'text-orange-600' : 'text-green-600'}`}>{item.acceptedQuantity}</span>
                          </td>
                          <td className="px-3 py-3 text-sm text-center border-b">
                            {(() => {
                              const diff = (item.companyBillQuantity || 0) - item.receivedQuantity;
                              if (diff > 0) return <span className="text-red-600 font-medium">-{diff}</span>;
                              if (diff < 0) return <span className="text-green-600 font-medium">+{Math.abs(diff)}</span>;
                              return <span className="text-gray-400">0</span>;
                            })()}
                          </td>
                          <td className="px-3 py-3 text-sm text-right border-b">₹{item.unitPrice?.toLocaleString()}</td>
                          <td className="px-3 py-3 text-sm text-right border-b font-bold">₹{((item.acceptedQuantity || 0) * (item.unitPrice || 0)).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-50">
                      <tr>
                        <td colSpan="10" className="px-4 py-3 text-sm font-semibold text-right border-t border-gray-300">
                          Grand Total:
                        </td>
                        <td className="px-4 py-3 text-sm font-bold text-right border-t border-gray-300">
                          ₹{(viewingGRN.items?.reduce((sum, item) => sum + ((item.acceptedQuantity || 0) * (item.unitPrice || 0)), 0) || viewingGRN.totalAmount)?.toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Remarks & Notes */}
              {(viewingGRN.remarks || viewingGRN.shortageNote || viewingGRN.excessNote || viewingGRN.damageNote || viewingGRN.generalNote) && (
                <div className="bg-gray-50 p-4 rounded-lg space-y-3">
                  <h3 className="text-lg font-semibold text-gray-800 mb-2">Notes</h3>
                  {viewingGRN.remarks && (
                    <div><p className="text-xs font-semibold text-gray-500 uppercase">Remarks</p><p className="text-gray-700 text-sm">{viewingGRN.remarks}</p></div>
                  )}
                  {viewingGRN.shortageNote && (
                    <div className="border-l-3 border-amber-400 pl-3"><p className="text-xs font-semibold text-amber-600 uppercase">Shortage Note</p><p className="text-gray-700 text-sm">{viewingGRN.shortageNote}</p></div>
                  )}
                  {viewingGRN.excessNote && (
                    <div className="border-l-3 border-blue-400 pl-3"><p className="text-xs font-semibold text-blue-600 uppercase">Excess Note</p><p className="text-gray-700 text-sm">{viewingGRN.excessNote}</p></div>
                  )}
                  {viewingGRN.damageNote && (
                    <div className="border-l-3 border-red-400 pl-3"><p className="text-xs font-semibold text-red-600 uppercase">Damage Note</p><p className="text-gray-700 text-sm">{viewingGRN.damageNote}</p></div>
                  )}
                  {viewingGRN.generalNote && (
                    <div className="border-l-3 border-slate-400 pl-3"><p className="text-xs font-semibold text-slate-600 uppercase">General Note</p><p className="text-gray-700 text-sm">{viewingGRN.generalNote}</p></div>
                  )}
                </div>
              )}

              {/* Inspection Panel — only when inspecting a Draft GRN */}
              {inspectMode && viewingGRN.status === 'Draft' && (
                <div className="mt-6 p-5 bg-orange-50 border-2 border-orange-300 rounded-xl">
                  <h3 className="text-lg font-bold text-orange-800 mb-3 flex items-center gap-2">
                    <Eye size={20} /> Inspection Verification
                  </h3>
                  <p className="text-sm text-orange-700 mb-4">
                    Verify the quantities above match what was physically received. Enter your name to confirm inspection and complete the GRN.
                  </p>
                  <div className="flex items-end gap-4">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Inspector Name *</label>
                      <input
                        type="text"
                        value={inspectName}
                        onChange={(e) => setInspectName(e.target.value)}
                        className="w-full px-4 py-3 border-2 border-orange-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-base"
                        placeholder="Enter your name to confirm inspection"
                      />
                    </div>
                    <button
                      onClick={handleInspectSubmit}
                      disabled={!inspectName.trim() || loading}
                      className="px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 font-medium flex items-center gap-2"
                    >
                      {loading ? 'Processing...' : '✓ Complete Inspection'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end mt-6">
                <button
                  onClick={() => { setViewModal(false); setInspectMode(false); }}
                  className="px-6 py-3 text-gray-600 bg-gray-200 rounded-lg hover:bg-gray-300 font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Shortage Decision Modal */}
      {shortageModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black bg-opacity-60">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
            <div className="px-6 py-4 bg-orange-50 border-b border-orange-200 rounded-t-2xl">
              <h3 className="text-lg font-bold text-orange-800">⚠️ Shortage Detected</h3>
              <p className="text-sm text-orange-600 mt-1">Some items have less quantity than ordered. Choose action for each:</p>
            </div>
            <div className="p-6 space-y-4 max-h-[50vh] overflow-y-auto">
              {shortageModal.items.map((item, i) => {
                const productName = item.productId?.itemName || 'Product';
                const shortage = item.poQuantity - item.receivedQuantity;
                const sourcePO = item.sourcePONumber || '';
                return (
                  <div key={i} className="p-4 border border-gray-200 rounded-xl">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="font-medium text-gray-900">{productName}</div>
                        <div className="text-xs text-gray-500">
                          Ordered: {item.poQuantity} | Received: {item.receivedQuantity}
                          {sourcePO && <span className="ml-2 text-blue-600">({sourcePO})</span>}
                        </div>
                      </div>
                      <span className="text-sm font-bold text-red-600 bg-red-50 px-2 py-1 rounded">
                        {item.receivedQuantity === 0 ? 'Not received' : `-${shortage} short`}
                      </span>
                    </div>
                    <div className="flex gap-3">
                      <label className={`flex-1 flex items-center gap-2 p-3 border-2 rounded-lg cursor-pointer transition-all ${
                        shortageSelections[i] === 'createPO' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300'
                      }`}>
                        <input type="radio" name={`shortage-${i}`} checked={shortageSelections[i] === 'createPO'}
                          onChange={() => setShortageSelections(prev => ({ ...prev, [i]: 'createPO' }))} className="text-blue-600" />
                        <div>
                          <div className="text-sm font-medium text-blue-700">Create PO</div>
                          <div className="text-[10px] text-gray-500">Draft PO for {shortage} units</div>
                        </div>
                      </label>
                      <label className={`flex-1 flex items-center gap-2 p-3 border-2 rounded-lg cursor-pointer transition-all ${
                        shortageSelections[i] === 'end' ? 'border-gray-500 bg-gray-50' : 'border-gray-200 hover:border-gray-300'
                      }`}>
                        <input type="radio" name={`shortage-${i}`} checked={shortageSelections[i] === 'end'}
                          onChange={() => setShortageSelections(prev => ({ ...prev, [i]: 'end' }))} className="text-gray-600" />
                        <div>
                          <div className="text-sm font-medium text-gray-700">End</div>
                          <div className="text-[10px] text-gray-500">Accept as partial</div>
                        </div>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="px-6 py-4 border-t border-gray-200 flex justify-between items-center rounded-b-2xl">
              <button onClick={() => setShortageModal(null)} className="px-4 py-2 text-gray-600 hover:text-gray-800 text-sm font-medium">
                Cancel
              </button>
              <button onClick={handleShortageConfirm} disabled={loading}
                className="px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium text-sm disabled:opacity-50">
                {loading ? 'Processing...' : 'Confirm & Complete Inspection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GRNEntryModule;