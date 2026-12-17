import { useState, useEffect, useRef } from "react";
import { useTallyShortcuts } from "../../hooks/useTallyShortcuts.js";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Eye,
  Filter,
  Download,
  BarChart3,
  TrendingUp,
  Users,
  DollarSign,
  Phone,
  Mail,
  MapPin,
  User,
  Building,
  CreditCard,
  Calendar,
  FileText,
  AlertCircle,
  Loader,
  RefreshCw,
  WavesIcon,
  Percent,
  Tag,
  X,
} from "lucide-react";
import apiService from "../../services/api";
import { matchesProductSearch } from "../../utils/productSearch.js";

const SupplierMaster = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [filteredSuppliers, setFilteredSuppliers] = useState([]);
  const [schemeTypes, setSchemeTypes] = useState([]);
  const [paymentTerms, setPaymentTerms] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [currentSupplier, setCurrentSupplier] = useState(null);
  const [viewSupplier, setViewSupplier] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef(null);

  useTallyShortcuts({
    onNew: () => {
      if (!showModal && !showViewModal) {
        handleAddSupplier();
      }
    },
    onSave: () => {
      if (!showModal) return false;
      handleSubmit();
    },
    onSearch: () => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    },
    onRefresh: () => {
      fetchSuppliers();
    },
    onEscape: () => {
      if (showViewModal) setShowViewModal(false);
      else if (showModal) setShowModal(false);
    },
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [schemeFilter, setSchemeFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dashboardStats, setDashboardStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    recentlyAdded: 0,
  });

  // Extra Discounts states
  const [extraDiscounts, setExtraDiscounts] = useState([]);
  const [showAddDiscountModal, setShowAddDiscountModal] = useState(false);
  const [discountTargetType, setDiscountTargetType] = useState('');
  const [discountTargetId, setDiscountTargetId] = useState('');
  const [discountTargetName, setDiscountTargetName] = useState('');
  const [discountPercentage, setDiscountPercentage] = useState('');
  const [discountDescription, setDiscountDescription] = useState('');
  
  // Available discount targets
  const [availableDiscountBrands, setAvailableDiscountBrands] = useState([]);
  const [availableDiscountCategories, setAvailableDiscountCategories] = useState([]);
  const [availableDiscountSubcategories, setAvailableDiscountSubcategories] = useState([]);
  const [availableDiscountExtended, setAvailableDiscountExtended] = useState([]);
  const [availableDiscountProducts, setAvailableDiscountProducts] = useState([]);

  // Search states for discount dropdowns
  const [discountBrandSearch, setDiscountBrandSearch] = useState('');
  const [discountCategorySearch, setDiscountCategorySearch] = useState('');
  const [discountSubcategorySearch, setDiscountSubcategorySearch] = useState('');
  const [discountExtendedSearch, setDiscountExtendedSearch] = useState('');
  const [discountProductSearch, setDiscountProductSearch] = useState('');

  // Dropdown visibility states
  const [showDiscountBrandDropdown, setShowDiscountBrandDropdown] = useState(false);
  const [showDiscountCategoryDropdown, setShowDiscountCategoryDropdown] = useState(false);
  const [showDiscountSubcategoryDropdown, setShowDiscountSubcategoryDropdown] = useState(false);
  const [showDiscountExtendedDropdown, setShowDiscountExtendedDropdown] = useState(false);
  const [showDiscountProductDropdown, setShowDiscountProductDropdown] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    companyName: "",
    gstin: "",
    contactPerson: "",
    phone: "",
    phone2: "",
    email: "",
    address: "",
    schemeTypeId: "",
    paymentTermId: "",
    customPaymentTerm: "",
    creditDays: 30,
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    isActive: true,
  });

  // Fetch initial data
  useEffect(() => {
    fetchSuppliers();
    fetchReferenceData();
    loadAvailableDiscountTargets();
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is outside any dropdown
      if (!event.target.closest('.discount-dropdown-container')) {
        setShowDiscountBrandDropdown(false);
        setShowDiscountCategoryDropdown(false);
        setShowDiscountSubcategoryDropdown(false);
        setShowDiscountExtendedDropdown(false);
        setShowDiscountProductDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Apply filters whenever dependencies change
  useEffect(() => {
    applyFilters();
  }, [searchTerm, statusFilter, schemeFilter, paymentFilter, suppliers]);

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const [suppliersResponse, statsResponse] = await Promise.all([
        apiService.getSuppliers(),
        apiService.getSupplierStats()
      ]);

      if (suppliersResponse.success) {
        setSuppliers(suppliersResponse.data);
      }

      if (statsResponse.success) {
        setDashboardStats(statsResponse.data);
      }
    } catch (error) {
      console.error('Error fetching suppliers:', error);
      alert('Failed to fetch suppliers: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchReferenceData = async () => {
    try {
      const [schemeTypesResponse, paymentTermsResponse] = await Promise.all([
        apiService.getSchemeTypes(),
        apiService.getPaymentTerms()
      ]);

      if (schemeTypesResponse.success) {
        setSchemeTypes(schemeTypesResponse.data);
      }

      if (paymentTermsResponse.success) {
        setPaymentTerms(paymentTermsResponse.data);
      }
    } catch (error) {
      console.error('Error fetching reference data:', error);
      alert('Failed to fetch reference data: ' + error.message);
    }
  };

  const validateForm = () => {
    const errors = {};
    
    if (!formData.name) errors.name = "Supplier name is required";
    if (!formData.companyName) errors.companyName = "Company name is required";
    if (!formData.contactPerson) errors.contactPerson = "Contact person is required";
    if (!formData.phone) errors.phone = "Phone number is required";
    if (!formData.address) errors.address = "Address is required";
    if (!formData.schemeTypeId) errors.schemeTypeId = "Scheme type is required";
    if (!formData.paymentTermId) errors.paymentTermId = "Payment terms are required";
    
    // Validate payment terms
    if (formData.paymentTermId === "custom" && !formData.customPaymentTerm) {
      errors.customPaymentTerm = "Custom payment term is required";
    }
    
    // Validate phone format (10 digits)
    if (formData.phone && !/^[0-9]{10}$/.test(formData.phone)) {
      errors.phone = "Please enter a valid 10-digit phone number";
    }
    
    // Validate alternative phone format if provided
    if (formData.phone2 && !/^[0-9]{10}$/.test(formData.phone2)) {
      errors.phone2 = "Please enter a valid 10-digit phone number";
    }
    
    // Validate email format if provided
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = "Please enter a valid email address";
    }
    
    // Validate GSTIN format if provided
    if (formData.gstin && !validateGSTIN(formData.gstin)) {
      errors.gstin = "Please enter a valid GSTIN (e.g., 22ABCDE1234F1Z5)";
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateGSTIN = (gstin) => {
    if (!gstin) return true; // GSTIN is optional
    
    const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}[Z]{1}[A-Z0-9]{1}$/;
    return gstinRegex.test(gstin);
  };

  const applyFilters = () => {
    let filtered = suppliers;

    // Search filter
    if (searchTerm) {
      filtered = filtered.filter(
        (supplier) =>
          supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          supplier.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (supplier.gstin && supplier.gstin.toLowerCase().includes(searchTerm.toLowerCase())) ||
          supplier.contactPerson.toLowerCase().includes(searchTerm.toLowerCase()) ||
          supplier.companyName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Status filter
    if (statusFilter !== "") {
      filtered = filtered.filter((supplier) =>
        statusFilter === "active" ? supplier.isActive : !supplier.isActive
      );
    }

    // Scheme type filter
    if (schemeFilter !== "") {
      filtered = filtered.filter((supplier) => supplier.schemeTypeId._id === schemeFilter);
    }

    // Payment terms filter
    if (paymentFilter !== "") {
      filtered = filtered.filter((supplier) => supplier.paymentTermId._id === paymentFilter);
    }

    setFilteredSuppliers(filtered);
  };

  const handleAddSupplier = () => {
    setCurrentSupplier(null);
    setFormData({
      name: "",
      companyName: "",
      gstin: "",
      contactPerson: "",
      phone: "",
      phone2: "",
      email: "",
      address: "",
      schemeTypeId: "",
      paymentTermId: "",
      customPaymentTerm: "",
      creditDays: 30,
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      isActive: true,
    });
    setFormErrors({});
    // Reset extra discounts
    setExtraDiscounts([]);
    setShowModal(true);
  };

  const handleEditSupplier = (supplier) => {
    setCurrentSupplier(supplier);
    setFormData({
      name: supplier.name,
      companyName: supplier.companyName,
      gstin: supplier.gstin || "",
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      phone2: supplier.phone2 || "",
      email: supplier.email || "",
      address: supplier.address,
      schemeTypeId: supplier.schemeTypeId._id,
      paymentTermId: supplier.paymentTermId._id,
      customPaymentTerm: supplier.customPaymentTerm || "",
      creditDays: supplier.creditDays || 30,
      bankName: supplier.bankName || "",
      accountNumber: supplier.accountNumber || "",
      ifscCode: supplier.ifscCode || "",
      isActive: supplier.isActive,
    });
    setFormErrors({});
    
    // Load extra discounts
    if (supplier.extraDiscounts && supplier.extraDiscounts.length > 0) {
      setExtraDiscounts(supplier.extraDiscounts.map(discount => ({
        ...discount,
        id: discount._id || Date.now() + Math.random() // Ensure ID exists
      })));
    } else {
      setExtraDiscounts([]);
    }
    
    setShowModal(true);
  };

  const handleViewSupplier = (supplier) => {
    setViewSupplier(supplier);
    setShowViewModal(true);
  };

  const handleDeleteSupplier = async (supplierId) => {
    if (window.confirm("Are you sure you want to delete this supplier?")) {
      try {
        setLoading(true);
        const response = await apiService.deleteSupplier(supplierId);
        
        if (response.success) {
          setSuppliers(suppliers.filter((supplier) => supplier._id !== supplierId));
          // Refresh stats
          const statsResponse = await apiService.getSupplierStats();
          if (statsResponse.success) {
            setDashboardStats(statsResponse.data);
          }
        }
      } catch (error) {
        console.error('Error deleting supplier:', error);
        alert('Failed to delete supplier: ' + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  const handlePrintSupplier = (supplier) => {
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Supplier Details - ${supplier.name}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .section { margin-bottom: 20px; }
            .field { margin-bottom: 10px; }
            .label { font-weight: bold; }
            .value { margin-left: 10px; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
            .status { padding: 4px 8px; border-radius: 4px; }
            .active { background-color: #f6ffed; color: #52c41a; }
            .inactive { background-color: #fff1f0; color: #ff4d4f; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Supplier Details</h1>
            <h2>${supplier.name}</h2>
          </div>
          
          <div class="section">
            <h3>Basic Information</h3>
            <div class="grid">
              <div class="field"><span class="label">Supplier Code:</span><span class="value">${supplier.code}</span></div>
              <div class="field"><span class="label">Company Name:</span><span class="value">${supplier.companyName}</span></div>
              <div class="field"><span class="label">GSTIN:</span><span class="value">${supplier.gstin || 'N/A'}</span></div>
              <div class="field"><span class="label">Contact Person:</span><span class="value">${supplier.contactPerson}</span></div>
              <div class="field"><span class="label">Status:</span><span class="value status ${supplier.isActive ? "active" : "inactive"}">${supplier.isActive ? "Active" : "Inactive"}</span></div>
            </div>
          </div>

          <div class="section">
            <h3>Contact Information</h3>
            <div class="grid">
              <div class="field"><span class="label">Phone:</span><span class="value">${supplier.phone}</span></div>
              <div class="field"><span class="label">Email:</span><span class="value">${supplier.email || "N/A"}</span></div>
              <div class="field" style="grid-column: 1 / -1;"><span class="label">Address:</span><span class="value">${supplier.address}</span></div>
            </div>
          </div>

          <div class="section">
            <h3>Business Terms</h3>
            <div class="grid">
              <div class="field"><span class="label">Scheme Type:</span><span class="value">${supplier.schemeTypeId?.name || 'N/A'}</span></div>
              <div class="field"><span class="label">Payment Terms:</span><span class="value">${
                supplier.paymentTermId?.code === "CUSTOM" 
                  ? supplier.customPaymentTerm 
                  : supplier.paymentTermId?.name || 'N/A'
              }</span></div>
              <div class="field"><span class="label">Credit Days:</span><span class="value">${supplier.creditDays || 30} days</span></div>
            </div>
          </div>

          ${supplier.bankName ? `
          <div class="section">
            <h3>Bank Details</h3>
            <div class="grid">
              <div class="field"><span class="label">Bank Name:</span><span class="value">${supplier.bankName}</span></div>
              <div class="field"><span class="label">Account Number:</span><span class="value">${supplier.accountNumber}</span></div>
              <div class="field"><span class="label">IFSC Code:</span><span class="value">${supplier.ifscCode}</span></div>
            </div>
          </div>
          ` : ''}

          <div style="margin-top: 30px; text-align: center; font-size: 12px; color: #666;">
            Printed on: ${new Date().toLocaleString()}
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank");
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      setSubmitting(true);
      let response;

      // Prepare form data with extra discounts
      const submitData = {
        ...formData,
        extraDiscounts: extraDiscounts.map(discount => ({
          targetType: discount.targetType,
          targetId: discount.targetId,
          targetName: discount.targetName,
          discountPercentage: discount.discountPercentage,
          description: discount.description,
          isActive: discount.isActive !== false,
        }))
      };

      if (currentSupplier) {
        // Update existing supplier
        response = await apiService.updateSupplier(currentSupplier._id, submitData);
      } else {
        // Add new supplier
        response = await apiService.createSupplier(submitData);
      }

      if (response.success) {
        setShowModal(false);
        // Refresh the suppliers list and stats
        await fetchSuppliers();
      }
    } catch (error) {
      console.error('Error saving supplier:', error);
      
      // Handle validation errors from backend
      if (error.response && error.response.data && error.response.data.errors) {
        const backendErrors = {};
        error.response.data.errors.forEach(err => {
          // Map backend field names to frontend field names if needed
          const field = err.path || 'general';
          backendErrors[field] = err.message;
        });
        setFormErrors(backendErrors);
      } else {
        alert('Failed to save supplier: ' + error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setSchemeFilter("");
    setPaymentFilter("");
  };

  const getPaymentTermDisplay = (supplier) => {
    if (supplier.paymentTermId?.code === "CUSTOM") {
      return supplier.customPaymentTerm;
    }
    return supplier.paymentTermId?.name || "N/A";
  };

  const refreshData = () => {
    fetchSuppliers();
    fetchReferenceData();
  };

  // Extra Discounts Management Functions
  const loadAvailableDiscountTargets = async () => {
    try {
      console.log('🎯 Loading available discount targets...');
      
      // Load all available targets for discount selection (using same structure as DealerMaster)
      const [brandsRes, categoriesRes, subcategoriesRes, extendedRes, productsRes] = await Promise.all([
        apiService.getBrands({ limit: 10000 }),
        apiService.getCategories({ limit: 10000 }),
        apiService.getSubcategories({ limit: 10000 }),
        apiService.getExtendedSubcategories({ limit: 10000 }),
        apiService.getProducts({ limit: 10000 })
      ]);

      console.log('📊 Discount targets loaded:');
      
      if (brandsRes.success) {
        setAvailableDiscountBrands(brandsRes.brands || []);
        console.log('  - Brands:', brandsRes.brands?.length || 0);
      } else {
        console.warn('⚠️ Failed to load brands:', brandsRes.message);
        setAvailableDiscountBrands([]);
      }
      
      if (categoriesRes.success) {
        setAvailableDiscountCategories(categoriesRes.categories || []);
        console.log('  - Categories:', categoriesRes.categories?.length || 0);
      } else {
        console.warn('⚠️ Failed to load categories:', categoriesRes.message);
        setAvailableDiscountCategories([]);
      }
      
      if (subcategoriesRes.success) {
        setAvailableDiscountSubcategories(subcategoriesRes.data || subcategoriesRes.subcategories || []);
        console.log('  - Subcategories:', (subcategoriesRes.data || subcategoriesRes.subcategories || []).length);
      } else {
        console.warn('⚠️ Failed to load subcategories:', subcategoriesRes.message);
        setAvailableDiscountSubcategories([]);
      }
      
      if (extendedRes.success) {
        setAvailableDiscountExtended(extendedRes.extendedSubcategories || []);
        console.log('  - Extended subcategories:', extendedRes.extendedSubcategories?.length || 0);
      } else {
        console.warn('⚠️ Failed to load extended subcategories:', extendedRes.message);
        setAvailableDiscountExtended([]);
      }
      
      if (productsRes.success) {
        setAvailableDiscountProducts(productsRes.products || []);
        console.log('  - Products:', productsRes.products?.length || 0);
      } else {
        console.warn('⚠️ Failed to load products:', productsRes.message);
        setAvailableDiscountProducts([]);
      }

      console.log('🎯 Discount targets loading completed');
    } catch (error) {
      console.error('❌ Error loading discount targets:', error);
      // Set empty arrays as fallback
      setAvailableDiscountBrands([]);
      setAvailableDiscountCategories([]);
      setAvailableDiscountSubcategories([]);
      setAvailableDiscountExtended([]);
      setAvailableDiscountProducts([]);
    }
  };

  const getFilteredDiscountTargets = (targetType) => {
    // Filter out targets that would create hierarchy conflicts
    const existingDiscounts = extraDiscounts.filter(d => d.isActive !== false);
    
    console.log(`🔍 getFilteredDiscountTargets called for: ${targetType}`);
    console.log('📊 Existing discounts:', existingDiscounts.length);

    switch (targetType) {
      case 'brand':
        return availableDiscountBrands.filter(brand => 
          !existingDiscounts.some(d => d.targetType === 'brand' && d.targetId === brand._id)
        );
      case 'category':
        return availableDiscountCategories.filter(category => 
          !existingDiscounts.some(d => d.targetType === 'category' && d.targetId === category._id)
        );
      case 'subcategory':
        return availableDiscountSubcategories.filter(subcategory => 
          !existingDiscounts.some(d => d.targetType === 'subcategory' && d.targetId === subcategory._id)
        );
      case 'extendedSubcategory':
        return availableDiscountExtended.filter(extended => 
          !existingDiscounts.some(d => d.targetType === 'extendedSubcategory' && d.targetId === extended._id)
        );
      case 'product':
        return availableDiscountProducts.filter(product => 
          !existingDiscounts.some(d => d.targetType === 'product' && d.targetId === product._id)
        );
      default:
        return [];
    }
  };

  const handleDiscountTargetSelect = (targetType, targetId, targetName) => {
    console.log(`🎯 Selected ${targetType}:`, { targetId, targetName });
    setDiscountTargetType(targetType);
    setDiscountTargetId(targetId);
    setDiscountTargetName(targetName);
    
    // Clear search terms
    setDiscountBrandSearch('');
    setDiscountCategorySearch('');
    setDiscountSubcategorySearch('');
    setDiscountExtendedSearch('');
    setDiscountProductSearch('');
    
    // Close all dropdowns
    setShowDiscountBrandDropdown(false);
    setShowDiscountCategoryDropdown(false);
    setShowDiscountSubcategoryDropdown(false);
    setShowDiscountExtendedDropdown(false);
    setShowDiscountProductDropdown(false);
  };

  const handleAddExtraDiscount = () => {
    if (!discountTargetType || !discountTargetId || !discountPercentage) {
      alert('Please fill all required fields');
      return;
    }

    const newDiscount = {
      id: Date.now() + Math.random(),
      targetType: discountTargetType,
      targetId: discountTargetId,
      targetName: discountTargetName,
      discountPercentage: parseFloat(discountPercentage),
      description: discountDescription,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    setExtraDiscounts([...extraDiscounts, newDiscount]);
    
    // Reset form
    setDiscountTargetType('');
    setDiscountTargetId('');
    setDiscountTargetName('');
    setDiscountPercentage('');
    setDiscountDescription('');
    setDiscountBrandSearch('');
    setDiscountCategorySearch('');
    setDiscountSubcategorySearch('');
    setDiscountExtendedSearch('');
    setDiscountProductSearch('');
    
    alert('Extra discount added successfully');
    setShowAddDiscountModal(false);
  };

  const handleRemoveExtraDiscount = (discountId) => {
    setExtraDiscounts(extraDiscounts.filter(d => d.id !== discountId && d._id !== discountId));
    alert('Extra discount removed successfully');
  };

  const handleEditExtraDiscount = (discount, index) => {
    // Pre-fill the form with existing discount data
    setDiscountTargetType(discount.targetType);
    setDiscountTargetId(discount.targetId);
    setDiscountTargetName(discount.targetName);
    setDiscountPercentage(discount.discountPercentage);
    setDiscountDescription(discount.description || '');
    
    // Remove the discount from the list (we'll add it back when saved)
    setExtraDiscounts(extraDiscounts.filter((_, i) => i !== index));
    
    // Open the modal
    setShowAddDiscountModal(true);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <h1 className="text-3xl font-bold text-gray-900">Supplier Management</h1>
              {loading && <Loader size={24} className="animate-spin text-blue-600" />}
            </div>
            <div className="flex gap-2">
              <button
                onClick={refreshData}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <RefreshCw size={20} className={loading ? "animate-spin" : ""} />
                Refresh
              </button>
              <button
                onClick={handleAddSupplier}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                disabled={loading}
              >
                <Plus size={20} />
                Add Supplier
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Suppliers</p>
                <p className="text-3xl font-bold text-gray-900">{dashboardStats.total}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-full">
                <BarChart3 className="text-blue-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Suppliers</p>
                <p className="text-3xl font-bold text-green-600">{dashboardStats.active}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-full">
                <TrendingUp className="text-green-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Inactive Suppliers</p>
                <p className="text-3xl font-bold text-red-600">{dashboardStats.inactive}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-full">
                <Users className="text-red-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Recently Added</p>
                <p className="text-3xl font-bold text-purple-600">{dashboardStats.recentlyAdded}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-full">
                <WavesIcon className="text-purple-600" size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100">
          <div className="flex flex-col lg:flex-row gap-4 mb-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by name, code, GSTIN, company, or contact person... (Ctrl+F)"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  disabled={loading}
                />
              </div>
            </div>
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="bg-gray-100 hover:bg-gray-200 px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
              disabled={loading}
            >
              <Filter size={20} />
              Filters
            </button>
            <button
              onClick={clearFilters}
              className="bg-red-100 hover:bg-red-200 text-red-700 px-4 py-2 rounded-lg transition-colors"
              disabled={loading}
            >
              Clear All
            </button>
          </div>

          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-4 border-t border-gray-200">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>

              <select
                value={schemeFilter}
                onChange={(e) => setSchemeFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="">All Scheme Types</option>
                {schemeTypes.map(type => (
                  <option key={type._id} value={type._id}>{type.name}</option>
                ))}
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                <option value="">All Payment Terms</option>
                {paymentTerms.map(term => (
                  <option key={term._id} value={term._id}>{term.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-100">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Code</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Supplier</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Company</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">GSTIN</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Contact</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Credit Days</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Payment Terms</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Status</th>
                  <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center">
                      <div className="flex justify-center items-center">
                        <Loader size={24} className="animate-spin text-blue-600 mr-2" />
                        <span>Loading suppliers...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredSuppliers.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-6 py-8 text-center text-gray-500">
                      No suppliers found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  filteredSuppliers.map((supplier) => (
                    <tr key={supplier._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-blue-600">
                        {supplier.code}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="font-medium">{supplier.name}</div>
                        <div className="text-gray-500 text-xs flex items-center mt-1">
                          <User size={12} className="mr-1" />
                          {supplier.contactPerson}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {supplier.companyName}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900 font-mono">
                        {supplier.gstin || 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="flex items-center">
                          <Phone size={14} className="mr-1 text-gray-400" />
                          {supplier.phone}
                        </div>
                        {supplier.email && (
                          <div className="flex items-center mt-1">
                            <Mail size={14} className="mr-1 text-gray-400" />
                            <span className="text-xs truncate">{supplier.email}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="flex items-center">
                          <Calendar size={14} className="mr-1 text-gray-400" />
                          <span className="font-medium">{supplier.creditDays || 30} days</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {getPaymentTermDisplay(supplier)}
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className={`inline-flex px-3 py-1 rounded-full text-xs font-medium ${
                          supplier.isActive
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {supplier.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleViewSupplier(supplier)}
                            className="text-blue-600 hover:text-blue-800 p-1 rounded transition-colors"
                            title="View Details"
                            disabled={loading}
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            onClick={() => handleEditSupplier(supplier)}
                            className="text-green-600 hover:text-green-800 p-1 rounded transition-colors"
                            title="Edit"
                            disabled={loading}
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteSupplier(supplier._id)}
                            className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                            title="Delete"
                            disabled={loading}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">
                {currentSupplier ? 'Edit Supplier' : 'Add New Supplier'}
              </h2>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Supplier Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={`w-full border ${formErrors.name ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="e.g., Sanitary Solutions Ltd."
                    disabled={submitting}
                  />
                  {formErrors.name && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.name}
                    </p>
                  )}
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Company Name *</label>
                  <input
                    type="text"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    className={`w-full border ${formErrors.companyName ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="e.g., Sanitary Solutions Ltd."
                    disabled={submitting}
                  />
                  {formErrors.companyName && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.companyName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">GSTIN</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                    className={`w-full border ${formErrors.gstin ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="22ABCDE1234F1Z5"
                    disabled={submitting}
                  />
                  {formErrors.gstin && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.gstin}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Contact Person *</label>
                  <input
                    type="text"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    className={`w-full border ${formErrors.contactPerson ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="e.g., Mr. Sharma"
                    disabled={submitting}
                  />
                  {formErrors.contactPerson && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.contactPerson}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number *</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className={`w-full border ${formErrors.phone ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="e.g., 9876543210"
                    disabled={submitting}
                  />
                  {formErrors.phone && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Alternative Number</label>
                  <input
                    type="tel"
                    value={formData.phone2}
                    onChange={(e) => setFormData({ ...formData, phone2: e.target.value })}
                    className={`w-full border ${formErrors.phone2 ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="e.g., 8876543210"
                    disabled={submitting}
                  />
                  {formErrors.phone2 && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.phone2}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className={`w-full border ${formErrors.email ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="e.g., accounts@supplier.com"
                    disabled={submitting}
                  />
                  {formErrors.email && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Scheme Type *</label>
                  <select
                    value={formData.schemeTypeId}
                    onChange={(e) => setFormData({ ...formData, schemeTypeId: e.target.value })}
                    className={`w-full border ${formErrors.schemeTypeId ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    disabled={submitting}
                  >
                    <option value="">Select Scheme Type</option>
                    {schemeTypes.map(type => (
                      <option key={type._id} value={type._id}>{type.name}</option>
                    ))}
                  </select>
                  {formErrors.schemeTypeId && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.schemeTypeId}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Payment Terms *</label>
                  <select
                    value={formData.paymentTermId}
                    onChange={(e) => setFormData({ ...formData, paymentTermId: e.target.value })}
                    className={`w-full border ${formErrors.paymentTermId ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    disabled={submitting}
                  >
                    <option value="">Select Payment Terms</option>
                    {paymentTerms.map(term => (
                      <option key={term._id} value={term._id}>
                        {term.name} {term.days !== null ? `(${term.days} days)` : ''}
                      </option>
                    ))}
                  </select>
                  {formErrors.paymentTermId && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.paymentTermId}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Credit Days *</label>
                  <input
                    type="number"
                    value={formData.creditDays}
                    onChange={(e) => setFormData({ ...formData, creditDays: parseInt(e.target.value) || 30 })}
                    className={`w-full border ${formErrors.creditDays ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="e.g., 30"
                    min="0"
                    max="365"
                    disabled={submitting}
                  />
                  <p className="mt-1 text-xs text-gray-500">Number of days for payment due date calculation</p>
                  {formErrors.creditDays && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.creditDays}
                    </p>
                  )}
                </div>

                {formData.paymentTermId && paymentTerms.find(pt => pt._id === formData.paymentTermId)?.code === "CUSTOM" && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Custom Payment Term *</label>
                    <input
                      type="text"
                      value={formData.customPaymentTerm}
                      onChange={(e) => setFormData({ ...formData, customPaymentTerm: e.target.value })}
                      className={`w-full border ${formErrors.customPaymentTerm ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                      placeholder="e.g., Net 90 with 2% discount"
                      disabled={submitting}
                    />
                    {formErrors.customPaymentTerm && (
                      <p className="mt-1 text-sm text-red-600 flex items-center">
                        <AlertCircle size={14} className="mr-1" />
                        {formErrors.customPaymentTerm}
                      </p>
                    )}
                  </div>
                )}

                <div className="md:col-span-2 border-t pt-4">
                  <h3 className="text-lg font-semibold mb-4">Bank Details (Optional)</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Bank Name</label>
                      <input
                        type="text"
                        value={formData.bankName}
                        onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        placeholder="e.g., State Bank of India"
                        disabled={submitting}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Account Number</label>
                      <input
                        type="text"
                        value={formData.accountNumber}
                        onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        placeholder="e.g., 123456789012"
                        disabled={submitting}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">IFSC Code</label>
                      <input
                        type="text"
                        value={formData.ifscCode}
                        onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value })}
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        placeholder="e.g., SBIN0001234"
                        disabled={submitting}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
                  <select
                    value={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'true' })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                    disabled={submitting}
                  >
                    <option value={true}>Active</option>
                    <option value={false}>Inactive</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Address *</label>
                  <textarea
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    rows={3}
                    className={`w-full border ${formErrors.address ? 'border-red-500' : 'border-gray-300'} rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500`}
                    placeholder="Full address"
                    disabled={submitting}
                  />
                  {formErrors.address && (
                    <p className="mt-1 text-sm text-red-600 flex items-center">
                      <AlertCircle size={14} className="mr-1" />
                      {formErrors.address}
                    </p>
                  )}
                </div>

                {/* Extra Discounts Section */}
                <div className="md:col-span-2 border-t pt-6">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">Supplier Extra Discounts</h3>
                      <p className="text-sm text-gray-600">Add extra discounts that this supplier provides to you</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        console.log('🔄 Opening Add Extra Discount modal...');
                        setShowAddDiscountModal(true);
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                      disabled={submitting}
                    >
                      <Plus size={16} />
                      Add Extra Discount
                    </button>
                  </div>

                  {/* Extra Discounts List */}
                  {extraDiscounts.length > 0 ? (
                    <div className="space-y-3">
                      {extraDiscounts.map((discount, index) => (
                        <div 
                          key={discount.id || discount._id || index}
                          className="bg-gray-50 border border-gray-200 rounded-lg p-4"
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                                  discount.targetType === 'brand' ? 'bg-purple-100 text-purple-800' :
                                  discount.targetType === 'category' ? 'bg-blue-100 text-blue-800' :
                                  discount.targetType === 'subcategory' ? 'bg-green-100 text-green-800' :
                                  discount.targetType === 'extendedSubcategory' ? 'bg-orange-100 text-orange-800' :
                                  'bg-red-100 text-red-800'
                                }`}>
                                  {discount.targetType.toUpperCase()}
                                </span>
                                <span className="font-medium text-gray-900">{discount.targetName}</span>
                                <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-medium">
                                  {discount.discountPercentage}% discount
                                </span>
                              </div>
                              {discount.description && (
                                <p className="text-sm text-gray-600">{discount.description}</p>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleEditExtraDiscount(discount, index)}
                                className="text-blue-600 hover:text-blue-800 p-1 rounded transition-colors"
                                disabled={submitting}
                                title="Edit Discount"
                              >
                                <Edit size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveExtraDiscount(discount.id || discount._id)}
                                className="text-red-600 hover:text-red-800 p-1 rounded transition-colors"
                                disabled={submitting}
                                title="Remove Discount"
                              >
                                <X size={16} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-gray-500 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                      <Percent size={48} className="mx-auto mb-4 text-gray-400" />
                      <p className="text-lg font-medium">No extra discounts added</p>
                      <p className="text-sm">Click "Add Extra Discount" to give this supplier special pricing</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-medium transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {submitting && <Loader size={20} className="animate-spin" />}
                  {currentSupplier ? 'Update Supplier' : 'Add Supplier'}
                </button>
                <button
                  onClick={() => setShowModal(false)}
                  disabled={submitting}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 rounded-lg font-medium transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Modal */}
      {showViewModal && viewSupplier && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Supplier Details</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => handlePrintSupplier(viewSupplier)}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
                >
                  <Download size={16} />
                  Print
                </button>
                <button
                  onClick={() => setShowViewModal(false)}
                  className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-4 py-2 rounded-lg transition-colors"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <Building size={18} className="mr-2" />
                    Basic Information
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Supplier Code:</span>
                      <span className="text-sm font-medium text-blue-600">{viewSupplier.code}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Supplier Name:</span>
                      <span className="text-sm">{viewSupplier.name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Company Name:</span>
                      <span className="text-sm">{viewSupplier.companyName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">GSTIN:</span>
                      <span className="text-sm font-mono">{viewSupplier.gstin || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Contact Person:</span>
                      <span className="text-sm">{viewSupplier.contactPerson}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Status:</span>
                      <span className={`text-sm font-medium ${viewSupplier.isActive ? 'text-green-600' : 'text-red-600'}`}>
                        {viewSupplier.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <Phone size={18} className="mr-2" />
                    Contact Information
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Phone:</span>
                      <span className="text-sm">{viewSupplier.phone}</span>
                    </div>
                    {viewSupplier.phone2 && (
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Alt. Phone:</span>
                        <span className="text-sm">{viewSupplier.phone2}</span>
                      </div>
                    )}
                    {viewSupplier.email && (
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-gray-600">Email:</span>
                        <span className="text-sm">{viewSupplier.email}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Address:</span>
                      <span className="text-sm text-right">{viewSupplier.address}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-green-50 p-4 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <CreditCard size={18} className="mr-2" />
                    Business Terms
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Scheme Type:</span>
                      <span className="text-sm">
                        {viewSupplier.schemeTypeId?.name || 'N/A'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Payment Terms:</span>
                      <span className="text-sm">
                        {getPaymentTermDisplay(viewSupplier)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Credit Days:</span>
                      <span className="text-sm font-medium text-blue-600">
                        {viewSupplier.creditDays || 30} days
                      </span>
                    </div>
                  </div>
                </div>

                {(viewSupplier.bankName || viewSupplier.accountNumber || viewSupplier.ifscCode) && (
                  <div className="bg-purple-50 p-4 rounded-lg">
                    <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                      <FileText size={18} className="mr-2" />
                      Bank Details
                    </h3>
                    <div className="space-y-3">
                      {viewSupplier.bankName && (
                        <div className="flex justify-between">
                          <span className="text-sm font-medium text-gray-600">Bank Name:</span>
                          <span className="text-sm">{viewSupplier.bankName}</span>
                        </div>
                      )}
                      {viewSupplier.accountNumber && (
                        <div className="flex justify-between">
                          <span className="text-sm font-medium text-gray-600">Account Number:</span>
                          <span className="text-sm">{viewSupplier.accountNumber}</span>
                        </div>
                      )}
                      {viewSupplier.ifscCode && (
                        <div className="flex justify-between">
                          <span className="text-sm font-medium text-gray-600">IFSC Code:</span>
                          <span className="text-sm">{viewSupplier.ifscCode}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="bg-yellow-50 p-4 rounded-lg md:col-span-2">
                  <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                    <Calendar size={18} className="mr-2" />
                    Timeline
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Created Date:</span>
                      <span className="text-sm">{viewSupplier.createdDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm font-medium text-gray-600">Last Updated:</span>
                      <span className="text-sm">{viewSupplier.lastUpdated}</span>
                    </div>
                  </div>
                </div>

                {/* Extra Discounts Section */}
                {viewSupplier?.extraDiscounts && viewSupplier.extraDiscounts.length > 0 && (
                  <div className="bg-green-50 p-4 rounded-lg md:col-span-2">
                    <h3 className="text-lg font-semibold mb-4 text-gray-900 flex items-center">
                      <Percent size={18} className="mr-2" />
                      Extra Discounts
                    </h3>
                    <div className="space-y-3">
                      {viewSupplier.extraDiscounts.map((discount, index) => (
                        <div 
                          key={discount.id || discount._id || index}
                          className="bg-white border border-green-200 rounded-lg p-3"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                                discount.targetType === 'brand' ? 'bg-purple-100 text-purple-800' :
                                discount.targetType === 'category' ? 'bg-blue-100 text-blue-800' :
                                discount.targetType === 'subcategory' ? 'bg-green-100 text-green-800' :
                                discount.targetType === 'extendedSubcategory' ? 'bg-orange-100 text-orange-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {discount.targetType.toUpperCase()}
                              </span>
                              <span className="font-medium text-gray-900">{discount.targetName}</span>
                            </div>
                            <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-medium">
                              {discount.discountPercentage}% discount
                            </span>
                          </div>
                          {discount.description && (
                            <p className="text-sm text-gray-600 mt-2">{discount.description}</p>
                          )}
                        </div>
                      ))}
                    </div>
                    
                    {/* Extra Discounts Summary */}
                    <div className="mt-4 p-3 bg-green-100 rounded-lg">
                      <div className="text-sm text-green-800">
                        <strong>💰 Extra Discounts Summary:</strong>
                        <div className="mt-2 flex gap-4 flex-wrap">
                          <span>📊 Total: {viewSupplier.extraDiscounts.length} discounts</span>
                          <span>✅ Active: {viewSupplier.extraDiscounts.filter(d => d.isActive !== false).length}</span>
                          <span>❌ Inactive: {viewSupplier.extraDiscounts.filter(d => d.isActive === false).length}</span>
                          <span>📈 Avg: {viewSupplier.extraDiscounts.length > 0 ? 
                            (viewSupplier.extraDiscounts.reduce((sum, d) => sum + (d.discountPercentage || 0), 0) / viewSupplier.extraDiscounts.length).toFixed(2) 
                            : 0}% extra discount</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Extra Discount Modal */}
      {showAddDiscountModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add Extra Discount</h2>
            </div>

            <div className="p-6">
              <div className="space-y-6">
                {/* Target Type Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Target Type *
                  </label>
                  <select
                    value={discountTargetType}
                    onChange={(e) => {
                      setDiscountTargetType(e.target.value);
                      setDiscountTargetId('');
                      setDiscountTargetName('');
                    }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Choose what to apply discount to</option>
                    <option value="brand">Brand (applies to all products of brand)</option>
                    <option value="category">Category (applies to all products in category)</option>
                    <option value="subcategory">Subcategory (applies to all products in subcategory)</option>
                    <option value="extendedSubcategory">Extended Level 1 (applies to all products in level)</option>
                    <option value="product">Specific Product</option>
                  </select>
                </div>

                {/* Discount Percentage */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Extra Discount Percentage *
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        placeholder="0.00"
                        value={discountPercentage}
                        onChange={(e) => setDiscountPercentage(e.target.value)}
                        min="0"
                        max="100"
                        step="0.01"
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <span className="text-gray-500">%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description (Optional)
                  </label>
                  <textarea
                    placeholder="Add a note about this discount..."
                    value={discountDescription}
                    onChange={(e) => setDiscountDescription(e.target.value)}
                    rows={2}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Preview */}
                {discountTargetName && discountPercentage && (
                  <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                    <p className="text-sm">
                      <span className="font-medium text-green-800">Preview: </span>
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium mr-2 ${
                        discountTargetType === 'brand' ? 'bg-purple-100 text-purple-800' :
                        discountTargetType === 'category' ? 'bg-blue-100 text-blue-800' :
                        discountTargetType === 'subcategory' ? 'bg-green-100 text-green-800' :
                        discountTargetType === 'extendedSubcategory' ? 'bg-orange-100 text-orange-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {discountTargetType.toUpperCase()}
                      </span>
                      <strong>{discountTargetName}</strong> will get an extra <strong>{discountPercentage}%</strong> discount
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={handleAddExtraDiscount}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-medium transition-colors"
                >
                  Add Discount
                </button>
                <button
                  onClick={() => {
                    setShowAddDiscountModal(false);
                    setDiscountTargetType('');
                    setDiscountTargetId('');
                    setDiscountTargetName('');
                    setDiscountPercentage('');
                    setDiscountDescription('');
                    setDiscountBrandSearch('');
                    setDiscountCategorySearch('');
                    setDiscountSubcategorySearch('');
                    setDiscountExtendedSearch('');
                    setDiscountProductSearch('');
                    setShowDiscountBrandDropdown(false);
                    setShowDiscountCategoryDropdown(false);
                    setShowDiscountSubcategoryDropdown(false);
                    setShowDiscountExtendedDropdown(false);
                    setShowDiscountProductDropdown(false);
                  }}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Extra Discount Modal */}
      {showAddDiscountModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-2xl font-bold text-gray-900">Add Extra Discount</h2>
            </div>

            <div className="p-6">
              <div className="space-y-6">
                {/* Target Type Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Target Type *
                  </label>
                  <select
                    value={discountTargetType}
                    onChange={(e) => {
                      setDiscountTargetType(e.target.value);
                      setDiscountTargetId('');
                      setDiscountTargetName('');
                    }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Choose what to apply discount to</option>
                    <option value="brand">Brand (applies to all products of brand)</option>
                    <option value="category">Category (applies to all products in category)</option>
                    <option value="subcategory">Subcategory (applies to all products in subcategory)</option>
                    <option value="extendedSubcategory">Extended Level 1 (applies to all products in level)</option>
                    <option value="product">Specific Product</option>
                  </select>
                </div>

                {/* Target Selection based on type */}
                {discountTargetType === 'brand' && (
                  <div className="discount-dropdown-container">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Brand *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search brands..."
                        value={discountBrandSearch}
                        onChange={(e) => {
                          setDiscountBrandSearch(e.target.value);
                          setShowDiscountBrandDropdown(true);
                        }}
                        onFocus={() => setShowDiscountBrandDropdown(true)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      
                      {showDiscountBrandDropdown && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {getFilteredDiscountTargets('brand').length > 0 ? (
                            getFilteredDiscountTargets('brand')
                              .filter(brand => brand.name?.toLowerCase().includes(discountBrandSearch.toLowerCase()))
                              .map(brand => (
                                <button
                                  key={brand._id}
                                  type="button"
                                  onClick={() => {
                                    handleDiscountTargetSelect('brand', brand._id, brand.name);
                                    setShowDiscountBrandDropdown(false);
                                  }}
                                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="font-medium text-gray-900">{brand.name}</div>
                                </button>
                              ))
                          ) : (
                            <div className="px-4 py-3 text-gray-500 text-center">
                              {availableDiscountBrands.length === 0 ? 'Loading brands...' : 'No brands found'}
                            </div>
                          )}
                        </div>
                      )}
                      
                      {discountTargetName && discountTargetType === 'brand' && (
                        <div className="mt-2">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800">
                            {discountTargetName}
                            <button
                              type="button"
                              onClick={() => {
                                setDiscountTargetId('');
                                setDiscountTargetName('');
                                setDiscountBrandSearch('');
                              }}
                              className="ml-2 text-purple-600 hover:text-purple-800"
                            >
                              <X size={14} />
                            </button>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {discountTargetType === 'category' && (
                  <div className="discount-dropdown-container">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Category *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search categories..."
                        value={discountCategorySearch}
                        onChange={(e) => {
                          setDiscountCategorySearch(e.target.value);
                          setShowDiscountCategoryDropdown(true);
                        }}
                        onFocus={() => setShowDiscountCategoryDropdown(true)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      
                      {showDiscountCategoryDropdown && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {getFilteredDiscountTargets('category').length > 0 ? (
                            getFilteredDiscountTargets('category')
                              .filter(category => category.name?.toLowerCase().includes(discountCategorySearch.toLowerCase()))
                              .map(category => (
                                <button
                                  key={category._id}
                                  type="button"
                                  onClick={() => {
                                    handleDiscountTargetSelect('category', category._id, category.name);
                                    setShowDiscountCategoryDropdown(false);
                                  }}
                                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="font-medium text-gray-900">{category.name}</div>
                                </button>
                              ))
                          ) : (
                            <div className="px-4 py-3 text-gray-500 text-center">
                              {availableDiscountCategories.length === 0 ? 'Loading categories...' : 'No categories found'}
                            </div>
                          )}
                        </div>
                      )}
                      
                      {discountTargetName && discountTargetType === 'category' && (
                        <div className="mt-2">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                            {discountTargetName}
                            <button
                              type="button"
                              onClick={() => {
                                setDiscountTargetId('');
                                setDiscountTargetName('');
                                setDiscountCategorySearch('');
                              }}
                              className="ml-2 text-blue-600 hover:text-blue-800"
                            >
                              <X size={14} />
                            </button>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {discountTargetType === 'subcategory' && (
                  <div className="discount-dropdown-container">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Subcategory *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search subcategories..."
                        value={discountSubcategorySearch}
                        onChange={(e) => {
                          setDiscountSubcategorySearch(e.target.value);
                          setShowDiscountSubcategoryDropdown(true);
                        }}
                        onFocus={() => setShowDiscountSubcategoryDropdown(true)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      
                      {showDiscountSubcategoryDropdown && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {getFilteredDiscountTargets('subcategory').length > 0 ? (
                            getFilteredDiscountTargets('subcategory')
                              .filter(subcategory => subcategory.name?.toLowerCase().includes(discountSubcategorySearch.toLowerCase()))
                              .map(subcategory => (
                                <button
                                  key={subcategory._id}
                                  type="button"
                                  onClick={() => {
                                    handleDiscountTargetSelect('subcategory', subcategory._id, subcategory.name);
                                    setShowDiscountSubcategoryDropdown(false);
                                  }}
                                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="font-medium text-gray-900">{subcategory.name}</div>
                                </button>
                              ))
                          ) : (
                            <div className="px-4 py-3 text-gray-500 text-center">
                              {availableDiscountSubcategories.length === 0 ? 'Loading subcategories...' : 'No subcategories found'}
                            </div>
                          )}
                        </div>
                      )}
                      
                      {discountTargetName && discountTargetType === 'subcategory' && (
                        <div className="mt-2">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                            {discountTargetName}
                            <button
                              type="button"
                              onClick={() => {
                                setDiscountTargetId('');
                                setDiscountTargetName('');
                                setDiscountSubcategorySearch('');
                              }}
                              className="ml-2 text-green-600 hover:text-green-800"
                            >
                              <X size={14} />
                            </button>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {discountTargetType === 'extendedSubcategory' && (
                  <div className="discount-dropdown-container">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Extended Level 1 *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search extended subcategories..."
                        value={discountExtendedSearch}
                        onChange={(e) => {
                          setDiscountExtendedSearch(e.target.value);
                          setShowDiscountExtendedDropdown(true);
                        }}
                        onFocus={() => setShowDiscountExtendedDropdown(true)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      
                      {showDiscountExtendedDropdown && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {getFilteredDiscountTargets('extendedSubcategory').length > 0 ? (
                            getFilteredDiscountTargets('extendedSubcategory')
                              .filter(extended => extended.name?.toLowerCase().includes(discountExtendedSearch.toLowerCase()))
                              .map(extended => (
                                <button
                                  key={extended._id}
                                  type="button"
                                  onClick={() => {
                                    handleDiscountTargetSelect('extendedSubcategory', extended._id, extended.name);
                                    setShowDiscountExtendedDropdown(false);
                                  }}
                                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="font-medium text-gray-900">{extended.name}</div>
                                  {extended.description && (
                                    <div className="text-sm text-gray-500">{extended.description}</div>
                                  )}
                                </button>
                              ))
                          ) : (
                            <div className="px-4 py-3 text-gray-500 text-center">
                              {availableDiscountExtended.length === 0 ? 'Loading extended subcategories...' : 'No extended subcategories found'}
                            </div>
                          )}
                        </div>
                      )}
                      
                      {discountTargetName && discountTargetType === 'extendedSubcategory' && (
                        <div className="mt-2">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-orange-100 text-orange-800">
                            {discountTargetName}
                            <button
                              type="button"
                              onClick={() => {
                                setDiscountTargetId('');
                                setDiscountTargetName('');
                                setDiscountExtendedSearch('');
                              }}
                              className="ml-2 text-orange-600 hover:text-orange-800"
                            >
                              <X size={14} />
                            </button>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {discountTargetType === 'product' && (
                  <div className="discount-dropdown-container">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Select Product *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search products..."
                        value={discountProductSearch}
                        onChange={(e) => {
                          setDiscountProductSearch(e.target.value);
                          setShowDiscountProductDropdown(true);
                        }}
                        onFocus={() => setShowDiscountProductDropdown(true)}
                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                      
                      {showDiscountProductDropdown && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {getFilteredDiscountTargets('product').length > 0 ? (
                            getFilteredDiscountTargets('product')
                              .filter(product => matchesProductSearch(product, discountProductSearch))
                              .map(product => (
                                <button
                                  key={product._id}
                                  type="button"
                                  onClick={() => {
                                    handleDiscountTargetSelect('product', product._id, product.itemName);
                                    setShowDiscountProductDropdown(false);
                                  }}
                                  className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                                >
                                  <div className="font-medium text-gray-900">{product.itemName}</div>
                                  {product.productCode && (
                                    <div className="text-sm text-gray-500">Code: {product.productCode}</div>
                                  )}
                                </button>
                              ))
                          ) : (
                            <div className="px-4 py-3 text-gray-500 text-center">
                              {availableDiscountProducts.length === 0 ? 'Loading products...' : 'No products found'}
                            </div>
                          )}
                        </div>
                      )}
                      
                      {discountTargetName && discountTargetType === 'product' && (
                        <div className="mt-2">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                            {discountTargetName}
                            <button
                              type="button"
                              onClick={() => {
                                setDiscountTargetId('');
                                setDiscountTargetName('');
                                setDiscountProductSearch('');
                              }}
                              className="ml-2 text-red-600 hover:text-red-800"
                            >
                              <X size={14} />
                            </button>
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Discount Percentage */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Extra Discount Percentage *
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        placeholder="0.00"
                        value={discountPercentage}
                        onChange={(e) => setDiscountPercentage(e.target.value)}
                        min="0"
                        max="100"
                        step="0.01"
                        className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                        <span className="text-gray-500">%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description (Optional)
                  </label>
                  <textarea
                    placeholder="Add a note about this discount..."
                    value={discountDescription}
                    onChange={(e) => setDiscountDescription(e.target.value)}
                    rows={2}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Preview */}
                {discountTargetName && discountPercentage && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-green-800">Preview:</span>
                      <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                        discountTargetType === 'brand' ? 'bg-purple-100 text-purple-800' :
                        discountTargetType === 'category' ? 'bg-blue-100 text-blue-800' :
                        discountTargetType === 'subcategory' ? 'bg-green-100 text-green-800' :
                        discountTargetType === 'extendedSubcategory' ? 'bg-orange-100 text-orange-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {discountTargetType.toUpperCase()}
                      </span>
                      <span className="font-medium text-gray-900">{discountTargetName}</span>
                      <span className="text-green-800">will provide an extra <strong>{discountPercentage}%</strong> discount</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-4 mt-8">
                <button
                  onClick={handleAddExtraDiscount}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-medium transition-colors"
                >
                  Add Discount
                </button>
                <button
                  onClick={() => {
                    setShowAddDiscountModal(false);
                    setDiscountTargetType('');
                    setDiscountTargetId('');
                    setDiscountTargetName('');
                    setDiscountPercentage('');
                    setDiscountDescription('');
                    // Clear search states
                    setDiscountBrandSearch('');
                    setDiscountCategorySearch('');
                    setDiscountSubcategorySearch('');
                    setDiscountExtendedSearch('');
                    setDiscountProductSearch('');
                    // Close all dropdowns
                    setShowDiscountBrandDropdown(false);
                    setShowDiscountCategoryDropdown(false);
                    setShowDiscountSubcategoryDropdown(false);
                    setShowDiscountExtendedDropdown(false);
                    setShowDiscountProductDropdown(false);
                  }}
                  className="flex-1 bg-gray-200 hover:bg-gray-300 text-gray-800 py-3 rounded-lg font-medium transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SupplierMaster;