import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import React from "react";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader,
  AlertCircle,
  Save,
  X,
  Folder,
  FolderOpen,
  Tag,
  Building,
  Home,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../../Context/AuthContext";
import apiService from "../../services/api";
import { useTallyShortcuts } from "../../hooks/useTallyShortcuts.js";

const CategoryMaster = () => {
  const { user: currentUser } = useAuth();

  // Navigation state - REVERSED: Start with brands
  const [currentLevel, setCurrentLevel] = useState("brands"); // 'brands', 'categories', 'subcategories', 'extended'
  const [navigationPath, setNavigationPath] = useState([]);
  const [selectedBrand, setSelectedBrand] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState(null);
  const [selectedExtended, setSelectedExtended] = useState(null);

  // Track complete extended hierarchy path
  const [extendedHierarchyPath, setExtendedHierarchyPath] = useState([]);

  // Data states
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [extendedItems, setExtendedItems] = useState([]);
  const [brands, setBrands] = useState([]);

  // Pagination states
  const [categoryPagination, setCategoryPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10, // Show 10 categories per page with pagination controls
  });
  const [subcategoryPagination, setSubcategoryPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10, // Show 10 subcategories per page with pagination controls
  });
  const [brandPagination, setBrandPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 10, // Show 10 brands per page with pagination controls
  });

  // UI states
  const [loading, setLoading] = useState(false);
  const [showChoiceDialog, setShowChoiceDialog] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addFormType, setAddFormType] = useState(""); // 'category', 'subcategory', 'extended', 'brand'
  const [formData, setFormData] = useState({ name: "", description: "" });
  const [notification, setNotification] = useState({ message: "", type: "" });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);

  useTallyShortcuts({
    onNew: () => {
      if (!showAddForm && !showChoiceDialog && !deleteDialog.show) {
        const formType =
          currentLevel === "categories"
            ? "category"
            : currentLevel === "subcategories"
            ? "subcategory"
            : currentLevel === "extended"
            ? "extended"
            : "brand";
        setAddFormType(formType);
        setShowAddForm(true);
      }
    },
    onSave: () => {
      if (!showAddForm) return false;
      if (formData.name.trim() && !loading) {
        handleAddItem();
      }
    },
    onRefresh: () => {
      if (currentLevel === "brands") fetchBrands(brandPagination.currentPage);
      else if (currentLevel === "categories" && selectedBrand) fetchCategories(selectedBrand._id, categoryPagination.currentPage);
      else if (currentLevel === "subcategories" && selectedCategory) fetchSubcategories(selectedCategory._id, selectedBrand?._id, subcategoryPagination.currentPage);
      else if (currentLevel === "extended" && selectedExtended) fetchExtendedItems(selectedExtended._id, "extended");
    },
    onEscape: () => {
      if (showAddForm) {
        setShowAddForm(false);
        setEditingItem(null);
        setFormData({ name: "", description: "" });
      } else if (showChoiceDialog) {
        setShowChoiceDialog(false);
      } else if (deleteDialog.show) {
        setDeleteDialog((prev) => ({ ...prev, show: false }));
      } else if (navigationPath.length > 0) {
        navigateBack();
      }
    },
  });

  // Edit states
  const [editingItem, setEditingItem] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({
    show: false,
    type: null,
    id: null,
    name: null,
    hasChildren: false,
    childCounts: null,
  });

  // Parent change states
  const [showParentChangeDialog, setShowParentChangeDialog] = useState(false);
  const [parentChangeItem, setParentChangeItem] = useState(null);
  const [newParentBrand, setNewParentBrand] = useState("");
  const [newParentCategory, setNewParentCategory] = useState("");
  const [newParentSubcategory, setNewParentSubcategory] = useState("");
  const [newParentExtended, setNewParentExtended] = useState("");
  const [parentChangePreview, setParentChangePreview] = useState(null);
  const [parentChangeLoading, setParentChangeLoading] = useState(false);
  const [availableParentBrands, setAvailableParentBrands] = useState([]);
  const [availableParentCategories, setAvailableParentCategories] = useState([]);
  const [availableParentSubcategories, setAvailableParentSubcategories] = useState([]);
  const [availableParentExtended, setAvailableParentExtended] = useState([]);

  // Fetch stats
  const [stats, setStats] = useState({
    categories: { total: 0, active: 0, inactive: 0 },
    subcategories: { total: 0, active: 0, inactive: 0 },
    brands: { total: 0, active: 0, inactive: 0 },
  });

  // Load initial data
  useEffect(() => {
    fetchStats();
    if (currentLevel === "brands") {
      fetchBrands();
    }
  }, [currentLevel]);

  // Debug: Monitor brands state changes
  useEffect(() => {
    console.log('🔍 Brands state changed:', brands, 'length:', brands?.length);
  }, [brands]);

  // API calls
  const fetchBrands = async (page = 1) => {
    try {
      setLoading(true);
      console.log('🔍 Fetching brands, page:', page, 'searchQuery:', searchQuery);
      const response = await apiService.getBrands({
        page,
        limit: brandPagination.itemsPerPage,
        search: searchQuery,
      });

      console.log('🔍 Brands API response:', response);

      if (response.success) {
        console.log('🔍 Setting brands:', response.data || response.brands);
        setBrands(response.data || response.brands);
        setBrandPagination(response.pagination);
      } else {
        console.log('❌ Brands API failed:', response.message);
      }
    } catch (error) {
      console.error("Failed to fetch brands:", error);
      showNotification(error.message || "Failed to fetch brands", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async (brandId = null, page = 1) => {
    try {
      setLoading(true);

      const brandToUse = brandId || selectedBrand;
      if (!brandToUse) {
        console.error("No brand selected");
        setLoading(false);
        return;
      }

      const response = await apiService.getBrandCategories(brandToUse, {
        page,
        limit: categoryPagination.itemsPerPage,
        search: searchQuery,
      });

      if (response.success) {
        setCategories(response.categories);
        setCategoryPagination(response.pagination);
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error);
      showNotification(error.message || "Failed to fetch categories", "error");
    } finally {
      setLoading(false);
    }
  };

  const fetchSubcategories = async (categoryId, brandId = null, page = 1) => {
    try {
      setLoading(true);

      const brandToUse = brandId || selectedBrand;
      const categoryToUse = categoryId || selectedCategory;

      if (!brandToUse || !categoryToUse) {
        console.error("Brand and category required");
        setLoading(false);
        return;
      }

      const response = await apiService.getBrandCategorySubcategories(
        brandToUse,
        categoryToUse,
        {
          page,
          limit: subcategoryPagination.itemsPerPage,
          search: searchQuery,
        }
      );

      if (response.success) {
        setSubcategories(response.subcategories);
        setSubcategoryPagination(response.pagination);
      }
    } catch (error) {
      console.error("Failed to fetch subcategories:", error);
      showNotification(
        error.message || "Failed to fetch subcategories",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const fetchExtendedItems = async (parentId, parentType, page = 1) => {
    try {
      setLoading(true);

      // Clear existing items first to prevent showing old data
      setExtendedItems([]);

      let response;

      console.log("🔍 Fetching extended items:", {
        parentId,
        parentType,
        selectedBrand,
        selectedCategory,
        selectedSubcategory,
        extendedHierarchyPath,
      });

      if (parentType === "subcategory") {
        // Fetch Level 1 extended subcategories using new nested endpoint
        console.log("📋 Fetching Level 1 items for subcategory:", parentId);

        if (!selectedBrand || !selectedCategory || !parentId) {
          console.error("Missing required IDs for fetching extended items");
          setLoading(false);
          return;
        }

        response = await apiService.getBrandCategorySubcategoryExtended(
          selectedBrand,
          selectedCategory,
          parentId
        );
      } else {
        // Fetch extended subcategories that have this extended item as parent
        console.log("📋 Fetching children of extended item:", parentId);
        response = await apiService.getExtendedSubcategoriesByParent(parentId);
      }

      console.log("✅ Extended items response:", response);
      console.log("✅ Items count:", response?.items?.length || 0);

      if (response && response.success) {
        const items = response.items || [];
        console.log("✅ Setting extended items:", items.length, "items");
        console.log(
          "✅ Item levels:",
          items.map((i) => ({ name: i.name, level: i.level }))
        );
        setExtendedItems(items);
      } else if (response && response.data) {
        // Handle different response structure
        const items = response.data.items || response.data || [];
        console.log(
          "✅ Setting extended items (alt structure):",
          items.length,
          "items"
        );
        setExtendedItems(items);
      } else {
        console.log("⚠️ No items in response, setting empty array");
        setExtendedItems([]);
      }
    } catch (error) {
      console.error("❌ Failed to fetch extended items:", error);
      showNotification("Failed to load extended items", "error");
      setExtendedItems([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await apiService.getCategoryStats();
      if (response.success) {
        setStats(response.stats);
      }
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  };

  // Navigation functions
  const navigateToLevel = (level, item = null) => {
    if (item) {
      const newPath = [
        ...navigationPath,
        {
          level: currentLevel,
          item: item,
          name: item.name,
          id: item._id,
        },
      ];
      setNavigationPath(newPath);

      // Track extended hierarchy path
      if (currentLevel === "extended") {
        const newExtendedPath = [
          ...extendedHierarchyPath,
          {
            id: item._id,
            name: item.name,
            level: item.level || extendedHierarchyPath.length + 1,
          },
        ];
        setExtendedHierarchyPath(newExtendedPath);
        console.log("🏗️ Updated extended hierarchy path:", newExtendedPath);
      }
    }

    setCurrentLevel(level);
    setShowChoiceDialog(false);
    setShowAddForm(false);

    // Load data for new level and track selections
    switch (level) {
      case "categories":
        if (item) {
          setSelectedBrand(item._id);
          fetchCategories(item._id); // Pass brand ID directly
        }
        break;
      case "subcategories":
        if (item) {
          setSelectedCategory(item._id);
          setExtendedHierarchyPath([]); // Reset extended path when changing category
          fetchSubcategories(item._id, selectedBrand); // Pass category ID and current brand ID
        }
        break;
      case "extended":
        if (item) {
          if (currentLevel === "subcategories") {
            setSelectedSubcategory(item._id);
            setExtendedHierarchyPath([]); // Reset extended path when changing subcategory
            fetchExtendedItems(item._id, "subcategory");
          } else {
            setSelectedExtended(item._id);
            fetchExtendedItems(item._id, "extended");
          }
        }
        break;
    }
  };

  const navigateBack = () => {
    if (navigationPath.length === 0) return;

    const previousLevel = navigationPath[navigationPath.length - 1];
    const newPath = navigationPath.slice(0, -1);

    setNavigationPath(newPath);
    setCurrentLevel(previousLevel.level);
    setShowChoiceDialog(false);
    setShowAddForm(false);

    // Handle extended hierarchy path when going back
    let newExtendedPath = [...extendedHierarchyPath];
    if (currentLevel === "extended" && extendedHierarchyPath.length > 0) {
      newExtendedPath = extendedHierarchyPath.slice(0, -1);
      setExtendedHierarchyPath(newExtendedPath);
      console.log(
        "🏗️ Going back, updated extended hierarchy path:",
        newExtendedPath
      );
    }

    // Get the correct IDs from navigation path before resetting selections
    const brandId =
      newPath.find((p) => p.level === "brands")?.id || selectedBrand;
    const categoryId =
      newPath.find((p) => p.level === "categories")?.id || selectedCategory;
    const subcategoryId =
      newPath.find((p) => p.level === "subcategories")?.id ||
      selectedSubcategory;

    // Reset selections based on navigation level
    if (previousLevel.level === "brands") {
      setSelectedCategory(null);
      setSelectedSubcategory(null);
      setSelectedExtended(null);
      setExtendedHierarchyPath([]);
    } else if (previousLevel.level === "categories") {
      setSelectedSubcategory(null);
      setSelectedExtended(null);
      setExtendedHierarchyPath([]);
    } else if (previousLevel.level === "subcategories") {
      setSelectedExtended(null);
      setExtendedHierarchyPath([]);
    } else if (previousLevel.level === "extended") {
      // When going back within extended levels, set the parent extended ID
      if (newExtendedPath.length > 0) {
        // Set the parent extended item as selected
        const parentExtended = newExtendedPath[newExtendedPath.length - 1];
        setSelectedExtended(parentExtended.id);
        console.log(
          "🏗️ Going back to extended parent:",
          parentExtended.name,
          parentExtended.id
        );
      } else {
        // Going back to subcategory level (Level 1 extended items)
        setSelectedExtended(null);
        console.log("🏗️ Going back to subcategory level");
      }
    }

    // Reload data for previous level using the correct IDs
    switch (previousLevel.level) {
      case "brands":
        fetchBrands();
        break;
      case "categories":
        fetchCategories(brandId);
        break;
      case "subcategories":
        fetchSubcategories(categoryId, brandId);
        break;
      case "extended":
        // When going back to extended level, fetch the correct parent's children
        if (newExtendedPath.length > 0) {
          // Fetch children of the parent extended item
          const parentExtended = newExtendedPath[newExtendedPath.length - 1];
          console.log(
            "🏗️ Fetching children of parent extended:",
            parentExtended.id
          );
          fetchExtendedItems(parentExtended.id, "extended");
        } else {
          // Fetch Level 1 extended items (children of subcategory)
          console.log(
            "🏗️ Fetching Level 1 extended items for subcategory:",
            subcategoryId
          );
          fetchExtendedItems(subcategoryId, "subcategory");
        }
        break;
    }
  };

  const navigateHome = () => {
    setNavigationPath([]);
    setCurrentLevel("brands");
    setSelectedBrand(null);
    setSelectedCategory(null);
    setSelectedSubcategory(null);
    setSelectedExtended(null);
    setExtendedHierarchyPath([]);
    setShowChoiceDialog(false);
    setShowAddForm(false);
    fetchBrands();
  };

  // Edit and Delete handlers
  const handleEdit = (item, e) => {
    e.stopPropagation();
    setEditingItem(item);
    setFormData({ name: item.name, description: item.description || "" });
    setShowAddForm(true);
    setAddFormType(
      currentLevel === "brands"
        ? "brand"
        : currentLevel === "categories"
        ? "category"
        : currentLevel === "subcategories"
        ? "subcategory"
        : "extended"
    );
  };

  const handleDelete = async (item, e) => {
    e.stopPropagation();

    const type =
      currentLevel === "brands"
        ? "brand"
        : currentLevel === "categories"
        ? "category"
        : currentLevel === "subcategories"
        ? "subcategory"
        : "extended";

    // For categories, get child counts first
    if (type === "category") {
      try {
        setLoading(true);
        const response = await apiService.getCategoryChildCounts(item._id);
        const hasChildren = response.counts && response.counts.total > 0;

        setDeleteDialog({
          show: true,
          type,
          id: item._id,
          name: item.name,
          hasChildren,
          childCounts: response.counts,
        });
      } catch (error) {
        console.error("Error getting child counts:", error);
        // Fallback to simple delete
        setDeleteDialog({
          show: true,
          type,
          id: item._id,
          name: item.name,
          hasChildren: false,
          childCounts: null,
        });
      } finally {
        setLoading(false);
      }
    } else {
      // For other types, use simple delete for now
      setDeleteDialog({
        show: true,
        type,
        id: item._id,
        name: item.name,
        hasChildren: false,
        childCounts: null,
      });
    }
  };

  const confirmDelete = async (cascade = false) => {
    try {
      setLoading(true);
      const { type, id } = deleteDialog;

      switch (type) {
        case "category":
          if (cascade) {
            await apiService.deleteCategoryWithCascade(id, true);
          } else {
            await apiService.deleteCategory(id);
          }
          fetchCategories();
          break;
        case "subcategory":
          await apiService.deleteSubcategory(id);
          fetchSubcategories(selectedCategory);
          break;
        case "extended":
          await apiService.deleteExtendedSubcategory(id);
          fetchExtendedItems(
            selectedSubcategory || selectedExtended,
            selectedSubcategory ? "subcategory" : "extended"
          );
          break;
        case "brand":
          await apiService.deleteBrand(id);
          fetchBrands(
            selectedExtended || selectedSubcategory,
            selectedExtended ? "extended" : "subcategory"
          );
          break;
      }

      const action = cascade ? "and all children deleted" : "deleted";
      showNotification(
        `${
          type.charAt(0).toUpperCase() + type.slice(1)
        } ${action} successfully`,
        "success"
      );
      setDeleteDialog({
        show: false,
        type: null,
        id: null,
        name: "",
        hasChildren: false,
        childCounts: null,
      });
      fetchStats();
    } catch (error) {
      console.error("Delete error:", error);
      showNotification(
        `Failed to delete ${deleteDialog.type}: ${error.message}`,
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  // Parent change handlers
  const handleChangeParent = async (item, e) => {
    e.stopPropagation();
    setParentChangeItem(item);
    setShowParentChangeDialog(true);
    setParentChangePreview(null);
    
    // Reset selections
    setNewParentBrand("");
    setNewParentCategory("");
    setNewParentSubcategory("");
    setNewParentExtended("");
    
    // Load available parents based on item type
    try {
      setParentChangeLoading(true);
      
      // Always load brands
      const brandsResponse = await apiService.getBrands({ limit: 10000 });
      setAvailableParentBrands(brandsResponse.brands || []);
      
      // For subcategories and extended items, pre-load categories if we know the brand
      if (currentLevel === "subcategories" && selectedBrand) {
        const categoriesResponse = await apiService.getBrandCategories(selectedBrand, { limit: 10000 });
        setAvailableParentCategories(categoriesResponse.categories || []);
      }
      
      // For extended items, pre-load subcategories if we know brand and category
      if (currentLevel === "extended" && selectedBrand && selectedCategory) {
        const subcategoriesResponse = await apiService.getBrandCategorySubcategories(
          selectedBrand,
          selectedCategory,
          { limit: 10000 }
        );
        setAvailableParentSubcategories(subcategoriesResponse.subcategories || []);
      }
    } catch (error) {
      console.error("Error loading parent options:", error);
      showNotification("Failed to load parent options", "error");
    } finally {
      setParentChangeLoading(false);
    }
  };

  const handleNewParentBrandChange = async (brandId) => {
    setNewParentBrand(brandId);
    setNewParentCategory("");
    setNewParentSubcategory("");
    setNewParentExtended("");
    setAvailableParentCategories([]);
    setAvailableParentSubcategories([]);
    setAvailableParentExtended([]);
    setParentChangePreview(null);
    
    if (brandId) {
      try {
        const response = await apiService.getBrandCategories(brandId, { limit: 10000 });
        setAvailableParentCategories(response.categories || []);
      } catch (error) {
        console.error("Error loading categories:", error);
      }
    }
  };

  const handleNewParentCategoryChange = async (categoryId) => {
    setNewParentCategory(categoryId);
    setNewParentSubcategory("");
    setNewParentExtended("");
    setAvailableParentSubcategories([]);
    setAvailableParentExtended([]);
    setParentChangePreview(null);
    
    if (categoryId && newParentBrand) {
      try {
        const response = await apiService.getBrandCategorySubcategories(
          newParentBrand,
          categoryId,
          { limit: 10000 }
        );
        setAvailableParentSubcategories(response.subcategories || []);
      } catch (error) {
        console.error("Error loading subcategories:", error);
      }
    }
  };

  const handleNewParentSubcategoryChange = async (subcategoryId) => {
    setNewParentSubcategory(subcategoryId);
    setNewParentExtended("");
    setAvailableParentExtended([]);
    setParentChangePreview(null);
    
    if (subcategoryId && newParentBrand && newParentCategory) {
      try {
        const response = await apiService.getBrandCategorySubcategoryExtended(
          newParentBrand,
          newParentCategory,
          subcategoryId,
          { limit: 10000 }
        );
        setAvailableParentExtended(response.items || []);
      } catch (error) {
        console.error("Error loading extended items:", error);
      }
    }
  };

  const handlePreviewParentChange = async () => {
    if (!parentChangeItem) return;
    
    try {
      setParentChangeLoading(true);
      let preview;
      
      if (currentLevel === "categories") {
        // Category parent change (brand)
        if (!newParentBrand) {
          showNotification("Please select a new brand", "error");
          return;
        }
        preview = await apiService.getCategoryParentChangePreview(
          parentChangeItem._id,
          newParentBrand
        );
      } else if (currentLevel === "subcategories") {
        // Subcategory parent change (category + brand)
        if (!newParentBrand || !newParentCategory) {
          showNotification("Please select a new brand and category", "error");
          return;
        }
        preview = await apiService.getSubcategoryParentChangePreview(
          parentChangeItem._id,
          newParentCategory,
          newParentBrand
        );
      } else if (currentLevel === "extended") {
        // Extended subcategory parent change
        if (!newParentBrand || !newParentCategory || !newParentSubcategory) {
          showNotification("Please select brand, category, and subcategory", "error");
          return;
        }
        
        const parentType = newParentExtended ? "extended" : "subcategory";
        const newParentId = newParentExtended || null;
        
        preview = await apiService.getExtendedSubcategoryParentChangePreview(
          parentChangeItem._id,
          newParentId,
          newParentBrand,
          newParentCategory,
          newParentSubcategory,
          parentType
        );
      }
      
      setParentChangePreview(preview.preview);
      
      if (preview.preview.hasConflict) {
        showNotification(preview.preview.conflictMessage, "error");
      }
    } catch (error) {
      console.error("Error getting preview:", error);
      showNotification(error.message || "Failed to get preview", "error");
    } finally {
      setParentChangeLoading(false);
    }
  };

  const confirmParentChange = async () => {
    if (!parentChangeItem || !parentChangePreview) return;
    
    if (parentChangePreview.hasConflict) {
      showNotification("Cannot proceed with conflicting parent change", "error");
      return;
    }
    
    try {
      setParentChangeLoading(true);
      
      if (currentLevel === "categories") {
        await apiService.changeCategoryParent(parentChangeItem._id, newParentBrand);
      } else if (currentLevel === "subcategories") {
        await apiService.changeSubcategoryParent(
          parentChangeItem._id,
          newParentCategory,
          newParentBrand
        );
      } else if (currentLevel === "extended") {
        const parentType = newParentExtended ? "extended" : "subcategory";
        const newParentId = newParentExtended || null;
        
        await apiService.changeExtendedSubcategoryParent(
          parentChangeItem._id,
          newParentId,
          newParentBrand,
          newParentCategory,
          newParentSubcategory,
          parentType
        );
      }
      
      showNotification("Parent changed successfully", "success");
      setShowParentChangeDialog(false);
      setParentChangeItem(null);
      setParentChangePreview(null);
      
      // Refresh current level data
      refreshCurrentLevel();
      fetchStats();
    } catch (error) {
      console.error("Error changing parent:", error);
      showNotification(error.message || "Failed to change parent", "error");
    } finally {
      setParentChangeLoading(false);
    }
  };

  // Choice dialog functions
  const showChoiceForItem = (item) => {
    setSelectedItem(item);
    setShowChoiceDialog(true);
  };

  const handleChoice = (choice) => {
    console.log("🔘 Choice selected:", choice);
    console.log("   Current state:", {
      currentLevel,
      selectedCategory,
      selectedSubcategory,
      selectedExtended,
      selectedItem: selectedItem?.name,
      selectedItemId: selectedItem?._id,
      extendedHierarchyPath,
    });

    if (choice === "nested") {
      // When adding nested level, we need to set the parent properly
      if (currentLevel === "subcategories") {
        console.log("   → Adding nested level under subcategory");
        // We're at subcategory level, so the selected item becomes the subcategory
        setSelectedSubcategory(selectedItem._id);
        setSelectedExtended(null); // Clear extended parent
      } else if (currentLevel === "extended") {
        console.log("   → Adding nested level under extended item");
        console.log("   → Setting parent extended to:", selectedItem._id);
        // We're at extended level, so the selected item becomes the parent extended
        setSelectedExtended(selectedItem._id);

        // Also update the extended hierarchy path
        const newExtendedPath = [
          ...extendedHierarchyPath,
          {
            id: selectedItem._id,
            name: selectedItem.name,
            level: selectedItem.level || extendedHierarchyPath.length + 1,
          },
        ];
        console.log("   → Updated extended hierarchy path:", newExtendedPath);
        setExtendedHierarchyPath(newExtendedPath);
      }

      setAddFormType(getNextLevelType());
      setShowAddForm(true);
      setShowChoiceDialog(false);
    }
  };

  const getNextLevelType = () => {
    switch (currentLevel) {
      case "categories":
        return "subcategory";
      case "subcategories":
        return "extended";
      case "extended":
        return "extended";
      default:
        return "brand";
    }
  };

  // Form functions
  const handleAddItem = async () => {
    if (!formData.name.trim()) {
      showNotification("Name is required", "error");
      return;
    }

    try {
      setLoading(true);
      let response;
      const isEditing = !!editingItem;

      switch (addFormType) {
        case "brand":
          if (isEditing) {
            response = await apiService.updateBrand(editingItem._id, formData);
          } else {
            response = await apiService.createBrand(formData);
          }
          break;

        case "category":
          if (!selectedBrand) {
            showNotification("Please select a brand first", "error");
            return;
          }
          if (isEditing) {
            response = await apiService.updateCategory(
              editingItem._id,
              formData
            );
          } else {
            response = await apiService.createBrandCategory(
              selectedBrand,
              formData
            );
          }
          break;

        case "subcategory":
          if (!selectedBrand || !selectedCategory) {
            showNotification("Brand and category are required", "error");
            return;
          }
          if (isEditing) {
            response = await apiService.updateSubcategory(
              editingItem._id,
              formData
            );
          } else {
            response = await apiService.createBrandCategorySubcategory(
              selectedBrand,
              selectedCategory,
              formData
            );
          }
          break;

        case "extended":
          if (!selectedBrand || !selectedCategory || !selectedSubcategory) {
            showNotification(
              "Brand, category, and subcategory are required for extended levels",
              "error"
            );
            return;
          }

          // Check if we're trying to create beyond level 5
          if (!isEditing && selectedExtended) {
            // Get the parent's level from extendedHierarchyPath or selectedItem
            const parentLevel =
              extendedHierarchyPath.length > 0
                ? extendedHierarchyPath[extendedHierarchyPath.length - 1].level
                : selectedItem?.level || 1;

            if (parentLevel >= 5) {
              showNotification(
                "Cannot create nested level beyond Level 5. Maximum hierarchy depth reached.",
                "error"
              );
              return;
            }
          }

          console.log("🏗️ Creating extended subcategory");
          console.log("   Brand:", selectedBrand);
          console.log("   Category:", selectedCategory);
          console.log("   Subcategory:", selectedSubcategory);
          console.log("   Parent Extended:", selectedExtended);
          console.log("   Extended Hierarchy Path:", extendedHierarchyPath);

          if (isEditing) {
            response = await apiService.updateExtendedSubcategory(
              editingItem._id,
              formData
            );
          } else {
            const createData = {
              ...formData,
              parentExtendedSubcategory: selectedExtended || null,
            };
            console.log("   → Create data:", createData);
            response = await apiService.createBrandCategorySubcategoryExtended(
              selectedBrand,
              selectedCategory,
              selectedSubcategory,
              createData
            );
          }
          break;
      }

      if (response && response.success) {
        const action = isEditing ? "updated" : "created";
        showNotification(
          `${
            addFormType.charAt(0).toUpperCase() + addFormType.slice(1)
          } ${action} successfully`
        );
        setFormData({ name: "", description: "" });
        setShowAddForm(false);
        setEditingItem(null);

        // Refresh current level data
        refreshCurrentLevel();
      } else {
        showNotification(
          response?.message ||
            `Failed to ${isEditing ? "update" : "create"} ${addFormType}`,
          "error"
        );
      }
    } catch (error) {
      console.error("Error saving item:", error);
      showNotification(
        error.message ||
          `Failed to ${editingItem ? "update" : "create"} ${addFormType}`,
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const refreshCurrentLevel = () => {
    switch (currentLevel) {
      case "brands":
        fetchBrands();
        break;
      case "categories":
        fetchCategories(selectedBrand);
        break;
      case "subcategories":
        fetchSubcategories(selectedCategory, selectedBrand);
        break;
      case "extended":
        fetchExtendedItems(
          selectedSubcategory || selectedExtended,
          selectedSubcategory ? "subcategory" : "extended"
        );
        break;
    }
  };

  // Utility functions
  const showNotification = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification({ message: "", type: "" }), 4000);
  };

  const getCurrentLevelTitle = () => {
    switch (currentLevel) {
      case "brands":
        return "Brands";
      case "categories":
        return "Categories";
      case "subcategories":
        return "Subcategories";
      case "extended":
        return "Extended Levels";
      default:
        return "Category Management";
    }
  };

  const getCurrentData = () => {
    const data = (() => {
      switch (currentLevel) {
        case "brands":
          return brands || [];
        case "categories":
          return categories || [];
        case "subcategories":
          return subcategories || [];
        case "extended":
          return extendedItems || [];
        default:
          return [];
      }
    })();
    
    console.log('🔍 getCurrentData called, currentLevel:', currentLevel, 'data:', data, 'data.length:', data.length);
    return data;
  };

  // Get current pagination based on level
  const getCurrentPagination = () => {
    switch (currentLevel) {
      case "brands":
        return brandPagination;
      case "categories":
        return categoryPagination;
      case "subcategories":
        return subcategoryPagination;
      default:
        return brandPagination;
    }
  };

  // Handle page change
  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > getCurrentPagination().totalPages) return;

    switch (currentLevel) {
      case "brands":
        setBrandPagination((prev) => ({ ...prev, currentPage: newPage }));
        fetchBrands(newPage);
        break;
      case "categories":
        setCategoryPagination((prev) => ({ ...prev, currentPage: newPage }));
        fetchCategories(selectedBrand, newPage);
        break;
      case "subcategories":
        setSubcategoryPagination((prev) => ({ ...prev, currentPage: newPage }));
        if (selectedCategory) {
          fetchSubcategories(selectedCategory, selectedBrand, newPage);
        }
        break;
      default:
        break;
    }
  };

  const getItemIcon = (level) => {
    switch (level) {
      case "brands":
        return Building;
      case "categories":
        return Folder;
      case "subcategories":
        return FolderOpen;
      case "extended":
        return Tag;
      default:
        return Building;
    }
  };

  const canAddNested = () => {
    if (currentLevel === "brands") return false;

    // Check if we're at extended level and at max depth (level 5)
    if (currentLevel === "extended" && selectedItem) {
      const itemLevel = selectedItem.level || extendedHierarchyPath.length + 1;
      if (itemLevel >= 5) {
        return false; // Cannot add nested level beyond level 5
      }
    }

    return true;
  };

  const canViewNested = () => {
    if (currentLevel === "brands") return false;

    // Check if we're at extended level and at max depth (level 5)
    if (currentLevel === "extended" && selectedItem) {
      const itemLevel = selectedItem.level || extendedHierarchyPath.length + 1;
      if (itemLevel >= 5) {
        return false; // Cannot view nested levels beyond level 5 (nothing exists beyond)
      }
    }

    return true;
  };

  // Searchable dropdown component for parent change dialog
  const SearchableDropdown = useCallback(
    ({
      options,
      value,
      onChange,
      placeholder,
      disabled = false,
    }) => {
      const [searchValue, setSearchValue] = useState("");
      const [showDropdown, setShowDropdown] = useState(false);

      const filteredOptions = useMemo(
        () =>
          options.filter((option) =>
            option.name?.toLowerCase().includes(searchValue.toLowerCase())
          ),
        [options, searchValue]
      );

      const handleInputChange = (e) => {
        setSearchValue(e.target.value);
        setShowDropdown(true);
      };

      const handleFocus = () => {
        setShowDropdown(true);
      };

      const handleOptionClick = (option) => {
        onChange(option._id);
        setSearchValue(option.name);
        setShowDropdown(false);
      };

      const handleClear = () => {
        onChange("");
        setSearchValue("");
      };

      // Set initial search value when value changes
      useEffect(() => {
        const selectedOption = options.find((opt) => opt._id === value);
        if (selectedOption) {
          setSearchValue(selectedOption.name);
        } else {
          setSearchValue("");
        }
      }, [value, options]);

      return (
        <div className="relative">
          <div className="relative">
            <input
              type="text"
              placeholder={placeholder}
              value={searchValue}
              onChange={handleInputChange}
              onFocus={handleFocus}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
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

          {showDropdown && !disabled && (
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
                        {option.level && (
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

          {value && (
            <div className="mt-2">
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                {options.find((opt) => opt._id === value)?.level && (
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
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="w-full">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">
            Category Setup
          </h1>
          <p className="text-gray-600 text-sm">
            Navigate through your category hierarchy - click items to expand or
            add nested levels
          </p>
        </div>

        {/* Notification */}
        {notification.message && (
          <div
            className={`mb-6 p-4 rounded-lg shadow-md ${
              notification.type === "success"
                ? "bg-green-100 border border-green-300 text-green-800"
                : "bg-red-100 border border-red-300 text-red-800"
            }`}
          >
            <div className="flex items-center">
              {notification.type === "success" ? (
                <Save className="w-5 h-5 mr-2" />
              ) : (
                <AlertCircle className="w-5 h-5 mr-2" />
              )}
              {notification.message}
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-lg p-4 border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Brands</p>
                <p className="text-xl font-semibold text-purple-600">
                  {stats.brands.total}
                </p>
                <p className="text-xs text-gray-500">
                  {stats.brands.active} active • {stats.brands.inactive}{" "}
                  inactive
                </p>
              </div>
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <Building className="w-5 h-5 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Categories</p>
                <p className="text-xl font-semibold text-blue-600">
                  {stats.categories.total}
                </p>
                <p className="text-xs text-gray-500">
                  {stats.categories.active} active • {stats.categories.inactive}{" "}
                  inactive
                </p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <Folder className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Subcategories</p>
                <p className="text-xl font-semibold text-green-600">
                  {stats.subcategories.total}
                </p>
                <p className="text-xs text-gray-500">
                  {stats.subcategories.active} active •{" "}
                  {stats.subcategories.inactive} inactive
                </p>
              </div>
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <FolderOpen className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Breadcrumb */}
        <div className="bg-white rounded-lg p-4 mb-6 border shadow-sm">
          <div className="flex items-center space-x-2">
            <button
              onClick={navigateHome}
              className="flex items-center text-blue-600 hover:text-blue-800 transition-colors"
            >
              <Home className="w-4 h-4 mr-1" />
              Brands
            </button>

            {navigationPath.map((path, index) => (
              <React.Fragment key={index}>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <span className="text-gray-700">{path.name}</span>
              </React.Fragment>
            ))}

            {navigationPath.length > 0 && (
              <>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <span className="font-medium text-gray-900">
                  {getCurrentLevelTitle()}
                </span>
              </>
            )}
          </div>

          {navigationPath.length > 0 && (
            <button
              onClick={navigateBack}
              className="mt-2 flex items-center text-sm text-gray-600 hover:text-gray-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back to{" "}
              {navigationPath.length > 0
                ? navigationPath[navigationPath.length - 1].name
                : "Brands"}
            </button>
          )}
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-lg shadow-sm border">
          {/* Header with Add Button */}
          <div className="p-6 border-b">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {getCurrentLevelTitle()}
                </h2>
                <p className="text-sm text-gray-600">
                  {currentLevel === "brands"
                    ? "Click on a brand to manage its categories"
                    : currentLevel === "categories"
                    ? "Click on a category to manage its subcategories"
                    : "Click on an item to view nested levels or add deeper categorization"}
                </p>
              </div>

              <button
                onClick={() => {
                  // When adding from the main Add button, we want to add the same type as current level
                  // except for categories where we add subcategories
                  const formType =
                    currentLevel === "categories"
                      ? "category"
                      : currentLevel === "subcategories"
                      ? "subcategory"
                      : currentLevel === "extended"
                      ? "extended"
                      : "brand";
                  setAddFormType(formType);
                  setShowAddForm(true);
                }}
                className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors flex items-center"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add {getCurrentLevelTitle().slice(0, -1)}
              </button>
            </div>
          </div>

          {/* Content Grid */}
          <div className="p-6">
            {loading ? (
              <div className="text-center py-12">
                <Loader className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-4" />
                <p className="text-gray-500">Loading...</p>
              </div>
            ) : (getCurrentData() || []).length === 0 ? (
              <div className="text-center py-12">
                {React.createElement(getItemIcon(currentLevel), {
                  className: "w-16 h-16 text-gray-300 mx-auto mb-4",
                })}
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No {getCurrentLevelTitle()}
                </h3>
                <p className="text-gray-600 mb-4">
                  Get started by adding your first{" "}
                  {getCurrentLevelTitle().toLowerCase().slice(0, -1)}
                </p>
                <button
                  onClick={() => {
                    // When adding the first item, we want to add the same type as current level
                    // except for categories where we add subcategories
                    const formType =
                      currentLevel === "categories"
                        ? "category"
                        : currentLevel === "subcategories"
                        ? "subcategory"
                        : currentLevel === "extended"
                        ? "extended"
                        : "brand";
                    setAddFormType(formType);
                    setShowAddForm(true);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Add First {getCurrentLevelTitle().slice(0, -1)}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(getCurrentData() || []).map((item) => {
                  const IconComponent = getItemIcon(currentLevel);
                  return (
                    <div
                      key={item._id}
                      className="p-4 rounded-lg border cursor-pointer transition-all hover:shadow-md hover:border-blue-300 bg-white"
                      onClick={() => {
                        if (currentLevel === "brands") {
                          navigateToLevel("categories", item);
                        } else if (currentLevel === "categories") {
                          navigateToLevel("subcategories", item);
                        } else {
                          showChoiceForItem(item);
                        }
                      }}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div className="p-2 rounded-lg bg-gray-100">
                          <IconComponent className="w-4 h-4 text-gray-600" />
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={(e) => handleEdit(item, e)}
                            className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {currentLevel !== "brands" && (
                            <button
                              onClick={(e) => handleChangeParent(item, e)}
                              className="p-1 text-gray-400 hover:text-purple-600 transition-colors"
                              title="Change Parent"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={(e) => handleDelete(item, e)}
                            className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <h3 className="font-semibold text-gray-900 mb-1">
                        {item.name}
                      </h3>
                      <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                        {item.description}
                      </p>

                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">
                          Click to expand
                        </span>
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pagination Controls */}
          {getCurrentPagination().totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between border-t border-gray-200 pt-4">
              <div className="flex items-center text-sm text-gray-700">
                <span>
                  Showing{" "}
                  {(getCurrentPagination().currentPage - 1) *
                    getCurrentPagination().itemsPerPage +
                    1}{" "}
                  to{" "}
                  {Math.min(
                    getCurrentPagination().currentPage *
                      getCurrentPagination().itemsPerPage,
                    getCurrentPagination().totalItems
                  )}{" "}
                  of {getCurrentPagination().totalItems} {currentLevel}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                {/* First Page */}
                <button
                  onClick={() => handlePageChange(1)}
                  disabled={getCurrentPagination().currentPage === 1}
                  className="p-2 text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="First Page"
                >
                  <ChevronsLeft size={16} />
                </button>

                {/* Previous Page */}
                <button
                  onClick={() =>
                    handlePageChange(getCurrentPagination().currentPage - 1)
                  }
                  disabled={getCurrentPagination().currentPage === 1}
                  className="p-2 text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Previous Page"
                >
                  <ChevronLeft size={16} />
                </button>

                {/* Page Numbers */}
                <div className="flex items-center space-x-1">
                  {Array.from(
                    { length: Math.min(5, getCurrentPagination().totalPages) },
                    (_, i) => {
                      const startPage = Math.max(
                        1,
                        getCurrentPagination().currentPage - 2
                      );
                      const pageNumber = startPage + i;

                      if (pageNumber > getCurrentPagination().totalPages)
                        return null;

                      return (
                        <button
                          key={pageNumber}
                          onClick={() => handlePageChange(pageNumber)}
                          className={`px-3 py-2 text-sm border rounded-lg ${
                            pageNumber === getCurrentPagination().currentPage
                              ? "bg-blue-600 text-white border-blue-600"
                              : "text-gray-700 border-gray-300 hover:bg-gray-50"
                          }`}
                        >
                          {pageNumber}
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Next Page */}
                <button
                  onClick={() =>
                    handlePageChange(getCurrentPagination().currentPage + 1)
                  }
                  disabled={
                    getCurrentPagination().currentPage ===
                    getCurrentPagination().totalPages
                  }
                  className="p-2 text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Next Page"
                >
                  <ChevronRight size={16} />
                </button>

                {/* Last Page */}
                <button
                  onClick={() =>
                    handlePageChange(getCurrentPagination().totalPages)
                  }
                  disabled={
                    getCurrentPagination().currentPage ===
                    getCurrentPagination().totalPages
                  }
                  className="p-2 text-gray-500 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Last Page"
                >
                  <ChevronsRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Choice Dialog */}
        {showChoiceDialog && selectedItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <div className="text-center mb-6">
                <h3 className="text-xl font-bold text-gray-900 mb-2">
                  What would you like to do with "{selectedItem.name}"?
                </h3>
                <p className="text-gray-600">
                  {canViewNested() && canAddNested()
                    ? "Choose to view existing nested levels or add a new nested level."
                    : canAddNested()
                    ? "You can add a new nested level."
                    : canViewNested()
                    ? "You can view existing nested levels."
                    : "Maximum hierarchy depth reached. No further actions available."}
                </p>
                {currentLevel === "extended" && selectedItem?.level >= 5 && (
                  <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-sm text-yellow-800 font-medium">
                      ⚠️ Maximum hierarchy depth reached (Level 5)
                    </p>
                    <p className="text-xs text-yellow-700 mt-1">
                      Cannot add more nested levels beyond this point
                    </p>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {/* View Nested Levels Option - Only show if there can be nested levels */}
                {canViewNested() && (
                  <button
                    onClick={() => {
                      console.log("🔘 View Nested Levels clicked");
                      console.log("   Current level:", currentLevel);
                      console.log("   Selected item:", selectedItem);
                      console.log(
                        "   Selected item level:",
                        selectedItem?.level
                      );

                      setShowChoiceDialog(false);

                      // When viewing nested levels, we want to see the children of the selected item
                      // Set the selected item as the parent and fetch its children
                      if (currentLevel === "subcategories") {
                        console.log(
                          "   → Navigating from subcategory to extended (Level 1)"
                        );
                        // From subcategory level, navigate to extended level (Level 1 items)
                        navigateToLevel("extended", selectedItem);
                      } else if (currentLevel === "extended") {
                        console.log(
                          "   → Navigating deeper into extended levels"
                        );
                        console.log(
                          "   → Setting parent as:",
                          selectedItem.name,
                          selectedItem._id
                        );

                        // From extended level, navigate deeper into extended (next level items)
                        // We need to set this item as the parent and fetch its children
                        setSelectedExtended(selectedItem._id);

                        // Add to extended hierarchy path
                        const newExtendedPath = [
                          ...extendedHierarchyPath,
                          {
                            id: selectedItem._id,
                            name: selectedItem.name,
                            level:
                              selectedItem.level ||
                              extendedHierarchyPath.length + 1,
                          },
                        ];
                        console.log("   → New extended path:", newExtendedPath);
                        setExtendedHierarchyPath(newExtendedPath);

                        // Add to navigation path
                        const newPath = [
                          ...navigationPath,
                          {
                            level: currentLevel,
                            item: selectedItem,
                            name: selectedItem.name,
                            id: selectedItem._id,
                          },
                        ];
                        setNavigationPath(newPath);

                        // Fetch children of this extended item
                        console.log(
                          "   → Fetching children of:",
                          selectedItem._id
                        );
                        fetchExtendedItems(selectedItem._id, "extended");
                      }
                    }}
                    className="w-full p-4 border-2 border-purple-300 rounded-lg hover:border-purple-500 transition-colors text-left"
                  >
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
                        <Tag className="w-5 h-5 text-purple-600" />
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">
                          View Nested Levels
                        </div>
                        <div className="text-sm text-gray-600">
                          See existing nested subcategories
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {canAddNested() && (
                  <button
                    onClick={() => handleChoice("nested")}
                    className="w-full p-4 border-2 border-green-300 rounded-lg hover:border-green-500 transition-colors text-left"
                  >
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                        <FolderOpen className="w-5 h-5 text-green-600" />
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">
                          Add Nested Level
                        </div>
                        <div className="text-sm text-gray-600">
                          Create deeper categorization
                        </div>
                      </div>
                    </div>
                  </button>
                )}

                {/* Show message when no options are available */}
                {!canViewNested() && !canAddNested() && (
                  <div className="w-full p-4 border-2 border-gray-300 rounded-lg bg-gray-50 text-center">
                    <div className="text-gray-600">
                      <div className="font-medium text-gray-900 mb-1">
                        Maximum Hierarchy Reached
                      </div>
                      <div className="text-sm">
                        This is Level 5, the deepest level allowed in the
                        hierarchy.
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 text-center">
                <button
                  onClick={() => setShowChoiceDialog(false)}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Add Form Dialog */}
        {showAddForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  {editingItem ? "Edit" : "Add New"}{" "}
                  {addFormType.charAt(0).toUpperCase() + addFormType.slice(1)}
                </h3>
                <button
                  onClick={() => {
                    setShowAddForm(false);
                    setEditingItem(null);
                    setFormData({ name: "", description: "" });
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Show current context - Brand first hierarchy */}
              {(addFormType === "extended" ||
                addFormType === "category" ||
                addFormType === "subcategory") && (
                <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">
                    <strong>Context:</strong>
                  </p>
                  {selectedBrand && (
                    <p className="text-sm text-gray-700">
                      Brand:{" "}
                      {navigationPath.find((p) => p.level === "brands")?.name ||
                        "Selected"}
                    </p>
                  )}
                  {selectedCategory && (
                    <p className="text-sm text-gray-700">
                      Category:{" "}
                      {navigationPath.find((p) => p.level === "categories")
                        ?.name || "Selected"}
                    </p>
                  )}
                  {selectedSubcategory && (
                    <p className="text-sm text-gray-700">
                      Subcategory:{" "}
                      {navigationPath.find((p) => p.level === "subcategories")
                        ?.name || "Selected"}
                    </p>
                  )}
                  {extendedHierarchyPath.length > 0 && (
                    <p className="text-sm text-gray-700">
                      Extended Path:{" "}
                      {extendedHierarchyPath.map((e) => e.name).join(" → ")}
                    </p>
                  )}
                  {selectedExtended && extendedHierarchyPath.length === 0 && (
                    <p className="text-sm text-gray-700">
                      Extended Level: {selectedItem?.name || "Selected"}
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    placeholder={`Enter ${addFormType} name`}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    placeholder={`Enter ${addFormType} description`}
                    rows={3}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleAddItem}
                  disabled={!formData.name.trim() || loading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center"
                >
                  {loading ? (
                    <Loader className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  {editingItem ? "Update" : "Add"}{" "}
                  {addFormType.charAt(0).toUpperCase() + addFormType.slice(1)}
                </button>
                <button
                  onClick={() => {
                    setShowAddForm(false);
                    setEditingItem(null);
                    setFormData({ name: "", description: "" });
                  }}
                  className="px-4 py-2 bg-gray-500 text-white font-medium rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Dialog */}
        {deleteDialog.show && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-6 max-w-md w-full">
              <div className="flex items-center mb-4">
                <div className="flex-shrink-0 w-10 h-10 mx-auto bg-red-100 rounded-full flex items-center justify-center">
                  <Trash2 className="w-6 h-6 text-red-600" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">
                    Delete {deleteDialog.type}
                  </h3>
                </div>
              </div>

              <div className="mb-6">
                <p className="text-sm text-gray-700 mb-2">
                  Are you sure you want to delete "
                  <strong>{deleteDialog.name}</strong>"?
                </p>

                {deleteDialog.hasChildren && deleteDialog.childCounts && (
                  <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <p className="text-sm font-medium text-yellow-800 mb-2">
                      ⚠️ This item has children:
                    </p>
                    <ul className="text-sm text-yellow-700 space-y-1">
                      {deleteDialog.childCounts.subcategories > 0 && (
                        <li>
                          • {deleteDialog.childCounts.subcategories}{" "}
                          subcategories
                        </li>
                      )}
                      {deleteDialog.childCounts.extendedSubcategories > 0 && (
                        <li>
                          • {deleteDialog.childCounts.extendedSubcategories}{" "}
                          extended subcategories
                        </li>
                      )}
                      {deleteDialog.childCounts.brands > 0 && (
                        <li>• {deleteDialog.childCounts.brands} brands</li>
                      )}
                    </ul>
                    <p className="text-sm text-yellow-800 mt-2 font-medium">
                      Total: {deleteDialog.childCounts.total} items will be
                      deleted
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col space-y-3">
                {deleteDialog.hasChildren ? (
                  <>
                    <button
                      onClick={() => confirmDelete(true)}
                      disabled={loading}
                      className="w-full px-4 py-2 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center"
                    >
                      {loading ? (
                        <Loader className="w-4 h-4 animate-spin mr-2" />
                      ) : (
                        <Trash2 className="w-4 h-4 mr-2" />
                      )}
                      Delete All ({deleteDialog.childCounts.total + 1} items)
                    </button>
                    <button
                      onClick={() =>
                        setDeleteDialog({
                          show: false,
                          type: null,
                          id: null,
                          name: "",
                          hasChildren: false,
                          childCounts: null,
                        })
                      }
                      className="w-full px-4 py-2 bg-gray-500 text-white font-medium rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => confirmDelete(false)}
                      disabled={loading}
                      className="w-full px-4 py-2 bg-red-600 text-white font-medium rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 flex items-center justify-center"
                    >
                      {loading ? (
                        <Loader className="w-4 h-4 animate-spin mr-2" />
                      ) : (
                        <Trash2 className="w-4 h-4 mr-2" />
                      )}
                      Delete
                    </button>
                    <button
                      onClick={() =>
                        setDeleteDialog({
                          show: false,
                          type: null,
                          id: null,
                          name: "",
                          hasChildren: false,
                          childCounts: null,
                        })
                      }
                      className="w-full px-4 py-2 bg-gray-500 text-white font-medium rounded-lg hover:bg-gray-600 transition-colors"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Parent Change Dialog */}
        {showParentChangeDialog && parentChangeItem && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-900">
                  🔄 Change Parent: {parentChangeItem.name}
                </h3>
                <button
                  onClick={() => {
                    setShowParentChangeDialog(false);
                    setParentChangeItem(null);
                    setParentChangePreview(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Current Parent Info */}
              <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm font-medium text-gray-700 mb-2">Current Parent:</p>
                {currentLevel === "categories" && (
                  <p className="text-sm text-gray-600">
                    Brand: {navigationPath.find((p) => p.level === "brands")?.name || "Unknown"}
                  </p>
                )}
                {currentLevel === "subcategories" && (
                  <>
                    <p className="text-sm text-gray-600">
                      Brand: {navigationPath.find((p) => p.level === "brands")?.name || "Unknown"}
                    </p>
                    <p className="text-sm text-gray-600">
                      Category: {navigationPath.find((p) => p.level === "categories")?.name || "Unknown"}
                    </p>
                  </>
                )}
                {currentLevel === "extended" && (
                  <>
                    <p className="text-sm text-gray-600">
                      Brand: {navigationPath.find((p) => p.level === "brands")?.name || "Unknown"}
                    </p>
                    <p className="text-sm text-gray-600">
                      Category: {navigationPath.find((p) => p.level === "categories")?.name || "Unknown"}
                    </p>
                    <p className="text-sm text-gray-600">
                      Subcategory: {navigationPath.find((p) => p.level === "subcategories")?.name || "Unknown"}
                    </p>
                    {extendedHierarchyPath.length > 0 && (
                      <p className="text-sm text-gray-600">
                        Extended Path: {extendedHierarchyPath.map((e) => e.name).join(" → ")}
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* New Parent Selection */}
              <div className="space-y-4 mb-4">
                <h4 className="font-medium text-gray-900">Select New Parent:</h4>
                
                {/* Brand Selection (for categories, subcategories, extended) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Brand *
                  </label>
                  <SearchableDropdown
                    options={availableParentBrands}
                    value={newParentBrand}
                    onChange={handleNewParentBrandChange}
                    placeholder="Search and select brand..."
                    disabled={parentChangeLoading}
                  />
                </div>

                {/* Category Selection (for subcategories and extended) */}
                {(currentLevel === "subcategories" || currentLevel === "extended") && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Category *
                    </label>
                    <SearchableDropdown
                      options={availableParentCategories}
                      value={newParentCategory}
                      onChange={handleNewParentCategoryChange}
                      placeholder="Search and select category..."
                      disabled={!newParentBrand || parentChangeLoading}
                    />
                  </div>
                )}

                {/* Subcategory Selection (for extended only) */}
                {currentLevel === "extended" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Subcategory *
                    </label>
                    <SearchableDropdown
                      options={availableParentSubcategories}
                      value={newParentSubcategory}
                      onChange={handleNewParentSubcategoryChange}
                      placeholder="Search and select subcategory..."
                      disabled={!newParentCategory || parentChangeLoading}
                    />
                  </div>
                )}

                {/* Extended Parent Selection (optional for extended items) */}
                {currentLevel === "extended" && availableParentExtended.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Parent Extended Level (Optional)
                    </label>
                    <SearchableDropdown
                      options={availableParentExtended}
                      value={newParentExtended}
                      onChange={(extendedId) => {
                        setNewParentExtended(extendedId);
                        setParentChangePreview(null);
                      }}
                      placeholder="Search and select extended level (or leave empty)..."
                      disabled={!newParentSubcategory || parentChangeLoading}
                    />
                  </div>
                )}
              </div>

              {/* Preview Button */}
              <button
                onClick={handlePreviewParentChange}
                disabled={parentChangeLoading || !newParentBrand}
                className="w-full px-4 py-2 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 flex items-center justify-center mb-4"
              >
                {parentChangeLoading ? (
                  <Loader className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <AlertCircle className="w-4 h-4 mr-2" />
                )}
                Preview Impact
              </button>

              {/* Preview Results */}
              {parentChangePreview && (
                <div className={`p-4 rounded-lg border mb-4 ${
                  parentChangePreview.hasConflict
                    ? "bg-red-50 border-red-200"
                    : "bg-blue-50 border-blue-200"
                }`}>
                  <h4 className="font-medium mb-2 flex items-center">
                    {parentChangePreview.hasConflict ? (
                      <>
                        <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                        <span className="text-red-800">Conflict Detected</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-5 h-5 text-blue-600 mr-2" />
                        <span className="text-blue-800">Impact Preview</span>
                      </>
                    )}
                  </h4>
                  
                  {parentChangePreview.hasConflict ? (
                    <p className="text-sm text-red-700 mb-2">
                      {parentChangePreview.conflictMessage}
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-blue-700 mb-2">
                        This change will affect the following items:
                      </p>
                      <ul className="text-sm text-blue-700 space-y-1">
                        {parentChangePreview.affectedItems.subcategories > 0 && (
                          <li>• {parentChangePreview.affectedItems.subcategories} Subcategories</li>
                        )}
                        {parentChangePreview.affectedItems.extendedSubcategories > 0 && (
                          <li>• {parentChangePreview.affectedItems.extendedSubcategories} Extended Subcategories</li>
                        )}
                        {parentChangePreview.affectedItems.descendants > 0 && (
                          <li>• {parentChangePreview.affectedItems.descendants} Descendants</li>
                        )}
                        {parentChangePreview.affectedItems.products > 0 && (
                          <li>• {parentChangePreview.affectedItems.products} Products</li>
                        )}
                      </ul>
                      <p className="text-sm font-medium text-blue-800 mt-2">
                        Total: {parentChangePreview.affectedItems.total} items will be updated
                      </p>
                    </>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={confirmParentChange}
                  disabled={
                    parentChangeLoading ||
                    !parentChangePreview ||
                    parentChangePreview.hasConflict
                  }
                  className="flex-1 px-4 py-2 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center justify-center"
                >
                  {parentChangeLoading ? (
                    <Loader className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Confirm Change
                </button>
                <button
                  onClick={() => {
                    setShowParentChangeDialog(false);
                    setParentChangeItem(null);
                    setParentChangePreview(null);
                  }}
                  className="px-4 py-2 bg-gray-500 text-white font-medium rounded-lg hover:bg-gray-600 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CategoryMaster;
