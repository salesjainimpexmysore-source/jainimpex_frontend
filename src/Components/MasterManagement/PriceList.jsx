import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useTallyShortcuts } from "../../hooks/useTallyShortcuts.js";
import {
  Search,
  Filter,
  Edit2,
  X,
  History,
  RefreshCw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Tag,
  Loader,
  Package,
} from "lucide-react";
import apiService from "../../services/api";

const PriceList = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      fetchPriceList();
    },
    onEscape: () => {
      if (showHistory) setShowHistory(false);
      else if (openingItem) setOpeningItem(null);
      else if (editItem) setEditItem(null);
      else if (showFilterModal) setShowFilterModal(false);
    },
  });

  // Master data for filters
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [warehouses, setWarehouses] = useState([]);

  // Filters
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [sortBy, setSortBy] = useState("name_asc");

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Big filter modal (Tally-style)
  const [showFilterModal, setShowFilterModal] = useState(false);

  // Edit modal
  const [editItem, setEditItem] = useState(null); // the row being edited
  const [editForm, setEditForm] = useState({ productName: "", internalRate: "", mrp: "" });
  const [confirmStep, setConfirmStep] = useState(false);
  const [saving, setSaving] = useState(false);

  // History modal
  const [showHistory, setShowHistory] = useState(false);
  const [historyItem, setHistoryItem] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Opening stock modal
  const [openingItem, setOpeningItem] = useState(null);
  const [openingForm, setOpeningForm] = useState({ quantity: "", rate: "", warehouseId: "", totalValue: "" });
  const [openingConfirm, setOpeningConfirm] = useState(false);
  const [openingSaving, setOpeningSaving] = useState(false);

  const [notification, setNotification] = useState({ message: "", type: "" });

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  // Load master data once
  useEffect(() => {
    (async () => {
      try {
        const [brandsRes, catsRes, subsRes] = await Promise.all([
          apiService.getBrands({ limit: 10000 }),
          apiService.getCategories({ limit: 10000 }),
          apiService.getSubcategories({ limit: 10000 }),
        ]);
        setBrands(brandsRes.brands || []);
        setCategories(catsRes.categories || []);
        setSubcategories(subsRes.data || subsRes.subcategories || []);
        try {
          const whRes = await apiService.getWarehouses({ limit: 1000 });
          setWarehouses(whRes.warehouses || whRes.data || []);
        } catch (whErr) {
          console.error("Failed to load warehouses:", whErr);
        }
      } catch (e) {
        console.error("Failed to load filter master data:", e);
      }
    })();
  }, []);

  const fetchPriceList = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiService.getPriceList({
        page,
        limit,
        search: debouncedSearch || undefined,
        brand: brand || undefined,
        category: category || undefined,
        subcategory: subcategory || undefined,
        sortBy: sortBy || undefined,
      });
      if (res.success) {
        setItems(res.data || []);
        setTotalPages(res.pagination?.totalPages || 1);
        setTotalItems(res.pagination?.totalItems || 0);
      }
    } catch (e) {
      console.error("Failed to load price list:", e);
      setNotification({ message: "Failed to load price list", type: "error" });
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, brand, category, subcategory, sortBy]);

  useEffect(() => {
    fetchPriceList();
  }, [fetchPriceList]);

  // Cascading filter option lists
  const filteredCategories = useMemo(() => {
    if (!brand) return categories;
    return categories.filter(
      (c) => (c.brand?._id || c.brand)?.toString() === brand
    );
  }, [categories, brand]);

  const filteredSubcategories = useMemo(() => {
    if (!category) return subcategories.filter((s) =>
      !brand ? true : (s.brand?._id || s.brand)?.toString() === brand
    );
    return subcategories.filter(
      (s) => (s.category?._id || s.category)?.toString() === category
    );
  }, [subcategories, category, brand]);

  const handleBrandChange = (val) => {
    setBrand(val);
    setCategory("");
    setSubcategory("");
    setPage(1);
  };
  const handleCategoryChange = (val) => {
    setCategory(val);
    setSubcategory("");
    setPage(1);
  };
  const handleSubcategoryChange = (val) => {
    setSubcategory(val);
    setPage(1);
  };
  const clearFilters = () => {
    setBrand("");
    setCategory("");
    setSubcategory("");
    setSearch("");
    setDebouncedSearch("");
    setSortBy("name_asc");
    setPage(1);
  };

  // Active filter chips for quick visibility / removal
  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (brand) chips.push({ key: "brand", label: `Brand: ${brands.find((b) => b._id === brand)?.name || ""}`, clear: () => handleBrandChange("") });
    if (category) chips.push({ key: "category", label: `Category: ${categories.find((c) => c._id === category)?.name || ""}`, clear: () => handleCategoryChange("") });
    if (subcategory) chips.push({ key: "subcategory", label: `Subcategory: ${subcategories.find((s) => s._id === subcategory)?.name || ""}`, clear: () => handleSubcategoryChange("") });
    if (debouncedSearch) chips.push({ key: "search", label: `Search: "${debouncedSearch}"`, clear: () => setSearch("") });
    return chips;
  }, [brand, category, subcategory, debouncedSearch, brands, categories, subcategories]);
  const activeFilterCount = activeFilterChips.length;

  // ----- Edit flow -----
  const openEdit = (row) => {
    setEditItem(row);
    setEditForm({
      productName: row.productName || "",
      internalRate: row.internalRate || "",
      mrp: row.mrp != null ? String(row.mrp) : "",
    });
    setConfirmStep(false);
  };

  const hasChanges = editItem
    ? editForm.productName !== (editItem.productName || "") ||
      editForm.internalRate !== (editItem.internalRate || "") ||
      editForm.mrp !== (editItem.mrp != null ? String(editItem.mrp) : "")
    : false;

  const submitEdit = async () => {
    if (!editItem) return;
    try {
      setSaving(true);
      const payload = {};
      if (editForm.productName !== (editItem.productName || "")) payload.itemName = editForm.productName;
      if (editForm.internalRate !== (editItem.internalRate || "")) payload.internalRate = editForm.internalRate;
      if (editForm.mrp !== (editItem.mrp != null ? String(editItem.mrp) : "")) payload.mrp = editForm.mrp;

      const res = await apiService.updatePriceListItem(editItem._id, payload);
      if (res.success) {
        setNotification({ message: "Price list updated successfully", type: "success" });
        setEditItem(null);
        setConfirmStep(false);
        fetchPriceList();
      } else {
        setNotification({ message: res.message || "Update failed", type: "error" });
      }
    } catch (e) {
      setNotification({ message: e.response?.data?.message || e.message || "Update failed", type: "error" });
    } finally {
      setSaving(false);
      setTimeout(() => setNotification({ message: "", type: "" }), 4000);
    }
  };

  // ----- History -----
  const openHistory = async (row) => {
    setHistoryItem(row);
    setShowHistory(true);
    setHistoryLoading(true);
    try {
      const res = await apiService.getPriceListHistory({ productId: row._id, limit: 100 });
      if (res.success) setHistory(res.data || []);
    } catch (e) {
      console.error("Failed to load history:", e);
    } finally {
      setHistoryLoading(false);
    }
  };

  const fieldLabel = (f) =>
    f === "itemName" ? "Product Name" : f === "internalRate" ? "Internal Rate" : f === "mrp" ? "MRP" : f === "openingStock" ? "Opening Stock" : f;

  // ----- Opening stock flow -----
  const openOpening = (row) => {
    setOpeningItem(row);
    const existing = row.openingStock;
    setOpeningForm({
      quantity: existing ? String(existing.quantity ?? "") : "",
      rate: existing && existing.rate != null ? String(existing.rate) : "",
      warehouseId: "",
      totalValue: existing && existing.quantity && existing.rate
        ? String((existing.quantity * existing.rate).toFixed(2))
        : "",
    });
    setOpeningConfirm(false);
  };

  const submitOpening = async () => {
    if (!openingItem) return;
    try {
      setOpeningSaving(true);
      const payload = {
        quantity: openingForm.quantity,
        rate: openingForm.rate || undefined,
        warehouseId: openingForm.warehouseId || undefined,
      };
      console.log('📦 Submitting opening stock:', { productId: openingItem._id, productName: openingItem.productName, payload });
      const res = await apiService.setOpeningStock(openingItem._id, payload);
      console.log('📦 Opening stock response:', res);
      if (res.success) {
        setNotification({ message: "Opening stock set successfully", type: "success" });
        setOpeningItem(null);
        setOpeningConfirm(false);
        fetchPriceList();
      } else {
        setNotification({ message: res.message || "Failed to set opening stock", type: "error" });
      }
    } catch (e) {
      setNotification({ message: e.response?.data?.message || e.message || "Failed to set opening stock", type: "error" });
    } finally {
      setOpeningSaving(false);
      setTimeout(() => setNotification({ message: "", type: "" }), 4000);
    }
  };

  // ----- Reusable filter controls (used inline + in modal) -----
  const FilterControls = ({ stacked = false }) => (
    <div className={stacked ? "space-y-4" : "grid grid-cols-1 md:grid-cols-5 gap-3"}>
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Brand</label>
        <select
          value={brand}
          onChange={(e) => handleBrandChange(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b._id} value={b._id}>{b.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
        <select
          value={category}
          onChange={(e) => handleCategoryChange(e.target.value)}
          disabled={!brand}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
        >
          <option value="">{brand ? "All Categories" : "Select brand first"}</option>
          {filteredCategories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Subcategory</label>
        <select
          value={subcategory}
          onChange={(e) => handleSubcategoryChange(e.target.value)}
          disabled={!category}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
        >
          <option value="">{category ? "All Subcategories" : "Select category first"}</option>
          {filteredSubcategories.map((s) => (
            <option key={s._id} value={s._id}>{s.name}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-xs font-medium text-gray-600 mb-1">Sort By</label>
        <select
          value={sortBy}
          onChange={(e) => { setSortBy(e.target.value); setPage(1); }}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="name_asc">Name: A → Z</option>
          <option value="name_desc">Name: Z → A</option>
          <option value="mrp_asc">MRP: Low → High</option>
          <option value="mrp_desc">MRP: High → Low</option>
          <option value="code_asc">Product Code: A → Z</option>
        </select>
      </div>
      <div className="flex items-end">
        <button
          onClick={clearFilters}
          className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
        >
          Clear Filters
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 p-4 md:p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Tag className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Price List</h1>
              <p className="text-sm text-gray-500">
                Product code, name, internal rate, MRP &amp; direct discount
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowFilterModal(true)}
              className="relative inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <Filter className="h-4 w-4" /> Filters
              {activeFilterCount > 0 && (
                <span className="ml-1 inline-flex items-center justify-center bg-blue-600 text-white text-xs font-bold rounded-full h-5 min-w-[20px] px-1">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <button
              onClick={fetchPriceList}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <RefreshCw className="h-4 w-4" /> Refresh
            </button>
          </div>
        </div>

        {/* Notification */}
        {notification.message && (
          <div className={`mb-4 p-3 rounded-lg ${notification.type === "success" ? "bg-green-100 text-green-800 border border-green-200" : "bg-red-100 text-red-800 border border-red-200"}`}>
            {notification.message}
          </div>
        )}

        {/* Inline filters + search */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
          <div className="relative mb-3">
            <Search className="h-5 w-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search by product name, code, brand, category... (Ctrl+F)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <FilterControls />
        </div>

        {/* Active filter chips */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="text-xs text-gray-500">Active filters:</span>
            {activeFilterChips.map((chip) => (
              <span
                key={chip.key}
                className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-xs font-medium"
              >
                {chip.label}
                <button onClick={chip.clear} className="hover:text-blue-900">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <button onClick={clearFilters} className="text-xs text-red-600 hover:underline ml-1">
              Clear all
            </button>
          </div>
        )}

        {/* Quick stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-4">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-medium text-gray-500">Products {activeFilterCount > 0 ? "(filtered)" : ""}</p>
            <p className="text-2xl font-bold text-gray-900">{totalItems.toLocaleString("en-IN")}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-xs font-medium text-gray-500">Showing</p>
            <p className="text-2xl font-bold text-gray-900">
              {items.length > 0 ? `${(page - 1) * limit + 1}–${(page - 1) * limit + items.length}` : "0"}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 hidden md:block">
            <p className="text-xs font-medium text-gray-500">With Direct Discount</p>
            <p className="text-2xl font-bold text-green-600">{items.filter((i) => i.directDiscount > 0).length}</p>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <span className="text-sm text-gray-600">{totalItems} products</span>
            <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader className="h-8 w-8 animate-spin text-blue-600" />
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-gradient-to-r from-gray-50 to-gray-100 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Product Code</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Product Name</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-indigo-700 uppercase">Internal Rate</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">MRP</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-gray-600 uppercase">Direct Disc. %</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-emerald-700 uppercase">Stock</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-16 text-center text-gray-400">
                        <Tag className="h-10 w-10 mx-auto mb-2 opacity-40" />
                        <div>No products found</div>
                        {activeFilterCount > 0 && (
                          <button onClick={clearFilters} className="mt-2 text-blue-600 hover:underline text-sm">Clear filters</button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    items.map((row, idx) => (
                      <tr
                        key={row._id}
                        onDoubleClick={() => openEdit(row)}
                        title="Double-click to edit"
                        className={`hover:bg-blue-50/50 transition-colors cursor-default ${idx % 2 === 1 ? "bg-gray-50/50" : ""}`}
                      >
                        <td className="px-4 py-3 text-sm font-mono text-gray-600">{row.productCode || "-"}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900">
                          {row.productName}
                          {(row.brandName || row.categoryName) && (
                            <div className="text-xs text-gray-400">
                              {[row.brandName, row.categoryName, row.subcategoryName].filter(Boolean).join(" › ")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-indigo-600 text-right font-semibold">{row.internalRate || "-"}</td>
                        <td className="px-4 py-3 text-sm text-gray-900 text-right font-semibold">₹{(row.mrp || 0).toLocaleString("en-IN")}</td>
                        <td className="px-4 py-3 text-right">
                          {row.directDiscount > 0 ? (
                            <span className="inline-block px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-semibold">{row.directDiscount}%</span>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${row.currentStock > 0 ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-400"}`}>
                            {row.currentStock || 0}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => openEdit(row)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                            >
                              <Edit2 className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button
                              onClick={() => openOpening(row)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
                              title={row.openingStock ? "Edit opening stock" : "Set opening stock"}
                            >
                              <Package className="h-3.5 w-3.5" /> {row.openingStock ? `Opening (${row.openingStock.quantity})` : "Opening"}
                            </button>
                            <button
                              onClick={() => openHistory(row)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"
                            >
                              <History className="h-3.5 w-3.5" /> History
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <label className="text-sm text-gray-700">Items per page:</label>
              <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}
                className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span className="text-sm text-gray-700">
                Showing {items.length > 0 ? (page - 1) * limit + 1 : 0} to {(page - 1) * limit + items.length} of {totalItems}
              </span>
            </div>
            <div className="flex items-center space-x-1">
              <button onClick={() => setPage(1)} disabled={page <= 1}
                className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="First page">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
              </button>
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}
                className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="Previous page">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
              </button>
              {[...Array(Math.min(5, totalPages))].map((_, idx) => {
                let pageNum;
                if (totalPages <= 5) { pageNum = idx + 1; }
                else if (page <= 3) { pageNum = idx + 1; }
                else if (page >= totalPages - 2) { pageNum = totalPages - 4 + idx; }
                else { pageNum = page - 2 + idx; }
                return (
                  <button key={pageNum} onClick={() => setPage(pageNum)}
                    className={`px-3 py-1 border rounded-md ${page === pageNum ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 hover:bg-gray-50'}`}>
                    {pageNum}
                  </button>
                );
              })}
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
                className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="Next page">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
              </button>
              <button onClick={() => setPage(totalPages)} disabled={page >= totalPages}
                className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed" title="Last page">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Big Filter Modal (Tally-style: filters left, live results right) */}
      {showFilterModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-6xl h-[85vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-center">
              <h2 className="text-lg font-bold flex items-center gap-2"><Filter className="h-5 w-5" /> Price List Filters</h2>
              <button onClick={() => setShowFilterModal(false)}><X className="h-6 w-6" /></button>
            </div>
            <div className="flex-1 flex overflow-hidden">
              {/* Left filter pane */}
              <div className="w-72 border-r border-gray-200 p-4 overflow-y-auto bg-gray-50">
                <div className="relative mb-4">
                  <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <FilterControls stacked />
              </div>
              {/* Right results pane */}
              <div className="flex-1 overflow-y-auto p-4">
                <div className="text-sm text-gray-500 mb-2">{totalItems} products • Page {page} of {totalPages}</div>
                <table className="w-full text-sm">
                  <thead className="bg-gray-100 sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">Code</th>
                      <th className="px-3 py-2 text-left text-xs font-semibold text-gray-600">Name</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-indigo-700">Int. Rate</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600">MRP</th>
                      <th className="px-3 py-2 text-right text-xs font-semibold text-gray-600">Disc%</th>
                      <th className="px-3 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {items.map((row) => (
                      <tr key={row._id} className="hover:bg-gray-50">
                        <td className="px-3 py-2 text-gray-700">{row.productCode || "-"}</td>
                        <td className="px-3 py-2 text-gray-900">{row.productName}</td>
                        <td className="px-3 py-2 text-right text-indigo-600">{row.internalRate || "-"}</td>
                        <td className="px-3 py-2 text-right">₹{(row.mrp || 0).toLocaleString("en-IN")}</td>
                        <td className="px-3 py-2 text-right">{row.directDiscount > 0 ? `${row.directDiscount}%` : "-"}</td>
                        <td className="px-3 py-2 text-right">
                          <button onClick={() => { setShowFilterModal(false); openEdit(row); }} className="text-blue-600 hover:underline text-xs">Edit</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex items-center justify-between mt-3">
                  <button onClick={() => setPage(1)} disabled={page <= 1} className="px-2 py-1 border rounded text-sm disabled:opacity-50" title="First">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" /></svg>
                  </button>
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="px-2 py-1 border rounded text-sm disabled:opacity-50" title="Prev">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-2 py-1 border rounded text-sm disabled:opacity-50" title="Next">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </button>
                  <button onClick={() => setPage(totalPages)} disabled={page >= totalPages} className="px-2 py-1 border rounded text-sm disabled:opacity-50" title="Last">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" /></svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-center">
              <h3 className="font-bold">Edit Price List Item</h3>
              <button onClick={() => { setEditItem(null); setConfirmStep(false); }}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-xs text-gray-500">Code: {editItem.productCode || "-"}</div>

              {!confirmStep ? (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Product Name</label>
                    <input
                      type="text"
                      value={editForm.productName}
                      onChange={(e) => setEditForm((f) => ({ ...f, productName: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Internal Rate</label>
                    <input
                      type="text"
                      value={editForm.internalRate}
                      onChange={(e) => setEditForm((f) => ({ ...f, internalRate: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="Internal reference rate"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">MRP (₹, GST inclusive)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.mrp}
                      onChange={(e) => setEditForm((f) => ({ ...f, mrp: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => setConfirmStep(true)}
                      disabled={!hasChanges}
                      className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                    >
                      Save Changes
                    </button>
                    <button
                      onClick={() => setEditItem(null)}
                      className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-800">
                      Are you sure you want to apply these changes? This will be recorded in the history log.
                    </div>
                  </div>
                  <div className="text-sm space-y-1">
                    {editForm.productName !== (editItem.productName || "") && (
                      <div>Product Name: <span className="text-gray-400 line-through">{editItem.productName}</span> → <span className="font-medium text-gray-900">{editForm.productName}</span></div>
                    )}
                    {editForm.internalRate !== (editItem.internalRate || "") && (
                      <div>Internal Rate: <span className="text-gray-400 line-through">{editItem.internalRate || "-"}</span> → <span className="font-medium text-gray-900">{editForm.internalRate || "-"}</span></div>
                    )}
                    {editForm.mrp !== (editItem.mrp != null ? String(editItem.mrp) : "") && (
                      <div>MRP: <span className="text-gray-400 line-through">₹{editItem.mrp}</span> → <span className="font-medium text-gray-900">₹{editForm.mrp}</span></div>
                    )}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={submitEdit}
                      disabled={saving}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Yes, Confirm"}
                    </button>
                    <button
                      onClick={() => setConfirmStep(false)}
                      disabled={saving}
                      className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                    >
                      Back
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Opening Stock Modal */}
      {openingItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 to-green-600 text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2"><Package className="h-5 w-5" /> {openingItem.openingStock ? "Edit Opening Stock" : "Set Opening Stock"}</h3>
              <button onClick={() => { setOpeningItem(null); setOpeningConfirm(false); }}><X className="h-5 w-5" /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="text-sm">
                <div className="font-medium text-gray-900">{openingItem.productName}</div>
                <div className="text-xs text-gray-500">Code: {openingItem.productCode || "-"} • Current stock: {openingItem.currentStock || 0}</div>
              </div>

              {!openingConfirm ? (
                <>
                  {warehouses.length > 1 && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Warehouse</label>
                      <select
                        value={openingForm.warehouseId}
                        onChange={(e) => setOpeningForm((f) => ({ ...f, warehouseId: e.target.value }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="">Default warehouse (auto)</option>
                        {warehouses.map((w) => (
                          <option key={w._id} value={w._id}>{w.name}{w.code ? ` (${w.code})` : ""}</option>
                        ))}
                      </select>
                      <p className="text-xs text-gray-400 mt-1">Leave as default unless this stock belongs to a specific warehouse.</p>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Opening Quantity</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={openingForm.quantity}
                      onChange={(e) => {
                        const quantity = e.target.value;
                        const qty = parseFloat(quantity) || 0;
                        const rate = parseFloat(openingForm.rate) || 0;
                        const total = qty > 0 && rate > 0 ? (qty * rate).toFixed(2) : "";
                        setOpeningForm((f) => ({ ...f, quantity, totalValue: total }));
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                      placeholder="e.g. 5"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Price per unit (before GST)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={openingForm.rate}
                      onChange={(e) => {
                        const rate = e.target.value;
                        const qty = parseFloat(openingForm.quantity) || 0;
                        const total = qty > 0 && rate !== "" ? (qty * parseFloat(rate || 0)).toFixed(2) : "";
                        setOpeningForm((f) => ({ ...f, rate, totalValue: total }));
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                      placeholder="e.g. 100 (cost price, excl. GST)"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Total Value</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={openingForm.totalValue ?? (((parseFloat(openingForm.quantity) || 0) * (parseFloat(openingForm.rate) || 0)) || "")}
                      onChange={(e) => {
                        const total = e.target.value;
                        const qty = parseFloat(openingForm.quantity) || 0;
                        const rate = qty > 0 && total !== "" ? (parseFloat(total || 0) / qty).toFixed(2) : "";
                        setOpeningForm((f) => ({ ...f, rate, totalValue: total }));
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 font-semibold text-emerald-700"
                      placeholder="e.g. 1000 (qty × price)"
                    />
                    <p className="text-xs text-gray-400 mt-1">Enter total value OR price per unit — the other will calculate automatically.</p>
                  </div>
                  <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-800">
                    <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                    <span>{openingItem.openingStock ? "Editing opening stock recalculates the current stock balance accordingly." : "Sets the opening stock for this product. You can edit it later."}</span>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => setOpeningConfirm(true)}
                      disabled={openingForm.quantity === "" || parseFloat(openingForm.quantity) < 0 || isNaN(parseFloat(openingForm.quantity))}
                      className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Continue
                    </button>
                    <button
                      onClick={() => setOpeningItem(null)}
                      className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-800">
                      Set opening stock of <span className="font-semibold">{openingForm.quantity}</span> unit(s)
                      {openingForm.rate ? <> at <span className="font-semibold">₹{openingForm.rate}</span>/unit (before GST) = <span className="font-semibold">₹{(((parseFloat(openingForm.quantity) || 0) * (parseFloat(openingForm.rate) || 0))).toLocaleString("en-IN")}</span></> : null}
                      {" "}in <span className="font-semibold">{openingForm.warehouseId ? (warehouses.find((w) => w._id === openingForm.warehouseId)?.name || "selected warehouse") : "the default warehouse"}</span> for this product? This will be recorded in the history log.
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={submitOpening}
                      disabled={openingSaving}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
                    >
                      {openingSaving ? "Saving..." : "Yes, Confirm"}
                    </button>
                    <button
                      onClick={() => setOpeningConfirm(false)}
                      disabled={openingSaving}
                      className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                    >
                      Back
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* History Modal */}
      {showHistory && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-gray-800 text-white flex justify-between items-center">
              <h3 className="font-bold flex items-center gap-2"><History className="h-5 w-5" /> Change History — {historyItem?.productName}</h3>
              <button onClick={() => setShowHistory(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {historyLoading ? (
                <div className="flex justify-center py-10"><Loader className="h-7 w-7 animate-spin text-gray-500" /></div>
              ) : history.length === 0 ? (
                <div className="text-center py-10 text-gray-500">No changes recorded yet.</div>
              ) : (
                <div className="space-y-2">
                  {history.map((h) => (
                    <div key={h._id} className="border border-gray-200 rounded-lg p-3 flex justify-between items-start">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{fieldLabel(h.field)}</div>
                        <div className="text-sm text-gray-600">
                          <span className="text-gray-400 line-through">{String(h.oldValue ?? "-") || "-"}</span>
                          {" → "}
                          <span className="font-medium">{String(h.newValue ?? "-") || "-"}</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">by {h.changedByName || "Unknown"}</div>
                      </div>
                      <div className="text-xs text-gray-400 whitespace-nowrap">
                        {new Date(h.changedAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PriceList;
