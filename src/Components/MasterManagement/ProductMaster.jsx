import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import apiService from "../../services/api";
import { clearCached } from "../../utils/masterDataCache";
import {
  PLUMBING_UNITS,
  ALTERNATE_UNITS,
  UNIT_CATEGORIES,
} from "../../constants/plumbingUnits";
import { useAuth } from "../../Context/AuthContext";
import RefreshButton from "../RefreshButton";

const ProductMaster = () => {
  const { hasPermission } = useAuth();

  // Backend product mutations are governed by the canonical product.master permission.
  const canEditProducts = hasPermission("product.master");
  const canDeleteProducts = hasPermission("product.master");

  // State management
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // Modal states
  const [showAddEditModal, setShowAddEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImageUrl, setSelectedImageUrl] = useState("");

  // GST Rates management — loaded from DB, cached in localStorage as fallback
  const [gstRates, setGstRates] = useState(() => {
    try {
      const stored = localStorage.getItem('productMaster_gstRates');
      return stored ? JSON.parse(stored) : [0, 5, 12, 18, 28];
    } catch {
      return [0, 5, 12, 18, 28];
    }
  });
  const [showGstModal, setShowGstModal] = useState(false);
  const [newGstRate, setNewGstRate] = useState("");

  // Load GST rates from DB on mount
  useEffect(() => {
    apiService.getSetting('gstRates').then(res => {
      if (res?.value && Array.isArray(res.value) && res.value.length > 0) {
        setGstRates(res.value);
        localStorage.setItem('productMaster_gstRates', JSON.stringify(res.value));
      }
    }).catch(() => {}); // silently fall back to cached/default
  }, []);

  // Save GST rates to DB whenever they change (debounced)
  useEffect(() => {
    localStorage.setItem('productMaster_gstRates', JSON.stringify(gstRates));
    const timer = setTimeout(() => {
      apiService.saveSetting('gstRates', gstRates).catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [gstRates]);

  // Form state
  const [formData, setFormData] = useState({
    productCode: "",
    HSNCode: "",
    itemName: "",
    aliasName: "",
    internalRate: "",
    description: "",
    unit: "",
    alternateUnit: "",
    // Simple unit relationship
    alternateUnitQuantity: "",
    mrp: "",  // MRP including GST
    unitPrice: "", // Auto-calculated from MRP: MRP / (1 + GST/100)
    gst: "18",
    brand: "",
    category: "",
    subcategory: "",
    subcategory1: "",
    subcategory2: "",
    subcategory3: "",
    subcategory4: "",
    subcategory5: "",
    minStockLevel: "",
    status: "active",
    salesType: "Regular Sale",
    productType: "Regular Product",
  });

  const [rateSlabs, setRateSlabs] = useState([{ quantity: "", rate: "" }]);
  const [filterCategory, setFilterCategory] = useState("");
  const [filterSubcategory, setFilterSubcategory] = useState("");
  const [filterSubcategory1, setFilterSubcategory1] = useState("");
  const [filterBrand, setFilterBrand] = useState("");
  const [sortBy, setSortBy] = useState("");
  const [filterSalesType, setFilterSalesType] = useState("");
  const [filterProductType, setFilterProductType] = useState("");
  
  // Extended level filter states for cascading
  const [filterLevel1, setFilterLevel1] = useState("");
  const [filterLevel2, setFilterLevel2] = useState("");
  const [filterLevel3, setFilterLevel3] = useState("");
  
  // Filter data states (separate from form data) - for cascading
  const [filterCategories, setFilterCategories] = useState([]);
  const [filterSubcategories, setFilterSubcategories] = useState([]);
  const [filterLevel1Items, setFilterLevel1Items] = useState([]);
  const [filterLevel2Items, setFilterLevel2Items] = useState([]);
  const [filterLevel3Items, setFilterLevel3Items] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [images, setImages] = useState([]); // Array of image files or URLs
  const [imagePreviews, setImagePreviews] = useState([]); // Preview URLs for display
  const [uploadingImages, setUploadingImages] = useState(false);

  // Search states for dropdowns
  const [categorySearch, setCategorySearch] = useState("");
  const [subcategorySearch, setSubcategorySearch] = useState("");
  const [brandSearch, setBrandSearch] = useState("");
  const [subcategory1Search, setSubcategory1Search] = useState("");
  const [subcategory2Search, setSubcategory2Search] = useState("");
  const [subcategory3Search, setSubcategory3Search] = useState("");
  const [subcategory4Search, setSubcategory4Search] = useState("");
  const [subcategory5Search, setSubcategory5Search] = useState("");

  // Filter search states
  const [filterCategorySearch, setFilterCategorySearch] = useState("");
  const [filterSubcategorySearch, setFilterSubcategorySearch] = useState("");
  const [filterSubcategory1Search, setFilterSubcategory1Search] = useState("");
  const [filterBrandSearch, setFilterBrandSearch] = useState("");
  const [filterLevel1Search, setFilterLevel1Search] = useState("");
  const [filterLevel2Search, setFilterLevel2Search] = useState("");
  const [filterLevel3Search, setFilterLevel3Search] = useState("");

  // Extended subcategory states
  const [extendedSubcategories1, setExtendedSubcategories1] = useState([]);
  const [extendedSubcategories2, setExtendedSubcategories2] = useState([]);
  const [extendedSubcategories3, setExtendedSubcategories3] = useState([]);
  const [extendedSubcategories4, setExtendedSubcategories4] = useState([]);
  const [extendedSubcategories5, setExtendedSubcategories5] = useState([]);

  // Separate state for immediate Level 1 selection (to fix timing issue)
  const [selectedSubcategory1Id, setSelectedSubcategory1Id] = useState("");

  // Debug extended subcategories state
  useEffect(() => {
    console.log("🔍 Extended subcategories state updated:");
    console.log(
      "Level 1:",
      extendedSubcategories1.length,
      extendedSubcategories1
    );
    console.log("Level 2:", extendedSubcategories2.length);
    console.log("Level 3:", extendedSubcategories3.length);
    console.log("Level 4:", extendedSubcategories4.length);
    console.log("Level 5:", extendedSubcategories5.length);
  }, [
    extendedSubcategories1,
    extendedSubcategories2,
    extendedSubcategories3,
    extendedSubcategories4,
    extendedSubcategories5,
  ]);

  // Debug formData.subcategory1 changes
  useEffect(() => {
    console.log("🔍 FormData subcategory1 changed:", formData.subcategory1);
    console.log("🔍 SelectedSubcategory1Id changed:", selectedSubcategory1Id);
    console.log("🔍 This should trigger Level 2 filtering...");
  }, [formData.subcategory1, selectedSubcategory1Id]);

  // Computed filtered extended subcategories based on selected category/subcategory
  const filteredExtendedSubcategories1 = useMemo(() => {
    console.log("🔍 Filtering Level 1 subcategories...");
    console.log("formData.category:", formData.category);
    console.log("formData.subcategory:", formData.subcategory);
    console.log(
      "extendedSubcategories1.length:",
      extendedSubcategories1.length
    );

    if (!formData.category && !formData.subcategory) {
      // Show all if nothing is selected
      console.log(
        "✅ Showing all Level 1 items:",
        extendedSubcategories1.length
      );
      return extendedSubcategories1;
    }

    const filtered = extendedSubcategories1.filter((item) => {
      const categoryMatch =
        !formData.category ||
        item.category?._id === formData.category ||
        item.category === formData.category;
      const subcategoryMatch =
        !formData.subcategory ||
        item.subcategory?._id === formData.subcategory ||
        item.subcategory === formData.subcategory;

      return categoryMatch && subcategoryMatch;
    });

    console.log("✅ Filtered Level 1 items:", filtered.length, filtered);
    return filtered;
  }, [extendedSubcategories1, formData.category, formData.subcategory]);

  const filteredExtendedSubcategories2 = useMemo(() => {
    console.log(
      "🔍 Filtering Level 2 - selectedSubcategory1Id:",
      selectedSubcategory1Id
    );
    console.log(
      "🔍 Filtering Level 2 - formData.subcategory1:",
      formData.subcategory1
    );
    console.log(
      "🔍 Filtering Level 2 - available items:",
      extendedSubcategories2.length
    );

    // If no Level 2 data loaded yet, return empty
    if (!extendedSubcategories2 || extendedSubcategories2.length === 0) {
      console.log("❌ No Level 2 data loaded yet");
      return [];
    }

    // If Level 1 is selected, filter to show only its children
    if (selectedSubcategory1Id || formData.subcategory1) {
      const level1Id = selectedSubcategory1Id || formData.subcategory1;

      const filtered = extendedSubcategories2.filter((item) => {
        const parentId =
          item.parentExtendedSubcategory?._id || item.parentExtendedSubcategory;
        const matches =
          parentId === level1Id ||
          parentId?.toString() === level1Id?.toString();
        return matches;
      });

      console.log("✅ Filtered Level 2 items (by parent):", filtered.length);
      return filtered;
    }

    // If no Level 1 selected, show all Level 2 items (for searchability)
    console.log(
      "✅ Showing all Level 2 items for search:",
      extendedSubcategories2.length
    );
    return extendedSubcategories2;
  }, [extendedSubcategories2, selectedSubcategory1Id, formData.subcategory1]);

  const filteredExtendedSubcategories3 = useMemo(() => {
    // If no Level 3 data loaded yet, return empty
    if (!extendedSubcategories3 || extendedSubcategories3.length === 0) {
      return [];
    }

    // If Level 2 is selected, filter to show only its children
    if (formData.subcategory2) {
      const filtered = extendedSubcategories3.filter((item) => {
        const parentId =
          item.parentExtendedSubcategory?._id || item.parentExtendedSubcategory;
        return (
          parentId === formData.subcategory2 ||
          parentId?.toString() === formData.subcategory2?.toString()
        );
      });
      return filtered;
    }

    // If no Level 2 selected, show all Level 3 items (for searchability)
    return extendedSubcategories3;
  }, [extendedSubcategories3, formData.subcategory2]);

  const filteredExtendedSubcategories4 = useMemo(() => {
    // If no Level 4 data loaded yet, return empty
    if (!extendedSubcategories4 || extendedSubcategories4.length === 0) {
      return [];
    }

    // If Level 3 is selected, filter to show only its children
    if (formData.subcategory3) {
      const filtered = extendedSubcategories4.filter((item) => {
        const parentId =
          item.parentExtendedSubcategory?._id || item.parentExtendedSubcategory;
        return (
          parentId === formData.subcategory3 ||
          parentId?.toString() === formData.subcategory3?.toString()
        );
      });
      return filtered;
    }

    // If no Level 3 selected, show all Level 4 items (for searchability)
    return extendedSubcategories4;
  }, [extendedSubcategories4, formData.subcategory3]);

  const filteredExtendedSubcategories5 = useMemo(() => {
    // If no Level 5 data loaded yet, return empty
    if (!extendedSubcategories5 || extendedSubcategories5.length === 0) {
      return [];
    }

    // If Level 4 is selected, filter to show only its children
    if (formData.subcategory4) {
      const filtered = extendedSubcategories5.filter((item) => {
        const parentId =
          item.parentExtendedSubcategory?._id || item.parentExtendedSubcategory;
        return (
          parentId === formData.subcategory4 ||
          parentId?.toString() === formData.subcategory4?.toString()
        );
      });
      return filtered;
    }

    // If no Level 4 selected, show all Level 5 items (for searchability)
    return extendedSubcategories5;
  }, [extendedSubcategories5, formData.subcategory4]);

  // Dropdown visibility states
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showSubcategoryDropdown, setShowSubcategoryDropdown] = useState(false);
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [showSubcategory1Dropdown, setShowSubcategory1Dropdown] =
    useState(false);
  const [showSubcategory2Dropdown, setShowSubcategory2Dropdown] =
    useState(false);
  const [showSubcategory3Dropdown, setShowSubcategory3Dropdown] =
    useState(false);
  const [showSubcategory4Dropdown, setShowSubcategory4Dropdown] =
    useState(false);
  const [showSubcategory5Dropdown, setShowSubcategory5Dropdown] =
    useState(false);

  // Filter dropdown visibility states
  const [showFilterCategoryDropdown, setShowFilterCategoryDropdown] =
    useState(false);
  const [showFilterSubcategoryDropdown, setShowFilterSubcategoryDropdown] =
    useState(false);
  const [showFilterSubcategory1Dropdown, setShowFilterSubcategory1Dropdown] =
    useState(false);
  const [showFilterBrandDropdown, setShowFilterBrandDropdown] = useState(false);
  const [showFilterLevel1Dropdown, setShowFilterLevel1Dropdown] = useState(false);
  const [showFilterLevel2Dropdown, setShowFilterLevel2Dropdown] = useState(false);
  const [showFilterLevel3Dropdown, setShowFilterLevel3Dropdown] = useState(false);

  // Fetch data on component mount and when pagination changes
  useEffect(() => {
    fetchProducts();
    // Fetch brands, categories, and subcategories on mount for direct selection
    fetchBrands();
    fetchCategories(); // Fetch all categories
    fetchSubcategories(); // Fetch all subcategories
  }, [
    currentPage,
    itemsPerPage,
    searchTerm,
    filterBrand,
    filterCategory,
    filterSubcategory,
    filterLevel1,
    filterLevel2,
    filterLevel3,
    filterSalesType,
    filterProductType,
    sortBy,
  ]);

  // Fetch all extended subcategories for all levels
  const fetchAllExtendedSubcategories = async () => {
    try {
      console.log("🔍 Fetching all extended subcategories...");

      // Fetch level 1 extended subcategories (all of them for searchability)
      console.log("📋 Fetching level 1...");
      const level1Response = await apiService.getExtendedSubcategories({
        level: 1,
        limit: 1000,
      });
      console.log("✅ Level 1 response:", level1Response);
      console.log(
        "✅ Level 1 items count:",
        level1Response?.items?.length || 0
      );
      setExtendedSubcategories1(level1Response.items || []);

      // Fetch level 2 extended subcategories (all of them for searchability)
      const level2Response = await apiService.getExtendedSubcategories({
        level: 2,
        limit: 1000,
      });
      setExtendedSubcategories2(level2Response.items || []);

      // Fetch level 3 extended subcategories (all of them for searchability)
      const level3Response = await apiService.getExtendedSubcategories({
        level: 3,
        limit: 1000,
      });
      setExtendedSubcategories3(level3Response.items || []);

      // Fetch level 4 extended subcategories (all of them for searchability)
      const level4Response = await apiService.getExtendedSubcategories({
        level: 4,
        limit: 1000,
      });
      setExtendedSubcategories4(level4Response.items || []);

      // Fetch level 5 extended subcategories (all of them for searchability)
      const level5Response = await apiService.getExtendedSubcategories({
        level: 5,
        limit: 1000,
      });
      setExtendedSubcategories5(level5Response.items || []);

      console.log("🎉 All extended subcategories fetched successfully");
    } catch (error) {
      console.error("❌ Error fetching extended subcategories:", error);
    }
  };

  // Keyboard navigation - Tally-style shortcuts
  useEffect(() => {
    const handleKeyDown = (event) => {
      // Don't trigger shortcuts when typing in input fields
      if (
        event.target.tagName === "INPUT" ||
        event.target.tagName === "TEXTAREA" ||
        event.target.tagName === "SELECT"
      ) {
        // Allow ESC to close modals even when in input fields
        if (event.key === "Escape") {
          handleEscapeKey();
        }
        return;
      }

      switch (event.key) {
        case "Escape":
          handleEscapeKey();
          break;
        case "F2":
          event.preventDefault();
          handleAddNew();
          break;
        case "F3":
          event.preventDefault();
          document.getElementById("search-input")?.focus();
          break;
        case "F5":
          event.preventDefault();
          fetchProducts();
          break;
        case "F9":
          event.preventDefault();
          handleExportPDF();
          break;
        case "F10":
          event.preventDefault();
          handleExportExcel();
          break;
        case "F1":
          event.preventDefault();
          showKeyboardHelp();
          break;
        default:
          break;
      }
    };

    const handleEscapeKey = () => {
      if (showPreviewModal) {
        setShowPreviewModal(false);
      } else if (showImageModal) {
        setShowImageModal(false);
      } else if (showViewModal) {
        setShowViewModal(false);
      } else if (showAddEditModal) {
        setShowAddEditModal(false);
      }
    };

    const showKeyboardHelp = () => {
      alert(`Keyboard Shortcuts:
      
F1 - Show this help
F2 - Add New Product
F3 - Focus Search
F5 - Refresh List
F9 - Export PDF
F10 - Export Excel
ESC - Close Modal/Cancel
Ctrl+Enter - Save/Confirm
      
Navigation:
- Use Tab to move between fields
- Use Enter to submit forms
- Use ESC to cancel operations`);
    };

    // Add event listener
    document.addEventListener("keydown", handleKeyDown);

    // Cleanup
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    showAddEditModal,
    showViewModal,
    showPreviewModal,
    showImageModal,
    searchTerm,
    filterCategory,
  ]);

  // Form submission with Enter key
  const handleFormKeyDown = (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (showPreviewModal) {
        handleConfirmSave();
      } else if (showAddEditModal) {
        handleSubmit(event);
      }
    }
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is inside any searchable dropdown container
      const isInsideDropdown = event.target.closest(".searchable-dropdown");

      // Check if click is on a button inside the dropdown (option selection)
      const isDropdownButton = event.target.closest(
        ".searchable-dropdown button"
      );

      // Only close dropdowns if clicking completely outside the dropdown
      // But allow clicks on buttons inside the dropdown (for selection)
      if (!isInsideDropdown) {
        // Form dropdowns
        setShowCategoryDropdown(false);
        setShowSubcategoryDropdown(false);
        setShowBrandDropdown(false);
        setShowSubcategory1Dropdown(false);
        setShowSubcategory2Dropdown(false);
        setShowSubcategory3Dropdown(false);
        setShowSubcategory4Dropdown(false);
        setShowSubcategory5Dropdown(false);

        // Filter dropdowns
        setShowFilterBrandDropdown(false);
        setShowFilterCategoryDropdown(false);
        setShowFilterSubcategoryDropdown(false);
        setShowFilterSubcategory1Dropdown(false);
        setShowFilterLevel1Dropdown(false);
        setShowFilterLevel2Dropdown(false);
        setShowFilterLevel3Dropdown(false);
      }
    };

    // Use 'click' instead of 'mousedown' for better compatibility
    document.addEventListener("click", handleClickOutside, true);
    return () => {
      document.removeEventListener("click", handleClickOutside, true);
    };
  }, []);

  // API Functions
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: itemsPerPage,
        search: searchTerm,
        brand: filterBrand,
        category: filterCategory,
        subcategory: filterSubcategory,
        subcategory1: filterLevel1,
        subcategory2: filterLevel2,
        subcategory3: filterLevel3,
        salesType: filterSalesType,
        productType: filterProductType,
        ...(sortBy ? { sortBy } : {}),
      };
      const response = await apiService.getProducts(params);
      setProducts(response.products || []);
      if (response.pagination) {
        setTotalPages(response.pagination.totalPages);
        setTotalItems(response.pagination.totalItems);
      }
    } catch (error) {
      setError("Failed to fetch products: " + error.message);
      console.error("Error fetching products:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async (brandId = null) => {
    try {
      if (!brandId) {
        // Fetch all categories if no brand selected (for filters)
        const response = await apiService.getCategories({ limit: 10000 });
        setCategories(response.categories || []);
      } else {
        // Fetch categories for specific brand
        const response = await apiService.getBrandCategories(brandId, {
          limit: 10000,
        });
        setCategories(response.categories || []);
      }
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  const fetchSubcategories = async () => {
    try {
      // Fetch all subcategories without pagination for dropdown
      const response = await apiService.getSubcategories({ limit: 10000 });
      setSubcategories(response.data || response.subcategories || []);
    } catch (error) {
      console.error("Error fetching subcategories:", error);
    }
  };

  const fetchBrands = async () => {
    try {
      // Fetch all brands without pagination for dropdown
      const response = await apiService.getBrands({ limit: 10000 });
      setBrands(response.brands || []);
    } catch (error) {
      console.error("Error fetching brands:", error);
    }
  };

  const fetchSubcategoriesByCategory = async (brandId, categoryId) => {
    try {
      if (!brandId || !categoryId) return [];
      // Fetch subcategories for this brand + category
      const response = await apiService.getBrandCategorySubcategories(
        brandId,
        categoryId,
        {
          limit: 10000,
        }
      );
      return response.subcategories || [];
    } catch (error) {
      console.error("Error fetching subcategories:", error);
      return [];
    }
  };

  // Extended subcategory fetch functions
  const fetchExtendedSubcategoriesByLevel = async (
    brandId,
    categoryId,
    subcategoryId,
    parentId = null
  ) => {
    try {
      if (!brandId || !categoryId || !subcategoryId) return [];

      if (!parentId) {
        // Fetch Level 1 extended subcategories using brand context
        const response = await apiService.getBrandCategorySubcategoryExtended(
          brandId,
          categoryId,
          subcategoryId,
          { limit: 10000 }
        );
        return response.items || [];
      } else {
        // Fetch children of parent extended subcategory
        const response = await apiService.getExtendedSubcategoriesByParent(
          parentId,
          { limit: 10000 }
        );
        return response.items || [];
      }
    } catch (error) {
      console.error(`Error fetching extended subcategories:`, error);
      return [];
    }
  };

  // Cascading filter handlers for brand-first hierarchy
  const handleFilterBrandChange = async (brandId) => {
    setFilterBrand(brandId);
    setFilterBrandSearch(brands.find(b => b._id === brandId)?.name || "");
    
    // Clear dependent filters
    setFilterCategory("");
    setFilterSubcategory("");
    setFilterLevel1("");
    setFilterLevel2("");
    setFilterLevel3("");
    
    // Clear search states
    setFilterCategorySearch("");
    setFilterSubcategorySearch("");
    setFilterLevel1Search("");
    setFilterLevel2Search("");
    setFilterLevel3Search("");
    
    // Clear dependent data
    setFilterCategories([]);
    setFilterSubcategories([]);
    setFilterLevel1Items([]);
    setFilterLevel2Items([]);
    setFilterLevel3Items([]);
    
    if (brandId) {
      try {
        // Fetch categories for this brand
        const response = await apiService.getBrandCategories(brandId, { limit: 10000 });
        setFilterCategories(response.categories || []);
      } catch (error) {
        console.error("Error fetching categories for brand:", error);
      }
    }
  };

  const handleFilterCategoryChange = async (categoryId) => {
    setFilterCategory(categoryId);
    setFilterCategorySearch(filterCategories.find(c => c._id === categoryId)?.name || "");
    
    // Clear dependent filters
    setFilterSubcategory("");
    setFilterLevel1("");
    setFilterLevel2("");
    setFilterLevel3("");
    
    // Clear search states
    setFilterSubcategorySearch("");
    setFilterLevel1Search("");
    setFilterLevel2Search("");
    setFilterLevel3Search("");
    
    // Clear dependent data
    setFilterSubcategories([]);
    setFilterLevel1Items([]);
    setFilterLevel2Items([]);
    setFilterLevel3Items([]);
    
    if (categoryId && filterBrand) {
      try {
        // Fetch subcategories for this brand + category
        const response = await apiService.getBrandCategorySubcategories(
          filterBrand,
          categoryId,
          { limit: 10000 }
        );
        setFilterSubcategories(response.subcategories || []);
      } catch (error) {
        console.error("Error fetching subcategories:", error);
      }
    }
  };

  const handleFilterSubcategoryChange = async (subcategoryId) => {
    setFilterSubcategory(subcategoryId);
    setFilterSubcategorySearch(filterSubcategories.find(s => s._id === subcategoryId)?.name || "");
    
    // Clear dependent filters
    setFilterLevel1("");
    setFilterLevel2("");
    setFilterLevel3("");
    
    // Clear search states
    setFilterLevel1Search("");
    setFilterLevel2Search("");
    setFilterLevel3Search("");
    
    // Clear dependent data
    setFilterLevel1Items([]);
    setFilterLevel2Items([]);
    setFilterLevel3Items([]);
    
    if (subcategoryId && filterBrand && filterCategory) {
      try {
        // Fetch Level 1 extended subcategories
        const response = await apiService.getBrandCategorySubcategoryExtended(
          filterBrand,
          filterCategory,
          subcategoryId,
          { limit: 10000 }
        );
        setFilterLevel1Items(response.items || []);
      } catch (error) {
        console.error("Error fetching Level 1 items:", error);
      }
    }
  };

  const handleFilterLevel1Change = async (level1Id) => {
    setFilterLevel1(level1Id);
    setFilterLevel1Search(filterLevel1Items.find(l => l._id === level1Id)?.name || "");
    
    // Clear dependent filters
    setFilterLevel2("");
    setFilterLevel3("");
    
    // Clear search states
    setFilterLevel2Search("");
    setFilterLevel3Search("");
    
    // Clear dependent data
    setFilterLevel2Items([]);
    setFilterLevel3Items([]);
    
    if (level1Id) {
      try {
        // Fetch Level 2 items (children of Level 1)
        const response = await apiService.getExtendedSubcategoriesByParent(
          level1Id,
          { limit: 10000 }
        );
        setFilterLevel2Items(response.items || []);
      } catch (error) {
        console.error("Error fetching Level 2 items:", error);
      }
    }
  };

  const handleFilterLevel2Change = async (level2Id) => {
    setFilterLevel2(level2Id);
    setFilterLevel2Search(filterLevel2Items.find(l => l._id === level2Id)?.name || "");
    
    // Clear dependent filter
    setFilterLevel3("");
    
    // Clear search state
    setFilterLevel3Search("");
    
    // Clear dependent data
    setFilterLevel3Items([]);
    
    if (level2Id) {
      try {
        // Fetch Level 3 items (children of Level 2)
        const response = await apiService.getExtendedSubcategoriesByParent(
          level2Id,
          { limit: 10000 }
        );
        setFilterLevel3Items(response.items || []);
      } catch (error) {
        console.error("Error fetching Level 3 items:", error);
      }
    }
  };

  const handleFilterLevel3Change = (level3Id) => {
    setFilterLevel3(level3Id);
    setFilterLevel3Search(filterLevel3Items.find(l => l._id === level3Id)?.name || "");
    // No children to fetch - Level 3 is the last filter level
  };

  // Export functions
  const handleExportPDF = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchTerm,
        category: filterCategory,
      };

      const response = await apiService.exportProductsToPDF(params);

      // Create blob and download - response.data is already a blob
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `products-${new Date().toISOString().split("T")[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      setError("Failed to export PDF: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchTerm,
        category: filterCategory,
      };

      const response = await apiService.exportProductsToExcel(params);

      // Create blob and download - response.data is already a blob
      const url = window.URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `products-${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      setError("Failed to export Excel: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Simple icon component for units
  const UnitIcon = ({ iconName, className = "h-4 w-4" }) => {
    const iconPaths = {
      ruler: "M4 6h16M4 10h16M4 14h16M4 18h16",
      cube: "M12 2l3.09 6.26L22 9l-5.91 3.74L17.91 19 12 16.26 6.09 19 7.91 12.74 2 9l6.91-.74L12 2z",
      hash: "M4 9h16M4 15h16M9 3v18M15 3v18",
      layers: "M12 2l8 4-8 4-8-4 8-4zM4 10l8 4 8-4M4 14l8 4 8-4",
      copy: "M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z",
      scale: "M12 3l4 6h-3v9h-2v-9H8l4-6zM5 21h14",
      beaker:
        "M9 2v6.5L4.5 14c-.83 1.24-.5 2.91.74 3.74.45.3.96.45 1.48.45h9.56c1.38 0 2.5-1.12 2.5-2.5 0-.52-.16-1.03-.45-1.48L13 8.5V2H9z",
      square: "M3 3h18v18H3V3z",
      package: "M12 2l8 4v12l-8 4-8-4V6l8-4zM12 12l8-4M12 12v10M12 12L4 8",
      "shopping-bag":
        "M19 7h-3V6a4 4 0 0 0-8 0v1H5a1 1 0 0 0-1 1v11a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V8a1 1 0 0 0-1-1zM10 6a2 2 0 0 1 4 0v1h-4V6zm8 13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V9h2v1a1 1 0 0 0 2 0V9h4v1a1 1 0 0 0 2 0V9h2v10z",
      disc: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-12.5c-2.49 0-4.5 2.01-4.5 4.5s2.01 4.5 4.5 4.5 4.5-2.01 4.5-4.5-2.01-4.5-4.5-4.5z",
      link: "M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71",
      minus: "M5 12h14",
      grid: "M3 3h7v7H3V3zm11 0h7v7h-7V3zM3 14h7v7H3v-7zm11 0h7v7h-7v-7z",
      file: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z",
      wrench:
        "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.77 3.77z",
      cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1 1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z",
    };

    return (
      <svg
        className={className}
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d={iconPaths[iconName] || iconPaths["cube"]}
        />
      </svg>
    );
  };

  // Get suggested alternate units based on primary unit
  const getSuggestedAlternateUnits = (primaryUnit) => {
    const suggestion = ALTERNATE_UNITS.find(
      (item) => item.primary === primaryUnit
    );
    if (suggestion) {
      return suggestion.alternates.map((alt) => ({ value: alt, label: alt }));
    }
    // Return all units as options if no specific suggestions
    return PLUMBING_UNITS.map((unit) => ({
      value: unit.value,
      label: unit.label,
    }));
  };

  // Products are already filtered by backend, so just use them directly
  const filteredProducts = products;

  // Track which price field was edited last so GST changes preserve that field
  const lastEditedPriceField = useRef("mrp");

  // Enhanced form handlers with auto-fill functionality
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let processedValue = value;
    // Auto-capitalize first letter for itemName
    if (name === "itemName" && value.length > 0) {
      processedValue = value.charAt(0).toUpperCase() + value.slice(1);
    }

    setFormData((prev) => {
      const next = {
        ...prev,
        [name]: processedValue,
      };

      if (name === "mrp") {
        lastEditedPriceField.current = "mrp";
        const mrpNum = parseFloat(processedValue);
        const gstNum = parseFloat(prev.gst) || 0;
        if (processedValue === "" || isNaN(mrpNum)) {
          next.unitPrice = "";
          next.totalAmount = 0;
        } else if (mrpNum > 0) {
          next.unitPrice = gstNum > 0 ? (mrpNum / (1 + gstNum / 100)).toFixed(2) : mrpNum.toFixed(2);
          next.totalAmount = mrpNum.toFixed(2);
        }
      } else if (name === "unitPrice") {
        lastEditedPriceField.current = "unitPrice";
        const unitNum = parseFloat(processedValue);
        const gstNum = parseFloat(prev.gst) || 0;
        if (processedValue === "" || isNaN(unitNum)) {
          next.mrp = "";
          next.totalAmount = 0;
        } else if (unitNum > 0) {
          const calculatedMrp = gstNum > 0 ? (unitNum * (1 + gstNum / 100)).toFixed(2) : unitNum.toFixed(2);
          next.mrp = calculatedMrp;
          next.totalAmount = calculatedMrp;
        }
      } else if (name === "gst") {
        const gstNum = parseFloat(processedValue) || 0;
        if (lastEditedPriceField.current === "unitPrice" && parseFloat(prev.unitPrice) > 0) {
          const unitNum = parseFloat(prev.unitPrice);
          const calculatedMrp = gstNum > 0 ? (unitNum * (1 + gstNum / 100)).toFixed(2) : unitNum.toFixed(2);
          next.mrp = calculatedMrp;
          next.totalAmount = calculatedMrp;
        } else if (parseFloat(prev.mrp) > 0) {
          const mrpNum = parseFloat(prev.mrp);
          next.unitPrice = gstNum > 0 ? (mrpNum / (1 + gstNum / 100)).toFixed(2) : mrpNum.toFixed(2);
          next.totalAmount = mrpNum.toFixed(2);
        }
      }

      return next;
    });
  };

  // Handle brand selection - NEW for brand-first hierarchy
  const handleBrandChange = async (brandId) => {
    setFormData((prev) => ({
      ...prev,
      brand: brandId,
      category: "",
      subcategory: "",
      subcategory1: "",
      subcategory2: "",
      subcategory3: "",
      subcategory4: "",
      subcategory5: "",
    }));

    if (brandId) {
      // Fetch categories for this brand
      await fetchCategories(brandId);
    } else {
      // Clear categories when brand is cleared
      setCategories([]);
    }

    // Clear dependent fields
    setSubcategories([]);
    setExtendedSubcategories1([]);
    setExtendedSubcategories2([]);
    setExtendedSubcategories3([]);
    setExtendedSubcategories4([]);
    setExtendedSubcategories5([]);
  };

  // Auto-fill parent levels when category is selected
  const handleCategoryChange = async (categoryId) => {
    setSelectedSubcategory1Id(""); // Clear immediate state

    if (!categoryId) {
      setFormData((prev) => ({
        ...prev,
        category: "",
        subcategory: "",
        subcategory1: "",
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));
      setSubcategories([]);
      setExtendedSubcategories1([]);
      setExtendedSubcategories2([]);
      setExtendedSubcategories3([]);
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);
      return;
    }

    // Find the selected category to get its brand
    const selectedCat = categories.find((cat) => cat._id === categoryId);
    if (selectedCat) {
      const brandId = selectedCat.brand?._id || selectedCat.brand;

      setFormData((prev) => ({
        ...prev,
        brand: brandId, // Auto-populate brand
        category: categoryId,
        subcategory: "",
        subcategory1: "",
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));

      // Fetch subcategories for this brand + category
      const subcats = await fetchSubcategoriesByCategory(brandId, categoryId);
      setSubcategories(subcats);
    } else {
      setFormData((prev) => ({
        ...prev,
        category: categoryId,
        subcategory: "",
        subcategory1: "",
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));
      setSubcategories([]);
    }

    // Clear extended subcategories
    setExtendedSubcategories1([]);
    setExtendedSubcategories2([]);
    setExtendedSubcategories3([]);
    setExtendedSubcategories4([]);
    setExtendedSubcategories5([]);
  };

  // Auto-fill parent levels when subcategory is selected
  const handleSubcategoryChange = async (subcategoryId) => {
    if (!subcategoryId) {
      setSelectedSubcategory1Id(""); // Clear immediate state
      setFormData((prev) => ({
        ...prev,
        subcategory: "",
        subcategory1: "",
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));
      // Clear extended subcategories
      setExtendedSubcategories1([]);
      setExtendedSubcategories2([]);
      setExtendedSubcategories3([]);
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);
      return;
    }

    // Find the selected subcategory to get its brand and category
    const selectedSubcat = subcategories.find(
      (sub) => sub._id === subcategoryId
    );
    if (selectedSubcat) {
      const brandId = selectedSubcat.brand?._id || selectedSubcat.brand;
      const categoryId =
        selectedSubcat.category?._id || selectedSubcat.category;

      setFormData((prev) => ({
        ...prev,
        brand: brandId, // Auto-populate brand
        category: categoryId, // Auto-populate category
        subcategory: subcategoryId,
        subcategory1: "",
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));

      // Fetch extended subcategories level 1 for this specific subcategory
      try {
        console.log(
          "🔍 Fetching extended subcategories for subcategory:",
          subcategoryId
        );
        const extended1 = await fetchExtendedSubcategoriesByLevel(
          brandId,
          categoryId,
          subcategoryId
        );
        console.log("✅ Extended subcategories response:", extended1);
        setExtendedSubcategories1(extended1);
        // Clear other levels when subcategory changes
        setExtendedSubcategories2([]);
        setExtendedSubcategories3([]);
        setExtendedSubcategories4([]);
        setExtendedSubcategories5([]);
      } catch (error) {
        console.error("Error fetching extended subcategories level 1:", error);
        setExtendedSubcategories1([]);
      }
    } else {
      setFormData((prev) => ({
        ...prev,
        subcategory: subcategoryId,
        subcategory1: "",
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));
      setExtendedSubcategories1([]);
      setExtendedSubcategories2([]);
      setExtendedSubcategories3([]);
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);
    }
  };

  // Auto-fill parent levels when extended subcategory level 1 is selected
  const handleSubcategory1Change = async (subcategory1Id) => {
    console.log("🔍 handleSubcategory1Change called with:", subcategory1Id);

    if (!subcategory1Id) {
      console.log("🔄 Clearing subcategory1 and children...");
      setSelectedSubcategory1Id("");
      setFormData((prev) => ({
        ...prev,
        subcategory1: "",
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));
      // When subcategory1 is cleared, reload level 2-5 extended subcategories
      console.log("🔄 Subcategory Level 1 cleared, reloading child levels...");
      setExtendedSubcategories2([]);
      setExtendedSubcategories3([]);
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);
      return;
    }

    console.log("🔍 Setting subcategory1 in formData:", subcategory1Id);

    try {
      // Get the selected extended subcategory with full parent chain
      const response = await apiService.getExtendedSubcategoryWithParentChain(
        subcategory1Id
      );
      const selectedExtended = response.item;

      if (!selectedExtended) {
        console.error("Could not fetch extended subcategory details");
        return;
      }

      // Set immediate state first for filtering
      setSelectedSubcategory1Id(subcategory1Id);

      const updatedFormData = {
        ...formData,
        brand: selectedExtended.brand?._id || selectedExtended.brand,
        category: selectedExtended.category?._id || selectedExtended.category,
        subcategory:
          selectedExtended.subcategory?._id || selectedExtended.subcategory,
        subcategory1: subcategory1Id,
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      };

      console.log("🔄 Level 1 selected - auto-filling ALL parents:", {
        brand: selectedExtended.brand?.name,
        category: selectedExtended.category?.name,
        subcategory: selectedExtended.subcategory?.name,
        level1: selectedExtended.name,
      });

      setFormData(updatedFormData);

      // Load the dependent data for the selected hierarchy
      if (selectedExtended.brand?._id) {
        await fetchCategories(selectedExtended.brand._id);
      }
      if (selectedExtended.brand?._id && selectedExtended.category?._id) {
        const subcats = await fetchSubcategoriesByCategory(
          selectedExtended.brand._id,
          selectedExtended.category._id
        );
        setSubcategories(subcats);
      }

      // Fetch Level 2 extended subcategories for this parent
      console.log(
        "🔍 Fetching Level 2 subcategories for parent:",
        subcategory1Id
      );
      const level2Response = await apiService.getExtendedSubcategoriesByParent(
        subcategory1Id
      );
      console.log("✅ Level 2 response:", level2Response);
      setExtendedSubcategories2(level2Response.items || []);
      // Clear deeper levels when Level 1 changes
      setExtendedSubcategories3([]);
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);

      console.log("✅ Level 1 selection complete, Level 2 data loaded");
    } catch (error) {
      console.error("Error in handleSubcategory1Change:", error);
    }
  };

  // Auto-fill parent levels when extended subcategory level 2 is selected
  const handleSubcategory2Change = async (subcategory2Id) => {
    if (!subcategory2Id) {
      setSelectedSubcategory1Id(""); // Clear immediate state
      setFormData((prev) => ({
        ...prev,
        subcategory2: "",
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));
      setExtendedSubcategories3([]);
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);
      return;
    }

    try {
      // Get the selected extended subcategory with full parent chain
      const response = await apiService.getExtendedSubcategoryWithParentChain(
        subcategory2Id
      );
      const selectedExtended = response.item;

      if (!selectedExtended) {
        console.error("Could not fetch extended subcategory details");
        return;
      }

      const parentLevel1Id =
        selectedExtended.parentExtendedSubcategory?._id ||
        selectedExtended.parentExtendedSubcategory;

      // Update immediate state for Level 2 filtering
      setSelectedSubcategory1Id(parentLevel1Id);

      const updatedFormData = {
        ...formData,
        brand: selectedExtended.brand?._id || selectedExtended.brand,
        category: selectedExtended.category?._id || selectedExtended.category,
        subcategory:
          selectedExtended.subcategory?._id || selectedExtended.subcategory,
        subcategory1: parentLevel1Id,
        subcategory2: subcategory2Id,
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      };

      console.log("🔄 Level 2 selected - auto-filling ALL parents:", {
        brand: selectedExtended.brand?.name,
        category: selectedExtended.category?.name,
        subcategory: selectedExtended.subcategory?.name,
        level1: extendedSubcategories1.find((l1) => l1._id === parentLevel1Id)
          ?.name,
        level2: selectedExtended.name,
      });

      setFormData(updatedFormData);

      // Load the dependent data for the selected hierarchy
      if (selectedExtended.brand?._id) {
        await fetchCategories(selectedExtended.brand._id);
      }
      if (selectedExtended.brand?._id && selectedExtended.category?._id) {
        const subcats = await fetchSubcategoriesByCategory(
          selectedExtended.brand._id,
          selectedExtended.category._id
        );
        setSubcategories(subcats);
      }

      // Fetch extended subcategories level 3
      const level3Response = await apiService.getExtendedSubcategoriesByParent(
        subcategory2Id
      );
      setExtendedSubcategories3(level3Response.items || []);
      // Clear deeper levels
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);
    } catch (error) {
      console.error("Error in handleSubcategory2Change:", error);
    }
  };

  // Auto-fill parent levels when extended subcategory level 3 is selected
  const handleSubcategory3Change = async (subcategory3Id) => {
    if (!subcategory3Id) {
      setSelectedSubcategory1Id(""); // Clear immediate state
      setFormData((prev) => ({
        ...prev,
        subcategory3: "",
        subcategory4: "",
        subcategory5: "",
      }));
      setExtendedSubcategories4([]);
      setExtendedSubcategories5([]);
      return;
    }

    try {
      // Get the selected extended subcategory with full parent chain
      const response = await apiService.getExtendedSubcategoryWithParentChain(
        subcategory3Id
      );
      const selectedExtended = response.item;

      if (!selectedExtended || !selectedExtended.parentChain) {
        console.error(
          "Could not fetch extended subcategory details or parent chain"
        );
        return;
      }

      // Parent chain contains IDs in order: [level1Id, level2Id]
      const parentLevel1Id = selectedExtended.parentChain[0];
      const parentLevel2Id =
        selectedExtended.parentChain[1] ||
        selectedExtended.parentExtendedSubcategory?._id;

      // Update immediate state for Level 2 filtering
      setSelectedSubcategory1Id(parentLevel1Id);

      const updatedFormData = {
        ...formData,
        brand: selectedExtended.brand?._id || selectedExtended.brand,
        category: selectedExtended.category?._id || selectedExtended.category,
        subcategory:
          selectedExtended.subcategory?._id || selectedExtended.subcategory,
        subcategory1: parentLevel1Id,
        subcategory2: parentLevel2Id,
        subcategory3: subcategory3Id,
        subcategory4: "",
        subcategory5: "",
      };

      console.log("🔄 Level 3 selected - auto-filling ALL parents:", {
        brand: selectedExtended.brand?.name,
        category: selectedExtended.category?.name,
        subcategory: selectedExtended.subcategory?.name,
        level1: extendedSubcategories1.find((l1) => l1._id === parentLevel1Id)
          ?.name,
        level2: extendedSubcategories2.find((l2) => l2._id === parentLevel2Id)
          ?.name,
        level3: selectedExtended.name,
        parentChain: selectedExtended.parentChain,
      });

      setFormData(updatedFormData);

      // Load the dependent data for the selected hierarchy
      if (selectedExtended.brand?._id) {
        await fetchCategories(selectedExtended.brand._id);
      }
      if (selectedExtended.brand?._id && selectedExtended.category?._id) {
        const subcats = await fetchSubcategoriesByCategory(
          selectedExtended.brand._id,
          selectedExtended.category._id
        );
        setSubcategories(subcats);
      }

      // Fetch extended subcategories level 4
      const level4Response = await apiService.getExtendedSubcategoriesByParent(
        subcategory3Id
      );
      setExtendedSubcategories4(level4Response.items || []);
      // Clear deeper levels
      setExtendedSubcategories5([]);
    } catch (error) {
      console.error("Error in handleSubcategory3Change:", error);
    }
  };

  // Auto-fill parent levels when extended subcategory level 4 is selected
  const handleSubcategory4Change = async (subcategory4Id) => {
    if (!subcategory4Id) {
      setFormData((prev) => ({
        ...prev,
        subcategory4: "",
        subcategory5: "",
      }));
      setExtendedSubcategories5([]);
      return;
    }

    try {
      // Get the selected extended subcategory with full parent chain
      const response = await apiService.getExtendedSubcategoryWithParentChain(
        subcategory4Id
      );
      const selectedExtended = response.item;

      if (!selectedExtended || !selectedExtended.parentChain) {
        console.error(
          "Could not fetch extended subcategory details or parent chain"
        );
        return;
      }

      // Parent chain contains IDs in order: [level1Id, level2Id, level3Id]
      const parentLevel1Id = selectedExtended.parentChain[0];
      const parentLevel2Id = selectedExtended.parentChain[1];
      const parentLevel3Id =
        selectedExtended.parentChain[2] ||
        selectedExtended.parentExtendedSubcategory?._id;

      // Update immediate state for Level 2 filtering
      setSelectedSubcategory1Id(parentLevel1Id);

      const updatedFormData = {
        ...formData,
        brand: selectedExtended.brand?._id || selectedExtended.brand,
        category: selectedExtended.category?._id || selectedExtended.category,
        subcategory:
          selectedExtended.subcategory?._id || selectedExtended.subcategory,
        subcategory1: parentLevel1Id,
        subcategory2: parentLevel2Id,
        subcategory3: parentLevel3Id,
        subcategory4: subcategory4Id,
        subcategory5: "",
      };

      console.log("🔄 Level 4 selected - auto-filling ALL parents:", {
        brand: selectedExtended.brand?.name,
        category: selectedExtended.category?.name,
        subcategory: selectedExtended.subcategory?.name,
        level1: extendedSubcategories1.find((l1) => l1._id === parentLevel1Id)
          ?.name,
        level2: extendedSubcategories2.find((l2) => l2._id === parentLevel2Id)
          ?.name,
        level3: extendedSubcategories3.find((l3) => l3._id === parentLevel3Id)
          ?.name,
        level4: selectedExtended.name,
        parentChain: selectedExtended.parentChain,
      });

      setFormData(updatedFormData);

      // Load the dependent data for the selected hierarchy
      if (selectedExtended.brand?._id) {
        await fetchCategories(selectedExtended.brand._id);
      }
      if (selectedExtended.brand?._id && selectedExtended.category?._id) {
        const subcats = await fetchSubcategoriesByCategory(
          selectedExtended.brand._id,
          selectedExtended.category._id
        );
        setSubcategories(subcats);
      }

      // Fetch extended subcategories level 5
      const level5Response = await apiService.getExtendedSubcategoriesByParent(
        subcategory4Id
      );
      setExtendedSubcategories5(level5Response.items || []);
    } catch (error) {
      console.error("Error in handleSubcategory4Change:", error);
    }
  };

  // Auto-fill parent levels when extended subcategory level 5 is selected
  const handleSubcategory5Change = async (subcategory5Id) => {
    if (!subcategory5Id) {
      setFormData((prev) => ({
        ...prev,
        subcategory5: "",
      }));
      return;
    }

    try {
      // Get the selected extended subcategory with full parent chain
      const response = await apiService.getExtendedSubcategoryWithParentChain(
        subcategory5Id
      );
      const selectedExtended = response.item;

      if (!selectedExtended || !selectedExtended.parentChain) {
        console.error(
          "Could not fetch extended subcategory details or parent chain"
        );
        return;
      }

      // Parent chain contains IDs in order: [level1Id, level2Id, level3Id, level4Id]
      const parentLevel1Id = selectedExtended.parentChain[0];
      const parentLevel2Id = selectedExtended.parentChain[1];
      const parentLevel3Id = selectedExtended.parentChain[2];
      const parentLevel4Id =
        selectedExtended.parentChain[3] ||
        selectedExtended.parentExtendedSubcategory?._id;

      // Update immediate state for Level 2 filtering
      setSelectedSubcategory1Id(parentLevel1Id);

      const updatedFormData = {
        ...formData,
        brand: selectedExtended.brand?._id || selectedExtended.brand,
        category: selectedExtended.category?._id || selectedExtended.category,
        subcategory:
          selectedExtended.subcategory?._id || selectedExtended.subcategory,
        subcategory1: parentLevel1Id,
        subcategory2: parentLevel2Id,
        subcategory3: parentLevel3Id,
        subcategory4: parentLevel4Id,
        subcategory5: subcategory5Id,
      };

      console.log("🔄 Level 5 selected - auto-filling ALL parents:", {
        brand: selectedExtended.brand?.name,
        category: selectedExtended.category?.name,
        subcategory: selectedExtended.subcategory?.name,
        level1: extendedSubcategories1.find((l1) => l1._id === parentLevel1Id)
          ?.name,
        level2: extendedSubcategories2.find((l2) => l2._id === parentLevel2Id)
          ?.name,
        level3: extendedSubcategories3.find((l3) => l3._id === parentLevel3Id)
          ?.name,
        level4: extendedSubcategories4.find((l4) => l4._id === parentLevel4Id)
          ?.name,
        level5: selectedExtended.name,
        parentChain: selectedExtended.parentChain,
      });

      setFormData(updatedFormData);

      // Load the dependent data for the selected hierarchy
      if (selectedExtended.brand?._id) {
        await fetchCategories(selectedExtended.brand._id);
      }
      if (selectedExtended.brand?._id && selectedExtended.category?._id) {
        const subcats = await fetchSubcategoriesByCategory(
          selectedExtended.brand._id,
          selectedExtended.category._id
        );
        setSubcategories(subcats);
      }
    } catch (error) {
      console.error("Error in handleSubcategory5Change:", error);
    }
  };

  // MRP <-> Unit Price two-way auto-calculation is handled synchronously in handleInputChange.

  // Image handlers
  const handleImageSelect = (e) => {
    const files = Array.from(e.target.files);
    const newImages = [];
    const newPreviews = [];

    files.forEach((file) => {
      if (file.type.startsWith("image/")) {
        newImages.push(file);
        const reader = new FileReader();
        reader.onloadend = () => {
          newPreviews.push(reader.result);
          setImagePreviews((prev) => [...prev, reader.result]);
        };
        reader.readAsDataURL(file);
      }
    });

    setImages((prev) => [...prev, ...newImages]);
  };

  const removeImage = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  // Modal handlers
  const handleAddNew = () => {
    setIsEditing(false);
    setSelectedProduct(null);
    setSelectedSubcategory1Id(""); // Reset the immediate state
    setFormData({
      productCode: "",
      HSNCode: "",
      itemName: "",
      aliasName: "",
      internalRate: "",
      description: "",
      unit: "",
      alternateUnit: "",
      // Simple unit relationship
      alternateUnitQuantity: "",
      mrp: "",
      unitPrice: "",
      gst: "18",
      brand: "",
      category: "",
      subcategory: "",
      subcategory1: "",
      subcategory2: "",
      subcategory3: "",
      subcategory4: "",
      subcategory5: "",
      status: "active",
      salesType: "Regular Sale",
      productType: "Regular Product",
      totalAmount: 0,
    });
    setImages([]);
    setImagePreviews([]);
    // Don't clear extended subcategory states - keep them loaded
    // setExtendedSubcategories1([]);
    // setExtendedSubcategories2([]);
    // setExtendedSubcategories3([]);
    // setExtendedSubcategories4([]);
    // setExtendedSubcategories5([]);

    // Ensure extended subcategories are loaded when modal opens
    if (extendedSubcategories1.length === 0) {
      console.log("🔄 Re-fetching extended subcategories for modal...");
      fetchAllExtendedSubcategories();
    }

    // Clear search states
    setCategorySearch("");
    setSubcategorySearch("");
    setBrandSearch("");
    setSubcategory1Search("");
    setSubcategory2Search("");
    setSubcategory3Search("");
    setSubcategory4Search("");
    setSubcategory5Search("");
    // Clear dropdown visibility states
    setShowCategoryDropdown(false);
    setShowSubcategoryDropdown(false);
    setShowBrandDropdown(false);
    setShowSubcategory1Dropdown(false);
    setShowSubcategory2Dropdown(false);
    setShowSubcategory3Dropdown(false);
    setShowSubcategory4Dropdown(false);
    setShowSubcategory5Dropdown(false);
    setShowAddEditModal(true);

    // Focus first input after modal opens
    setTimeout(() => {
      const firstInput = document.querySelector(
        "#add-edit-modal input:not([disabled])"
      );
      if (firstInput) {
        firstInput.focus();
      }
    }, 100);
  };

  const handleEdit = async (product) => {
    setIsEditing(true);
    setSelectedProduct(product);
    setSelectedSubcategory1Id(product.subcategory1?._id || ""); // Set the immediate state
    setFormData({
      productCode: product.productCode,
      HSNCode: product.HSNCode || "",
      itemName: product.itemName,
      aliasName: product.aliasName || "",
      internalRate: product.internalRate?.toString() || "",
      description: product.description || "",
      unit: product.unit,
      alternateUnit: product.alternateUnit || "",
      // Simple unit relationship
      alternateUnitQuantity: product.alternateUnitQuantity?.toString() || "",
      mrp: product.mrp?.toString() || (
        // If mrp not stored but unitPrice exists, reconstruct it: mrp = unitPrice * (1 + gst/100)
        product.unitPrice && product.gst != null
          ? (product.unitPrice * (1 + product.gst / 100)).toFixed(2)
          : ""
      ),
      unitPrice: product.unitPrice?.toString() || "",
      gst: product.gst.toString(),
      brand: product.brand?._id || "",
      category: product.category?._id || "",
      subcategory: product.subcategory?._id || "",
      subcategory1: product.subcategory1?._id || "",
      subcategory2: product.subcategory2?._id || "",
      subcategory3: product.subcategory3?._id || "",
      subcategory4: product.subcategory4?._id || "",
      subcategory5: product.subcategory5?._id || "",
      minStockLevel: product.minStockLevel?.toString() || "0",
      status: product.status,
      salesType: product.salesType || "Regular Sale",
      productType: product.productType || "Regular Product",
      totalAmount: product.totalAmount || 0,
    });

    // Load extended subcategory levels from the product's existing data
    const brandId = product.brand?._id || product.brand;
    const categoryId = product.category?._id || product.category;
    const subcategoryId = product.subcategory?._id || product.subcategory;

    if (brandId && categoryId && subcategoryId) {
      try {
        // Load Level 1
        const level1Items = await fetchExtendedSubcategoriesByLevel(brandId, categoryId, subcategoryId);
        setExtendedSubcategories1(level1Items);

        // Load Level 2 if product has subcategory1
        const sub1Id = product.subcategory1?._id || product.subcategory1;
        if (sub1Id) {
          setSelectedSubcategory1Id(sub1Id);
          const level2Items = await fetchExtendedSubcategoriesByLevel(brandId, categoryId, subcategoryId, sub1Id);
          setExtendedSubcategories2(level2Items);

          // Load Level 3 if product has subcategory2
          const sub2Id = product.subcategory2?._id || product.subcategory2;
          if (sub2Id) {
            const level3Items = await fetchExtendedSubcategoriesByLevel(brandId, categoryId, subcategoryId, sub2Id);
            setExtendedSubcategories3(level3Items);

            // Load Level 4 if product has subcategory3
            const sub3Id = product.subcategory3?._id || product.subcategory3;
            if (sub3Id) {
              const level4Items = await fetchExtendedSubcategoriesByLevel(brandId, categoryId, subcategoryId, sub3Id);
              setExtendedSubcategories4(level4Items);

              // Load Level 5 if product has subcategory4
              const sub4Id = product.subcategory4?._id || product.subcategory4;
              if (sub4Id) {
                const level5Items = await fetchExtendedSubcategoriesByLevel(brandId, categoryId, subcategoryId, sub4Id);
                setExtendedSubcategories5(level5Items);
              }
            }
          }
        }
      } catch (err) {
        console.error('Error loading subcategory levels for edit:', err);
      }
    }

    // Handle images - if product has images, use them; otherwise clear
    if (product.images && product.images.length > 0) {
      const imageUrls = product.images.map((img) => {
        // If it's already a full URL, use it; otherwise construct the full URL
        if (img.startsWith("http")) {
          return img;
        }
        // Ensure the path starts with /uploads/
        const imagePath = img.startsWith("/") ? img : `/${img}`;
        return `${apiService.axios.defaults.baseURL.replace(
          "/api",
          ""
        )}${imagePath}`;
      });
      setImagePreviews(imageUrls);
      setImages([]); // Clear new file uploads
    } else {
      setImages([]);
      setImagePreviews([]);
    }

    // Set search values for editing
    setCategorySearch(product.category?.name || "");
    setSubcategorySearch(product.subcategory?.name || "");
    setBrandSearch(product.brand?.name || "");
    setShowAddEditModal(true);
  };

  const handleView = async (product) => {
    // If product doesn't have populated images, fetch full product details
    if (product.images === undefined) {
      try {
        const fullProduct = await apiService.getProduct(product._id);
        if (fullProduct && fullProduct.product) {
          setSelectedProduct(fullProduct.product);
        } else {
          setSelectedProduct(product);
        }
      } catch (error) {
        console.error("Error fetching product details:", error);
        setSelectedProduct(product);
      }
    } else {
      setSelectedProduct(product);
    }
    setShowViewModal(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this product?")) {
      try {
        await apiService.deleteProduct(id);
        fetchProducts(); // Refresh the list
      } catch (error) {
        setError("Failed to delete product: " + error.message);
      }
    }
  };

  const uploadImages = async (imageFiles) => {
    if (!imageFiles || imageFiles.length === 0) return [];

    const uploadedUrls = [];
    setUploadingImages(true);

    try {
      for (const file of imageFiles) {
        const formData = new FormData();
        formData.append("image", file);

        try {
          // apiService.uploadProductImage already returns response.data due to axios interceptor
          const responseData = await apiService.uploadProductImage(formData);

          console.log("📤 Upload response:", responseData);

          if (responseData && responseData.success && responseData.url) {
            // Ensure URL is in the correct format (/uploads/filename)
            let imageUrl = responseData.url;
            if (!imageUrl.startsWith("/uploads/")) {
              // If it's just a filename, add the path
              if (!imageUrl.startsWith("/")) {
                imageUrl = `/uploads/${imageUrl}`;
              } else {
                imageUrl = `/uploads${imageUrl}`;
              }
            }
            uploadedUrls.push(imageUrl);
            console.log("✅ Image uploaded successfully:", imageUrl);
          } else {
            console.error("❌ Upload failed - invalid response:", responseData);
            throw new Error(
              responseData?.message || "Invalid response from server"
            );
          }
        } catch (fileError) {
          console.error(`❌ Error uploading file ${file.name}:`, fileError);
          throw fileError;
        }
      }
    } catch (error) {
      console.error("Error uploading images:", error);
      const errorMessage =
        error.response?.data?.message ||
        error.message ||
        "Failed to upload images";
      throw new Error(errorMessage);
    } finally {
      setUploadingImages(false);
    }

    return uploadedUrls;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate required fields
    if (
      !formData.category ||
      !formData.subcategory ||
      !formData.brand ||
      !formData.itemName ||
      !formData.unit ||
      !formData.unitPrice
    ) {
      const missingFields = [];
      if (!formData.category) missingFields.push("Category");
      if (!formData.subcategory) missingFields.push("Subcategory");
      if (!formData.brand) missingFields.push("Brand");
      if (!formData.itemName) missingFields.push("Item Name");
      if (!formData.unit) missingFields.push("Unit");
      if (!formData.unitPrice) missingFields.push("Unit Price");

      setError(
        `Please fill the following required fields: ${missingFields.join(", ")}`
      );
      return;
    }

    // Validate numeric fields
    if (
      isNaN(parseFloat(formData.unitPrice)) ||
      parseFloat(formData.unitPrice) <= 0
    ) {
      setError("Unit Price must be a valid number greater than 0");
      return;
    }

    if (isNaN(parseFloat(formData.gst)) || parseFloat(formData.gst) < 0) {
      setError("GST must be a valid number (0 or greater)");
      return;
    }

    // Validate alternate unit relationship when an alternate unit is selected
    if (formData.alternateUnit) {
      const altQty = parseFloat(formData.alternateUnitQuantity);
      if (isNaN(altQty) || altQty <= 0) {
        setError(
          `Please enter the Unit Relationship quantity (1 ${formData.alternateUnit} = ? ${formData.unit || "unit"}) greater than 0.`
        );
        return;
      }
    }

    setError("");
    // Show preview modal instead of directly saving
    setShowPreviewModal(true);
  };

  const handleConfirmSave = async () => {
    try {
      setLoading(true);
      setError("");

      // Upload new images if any
      let uploadedImageUrls = [];
      if (images.length > 0) {
        uploadedImageUrls = await uploadImages(images);
      }

      // Get existing image URLs from previews that are URLs (not data URLs)
      const existingImageUrls = imagePreviews
        .filter((preview) => {
          // Filter out data URLs (base64) and keep only actual URLs
          return (
            preview &&
            !preview.startsWith("data:") &&
            (preview.startsWith("http") || preview.startsWith("/uploads/"))
          );
        })
        .map((url) => {
          // If it's a full URL, extract the /uploads/... path
          if (url.startsWith("http")) {
            // Match /uploads/ followed by filename (which may contain dots, hyphens, etc.)
            const urlMatch = url.match(/\/uploads\/[^\s?]+/);
            if (urlMatch) {
              return urlMatch[0];
            }
            console.warn("⚠️ Could not extract path from URL:", url);
            return null;
          }
          // If it's already a relative path starting with /uploads/, return as is
          if (url.startsWith("/uploads/")) {
            return url;
          }
          // If it's a relative path without /uploads/, add it
          if (url.startsWith("/")) {
            return `/uploads${url}`;
          }
          // If it's just a filename, add the path
          return `/uploads/${url}`;
        })
        .filter((url) => url !== null); // Remove any null values

      // Combine existing and new images
      const allImageUrls = [...existingImageUrls, ...uploadedImageUrls];

      console.log("🖼️ Image processing summary:", {
        imagePreviewsCount: imagePreviews.length,
        existingImageUrls,
        uploadedImageUrls,
        allImageUrls,
        finalCount: allImageUrls.length,
      });

      const productData = {
        ...formData,
        mrp: formData.mrp ? parseFloat(formData.mrp) : null,
        unitPrice: parseFloat(formData.unitPrice),
        gst: parseFloat(formData.gst),
        minStockLevel: parseFloat(formData.minStockLevel),
        // Simple unit relationship
        alternateUnitQuantity: formData.alternateUnitQuantity
          ? parseFloat(formData.alternateUnitQuantity)
          : null,
        // Create a default rate slab from unitPrice for backward compatibility
        rateSlabs: [
          {
            quantity: 1,
            rate: parseFloat(formData.unitPrice),
            amount: parseFloat(formData.unitPrice),
          },
        ],
        // Always include images array (even if empty) to ensure it's saved
        images: allImageUrls,
      };

      console.log("📦 Product data being sent to API:", {
        productCode: productData.productCode,
        itemName: productData.itemName,
        unitPrice: productData.unitPrice,
        gst: productData.gst,
        category: productData.category,
        subcategory: productData.subcategory,
        brand: productData.brand,
        images: productData.images,
        imagesCount: productData.images.length,
        imagesArray: JSON.stringify(productData.images),
      });

      console.log("🔍 Unit Price validation:", {
        originalValue: formData.unitPrice,
        parsedValue: parseFloat(formData.unitPrice),
        isValid:
          !isNaN(parseFloat(formData.unitPrice)) &&
          parseFloat(formData.unitPrice) > 0,
        type: typeof productData.unitPrice,
      });

      if (isEditing) {
        await apiService.updateProduct(selectedProduct._id, productData);
        clearCached('products'); // price/GST may have changed — refresh order/invoice forms
      } else {
        const newProduct = await apiService.createProduct(productData);
        clearCached('products'); // new product available in order/invoice forms

        // Auto-sync new product to dealer pricing system
        try {
          console.log('🔄 Auto-syncing new product to dealer pricing system...');
          const productId = newProduct?.product?._id || newProduct?.data?._id || newProduct?._id;
          if (productId) {
            await apiService.post('/dealer-pricing/auto-sync-new-product', { productId });
            console.log('✅ Auto-sync completed for new product');
          }
        } catch (syncError) {
          console.warn('⚠️ Auto-sync failed (non-critical):', syncError.message);
          // Don't fail the product creation if auto-sync fails
        }
      }

      setShowPreviewModal(false);
      setShowAddEditModal(false);
      fetchProducts(); // Refresh the list
      setImages([]);
      setImagePreviews([]);
      setError("");
    } catch (error) {
      setError(
        `Failed to ${isEditing ? "update" : "create"} product: ` +
          (error.message || error.response?.data?.message || "Unknown error")
      );
    } finally {
      setLoading(false);
      setUploadingImages(false);
    }
  };

  const resetForm = () => {
    setShowAddEditModal(false);
    setShowViewModal(false);
    setShowPreviewModal(false);
    setSelectedProduct(null);
    setSelectedSubcategory1Id(""); // Reset the immediate state
    setError("");
    setImages([]);
    setImagePreviews([]);
    // Clear search states
    setCategorySearch("");
    setSubcategorySearch("");
    setBrandSearch("");
    setSubcategory1Search("");
    setSubcategory2Search("");
    setSubcategory3Search("");
    setSubcategory4Search("");
    setSubcategory5Search("");
    // Clear dropdown visibility states
    setShowCategoryDropdown(false);
    setShowSubcategoryDropdown(false);
    setShowBrandDropdown(false);
    setShowSubcategory1Dropdown(false);
    setShowSubcategory2Dropdown(false);
    setShowSubcategory3Dropdown(false);
    setShowSubcategory4Dropdown(false);
    setShowSubcategory5Dropdown(false);
  };

  // Searchable dropdown component - memoized to prevent focus loss
  const SearchableDropdown = useCallback(
    ({
      options,
      value,
      onChange,
      placeholder,
      searchValue,
      onSearchChange,
      disabled = false,
      required = false,
      showDropdown,
      setShowDropdown,
      showLevelBadge = false, // New prop to show level badges for extended subcategories
    }) => {
      const filteredOptions = useMemo(
        () =>
          options.filter((option) =>
            option.name?.toLowerCase().includes(searchValue.toLowerCase())
          ),
        [options, searchValue]
      );

      const handleInputChange = useCallback(
        (e) => {
          onSearchChange(e.target.value);
          setShowDropdown(true);
        },
        [onSearchChange, setShowDropdown]
      );

      const handleFocus = useCallback(() => {
        setShowDropdown(true);
      }, [setShowDropdown]);

      const handleOptionClick = useCallback(
        (option) => {
          onChange(option._id);
          onSearchChange(option.name);
          setShowDropdown(false);
        },
        [onChange, onSearchChange, setShowDropdown]
      );

      const handleClear = useCallback(() => {
        onChange("");
        onSearchChange("");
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
              <svg
                className="h-4 w-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>

          {/* Show dropdown when focused or when there are options */}
          {showDropdown && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((option) => (
                  <button
                    key={option._id}
                    type="button"
                    onClick={() => handleOptionClick(option)}
                    className="w-full px-4 py-3 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-100 last:border-b-0"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-1">
                        {/* Level Badge for Extended Subcategories */}
                        {showLevelBadge && option.level && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-300">
                            L{option.level}
                          </span>
                        )}
                        <div className="flex-1">
                          <div className="font-medium text-gray-900">
                            {option.name}
                          </div>
                          {option.description && (
                            <div className="text-sm text-gray-500">
                              {option.description}
                            </div>
                          )}
                        </div>
                      </div>
                      {option.code && (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {option.code}
                        </span>
                      )}
                    </div>
                  </button>
                ))
              ) : (
                <div className="px-4 py-3 text-gray-500 text-center">
                  No options found
                </div>
              )}
            </div>
          )}

          {/* Show selected value below the input */}
          {value && (
            <div className="mt-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                {showLevelBadge &&
                  options.find((opt) => opt._id === value)?.level && (
                    <span className="mr-2 px-1.5 py-0.5 rounded text-xs font-bold bg-indigo-200 text-indigo-900">
                      L{options.find((opt) => opt._id === value)?.level}
                    </span>
                  )}
                {options.find((opt) => opt._id === value)?.name}
                <button
                  type="button"
                  onClick={handleClear}
                  className="ml-2 text-blue-600 hover:text-blue-800"
                >
                  <svg
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </span>
            </div>
          )}
        </div>
      );
    },
    []
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="w-full">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold text-blue-800 mb-2">
            Product Master
          </h1>
          <p className="text-blue-600">
            Manage your plumbing and sanitware products efficiently
          </p>
          <div className="mt-2 text-sm text-gray-500">
            Today's Date:{" "}
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {/* Action Bar */}
        <div className="bg-white rounded-xl shadow-md mb-6">
          {/* Top Row - Title and Action Buttons */}
          <div className="flex justify-between items-center p-4 border-b border-gray-200">
            <h2 className="text-xl font-semibold text-gray-800">
              Product Inventory
            </h2>
            <div className="flex space-x-2">
              <RefreshButton onClick={fetchProducts} refreshing={loading} />
              {/* Export Buttons - Smaller */}
              <button
                onClick={handleExportPDF}
                disabled={loading}
                className="flex items-center px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                title="Export as PDF (F9)"
              >
                <svg
                  className="h-3.5 w-3.5 mr-1.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                PDF
              </button>
              <button
                onClick={handleExportExcel}
                disabled={loading}
                className="flex items-center px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                title="Export as Excel (F10)"
              >
                <svg
                  className="h-3.5 w-3.5 mr-1.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                Excel
              </button>
              <button
                onClick={() => setShowGstModal(true)}
                className="flex items-center px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors"
                title="Manage GST Rates"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                Manage GST %
              </button>
              <button
                onClick={handleAddNew}
                className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                title="Add New Product (F2)"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 mr-2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                  />
                </svg>
                Add New Product
              </button>
            </div>
          </div>

          {/* Search and Filters Section */}
          <div className="p-4">
            {/* Main Search Bar - Full Width, Prominent */}
            <div className="mb-4">
              <div className="relative">
                <input
                  id="search-input"
                  type="text"
                  placeholder="🔍 Search by anything... (Product name, code, brand, category, subcategory, HSN, or any level)"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full px-6 py-4 text-lg border-2 border-blue-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 shadow-sm hover:border-blue-400 transition-colors"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            {/* Additional Filters - Brand First Cascading Hierarchy (2 Rows) */}
            {/* All filters in uniform grid - 4 columns per row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-3">
              {/* Brand Filter - FIRST */}
              <div className="relative">
                <SearchableDropdown
                  options={brands}
                  value={filterBrand}
                  onChange={handleFilterBrandChange}
                  placeholder="1️⃣ Brand"
                  searchValue={filterBrandSearch}
                  onSearchChange={setFilterBrandSearch}
                  showDropdown={showFilterBrandDropdown}
                  setShowDropdown={setShowFilterBrandDropdown}
                />
              </div>

              {/* Category Filter - Depends on Brand */}
              <div className="relative">
                <SearchableDropdown
                  options={filterCategories}
                  value={filterCategory}
                  onChange={handleFilterCategoryChange}
                  placeholder="2️⃣ Category"
                  searchValue={filterCategorySearch}
                  onSearchChange={setFilterCategorySearch}
                  showDropdown={showFilterCategoryDropdown}
                  setShowDropdown={setShowFilterCategoryDropdown}
                  disabled={!filterBrand}
                />
              </div>

              {/* Subcategory Filter - Depends on Category */}
              <div className="relative">
                <SearchableDropdown
                  options={filterSubcategories}
                  value={filterSubcategory}
                  onChange={handleFilterSubcategoryChange}
                  placeholder="3️⃣ Subcategory"
                  searchValue={filterSubcategorySearch}
                  onSearchChange={setFilterSubcategorySearch}
                  showDropdown={showFilterSubcategoryDropdown}
                  setShowDropdown={setShowFilterSubcategoryDropdown}
                  disabled={!filterCategory}
                />
              </div>

              {/* Level 1 Filter - Depends on Subcategory */}
              <div className="relative">
                <SearchableDropdown
                  options={filterLevel1Items}
                  value={filterLevel1}
                  onChange={handleFilterLevel1Change}
                  placeholder="4️⃣ Level 1"
                  searchValue={filterLevel1Search}
                  onSearchChange={setFilterLevel1Search}
                  showDropdown={showFilterLevel1Dropdown}
                  setShowDropdown={setShowFilterLevel1Dropdown}
                  disabled={!filterSubcategory}
                  showLevelBadge={true}
                />
              </div>

              {/* Level 2 Filter - Depends on Level 1 */}
              <div className="relative">
                <SearchableDropdown
                  options={filterLevel2Items}
                  value={filterLevel2}
                  onChange={handleFilterLevel2Change}
                  placeholder="5️⃣ Level 2"
                  searchValue={filterLevel2Search}
                  onSearchChange={setFilterLevel2Search}
                  showDropdown={showFilterLevel2Dropdown}
                  setShowDropdown={setShowFilterLevel2Dropdown}
                  disabled={!filterLevel1}
                  showLevelBadge={true}
                />
              </div>

              {/* Level 3 Filter - Depends on Level 2 */}
              <div className="relative">
                <SearchableDropdown
                  options={filterLevel3Items}
                  value={filterLevel3}
                  onChange={handleFilterLevel3Change}
                  placeholder="6️⃣ Level 3"
                  searchValue={filterLevel3Search}
                  onSearchChange={setFilterLevel3Search}
                  showDropdown={showFilterLevel3Dropdown}
                  setShowDropdown={setShowFilterLevel3Dropdown}
                  disabled={!filterLevel2}
                  showLevelBadge={true}
                />
              </div>

              {/* Sales Type Filter */}
              <div className="relative">
                <select
                  value={filterSalesType}
                  onChange={(e) => setFilterSalesType(e.target.value)}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">Sales Type</option>
                  <option value="Regular Sale">Regular Sale</option>
                  <option value="CD Sale">CD Sale</option>
                </select>
              </div>

              {/* Product Type Filter */}
              <div className="relative">
                <select
                  value={filterProductType}
                  onChange={(e) => setFilterProductType(e.target.value)}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">Product Type</option>
                  <option value="Regular Product">Regular Product</option>
                  <option value="AO Product">AO Product</option>
                </select>
              </div>

              {/* Sort By Filter */}
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                >
                  <option value="">Sort By: Newest First</option>
                  <option value="name_asc">Name: A → Z</option>
                  <option value="name_desc">Name: Z → A</option>
                  <option value="mrp_asc">MRP: Low → High</option>
                  <option value="mrp_desc">MRP: High → Low</option>
                  <option value="code_asc">Product Code: A → Z</option>
                </select>
              </div>

              {/* Clear Filters Button */}
              <div className="relative">
                {(filterBrand ||
                  filterCategory ||
                  filterSubcategory ||
                  filterLevel1 ||
                  filterLevel2 ||
                  filterLevel3 ||
                  filterSalesType ||
                  filterProductType ||
                  sortBy ||
                  searchTerm) && (
                  <button
                    onClick={() => {
                      setFilterBrand("");
                      setFilterCategory("");
                      setFilterSubcategory("");
                      setFilterLevel1("");
                      setFilterLevel2("");
                      setFilterLevel3("");
                      setFilterSalesType("");
                      setFilterProductType("");
                      setSortBy("");
                      setSearchTerm("");
                      setFilterBrandSearch("");
                      setFilterCategorySearch("");
                      setFilterSubcategorySearch("");
                      setFilterLevel1Search("");
                      setFilterLevel2Search("");
                      setFilterLevel3Search("");
                      setFilterCategories([]);
                      setFilterSubcategories([]);
                      setFilterLevel1Items([]);
                      setFilterLevel2Items([]);
                      setFilterLevel3Items([]);
                    }}
                    className="w-full h-full px-4 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center justify-center gap-2"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                    Clear All
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-xl shadow-lg p-6 border border-blue-100">
          <div className="flex items-center mb-6">
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center mr-3">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6 text-blue-600"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-gray-800">
              Product List
            </h2>
            <span className="ml-2 px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs">
              {totalItems} total items
            </span>
          </div>

          {loading && !products.length ? (
            <div className="text-center py-10">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
              <p className="mt-4 text-gray-500">Loading products...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-10">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-16 w-16 mx-auto text-gray-300 mb-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-16M9 9h6m-6 4h6m-6 4h6"
                />
              </svg>
              <p className="text-gray-500">
                No products added yet. Add your first product using the button
                above.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-10">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-16 w-16 mx-auto text-gray-300 mb-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <p className="text-gray-500">
                No products match your search criteria.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Code
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Brand
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Category → Subcategory
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Amount
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Min Stock
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Sales Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Product Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredProducts.map((product) => (
                    <tr
                      key={product._id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                          {product.productCode}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {product.itemName}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {product.brand?.name || "N/A"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        <div className="flex items-center">
                          <span className="mr-2">
                            {product.category?.name || "N/A"}
                          </span>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-3 w-3 text-gray-400"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M17 8l4 4m0 0l-4 4m4-4H3"
                            />
                          </svg>
                          <span className="ml-2">
                            {product.subcategory?.name || "N/A"}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-green-700">
                        ₹{product.totalAmount?.toFixed(2) || "0.00"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            product.minStockLevel < 10
                              ? "bg-red-100 text-red-800"
                              : "bg-green-100 text-green-800"
                          }`}
                        >
                          {product.minStockLevel} {product.unit}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            product.salesType === "CD Sales"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-purple-100 text-purple-800"
                          }`}
                        >
                          {product.salesType || "Regular Sale"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            product.productType === "AO Product"
                              ? "bg-orange-100 text-orange-800"
                              : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {product.productType || "Regular Product"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            product.status === "active"
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {product.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleView(product)}
                            className="text-blue-600 hover:text-blue-900 p-1 rounded-full hover:bg-blue-100 transition-colors"
                            title="View"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-5 w-5"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                          </button>
                          {canEditProducts && (
                            <button
                              onClick={() => handleEdit(product)}
                              className="text-green-600 hover:text-green-900 p-1 rounded-full hover:bg-green-100 transition-colors"
                              title="Edit"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-5 w-5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                            </button>
                          )}
                          {canDeleteProducts && (
                            <button
                              onClick={() => handleDelete(product._id)}
                              className="text-red-600 hover:text-red-900 p-1 rounded-full hover:bg-red-100 transition-colors"
                              title="Delete"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-5 w-5"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {!loading && filteredProducts.length > 0 && (
            <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-4">
              <div className="flex items-center space-x-2">
                <label className="text-sm text-gray-700">Items per page:</label>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span className="text-sm text-gray-700">
                  Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                  {Math.min(currentPage * itemsPerPage, totalItems)} of{" "}
                  {totalItems}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="First page"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 19l-7-7 7-7m8 14l-7-7 7-7"
                    />
                  </svg>
                </button>
                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(1, prev - 1))
                  }
                  disabled={currentPage === 1}
                  className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Previous page"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>

                <div className="flex items-center space-x-1">
                  {[...Array(Math.min(5, totalPages))].map((_, idx) => {
                    let pageNum;
                    if (totalPages <= 5) {
                      pageNum = idx + 1;
                    } else if (currentPage <= 3) {
                      pageNum = idx + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + idx;
                    } else {
                      pageNum = currentPage - 2 + idx;
                    }

                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        className={`px-3 py-1 border rounded-md ${
                          currentPage === pageNum
                            ? "bg-blue-600 text-white border-blue-600"
                            : "border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Next page"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Last page"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 5l7 7-7 7M5 5l7 7-7 7"
                    />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add/Edit Product Modal */}
      {showAddEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div
            id="add-edit-modal"
            className="bg-white rounded-xl shadow-2xl w-[calc(100%-2rem)] max-w-[1600px] max-h-[90vh] overflow-y-auto"
          >
            <div className="sticky top-0 bg-white border-b border-gray-200 p-6 rounded-t-xl z-10">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center mr-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6 text-blue-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                      />
                    </svg>
                  </div>
                  <h2 className="text-2xl font-semibold text-gray-800">
                    {isEditing ? "Edit Product" : "Add New Product"}
                  </h2>
                </div>
                <div className="flex items-center space-x-3">
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        // Clear all form fields
                        setFormData({
                          category: "",
                          subcategory: "",
                          brand: "",
                          subcategory1: "",
                          subcategory2: "",
                          subcategory3: "",
                          subcategory4: "",
                          subcategory5: "",
                          productCode: "",
                          HSNCode: "",
                          itemName: "",
                          aliasName: "",
                          internalRate: "",
                          description: "",
                          unit: "",
                          alternateUnit: "",
                          alternateUnitQuantity: "",
                          minStockLevel: "",
                          status: "active",
                          salesType: "Regular Sale",
                          productType: "Regular Product",
                          unitPrice: "",
                          gst: "18",
                          totalAmount: "0.00",
                        });

                        // Clear all search values
                        setCategorySearch("");
                        setSubcategorySearch("");
                        setBrandSearch("");
                        setSubcategory1Search("");
                        setSubcategory2Search("");
                        setSubcategory3Search("");
                        setSubcategory4Search("");
                        setSubcategory5Search("");

                        // Clear images
                        setImagePreviews([]);
                        setSelectedImages([]);

                        // Show notification
                        setNotification({
                          show: true,
                          message: "Form cleared successfully",
                          type: "success",
                        });
                        setTimeout(
                          () =>
                            setNotification({
                              show: false,
                              message: "",
                              type: "",
                            }),
                          2000
                        );
                      }}
                      className="px-4 py-2 border border-orange-300 text-orange-700 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors flex items-center text-sm"
                      title="Clear all form fields"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4 mr-2"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                      Clear Form
                    </button>
                  )}
                  <button
                    onClick={resetForm}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                    title="Close modal"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              onKeyDown={handleFormKeyDown}
              className="p-6 space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Brand Selection - MOVED TO FIRST */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Brand *
                  </label>
                  <SearchableDropdown
                    options={brands}
                    value={formData.brand}
                    onChange={handleBrandChange}
                    placeholder="Search brands..."
                    searchValue={brandSearch}
                    onSearchChange={setBrandSearch}
                    showDropdown={showBrandDropdown}
                    setShowDropdown={setShowBrandDropdown}
                    disabled={false}
                    required
                  />
                </div>

                {/* Category Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Category *
                  </label>
                  <SearchableDropdown
                    options={categories}
                    value={formData.category}
                    onChange={handleCategoryChange}
                    placeholder="Search categories..."
                    searchValue={categorySearch}
                    onSearchChange={setCategorySearch}
                    showDropdown={showCategoryDropdown}
                    setShowDropdown={setShowCategoryDropdown}
                    required
                  />
                </div>

                {/* Subcategory Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subcategory *
                  </label>
                  <SearchableDropdown
                    options={subcategories}
                    value={formData.subcategory}
                    onChange={handleSubcategoryChange}
                    placeholder="Search subcategories..."
                    searchValue={subcategorySearch}
                    onSearchChange={setSubcategorySearch}
                    showDropdown={showSubcategoryDropdown}
                    setShowDropdown={setShowSubcategoryDropdown}
                    required
                  />
                </div>

                {/* Extended Subcategory 1 (Optional) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subcategory Level 1 (Optional) - Items:{" "}
                    {filteredExtendedSubcategories1.length}
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories1}
                    value={formData.subcategory1}
                    onChange={handleSubcategory1Change}
                    placeholder="Search subcategory level 1..."
                    searchValue={subcategory1Search}
                    onSearchChange={setSubcategory1Search}
                    showDropdown={showSubcategory1Dropdown}
                    setShowDropdown={setShowSubcategory1Dropdown}
                    showLevelBadge={true}
                  />
                  {filteredExtendedSubcategories1.length === 0 && (
                    <p className="text-sm text-red-500 mt-1">
                      No level 1 subcategories available
                    </p>
                  )}
                </div>

                {/* Extended Subcategory 2 (Optional) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subcategory Level 2 (Optional) - Items:{" "}
                    {filteredExtendedSubcategories2.length}
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories2}
                    value={formData.subcategory2}
                    onChange={handleSubcategory2Change}
                    placeholder="Search subcategory level 2..."
                    searchValue={subcategory2Search}
                    onSearchChange={setSubcategory2Search}
                    showDropdown={showSubcategory2Dropdown}
                    setShowDropdown={setShowSubcategory2Dropdown}
                    showLevelBadge={true}
                  />
                  {filteredExtendedSubcategories2.length === 0 &&
                    formData.subcategory1 && (
                      <p className="text-sm text-red-500 mt-1">
                        No level 2 subcategories available for selected level 1
                      </p>
                    )}
                </div>

                {/* Extended Subcategory 3 (Optional) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subcategory Level 3 (Optional)
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories3}
                    value={formData.subcategory3}
                    onChange={handleSubcategory3Change}
                    placeholder="Search subcategory level 3..."
                    searchValue={subcategory3Search}
                    onSearchChange={setSubcategory3Search}
                    showDropdown={showSubcategory3Dropdown}
                    setShowDropdown={setShowSubcategory3Dropdown}
                    showLevelBadge={true}
                  />
                </div>

                {/* Extended Subcategory 4 (Optional) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subcategory Level 4 (Optional)
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories4}
                    value={formData.subcategory4}
                    onChange={handleSubcategory4Change}
                    placeholder="Search subcategory level 4..."
                    searchValue={subcategory4Search}
                    onSearchChange={setSubcategory4Search}
                    showDropdown={showSubcategory4Dropdown}
                    setShowDropdown={setShowSubcategory4Dropdown}
                    showLevelBadge={true}
                  />
                </div>

                {/* Extended Subcategory 5 (Optional) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Subcategory Level 5 (Optional)
                  </label>
                  <SearchableDropdown
                    options={filteredExtendedSubcategories5}
                    value={formData.subcategory5}
                    onChange={handleSubcategory5Change}
                    placeholder="Search subcategory level 5..."
                    searchValue={subcategory5Search}
                    onSearchChange={setSubcategory5Search}
                    showDropdown={showSubcategory5Dropdown}
                    setShowDropdown={setShowSubcategory5Dropdown}
                    showLevelBadge={true}
                  />
                </div>

                {/* Product Code */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Product Code
                  </label>
                  <input
                    type="text"
                    name="productCode"
                    value={formData.productCode}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Will be auto-generated if left empty"
                  />
                </div>

                {/* HSN Code */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    HSN Code
                  </label>
                  <input
                    type="text"
                    name="HSNCode"
                    value={formData.HSNCode}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter HSN code (optional)"
                  />
                </div>

                {/* Item Name */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Item Name *
                  </label>
                  <input
                    type="text"
                    name="itemName"
                    value={formData.itemName}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter item name"
                    required
                  />
                </div>

                {/* Alias Name */}
                <div className="md:col-span-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Alias Name{" "}
                    <span className="text-gray-400 font-normal text-xs">(optional – alternate name for search)</span>
                  </label>
                  <input
                    type="text"
                    name="aliasName"
                    value={formData.aliasName}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter alias / alternate name (optional)"
                  />
                </div>

                {/* Internal Rate */}
                <div className="md:col-span-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Internal Rate{" "}
                    <span className="text-gray-400 font-normal text-xs">(optional)</span>
                  </label>
                  <input
                    type="text"
                    name="internalRate"
                    value={formData.internalRate}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter internal rate (optional)"
                  />
                </div>

                {/* Description */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleInputChange}
                    rows="3"
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter product description"
                  />
                </div>

                {/* Unit and Alternate Unit */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <UnitIcon
                      iconName="ruler"
                      className="inline h-4 w-4 mr-1"
                    />
                    Unit *
                  </label>
                  <select
                    name="unit"
                    value={formData.unit}
                    onChange={(e) => {
                      const selectedUnit = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        unit: selectedUnit,
                        alternateUnit: "", // Clear alternate unit when primary unit changes
                        alternateUnitQuantity: "", // Clear quantity when primary unit changes
                      }));
                    }}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="">Select Unit</option>
                    {Object.entries(UNIT_CATEGORIES).map(
                      ([categoryName, categoryInfo]) => (
                        <optgroup
                          key={categoryName}
                          label={`${categoryName} Units`}
                        >
                          {PLUMBING_UNITS.filter(
                            (unit) => unit.category === categoryName
                          ).map((unit) => (
                            <option key={unit.value} value={unit.value}>
                              {unit.label}
                            </option>
                          ))}
                        </optgroup>
                      )
                    )}
                  </select>
                  {formData.unit && (
                    <div className="mt-2 p-2 bg-blue-50 rounded-lg">
                      <div className="text-xs text-blue-700 flex items-center">
                        <svg
                          className="h-3 w-3 mr-1"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                            clipRule="evenodd"
                          />
                        </svg>
                        Suggested alternates:{" "}
                        {getSuggestedAlternateUnits(formData.unit)
                          .slice(0, 3)
                          .map((alt) => alt.value)
                          .join(", ")}
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    <UnitIcon
                      iconName="package"
                      className="inline h-4 w-4 mr-1"
                    />
                    Alternate Unit
                  </label>
                  <select
                    name="alternateUnit"
                    value={formData.alternateUnit}
                    onChange={(e) => {
                      const { name, value } = e.target;
                      setFormData((prev) => ({
                        ...prev,
                        [name]: value,
                        alternateUnitQuantity: "", // Clear quantity when alternate unit changes
                      }));
                    }}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={!formData.unit}
                  >
                    <option value="">Select Alternate Unit (Optional)</option>
                    {formData.unit &&
                      getSuggestedAlternateUnits(formData.unit).map((unit) => (
                        <option key={unit.value} value={unit.value}>
                          {unit.label}
                        </option>
                      ))}
                  </select>

                  {/* Simple Unit Relationship Input */}
                  {formData.unit && formData.alternateUnit && (
                    <div className="mt-3">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Unit Relationship *
                      </label>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-600">
                          1 {formData.alternateUnit} =
                        </span>
                        <input
                          type="number"
                          name="alternateUnitQuantity"
                          value={formData.alternateUnitQuantity}
                          onChange={handleInputChange}
                          className={`w-24 px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                            error &&
                            (!formData.alternateUnitQuantity ||
                              parseFloat(formData.alternateUnitQuantity) <= 0)
                              ? "border-red-400 bg-red-50"
                              : "border-gray-300"
                          }`}
                          placeholder="10"
                          min="0.01"
                          step="0.01"
                        />
                        <span className="text-sm text-gray-600">
                          {formData.unit}
                        </span>
                      </div>
                      {error &&
                        (!formData.alternateUnitQuantity ||
                          parseFloat(formData.alternateUnitQuantity) <= 0) && (
                          <p className="text-xs text-red-600 mt-1">
                            Please enter how many {formData.unit} equal 1{" "}
                            {formData.alternateUnit}.
                          </p>
                        )}
                      {formData.alternateUnitQuantity && (
                        <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-md">
                          <div className="text-sm text-blue-800">
                            <strong>Example:</strong> 1 {formData.alternateUnit}{" "}
                            = {formData.alternateUnitQuantity} {formData.unit}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {formData.unit && formData.alternateUnit && (
                    <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-lg">
                      <div className="text-sm text-green-800">
                        <div className="font-medium flex items-center mb-1">
                          <svg
                            className="h-4 w-4 mr-1"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                              clipRule="evenodd"
                            />
                          </svg>
                          Unit Configuration
                        </div>
                        <div className="text-xs">
                          Primary:{" "}
                          <span className="font-medium">{formData.unit}</span> |
                          Alternate:{" "}
                          <span className="font-medium">
                            {formData.alternateUnit}
                          </span>
                        </div>
                        <div className="text-xs text-green-600 mt-1">
                          {formData.unit === "Piece" &&
                            formData.alternateUnit === "Box" &&
                            "Common: 1 Box = 10-50 Pieces"}
                          {formData.unit === "Meter" &&
                            formData.alternateUnit === "Roll" &&
                            "Common: 1 Roll = 50-200 Meters"}
                          {formData.unit === "Kilogram" &&
                            formData.alternateUnit === "Bag" &&
                            "Common: 1 Bag = 25-50 Kilograms"}
                          {formData.unit === "Liter" &&
                            formData.alternateUnit === "Gallon" &&
                            "Standard: 1 Gallon = 3.78 Liters"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Add this Min Stock Level Field */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Min Stock Level *
                  </label>
                  <input
                    type="number"
                    name="minStockLevel"
                    value={formData.minStockLevel}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Minimum stock level"
                    required
                    min="0"
                  />
                </div>
                {/* Status */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Status
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                {/* Sales Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sales Type *
                  </label>
                  <select
                    name="salesType"
                    value={formData.salesType || "Regular Sale"}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="Regular Sale">Regular Sale</option>
                    <option value="CD Sales">CD Sales</option>
                  </select>
                </div>

                {/* Product Type */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Product Type *
                  </label>
                  <select
                    name="productType"
                    value={formData.productType || "Regular Product"}
                    onChange={handleInputChange}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="Regular Product">Regular Product</option>
                    <option value="AO Product">AO Product</option>
                  </select>
                </div>
              </div>

              {/* Unit Price Section */}
              <div className="border border-gray-200 rounded-lg p-6">
                <h3 className="text-lg font-medium text-gray-700 mb-4 flex items-center">
                  <UnitIcon iconName="scale" className="h-5 w-5 mr-2" />
                  Product Pricing
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      MRP (₹) <span className="text-xs text-gray-400">(incl. GST)</span> *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      name="mrp"
                      value={formData.mrp}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        !formData.mrp && !formData.unitPrice && error
                          ? "border-red-300 bg-red-50"
                          : "border-gray-300"
                      }`}
                      placeholder="Enter MRP (with GST)"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Maximum Retail Price including GST
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      GST (%) *
                    </label>
                    <select
                      name="gst"
                      value={formData.gst}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        !formData.gst && error
                          ? "border-red-300 bg-red-50"
                          : "border-gray-300"
                      }`}
                      required
                    >
                      <option value="">Select GST %</option>
                      {[...gstRates].sort((a, b) => a - b).map(rate => (
                        <option key={rate} value={rate}>{rate}%{rate === 18 ? ' (default)' : ''}</option>
                      ))}
                    </select>
                    {!formData.gst && error && (
                      <p className="text-xs text-red-600 mt-1">
                        GST is required
                      </p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      Add more rates via "Manage GST %" button
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Unit Price (₹) <span className="text-xs text-gray-400">(excl. GST)</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      name="unitPrice"
                      value={formData.unitPrice}
                      onChange={handleInputChange}
                      className={`w-full px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                        !formData.mrp && !formData.unitPrice && error
                          ? "border-red-300 bg-red-50"
                          : "border-gray-300"
                      }`}
                      placeholder="Enter price per unit"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {"Price for 1 " + (formData.unit || "unit") + " (auto-fills MRP)"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Product Images Section */}
              <div className="border border-gray-200 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <label className="block text-lg font-medium text-gray-700">
                    Product Images
                  </label>
                  <label className="cursor-pointer flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4 mr-2"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                      />
                    </svg>
                    Add Images
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={handleImageSelect}
                      className="hidden"
                    />
                  </label>
                </div>

                {imagePreviews.length > 0 && (
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {imagePreviews.map((preview, index) => (
                      <div key={index} className="relative group">
                        <img
                          src={preview}
                          alt={`Product ${index + 1}`}
                          className="w-full h-32 object-cover rounded-lg border border-gray-300"
                        />
                        <button
                          type="button"
                          onClick={() => removeImage(index)}
                          className="absolute top-2 right-2 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {imagePreviews.length === 0 && (
                  <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-12 w-12 mx-auto text-gray-400 mb-2"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    <p className="text-sm text-gray-500">
                      No images added. Click "Add Images" to upload product
                      photos.
                    </p>
                  </div>
                )}

                {uploadingImages && (
                  <div className="mt-4 text-center">
                    <div className="inline-block animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-blue-500"></div>
                    <p className="text-sm text-gray-500 mt-2">
                      Uploading images...
                    </p>
                  </div>
                )}
              </div>

              {/* Total Amount Display */}
              <div className="bg-gradient-to-r from-blue-500 to-indigo-600 p-6 rounded-lg text-white">
                <label className="block text-sm font-medium mb-2">
                  Total Amount
                </label>
                <div className="text-3xl font-bold">
                  ₹ {formData.totalAmount}
                </div>
                <p className="text-sm opacity-80 mt-1">
                  Including all tax calculations
                </p>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg text-sm font-medium">
                  {error}
                </div>
              )}

              {/* Form Actions */}
              <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // Clear all form fields
                    setFormData({
                      category: "",
                      subcategory: "",
                      brand: "",
                      subcategory1: "",
                      subcategory2: "",
                      subcategory3: "",
                      subcategory4: "",
                      subcategory5: "",
                      productCode: "",
                      HSNCode: "",
                      itemName: "",
                      aliasName: "",
                      internalRate: "",
                      description: "",
                      unit: "",
                      alternateUnit: "",
                      alternateUnitQuantity: "",
                      minStockLevel: "",
                      status: "active",
                      salesType: "Regular Sale",
                      productType: "Regular Product",
                      unitPrice: "",
                      gst: "18",
                      totalAmount: "0.00",
                    });

                    // Clear all search values
                    setCategorySearch("");
                    setSubcategorySearch("");
                    setBrandSearch("");
                    setSubcategory1Search("");
                    setSubcategory2Search("");
                    setSubcategory3Search("");
                    setSubcategory4Search("");
                    setSubcategory5Search("");

                    // Clear images
                    setImagePreviews([]);
                    setSelectedImages([]);

                    // Show notification
                    setNotification({
                      show: true,
                      message: "Form cleared successfully",
                      type: "success",
                    });
                    setTimeout(
                      () =>
                        setNotification({ show: false, message: "", type: "" }),
                      2000
                    );
                  }}
                  className="px-6 py-3 border border-orange-300 text-orange-700 bg-orange-50 rounded-lg hover:bg-orange-100 transition-colors flex items-center"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 mr-2"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                  Clear Form
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading
                    ? "Processing..."
                    : isEditing
                    ? "Preview Changes"
                    : "Preview Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Lightbox Modal */}
      {showImageModal && selectedImageUrl && (
        <div
          className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center p-4 z-[60]"
          onClick={() => setShowImageModal(false)}
        >
          <div className="relative max-w-7xl max-h-[90vh] w-full h-full flex items-center justify-center">
            <button
              onClick={() => setShowImageModal(false)}
              className="absolute top-4 right-4 text-white hover:text-gray-300 bg-black bg-opacity-50 rounded-full p-2 z-10 transition-colors"
              aria-label="Close image"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
            <img
              src={selectedImageUrl}
              alt="Product Image - Full Size"
              className="max-w-full max-h-full object-contain"
              onClick={(e) => e.stopPropagation()}
              onError={(e) => {
                console.error(
                  "❌ Full size image load error:",
                  selectedImageUrl
                );
                e.target.src =
                  "https://via.placeholder.com/800x600?text=Image+Not+Found";
                e.target.onerror = null; // Prevent infinite loop
              }}
              onLoad={() => {
                console.log(
                  "✅ Full size image loaded successfully:",
                  selectedImageUrl
                );
              }}
            />
            <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-70 text-white px-4 py-2 rounded-lg flex gap-4 items-center">
              <a
                href={selectedImageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm hover:underline flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
                Open in New Tab
              </a>
              <span className="text-xs text-gray-300">|</span>
              <span className="text-xs text-gray-300">
                Press ESC or click outside to close
              </span>
            </div>
          </div>
        </div>
      )}

      {/* View Product Modal */}
      {showViewModal && selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-6 rounded-t-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center mr-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6 text-blue-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  </div>
                  <h2 className="text-2xl font-semibold text-gray-800">
                    Product Details
                  </h2>
                </div>
                <div className="flex items-center space-x-3">
                  <button
                    onClick={resetForm}
                    className="text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Product Code
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.productCode}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    HSN Code
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.HSNCode || "N/A"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Brand
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.brand?.name || "N/A"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Category
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.category?.name || "N/A"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Subcategory
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.subcategory?.name || "N/A"}
                  </p>
                </div>

                {/* Extended Subcategories */}
                {selectedProduct.subcategory1 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                      Subcategory Level 1
                    </label>
                    <p className="text-lg font-semibold text-gray-900">
                      {selectedProduct.subcategory1?.name || "N/A"}
                    </p>
                  </div>
                )}
                {selectedProduct.subcategory2 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                      Subcategory Level 2
                    </label>
                    <p className="text-lg font-semibold text-gray-900">
                      {selectedProduct.subcategory2?.name || "N/A"}
                    </p>
                  </div>
                )}
                {selectedProduct.subcategory3 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                      Subcategory Level 3
                    </label>
                    <p className="text-lg font-semibold text-gray-900">
                      {selectedProduct.subcategory3?.name || "N/A"}
                    </p>
                  </div>
                )}
                {selectedProduct.subcategory4 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                      Subcategory Level 4
                    </label>
                    <p className="text-lg font-semibold text-gray-900">
                      {selectedProduct.subcategory4?.name || "N/A"}
                    </p>
                  </div>
                )}
                {selectedProduct.subcategory5 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                      Subcategory Level 5
                    </label>
                    <p className="text-lg font-semibold text-gray-900">
                      {selectedProduct.subcategory5?.name || "N/A"}
                    </p>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Primary Unit
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.unit}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Alternate Unit
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.alternateUnit || "N/A"}
                  </p>
                  {selectedProduct.alternateUnit &&
                    selectedProduct.alternateUnitQuantity && (
                      <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-md">
                        <div className="text-sm text-green-800">
                          <strong>Unit Relationship:</strong>
                          <div className="mt-1">
                            1 {selectedProduct.alternateUnit} ={" "}
                            {selectedProduct.alternateUnitQuantity}{" "}
                            {selectedProduct.unit}
                          </div>
                          <div className="text-xs text-green-600 mt-1">
                            Primary: {selectedProduct.unit} | Alternate:{" "}
                            {selectedProduct.alternateUnit}
                          </div>
                        </div>
                      </div>
                    )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    GST
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.gst}%
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Min Stock Level
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.minStockLevel} {selectedProduct.unit}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Status
                  </label>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                      selectedProduct.status === "active"
                        ? "bg-green-100 text-green-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {selectedProduct.status}
                  </span>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Sales Type
                  </label>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                      selectedProduct.salesType === "CD Sales"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-purple-100 text-purple-800"
                    }`}
                  >
                    {selectedProduct.salesType || "Regular Sale"}
                  </span>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Product Type
                  </label>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${
                      selectedProduct.productType === "AO Product"
                        ? "bg-orange-100 text-orange-800"
                        : "bg-gray-100 text-gray-800"
                    }`}
                  >
                    {selectedProduct.productType || "Regular Product"}
                  </span>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Item Name
                  </label>
                  <p className="text-lg font-semibold text-gray-900">
                    {selectedProduct.itemName}
                  </p>
                </div>
                {selectedProduct.aliasName && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                      Alias Name
                    </label>
                    <p className="text-gray-900">{selectedProduct.aliasName}</p>
                  </div>
                )}
                {selectedProduct.internalRate != null && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                      Internal Rate
                    </label>
                    <p className="text-gray-900">{selectedProduct.internalRate}</p>
                  </div>
                )}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-500 uppercase mb-1">
                    Description
                  </label>
                  <p className="text-gray-900">
                    {selectedProduct.description || "No description available"}
                  </p>
                </div>
              </div>

              {/* Product Images */}
              {selectedProduct.images && selectedProduct.images.length > 0 && (
                <div className="border-t border-gray-200 pt-6">
                  <div className="flex items-center justify-between mb-4">
                    <label className="block text-lg font-semibold text-gray-900">
                      Product Images
                      <span className="ml-2 text-sm font-normal text-gray-500">
                        ({selectedProduct.images.length}{" "}
                        {selectedProduct.images.length === 1
                          ? "image"
                          : "images"}
                        )
                      </span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {selectedProduct.images.map((imageUrl, index) => {
                      // Construct full image URL
                      let fullImageUrl;
                      const baseUrl = apiService.axios.defaults.baseURL.replace(
                        "/api",
                        ""
                      );

                      if (
                        imageUrl.startsWith("http://") ||
                        imageUrl.startsWith("https://")
                      ) {
                        // Already a full URL
                        fullImageUrl = imageUrl;
                      } else if (imageUrl.startsWith("/uploads/")) {
                        // Relative path starting with /uploads/
                        fullImageUrl = `${baseUrl}${imageUrl}`;
                      } else if (imageUrl.startsWith("/")) {
                        // Other relative path starting with /
                        fullImageUrl = `${baseUrl}${imageUrl}`;
                      } else {
                        // Just a filename or relative path
                        const cleanPath = imageUrl.startsWith("uploads/")
                          ? `/${imageUrl}`
                          : `/uploads/${imageUrl}`;
                        fullImageUrl = `${baseUrl}${cleanPath}`;
                      }

                      console.log(`🖼️ Image ${index + 1} URL:`, {
                        original: imageUrl,
                        constructed: fullImageUrl,
                        baseUrl,
                      });

                      return (
                        <div key={index} className="relative group">
                          <div className="relative overflow-hidden rounded-lg border-2 border-gray-200 hover:border-blue-500 transition-all cursor-pointer shadow-md hover:shadow-lg">
                            <img
                              src={fullImageUrl}
                              alt={`${selectedProduct.itemName} - Image ${
                                index + 1
                              }`}
                              className="w-full h-48 object-cover transition-transform duration-300 group-hover:scale-110"
                              onClick={() => {
                                console.log(
                                  "🖱️ Opening image in new tab:",
                                  fullImageUrl
                                );
                                window.open(fullImageUrl, "_blank");
                              }}
                              onError={(e) => {
                                console.error("❌ Image load error:", {
                                  originalUrl: imageUrl,
                                  fullUrl: fullImageUrl,
                                  baseUrl,
                                });
                                e.target.src =
                                  "https://via.placeholder.com/300x300?text=Image+Not+Found";
                                e.target.onerror = null; // Prevent infinite loop
                              }}
                              onLoad={() => {
                                console.log(
                                  "✅ Image loaded successfully:",
                                  fullImageUrl
                                );
                              }}
                            />
                            <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-opacity flex items-center justify-center">
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-8 w-8 text-white"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7"
                                  />
                                </svg>
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                console.log(
                                  "🖱️ View Full Size clicked:",
                                  fullImageUrl
                                );
                                setSelectedImageUrl(fullImageUrl);
                                setShowImageModal(true);
                              }}
                              className="text-xs text-blue-600 hover:text-blue-800 font-medium underline"
                            >
                              View Full Size
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {(!selectedProduct.images ||
                selectedProduct.images.length === 0) && (
                <div className="border-t border-gray-200 pt-6">
                  <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-12 w-12 mx-auto text-gray-400 mb-2"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    <p className="text-sm text-gray-500">
                      No images available for this product
                    </p>
                  </div>
                </div>
              )}

              {/* Pricing Information */}
              <div>
                <label className="block text-sm font-medium text-gray-700 uppercase mb-3">
                  Pricing Information
                </label>
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">Unit Price:</span>
                      <span className="text-lg font-medium">
                        ₹{selectedProduct.unitPrice || "0.00"}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-600">
                        GST ({selectedProduct.gst}%):
                      </span>
                      <span className="text-sm font-medium">
                        ₹
                        {(
                          ((selectedProduct.unitPrice || 0) *
                            (selectedProduct.gst || 0)) /
                          100
                        ).toFixed(2)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-gray-200">
                      <div className="flex justify-between items-center font-semibold">
                        <span>Final Price (per {selectedProduct.unit}):</span>
                        <span className="text-lg text-green-600">
                          ₹{selectedProduct.totalAmount?.toFixed(2) || "0.00"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Created Info */}
              <div className="text-sm text-gray-500 border-t border-gray-200 pt-4">
                <p>
                  Created on:{" "}
                  {new Date(selectedProduct.createdAt).toLocaleDateString(
                    "en-US",
                    {
                      weekday: "long",
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    }
                  )}
                </p>
                {selectedProduct.createdBy && (
                  <p>
                    Created by: {selectedProduct.createdBy.name} (
                    {selectedProduct.createdBy.email})
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Product Preview/Confirmation Modal */}
      {showPreviewModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 p-6 rounded-t-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center mr-3">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6 text-green-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold text-gray-800">
                      {isEditing
                        ? "Confirm Product Changes"
                        : "Confirm New Product"}
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Please review the information below and confirm to{" "}
                      {isEditing ? "update" : "add"} the product
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {/* Product Summary Card */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-blue-800">
                    Product Summary
                  </h3>
                  <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                    {formData.status === "active" ? "Active" : "Inactive"}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-blue-600 font-medium">
                      Product Name
                    </p>
                    <p className="text-lg font-semibold text-gray-900">
                      {formData.itemName}
                    </p>
                  </div>
                  {formData.aliasName && (
                    <div>
                      <p className="text-sm text-blue-600 font-medium">
                        Alias Name
                      </p>
                      <p className="text-lg font-semibold text-gray-900">
                        {formData.aliasName}
                      </p>
                    </div>
                  )}
                  {formData.internalRate && (
                    <div>
                      <p className="text-sm text-blue-600 font-medium">
                        Internal Rate
                      </p>
                      <p className="text-lg font-semibold text-gray-900">
                        {formData.internalRate}
                      </p>
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-blue-600 font-medium">
                      Product Code
                    </p>
                    <p className="text-lg font-semibold text-gray-900">
                      {formData.productCode || "Auto-generated"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-blue-600 font-medium">
                      HSN Code
                    </p>
                    <p className="text-lg font-semibold text-gray-900">
                      {formData.HSNCode}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-blue-600 font-medium">
                      GST Rate
                    </p>
                    <p className="text-lg font-semibold text-gray-900">
                      {formData.gst}%
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-blue-600 font-medium">
                      Sales Type
                    </p>
                    <p className="text-lg font-semibold text-gray-900">
                      {formData.salesType || "Regular Sale"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-blue-600 font-medium">
                      Product Type
                    </p>
                    <p className="text-lg font-semibold text-gray-900">
                      {formData.productType || "Regular Product"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Brand-First Hierarchy */}
              <div className="bg-gray-50 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <UnitIcon iconName="grid" className="h-5 w-5 mr-2" />
                  Brand-First Hierarchy
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Brand First */}
                  <span className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm font-medium">
                    {brands.find((b) => b._id === formData.brand)?.name ||
                      "Brand"}
                  </span>

                  {/* Category */}
                  {formData.category && (
                    <>
                      <svg
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
                        {categories.find((c) => c._id === formData.category)
                          ?.name || "Category"}
                      </span>
                    </>
                  )}

                  {/* Subcategory */}
                  {formData.subcategory && (
                    <>
                      <svg
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm">
                        {subcategories.find(
                          (s) => s._id === formData.subcategory
                        )?.name || "Subcategory"}
                      </span>
                    </>
                  )}

                  {/* Extended Level 1 */}
                  {formData.subcategory1 && (
                    <>
                      <svg
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <span className="px-3 py-1 bg-purple-100 text-purple-800 rounded-full text-sm">
                        {extendedSubcategories1.find(
                          (s) => s._id === formData.subcategory1
                        )?.name || "Level 1"}
                      </span>
                    </>
                  )}

                  {/* Extended Level 2 */}
                  {formData.subcategory2 && (
                    <>
                      <svg
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <span className="px-3 py-1 bg-orange-100 text-orange-800 rounded-full text-sm">
                        {extendedSubcategories2.find(
                          (s) => s._id === formData.subcategory2
                        )?.name || "Level 2"}
                      </span>
                    </>
                  )}

                  {/* Extended Level 3 */}
                  {formData.subcategory3 && (
                    <>
                      <svg
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <span className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm">
                        {extendedSubcategories3.find(
                          (s) => s._id === formData.subcategory3
                        )?.name || "Level 3"}
                      </span>
                    </>
                  )}

                  {/* Extended Level 4 */}
                  {formData.subcategory4 && (
                    <>
                      <svg
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <span className="px-3 py-1 bg-pink-100 text-pink-800 rounded-full text-sm">
                        {extendedSubcategories4.find(
                          (s) => s._id === formData.subcategory4
                        )?.name || "Level 4"}
                      </span>
                    </>
                  )}

                  {/* Extended Level 5 */}
                  {formData.subcategory5 && (
                    <>
                      <svg
                        className="h-4 w-4 text-gray-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                      <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-sm">
                        {extendedSubcategories5.find(
                          (s) => s._id === formData.subcategory5
                        )?.name || "Level 5"}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Product Details */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                    <UnitIcon iconName="cube" className="h-5 w-5 mr-2" />
                    Product Details
                  </h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Primary Unit:</span>
                      <span className="font-medium text-gray-900">
                        {formData.unit}
                      </span>
                    </div>
                    {formData.alternateUnit && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Alternate Unit:</span>
                        <span className="font-medium text-gray-900">
                          {formData.alternateUnit}
                        </span>
                      </div>
                    )}
                    {formData.alternateUnit &&
                      formData.alternateUnitQuantity && (
                        <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-300 rounded-lg p-4 shadow-sm">
                          <p className="text-sm text-green-800 font-semibold mb-2 flex items-center">
                            <svg
                              className="h-4 w-4 mr-1"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                              />
                            </svg>
                            Unit Conversion:
                          </p>
                          <div className="bg-white rounded-md p-3 border border-green-200">
                            <p className="text-lg font-bold text-green-900 text-center">
                              1 {formData.alternateUnit} ={" "}
                              {formData.alternateUnitQuantity} {formData.unit}
                            </p>
                            <p className="text-xs text-green-700 mt-2 text-center">
                              Business Unit: {formData.alternateUnit} | Base
                              Unit: {formData.unit}
                            </p>
                          </div>
                        </div>
                      )}
                    <div className="flex justify-between">
                      <span className="text-gray-600">Min Stock Level:</span>
                      <span className="font-medium text-gray-900">
                        {formData.minStockLevel} {formData.unit}
                      </span>
                    </div>
                    {formData.description && (
                      <div>
                        <span className="text-gray-600 block mb-1">
                          Description:
                        </span>
                        <p className="text-sm text-gray-800 bg-gray-50 p-3 rounded-md border border-gray-200">
                          {formData.description}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                    <UnitIcon iconName="scale" className="h-5 w-5 mr-2" />
                    Pricing Information
                  </h3>
                  <div className="bg-white border border-gray-200 rounded-lg p-4">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">
                          Unit Price (per {formData.unit}):
                        </span>
                        <span className="text-lg font-medium">
                          ₹{formData.unitPrice}
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-600">
                          GST ({formData.gst}%):
                        </span>
                        <span className="text-sm font-medium">
                          ₹
                          {(
                            ((parseFloat(formData.unitPrice) || 0) *
                              (parseFloat(formData.gst) || 0)) /
                            100
                          ).toFixed(2)}
                        </span>
                      </div>
                      <div className="pt-2 border-t border-gray-200">
                        <div className="flex justify-between items-center font-semibold">
                          <span>Final Price (per {formData.unit}):</span>
                          <span className="text-lg text-green-600">
                            ₹{formData.totalAmount}
                          </span>
                        </div>
                      </div>
                      {formData.alternateUnit &&
                        formData.alternateUnitQuantity && (
                          <div className="pt-2 border-t border-gray-200 bg-blue-50 -mx-4 -mb-4 px-4 py-3 rounded-b-lg">
                            <div className="flex justify-between items-center text-sm">
                              <span className="text-blue-700">
                                Price per {formData.alternateUnit}:
                              </span>
                              <span className="font-semibold text-blue-800">
                                ₹
                                {(
                                  (parseFloat(formData.totalAmount) || 0) /
                                  (parseFloat(formData.alternateUnitQuantity) ||
                                    1)
                                ).toFixed(2)}
                              </span>
                            </div>
                          </div>
                        )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Product Images */}
              {imagePreviews.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                    <svg
                      className="h-5 w-5 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    Product Images ({imagePreviews.length})
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {imagePreviews.map((preview, index) => (
                      <div key={index} className="relative">
                        <img
                          src={preview}
                          alt={`Product ${index + 1}`}
                          className="w-full h-24 object-cover rounded-lg border border-gray-300"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Complete Details Table */}
              <div className="bg-gray-50 rounded-lg p-6 border-2 border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
                  <svg
                    className="h-5 w-5 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  Complete Product Details
                </h3>
                <div className="bg-white rounded-lg overflow-hidden border border-gray-200">
                  <table className="min-w-full divide-y divide-gray-200">
                    <tbody className="divide-y divide-gray-200">
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700 w-1/3">
                          Product Name
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {formData.itemName}
                        </td>
                      </tr>
                      {formData.aliasName && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700 w-1/3">
                            Alias Name
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {formData.aliasName}
                          </td>
                        </tr>
                      )}
                      {formData.internalRate && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700 w-1/3">
                            Internal Rate
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {formData.internalRate}
                          </td>
                        </tr>
                      )}
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          Product Code
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {formData.productCode || "Auto-generated"}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          HSN Code
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {formData.HSNCode}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50 bg-blue-50">
                        <td className="px-4 py-3 text-sm font-medium text-blue-700">
                          Sales Type
                        </td>
                        <td className="px-4 py-3 text-sm text-blue-900 font-semibold">
                          {formData.salesType || "Regular Sale"}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50 bg-blue-50">
                        <td className="px-4 py-3 text-sm font-medium text-blue-700">
                          Product Type
                        </td>
                        <td className="px-4 py-3 text-sm text-blue-900 font-semibold">
                          {formData.productType || "Regular Product"}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50 bg-green-50">
                        <td className="px-4 py-3 text-sm font-medium text-green-700">
                          Primary Unit
                        </td>
                        <td className="px-4 py-3 text-sm text-green-900 font-semibold">
                          {formData.unit}
                        </td>
                      </tr>
                      {formData.alternateUnit && (
                        <tr className="hover:bg-gray-50 bg-green-50">
                          <td className="px-4 py-3 text-sm font-medium text-green-700">
                            Alternate Unit
                          </td>
                          <td className="px-4 py-3 text-sm text-green-900 font-semibold">
                            {formData.alternateUnit}
                          </td>
                        </tr>
                      )}
                      {formData.alternateUnit &&
                        formData.alternateUnitQuantity && (
                          <tr className="hover:bg-gray-50 bg-green-100">
                            <td className="px-4 py-3 text-sm font-medium text-green-800">
                              Unit Conversion
                            </td>
                            <td className="px-4 py-3 text-sm text-green-900">
                              <span className="font-bold">
                                1 {formData.alternateUnit} ={" "}
                                {formData.alternateUnitQuantity} {formData.unit}
                              </span>
                            </td>
                          </tr>
                        )}
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          Unit Price
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900 font-semibold">
                          ₹{formData.unitPrice} per {formData.unit}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          GST Rate
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {formData.gst}%
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          Min Stock Level
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {formData.minStockLevel} {formData.unit}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          Status
                        </td>
                        <td className="px-4 py-3 text-sm">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${
                              formData.status === "active"
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {formData.status === "active"
                              ? "Active"
                              : "Inactive"}
                          </span>
                        </td>
                      </tr>
                      {/* Brand-First Hierarchy */}
                      <tr className="hover:bg-gray-50 bg-red-50">
                        <td className="px-4 py-3 text-sm font-medium text-red-700">
                          Brand
                        </td>
                        <td className="px-4 py-3 text-sm text-red-900 font-semibold">
                          {brands.find((b) => b._id === formData.brand)?.name ||
                            "N/A"}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          Category
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {categories.find((c) => c._id === formData.category)
                            ?.name || "N/A"}
                        </td>
                      </tr>
                      <tr className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm font-medium text-gray-700">
                          Subcategory
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-900">
                          {subcategories.find(
                            (s) => s._id === formData.subcategory
                          )?.name || "N/A"}
                        </td>
                      </tr>
                      {formData.subcategory1 && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700">
                            Extended Level 1
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {extendedSubcategories1.find(
                              (s) => s._id === formData.subcategory1
                            )?.name || "N/A"}
                          </td>
                        </tr>
                      )}
                      {formData.subcategory2 && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700">
                            Extended Level 2
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {extendedSubcategories2.find(
                              (s) => s._id === formData.subcategory2
                            )?.name || "N/A"}
                          </td>
                        </tr>
                      )}
                      {formData.subcategory3 && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700">
                            Extended Level 3
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {extendedSubcategories3.find(
                              (s) => s._id === formData.subcategory3
                            )?.name || "N/A"}
                          </td>
                        </tr>
                      )}
                      {formData.subcategory4 && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700">
                            Extended Level 4
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {extendedSubcategories4.find(
                              (s) => s._id === formData.subcategory4
                            )?.name || "N/A"}
                          </td>
                        </tr>
                      )}
                      {formData.subcategory5 && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700">
                            Extended Level 5
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {extendedSubcategories5.find(
                              (s) => s._id === formData.subcategory5
                            )?.name || "N/A"}
                          </td>
                        </tr>
                      )}
                      {formData.description && (
                        <tr className="hover:bg-gray-50">
                          <td className="px-4 py-3 text-sm font-medium text-gray-700 align-top">
                            Description
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-900">
                            {formData.description}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {error && (
                <div className="mb-4 bg-red-50 border border-red-300 text-red-700 px-4 py-3 rounded-lg text-sm font-medium">
                  {error}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-between items-center pt-6 border-t border-gray-200">
                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center"
                  title="Go back to edit (ESC)"
                >
                  <svg
                    className="h-4 w-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 17l-5-5m0 0l5-5m-5 5h12"
                    />
                  </svg>
                  Back to Edit{" "}
                  <span className="ml-1 text-xs opacity-75">(ESC)</span>
                </button>
                <div className="flex space-x-3">
                  <button
                    onClick={resetForm}
                    className="px-6 py-3 border border-red-300 text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                    title="Cancel (ESC)"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmSave}
                    disabled={loading}
                    className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                    title="Confirm and save (Ctrl+Enter)"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white mr-2"></div>
                        {isEditing ? "Updating..." : "Adding..."}
                      </>
                    ) : (
                      <>
                        <svg
                          className="h-4 w-4 mr-2"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M5 13l4 4L19 7"
                          />
                        </svg>
                        {isEditing ? "Confirm Update" : "Confirm & Add Product"}{" "}
                        <span className="ml-1 text-xs opacity-75">
                          (Ctrl+Enter)
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── GST Rates Management Modal ── */}
      {showGstModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm mx-4">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <span className="text-orange-500 text-xl">🏷️</span>
                <h2 className="text-lg font-bold text-gray-900">Manage GST Rates</h2>
              </div>
              <button
                onClick={() => { setShowGstModal(false); setNewGstRate(""); }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-4 space-y-4">
              {/* Add new rate */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Add New GST Rate (%)</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={newGstRate}
                    onChange={e => setNewGstRate(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        const val = parseFloat(newGstRate);
                        if (!isNaN(val) && val >= 0 && !gstRates.includes(val)) {
                          setGstRates(prev => [...prev, val]);
                          setNewGstRate("");
                        }
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 text-sm"
                    placeholder="e.g. 12"
                  />
                  <button
                    onClick={() => {
                      const val = parseFloat(newGstRate);
                      if (!isNaN(val) && val >= 0 && !gstRates.includes(val)) {
                        setGstRates(prev => [...prev, val]);
                        setNewGstRate("");
                      }
                    }}
                    className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors text-sm font-medium"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Current rates */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Current GST Rates</label>
                <div className="flex flex-wrap gap-2">
                  {[...gstRates].sort((a, b) => a - b).map(rate => (
                    <div
                      key={rate}
                      className={`flex items-center gap-1.5 border rounded-full px-3 py-1.5 ${rate === 18 ? 'bg-blue-50 border-blue-300' : 'bg-orange-50 border-orange-200'}`}
                    >
                      <span className={`text-sm font-semibold ${rate === 18 ? 'text-blue-700' : 'text-orange-700'}`}>
                        {rate}%{rate === 18 && <span className="ml-1 text-xs font-normal opacity-70">(default)</span>}
                      </span>
                      {rate !== 18 && (
                        <button
                          onClick={() => setGstRates(prev => prev.filter(r => r !== rate))}
                          className="text-orange-400 hover:text-red-500 transition-colors leading-none"
                          title="Remove"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                          </svg>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-200 flex justify-end">
              <button
                onClick={() => { setShowGstModal(false); setNewGstRate(""); }}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductMaster;
