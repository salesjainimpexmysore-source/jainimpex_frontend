import { useState, useEffect, useMemo } from 'react';
import apiService from '../../services/api';
import { useAuth } from '../../Context/AuthContext';
import { PLUMBING_UNITS } from '../../constants/plumbingUnits';

const DEFAULT_GST_RATES = [0, 5, 12, 18, 28];

const QuickAddProductModal = ({ open, onClose, onProductCreated }) => {
  const { hasPermission } = useAuth();
  const canCreateProduct = hasPermission('product.master') || hasPermission('po.management');
  // Form fields
  const [itemName, setItemName] = useState('');
  const [productCode, setProductCode] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [aliasName, setAliasName] = useState('');
  const [internalRate, setInternalRate] = useState('');
  const [description, setDescription] = useState('');
  const [unit, setUnit] = useState('Piece');
  const [alternateUnit, setAlternateUnit] = useState('');
  const [alternateUnitQuantity, setAlternateUnitQuantity] = useState('');
  const [minStockLevel, setMinStockLevel] = useState('0');
  const [saleType, setSaleType] = useState('Regular Sale');
  const [productType, setProductType] = useState('Regular Product');
  const [gst, setGst] = useState('18');
  const [gstRates, setGstRates] = useState(() => {
    try {
      const cachedRates = JSON.parse(localStorage.getItem('productMaster_gstRates'));
      return Array.isArray(cachedRates) && cachedRates.length > 0 ? cachedRates : DEFAULT_GST_RATES;
    } catch {
      return DEFAULT_GST_RATES;
    }
  });
  const [mrp, setMrp] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  // Extended subcategory levels (1-5, all optional)
  const [subcategory1, setSubcategory1] = useState('');
  const [subcategory2, setSubcategory2] = useState('');
  const [subcategory3, setSubcategory3] = useState('');
  const [subcategory4, setSubcategory4] = useState('');
  const [subcategory5, setSubcategory5] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Searchable dropdown states
  const [brandSearch, setBrandSearch] = useState('');
  const [categorySearch, setCategorySearch] = useState('');
  const [subcategorySearch, setSubcategorySearch] = useState('');
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showSubcategoryDropdown, setShowSubcategoryDropdown] = useState(false);

  // Dropdown data
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  // Extended subcategory options per level
  const [extSub1List, setExtSub1List] = useState([]);
  const [extSub2List, setExtSub2List] = useState([]);
  const [extSub3List, setExtSub3List] = useState([]);
  const [extSub4List, setExtSub4List] = useState([]);
  const [extSub5List, setExtSub5List] = useState([]);
  const [ext1Search, setExt1Search] = useState('');
  const [ext2Search, setExt2Search] = useState('');
  const [ext3Search, setExt3Search] = useState('');
  const [ext4Search, setExt4Search] = useState('');
  const [ext5Search, setExt5Search] = useState('');
  const [showExt1, setShowExt1] = useState(false);
  const [showExt2, setShowExt2] = useState(false);
  const [showExt3, setShowExt3] = useState(false);
  const [showExt4, setShowExt4] = useState(false);
  const [showExt5, setShowExt5] = useState(false);

  // Keep Quick Add unit values identical to Product Master.
  const unitOptions = PLUMBING_UNITS;

  // Start every intentional opening with a clean draft, then load current master data.
  useEffect(() => {
    if (!open) return;

    setItemName('');
    setProductCode('');
    setHsnCode('');
    setAliasName('');
    setInternalRate('');
    setDescription('');
    setUnit('Piece');
    setAlternateUnit('');
    setAlternateUnitQuantity('');
    setMinStockLevel('0');
    setSaleType('Regular Sale');
    setProductType('Regular Product');
    setGst('18');
    setMrp('');
    setUnitPrice('');
    setBrand('');
    setCategory('');
    setSubcategory('');
    setSubcategory1('');
    setSubcategory2('');
    setSubcategory3('');
    setSubcategory4('');
    setSubcategory5('');
    setBrandSearch('');
    setCategorySearch('');
    setSubcategorySearch('');
    setExt1Search('');
    setExt2Search('');
    setExt3Search('');
    setExt4Search('');
    setExt5Search('');
    setError('');
    setSuccessMsg('');
    setSubmitting(false);
    setExtSub1List([]);
    setExtSub2List([]);
    setExtSub3List([]);
    setExtSub4List([]);
    setExtSub5List([]);
    loadData();
  }, [open]);

  // Load subcategories for the exact brand/category pair and ignore stale responses.
  useEffect(() => {
    let cancelled = false;
    if (category && brand) {
      apiService.getBrandCategorySubcategories(brand, category, { limit: 10000 })
        .then(res => {
          if (!cancelled) setSubcategories(res.subcategories || res.data || []);
        })
        .catch(() => { if (!cancelled) setSubcategories([]); });
    } else {
      setSubcategories([]);
      setSubcategory('');
      setSubcategorySearch('');
    }
    return () => { cancelled = true; };
  }, [category, brand]);

  // Filter categories by selected brand and ignore stale responses after rapid changes.
  useEffect(() => {
    let cancelled = false;
    if (brand) {
      apiService.getCategories({ status: 'active', brand, limit: 10000 }).then(res => {
        if (cancelled) return;
        setCategories(res.data || res.categories || []);
      }).catch(() => { if (!cancelled) setCategories([]); });
      setCategory(''); setCategorySearch('');
      setSubcategory(''); setSubcategorySearch('');
      setSubcategories([]);
    }
    return () => { cancelled = true; };
  }, [brand]);

  // Load only hierarchy nodes belonging to the selected brand/category/subcategory.
  useEffect(() => {
    let cancelled = false;
    if (subcategory && category && brand) {
      apiService.getExtendedSubcategories({
        level: 1,
        brand,
        category,
        subcategory,
        status: 'active',
        limit: 1000,
      }).then(res => {
        if (cancelled) return;
        const items = res.items || res.data || res.extendedSubcategories || [];
        const scopedItems = items.filter(item => {
          const brandMatch = (item.brand?._id || item.brand) === brand;
          const categoryMatch = (item.category?._id || item.category) === category;
          const subcategoryMatch = (item.subcategory?._id || item.subcategory) === subcategory;
          return item.level === 1 && brandMatch && categoryMatch && subcategoryMatch;
        });
        setExtSub1List(scopedItems);
      }).catch(() => { if (!cancelled) setExtSub1List([]); });
    } else { setExtSub1List([]); setSubcategory1(''); setExt1Search(''); }
    return () => { cancelled = true; };
  }, [subcategory, category, brand]);

  useEffect(() => {
    let cancelled = false;
    if (subcategory1) {
      setExtSub2List([]);
      apiService.getExtendedSubcategoriesByParent(subcategory1, { limit: 10000 }).then(res => {
        if (!cancelled) setExtSub2List(res.items || res.data || res.extendedSubcategories || []);
      }).catch(() => { if (!cancelled) setExtSub2List([]); });
    } else { setExtSub2List([]); setSubcategory2(''); setExt2Search(''); }
    return () => { cancelled = true; };
  }, [subcategory1]);

  useEffect(() => {
    let cancelled = false;
    if (subcategory2) {
      setExtSub3List([]);
      apiService.getExtendedSubcategoriesByParent(subcategory2, { limit: 10000 }).then(res => {
        if (!cancelled) setExtSub3List(res.items || res.data || res.extendedSubcategories || []);
      }).catch(() => { if (!cancelled) setExtSub3List([]); });
    } else { setExtSub3List([]); setSubcategory3(''); setExt3Search(''); }
    return () => { cancelled = true; };
  }, [subcategory2]);

  useEffect(() => {
    let cancelled = false;
    if (subcategory3) {
      setExtSub4List([]);
      apiService.getExtendedSubcategoriesByParent(subcategory3, { limit: 10000 }).then(res => {
        if (!cancelled) setExtSub4List(res.items || res.data || res.extendedSubcategories || []);
      }).catch(() => { if (!cancelled) setExtSub4List([]); });
    } else { setExtSub4List([]); setSubcategory4(''); setExt4Search(''); }
    return () => { cancelled = true; };
  }, [subcategory3]);

  useEffect(() => {
    let cancelled = false;
    if (subcategory4) {
      setExtSub5List([]);
      apiService.getExtendedSubcategoriesByParent(subcategory4, { limit: 10000 }).then(res => {
        if (!cancelled) setExtSub5List(res.items || res.data || res.extendedSubcategories || []);
      }).catch(() => { if (!cancelled) setExtSub5List([]); });
    } else { setExtSub5List([]); setSubcategory5(''); setExt5Search(''); }
    return () => { cancelled = true; };
  }, [subcategory4]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest('.qa-searchable-dropdown')) {
        setShowBrandDropdown(false);
        setShowCategoryDropdown(false);
        setShowSubcategoryDropdown(false);
      }
    };
    document.addEventListener('click', handleClickOutside, true);
    return () => document.removeEventListener('click', handleClickOutside, true);
  }, []);

  const loadData = async () => {
    try {
      const [brandsRes, categoriesRes, settingsRes] = await Promise.all([
        apiService.getBrands({ status: 'active', limit: 10000 }),
        apiService.getCategories({ status: 'active', limit: 10000 }),
        apiService.getSetting('gstRates').catch(() => null),
      ]);
      if (brandsRes.success) setBrands(brandsRes.data || brandsRes.brands || []);
      if (categoriesRes.success) setCategories(categoriesRes.data || categoriesRes.categories || []);

      const configuredRates = settingsRes?.value;
      if (Array.isArray(configuredRates) && configuredRates.length > 0) {
        const validRates = [...new Set(configuredRates.map(Number))]
          .filter(rate => Number.isFinite(rate) && rate >= 0 && rate <= 100)
          .sort((a, b) => a - b);
        if (validRates.length > 0) {
          setGstRates(validRates);
          localStorage.setItem('productMaster_gstRates', JSON.stringify(validRates));
        }
      }
    } catch (err) {
      console.error('Error loading quick add data:', err);
    }
  };

  // Calculate unit price from MRP
  const calculatedUnitPrice = useMemo(() => {
    if (mrp) {
      return parseFloat((Number(mrp) / (1 + Number(gst) / 100)).toFixed(2));
    }
    return '';
  }, [mrp, gst]);

  // Filtered dropdown lists
  const filteredBrands = useMemo(() =>
    brands.filter(b => b.name.toLowerCase().includes(brandSearch.toLowerCase())),
    [brands, brandSearch]
  );
  const filteredCategories = useMemo(() =>
    categories.filter(c => c.name.toLowerCase().includes(categorySearch.toLowerCase())),
    [categories, categorySearch]
  );
  const filteredSubcategories = useMemo(() =>
    subcategories.filter(s => s.name.toLowerCase().includes(subcategorySearch.toLowerCase())),
    [subcategories, subcategorySearch]
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    // Match Product Master's shared creation contract.
    if (!brand) { setError('Brand is required'); return; }
    if (!category) { setError('Category is required'); return; }
    if (!subcategory) { setError('Subcategory is required'); return; }
    if (!itemName.trim()) { setError('Item Name is required'); return; }
    if (!unit) { setError('Unit is required'); return; }
    if (!saleType) { setError('Sales Type is required'); return; }
    if (!productType) { setError('Product Type is required'); return; }

    const numericGst = Number(gst);
    const numericMinStock = Number(minStockLevel);
    const numericMrp = mrp === '' ? null : Number(mrp);
    const numericUnitPrice = unitPrice === '' ? null : Number(unitPrice);
    const numericInternalRate = internalRate === '' ? null : Number(internalRate);
    const numericAlternateQuantity = alternateUnitQuantity === ''
      ? null
      : Number(alternateUnitQuantity);

    if (!Number.isFinite(numericGst) || numericGst < 0 || numericGst > 100) {
      setError('GST must be between 0 and 100'); return;
    }
    if (!Number.isFinite(numericMinStock) || numericMinStock < 0) {
      setError('Minimum stock level cannot be negative'); return;
    }
    if (numericInternalRate !== null && (!Number.isFinite(numericInternalRate) || numericInternalRate < 0)) {
      setError('Internal rate must be zero or greater'); return;
    }
    if (alternateUnit && (
      !Number.isFinite(numericAlternateQuantity) || numericAlternateQuantity <= 0
    )) {
      setError('Alternate unit quantity must be greater than zero'); return;
    }
    if (numericMrp !== null && (!Number.isFinite(numericMrp) || numericMrp <= 0)) {
      setError('MRP must be greater than zero'); return;
    }
    if (numericMrp === null && (
      !Number.isFinite(numericUnitPrice) || numericUnitPrice <= 0
    )) {
      setError('Enter an MRP or unit price greater than zero'); return;
    }

    const effectiveUnitPrice = numericMrp !== null
      ? Number((numericMrp / (1 + numericGst / 100)).toFixed(2))
      : numericUnitPrice;

    try {
      setSubmitting(true);
      const productData = {
        itemName: itemName.trim(),
        aliasName: aliasName.trim() || undefined,
        HSNCode: hsnCode.trim() || undefined,
        description: description.trim() || undefined,
        unit,
        alternateUnit: alternateUnit || undefined,
        alternateUnitQuantity: alternateUnit ? numericAlternateQuantity : undefined,
        internalRate: numericInternalRate ?? undefined,
        gst: numericGst,
        mrp: numericMrp ?? undefined,
        unitPrice: effectiveUnitPrice,
        rateSlabs: [{ quantity: 1, rate: effectiveUnitPrice, amount: effectiveUnitPrice }],
        brand,
        category,
        subcategory,
        subcategory1: subcategory1 || undefined,
        subcategory2: subcategory2 || undefined,
        subcategory3: subcategory3 || undefined,
        subcategory4: subcategory4 || undefined,
        subcategory5: subcategory5 || undefined,
        minStockLevel: numericMinStock,
        status: 'active',
        salesType: saleType,
        productType,
      };

      const response = await apiService.createProduct(productData);
      if (response.success) {
        setSuccessMsg('Product created successfully!');
        await onProductCreated(response.product || response.data);
        onClose();
      } else {
        setError(response.message || 'Failed to create product');
      }
    } catch (err) {
      console.error('Error creating product:', err);
      setError(err.response?.data?.message || err.message || 'Failed to create product');
    } finally {
      setSubmitting(false);
    }
  };

  // Reusable Searchable Dropdown
  const SearchableSelect = ({ label, required, value, searchValue, onSearchChange, showDropdown, setShowDropdown, options, onSelect, placeholder, displayValue }) => (
    <div className="qa-searchable-dropdown relative">
      <label className="block text-xs font-semibold text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        type="text"
        value={showDropdown ? searchValue : (displayValue || '')}
        onChange={(e) => { onSearchChange(e.target.value); setShowDropdown(true); }}
        onFocus={() => setShowDropdown(true)}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
      />
      {value && !showDropdown && (
        <button
          type="button"
          onClick={() => { onSelect('', ''); onSearchChange(''); }}
          className="absolute right-2 top-7 text-gray-400 hover:text-red-500 text-sm"
        >
          ✕
        </button>
      )}
      {showDropdown && (
        <div className="absolute z-[80] w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-44 overflow-y-auto">
          {options.length === 0 ? (
            <div className="px-3 py-2 text-sm text-gray-500">No results found</div>
          ) : (
            options.map((item) => (
              <button
                key={item._id}
                type="button"
                onClick={() => { onSelect(item._id, item.name); onSearchChange(item.name); setShowDropdown(false); }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-orange-50 transition-colors ${value === item._id ? 'bg-orange-100 font-medium' : ''}`}
              >
                {item.name}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  if (!open || !canCreateProduct) return null;

  return (
    <div
      className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex justify-between items-center p-5 border-b border-gray-200 bg-gradient-to-r from-[#EF7F1B] to-amber-500 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="bg-white/20 p-2 rounded-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Quick Add Product</h3>
              <p className="text-xs text-orange-100">Create a new product</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              {successMsg}
            </div>
          )}

          {/* === SECTION: Classification === */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Classification</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <SearchableSelect
                label="Brand"
                required
                value={brand}
                searchValue={brandSearch}
                onSearchChange={setBrandSearch}
                showDropdown={showBrandDropdown}
                setShowDropdown={setShowBrandDropdown}
                options={filteredBrands}
                onSelect={(id) => {
                  setBrand(id); setCategory(''); setSubcategory('');
                  setCategorySearch(''); setSubcategorySearch('');
                  setSubcategory1(''); setSubcategory2(''); setSubcategory3(''); setSubcategory4(''); setSubcategory5('');
                }}
                placeholder="Search brand..."
                displayValue={brands.find(b => b._id === brand)?.name || ''}
              />
              <SearchableSelect
                label="Category"
                required
                value={category}
                searchValue={categorySearch}
                onSearchChange={setCategorySearch}
                showDropdown={showCategoryDropdown}
                setShowDropdown={setShowCategoryDropdown}
                options={filteredCategories}
                onSelect={(id) => {
                  setCategory(id); setSubcategory(''); setSubcategorySearch('');
                  setSubcategory1(''); setSubcategory2(''); setSubcategory3(''); setSubcategory4(''); setSubcategory5('');
                }}
                placeholder="Search category..."
                displayValue={categories.find(c => c._id === category)?.name || ''}
              />
              <SearchableSelect
                label="Subcategory"
                required
                value={subcategory}
                searchValue={subcategorySearch}
                onSearchChange={setSubcategorySearch}
                showDropdown={showSubcategoryDropdown}
                setShowDropdown={setShowSubcategoryDropdown}
                options={filteredSubcategories}
                onSelect={(id) => {
                  setSubcategory(id);
                  setSubcategory1(''); setSubcategory2(''); setSubcategory3(''); setSubcategory4(''); setSubcategory5('');
                }}
                placeholder={category ? "Search subcategory..." : "Select category first"}
                displayValue={subcategories.find(s => s._id === subcategory)?.name || ''}
              />
            </div>
          </div>

          {/* === SECTION: Extended Subcategories (Levels 1-5, optional) === */}
          {subcategory && (
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Extended Subcategories <span className="text-gray-400 font-normal text-xs">(optional)</span></h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Level 1 — always show when subcategory selected */}
              <SearchableSelect
                label={`Level 1${extSub1List.length ? ` (${extSub1List.length})` : ''}`}
                value={subcategory1}
                searchValue={ext1Search}
                onSearchChange={setExt1Search}
                showDropdown={showExt1}
                setShowDropdown={setShowExt1}
                options={extSub1List.filter(x => x.name?.toLowerCase().includes(ext1Search.toLowerCase()))}
                onSelect={(id) => { setSubcategory1(id); setSubcategory2(''); setSubcategory3(''); setSubcategory4(''); setSubcategory5(''); }}
                placeholder="Search level 1..."
                displayValue={extSub1List.find(x => x._id === subcategory1)?.name || ''}
              />
              {/* Level 2 — show when Level 1 selected OR has items */}
              {(subcategory1 || extSub2List.length > 0) && (
                <SearchableSelect
                  label={`Level 2${extSub2List.length ? ` (${extSub2List.length})` : ''}`}
                  value={subcategory2}
                  searchValue={ext2Search}
                  onSearchChange={setExt2Search}
                  showDropdown={showExt2}
                  setShowDropdown={setShowExt2}
                  options={extSub2List.filter(x => x.name?.toLowerCase().includes(ext2Search.toLowerCase()))}
                  onSelect={(id) => { setSubcategory2(id); setSubcategory3(''); setSubcategory4(''); setSubcategory5(''); }}
                  placeholder="Search level 2..."
                  displayValue={extSub2List.find(x => x._id === subcategory2)?.name || ''}
                />
              )}
              {/* Level 3 */}
              {(subcategory2 || extSub3List.length > 0) && (
                <SearchableSelect
                  label={`Level 3${extSub3List.length ? ` (${extSub3List.length})` : ''}`}
                  value={subcategory3}
                  searchValue={ext3Search}
                  onSearchChange={setExt3Search}
                  showDropdown={showExt3}
                  setShowDropdown={setShowExt3}
                  options={extSub3List.filter(x => x.name?.toLowerCase().includes(ext3Search.toLowerCase()))}
                  onSelect={(id) => { setSubcategory3(id); setSubcategory4(''); setSubcategory5(''); }}
                  placeholder="Search level 3..."
                  displayValue={extSub3List.find(x => x._id === subcategory3)?.name || ''}
                />
              )}
              {/* Level 4 */}
              {(subcategory3 || extSub4List.length > 0) && (
                <SearchableSelect
                  label={`Level 4${extSub4List.length ? ` (${extSub4List.length})` : ''}`}
                  value={subcategory4}
                  searchValue={ext4Search}
                  onSearchChange={setExt4Search}
                  showDropdown={showExt4}
                  setShowDropdown={setShowExt4}
                  options={extSub4List.filter(x => x.name?.toLowerCase().includes(ext4Search.toLowerCase()))}
                  onSelect={(id) => { setSubcategory4(id); setSubcategory5(''); }}
                  placeholder="Search level 4..."
                  displayValue={extSub4List.find(x => x._id === subcategory4)?.name || ''}
                />
              )}
              {/* Level 5 */}
              {(subcategory4 || extSub5List.length > 0) && (
                <SearchableSelect
                  label={`Level 5${extSub5List.length ? ` (${extSub5List.length})` : ''}`}
                  value={subcategory5}
                  searchValue={ext5Search}
                  onSearchChange={setExt5Search}
                  showDropdown={showExt5}
                  setShowDropdown={setShowExt5}
                  options={extSub5List.filter(x => x.name?.toLowerCase().includes(ext5Search.toLowerCase()))}
                  onSelect={(id) => { setSubcategory5(id); }}
                  placeholder="Search level 5..."
                  displayValue={extSub5List.find(x => x._id === subcategory5)?.name || ''}
                />
              )}
            </div>
          </div>
          )}

          {/* === SECTION: Product Information === */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Product Information</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Product Code */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Product Code <span className="text-gray-400 text-xs font-normal">(auto-generated)</span>
                </label>
                <input
                  type="text"
                  value={productCode}
                  readOnly
                  placeholder="Auto-generated"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-sm cursor-not-allowed"
                />
              </div>
              {/* HSN Code */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">HSN Code</label>
                <input
                  type="text"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  placeholder="e.g. 8471"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                />
              </div>
              {/* Item Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Item Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Enter product name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Alias Name */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Alias Name</label>
                <input
                  type="text"
                  value={aliasName}
                  onChange={(e) => setAliasName(e.target.value)}
                  placeholder="Alternate search name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                />
              </div>
              {/* Internal Rate */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Internal Rate (₹)</label>
                <input
                  type="number"
                  value={internalRate}
                  onChange={(e) => setInternalRate(e.target.value)}
                  placeholder="Internal cost"
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                />
              </div>
              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Product description..."
                  rows="1"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm resize-none"
                />
              </div>
            </div>
          </div>

          {/* === SECTION: Units & Pricing === */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Units & Pricing</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Unit */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Unit <span className="text-red-500">*</span>
                </label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white text-sm"
                >
                  {unitOptions.map(u => (
                    <option key={u.value} value={u.value}>{u.label}</option>
                  ))}
                </select>
              </div>
              {/* Alternate Unit */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Alternate Unit</label>
                <select
                  value={alternateUnit}
                  onChange={(e) => { setAlternateUnit(e.target.value); setAlternateUnitQuantity(''); }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white text-sm"
                >
                  <option value="">None</option>
                  {unitOptions.filter(u => u.value !== unit).map(u => (
                    <option key={u.value} value={u.value}>{u.label}</option>
                  ))}
                </select>
              </div>

              {/* Unit Relationship — shows when both units are selected */}
              {unit && alternateUnit && (
                <div className="md:col-span-3">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Unit Relationship <span className="text-gray-400">(e.g. 1 Box = 10 Pieces)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600 whitespace-nowrap">1 {alternateUnit} =</span>
                    <input
                      type="number"
                      value={alternateUnitQuantity}
                      onChange={(e) => setAlternateUnitQuantity(e.target.value)}
                      placeholder="e.g. 10"
                      min="0.000001"
                      step="any"
                      className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                    />
                    <span className="text-sm text-gray-600">{unit}</span>
                  </div>
                  {alternateUnitQuantity && (
                    <p className="text-xs text-blue-600 mt-1">1 {alternateUnit} = {alternateUnitQuantity} {unit}</p>
                  )}
                </div>
              )}

              {/* Min Stock Level */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Min Stock Level <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  value={minStockLevel}
                  onChange={(e) => setMinStockLevel(e.target.value)}
                  placeholder="0"
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* GST % */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  GST % <span className="text-red-500">*</span>
                </label>
                <select
                  value={gst}
                  onChange={(e) => setGst(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white text-sm"
                >
                  {[...gstRates].sort((a, b) => a - b).map(rate => (
                    <option key={rate} value={rate}>{rate}%{rate === 18 ? ' (default)' : ''}</option>
                  ))}
                </select>
              </div>
              {/* MRP */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">MRP (₹ incl. GST) <span className="text-red-500">*</span> <span className="text-gray-400 font-normal">(or unit price)</span></label>
                <input
                  type="number"
                  value={mrp}
                  onChange={(e) => setMrp(e.target.value)}
                  placeholder="e.g. 500"
                  min="0.01"
                  step="0.01"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm"
                />
                {mrp && (
                  <p className="text-xs text-green-600 mt-0.5">
                    Unit Price: ₹{calculatedUnitPrice}
                  </p>
                )}
              </div>
              {/* Unit Price */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Unit Price (₹ excl. GST)
                </label>
                <input
                  type="number"
                  value={mrp ? calculatedUnitPrice : unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder="e.g. 423.73"
                  min="0.01"
                  step="0.01"
                  disabled={!!mrp}
                  className={`w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-sm ${mrp ? 'bg-gray-100 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>
          </div>

          {/* === SECTION: Status & Types === */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wide">Status & Type</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* PO Quick Add products must be immediately selectable. */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Status</label>
                <div className="w-full px-3 py-2 border border-green-200 rounded-lg bg-green-50 text-green-700 text-sm font-medium">
                  Active
                </div>
              </div>
              {/* Sales Type */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Sales Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={saleType}
                  onChange={(e) => setSaleType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white text-sm"
                >
                  <option value="Regular Sale">Regular Sale</option>
                  <option value="CD Sales">CD Sales</option>
                </select>
              </div>
              {/* Product Type */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Product Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={productType}
                  onChange={(e) => setProductType(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white text-sm"
                >
                  <option value="Regular Product">Regular Product</option>
                  <option value="AO Product">AO Product</option>
                </select>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-gray-700 font-medium border border-gray-300 rounded-lg hover:bg-gray-50 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 bg-gradient-to-r from-[#EF7F1B] to-amber-500 text-white font-medium rounded-lg hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 shadow-lg transition-all"
            >
              {submitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                  Creating...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Create Product
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default QuickAddProductModal;
